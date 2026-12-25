-- Khadamat: a private directory of people that neighbours have actually used.
--
-- Access model
--   * Reads go through row-level security: only approved members see their group.
--   * Tables grant SELECT only. Every write goes through a function below, so the
--     rules (admin approval, one entry per phone, last admin...) live in one place.
--   * Those functions are SECURITY DEFINER on purpose. Each one first resolves the
--     caller from private.my_user_id() with private.require_member / require_admin.
--   * Functions raise short codes ('not_admin', 'bad_phone'); the app translates them.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------- tables

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid references neon_auth."user" (id) on delete set null,
  name text not null check (char_length(name) between 2 and 60),
  building text not null default '' check (char_length(building) <= 40),
  role text not null default 'member' check (role in ('member', 'admin')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'removed')),
  -- whoever set the group up: other admins cannot demote or remove them
  is_owner boolean not null default false check (not is_owner or (role = 'admin' and status = 'approved')),
  created_at timestamptz not null default now(),
  unique (group_id, user_id)
);
create index members_user_idx on public.members (user_id);
create unique index members_one_owner on public.members (group_id) where is_owner;

create table public.invites (
  group_id uuid primary key references public.groups on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);

create table public.jobs (
  id text primary key,
  name text not null,
  -- other words neighbours use for the same job, matched by the app's search
  words text[] not null default '{}',
  -- how many neighbours must have used someone before they are listed
  min_neighbours int not null default 1 check (min_neighbours between 1 and 5),
  -- show a reminder not to describe an illness or a legal case
  sensitive boolean not null default false,
  sort int not null default 100
);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  added_by uuid references public.members on delete set null,
  name text not null check (char_length(name) between 2 and 80),
  phone text not null,
  landmark text not null default '' check (char_length(landmark) <= 200),
  hours text not null default '' check (char_length(hours) <= 120),
  comes_home boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'listed', 'hidden', 'removed')),
  created_at timestamptz not null default now(),
  unique (group_id, phone)
);
create index people_added_by_idx on public.people (added_by);

create table public.person_jobs (
  person_id uuid not null references public.people on delete cascade,
  job_id text not null references public.jobs,
  primary key (person_id, job_id)
);
create index person_jobs_job_idx on public.person_jobs (job_id);

create table public.experiences (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  person_id uuid not null references public.people on delete cascade,
  member_id uuid not null references public.members on delete cascade,
  -- 0 means "I only know of them"; such a row never counts as a use
  times_used int not null check (times_used between 0 and 5),
  would_call_again boolean,
  comment text not null default '' check (char_length(comment) <= 600),
  is_relative boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  updated_at timestamptz not null default now(),
  unique (person_id, member_id),
  check ((times_used = 0) = (would_call_again is null))
);
create index experiences_member_idx on public.experiences (member_id);
create index experiences_group_status_idx on public.experiences (group_id, status);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  member_id uuid not null references public.members on delete cascade,
  body text not null check (char_length(body) between 4 and 200),
  closed boolean not null default false,
  created_at timestamptz not null default now()
);
create index questions_group_idx on public.questions (group_id, created_at desc);
create index questions_member_idx on public.questions (member_id);

create table public.answers (
  question_id uuid not null references public.questions on delete cascade,
  person_id uuid not null references public.people on delete cascade,
  member_id uuid not null references public.members on delete cascade,
  created_at timestamptz not null default now(),
  primary key (question_id, person_id)
);
create index answers_person_idx on public.answers (person_id);
create index answers_member_idx on public.answers (member_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  person_id uuid not null references public.people on delete cascade,
  member_id uuid not null references public.members on delete cascade,
  reason text not null check (char_length(reason) between 3 and 300),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index reports_one_open_idx on public.reports (person_id, member_id) where not resolved;
create index reports_member_idx on public.reports (member_id);
create index reports_group_idx on public.reports (group_id) where not resolved;

-- numbers whose owner asked not to be listed
create table public.blocked_numbers (
  group_id uuid not null references public.groups on delete cascade,
  phone text not null,
  created_at timestamptz not null default now(),
  primary key (group_id, phone)
);

create table public.admin_log (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups on delete cascade,
  member_id uuid references public.members on delete set null,
  action text not null,
  target uuid,
  created_at timestamptz not null default now()
);
create index admin_log_group_idx on public.admin_log (group_id, created_at desc);
create index admin_log_member_idx on public.admin_log (member_id);

-- ---------------------------------------------------------------- helpers

-- Who is asking. Neon does not let the signed-in role use the auth schema, so policies ask here.
-- About 1 in 200 Data API requests arrives without the caller's identity. Stopping there keeps
-- a neighbour from seeing an empty app: nothing has been changed yet, and lib/neon/db.ts asks again.
create function private.my_user_id() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'identity_missing'; end if;
  return auth.uid();
end $$;

create function private.my_groups() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select group_id from public.members
  where user_id = (select private.my_user_id()) and status = 'approved'
$$;

create function private.my_admin_groups() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select group_id from public.members
  where user_id = (select private.my_user_id()) and status = 'approved' and role = 'admin'
$$;

create function private.my_member_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.members
  where user_id = (select private.my_user_id()) and status = 'approved'
$$;

revoke all on function private.my_user_id(), private.my_groups(), private.my_admin_groups(), private.my_member_ids() from public;
grant execute on function private.my_user_id(), private.my_groups(), private.my_admin_groups(), private.my_member_ids() to authenticated;

create function private.require_member(p_group uuid) returns public.members
language plpgsql stable security definer set search_path = '' as $$
declare m public.members;
begin
  select * into m from public.members
  where group_id = p_group and user_id = (select private.my_user_id()) and status = 'approved';
  if m.id is null then raise exception 'not_member'; end if;
  return m;
end $$;

create function private.require_admin(p_group uuid) returns public.members
language plpgsql stable security definer set search_path = '' as $$
declare m public.members;
begin
  m := private.require_member(p_group);
  if m.role <> 'admin' then raise exception 'not_admin'; end if;
  return m;
end $$;

create function private.new_code() returns text
language sql volatile set search_path = '' as $$
  select replace(gen_random_uuid()::text, '-', '')
$$;

-- 010..., +20 10..., 0020 10... and Arabic digits all become +2010...
-- Five-digit hotlines (19xxx) stay as they are. Anything else returns null.
create function private.clean_phone(raw text) returns text
language plpgsql immutable set search_path = '' as $$
declare d text;
begin
  d := translate(coalesce(raw, ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');
  d := regexp_replace(d, '[^0-9]', '', 'g');
  if d ~ '^1[5-9][0-9]{3}$' then return d; end if;
  d := regexp_replace(d, '^(0020|20)(?=[0-9]{8,})', '0');
  d := regexp_replace(d, '^00', '0');
  if d ~ '^01[0125][0-9]{8}$' or d ~ '^0[2-9][0-9]{7,8}$' then
    return '+20' || substr(d, 2);
  end if;
  return null;
end $$;

create function private.log(p_admin public.members, p_action text, p_target uuid) returns void
language sql volatile set search_path = '' as $$
  insert into public.admin_log (group_id, member_id, action, target)
  values (p_admin.group_id, p_admin.id, p_action, p_target)
$$;

-- List a waiting person once enough neighbours have vouched for them.
create function private.refresh_listing(p_person uuid) returns void
language plpgsql set search_path = '' as $$
declare needed int; approved int; possible int; alive int;
begin
  select coalesce(max(j.min_neighbours), 1) into needed
  from public.person_jobs pj join public.jobs j on j.id = pj.job_id
  where pj.person_id = p_person;

  -- jobs that need two neighbours count real uses only
  select
    count(*) filter (where status = 'approved' and (needed = 1 or times_used > 0)),
    count(*) filter (where needed = 1 or times_used > 0),
    count(*)
  into approved, possible, alive
  from public.experiences
  where person_id = p_person and status in ('pending', 'approved');

  if alive = 0 then
    update public.people set status = 'removed' where id = p_person;
  elsif approved >= needed then
    update public.people set status = 'listed' where id = p_person and status = 'pending';
  elsif possible < needed then
    -- an edit waiting for review does not unlist anyone; losing a neighbour does
    update public.people set status = 'pending' where id = p_person and status = 'listed';
  end if;
end $$;

-- ---------------------------------------------------------------- row-level security

alter table public.groups enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.jobs enable row level security;
alter table public.people enable row level security;
alter table public.person_jobs enable row level security;
alter table public.experiences enable row level security;
alter table public.questions enable row level security;
alter table public.answers enable row level security;
alter table public.reports enable row level security;
alter table public.blocked_numbers enable row level security;
alter table public.admin_log enable row level security;

revoke all on all tables in schema public from anonymous, authenticated;
grant select on public.groups, public.members, public.invites, public.jobs, public.people,
  public.person_jobs, public.experiences, public.questions, public.answers, public.reports,
  public.blocked_numbers, public.admin_log to authenticated;

create policy "members read their group" on public.groups for select to authenticated
  using (id in (select private.my_groups()));

create policy "read own membership and approved neighbours" on public.members for select to authenticated
  using (
    user_id = (select private.my_user_id())
    or (group_id in (select private.my_groups()) and status <> 'pending')
    or group_id in (select private.my_admin_groups())
  );

create policy "admins read the invite" on public.invites for select to authenticated
  using (group_id in (select private.my_admin_groups()));

create policy "members read jobs" on public.jobs for select to authenticated
  using (exists (select private.my_groups()));

create policy "members read listed people" on public.people for select to authenticated
  using (
    (status = 'listed' and group_id in (select private.my_groups()))
    or (status = 'pending' and added_by in (select private.my_member_ids()))
    or group_id in (select private.my_admin_groups())
  );

create policy "jobs follow the person" on public.person_jobs for select to authenticated
  using (exists (select 1 from public.people p where p.id = person_id));

create policy "members read approved experiences" on public.experiences for select to authenticated
  using (
    member_id in (select private.my_member_ids())
    or (status = 'approved' and group_id in (select private.my_groups())
        and exists (select 1 from public.people p where p.id = person_id))
    or group_id in (select private.my_admin_groups())
  );

create policy "members read questions" on public.questions for select to authenticated
  using (group_id in (select private.my_groups()));

create policy "answers follow the question and the person" on public.answers for select to authenticated
  using (
    exists (select 1 from public.questions q where q.id = question_id)
    and exists (select 1 from public.people p where p.id = person_id)
  );

create policy "admins read reports" on public.reports for select to authenticated
  using (group_id in (select private.my_admin_groups()));

create policy "admins read blocked numbers" on public.blocked_numbers for select to authenticated
  using (group_id in (select private.my_admin_groups()));

create policy "admins read the log" on public.admin_log for select to authenticated
  using (group_id in (select private.my_admin_groups()));

-- ---------------------------------------------------------------- directory view

create view public.directory with (security_invoker = true) as
select
  p.id, p.group_id, p.name, p.phone, p.landmark, p.hours, p.comes_home, p.status, p.created_at,
  coalesce((select array_agg(pj.job_id order by pj.job_id) from public.person_jobs pj where pj.person_id = p.id), '{}') as job_ids,
  coalesce(e.neighbours, 0)::int as neighbours,
  coalesce(e.uses, 0)::int as uses,
  coalesce(e.again, 0)::int as again,
  coalesce(e.not_again, 0)::int as not_again,
  e.last_at
from public.people p
left join lateral (
  select
    count(*) filter (where x.times_used > 0) as neighbours,
    sum(x.times_used) as uses,
    count(*) filter (where x.would_call_again) as again,
    count(*) filter (where not x.would_call_again) as not_again,
    max(x.updated_at) filter (where x.times_used > 0) as last_at
  from public.experiences x
  where x.person_id = p.id and x.status = 'approved'
) e on true;

revoke all on public.directory from anonymous, authenticated;
grant select on public.directory to authenticated;

-- ---------------------------------------------------------------- joining

create function public.needs_setup() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select private.my_user_id()) is not null and not exists (select 1 from public.groups)
$$;

-- The first person to sign in on a fresh install opens the group and runs it.
create function public.create_first_group(p_group_name text, p_name text, p_building text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g uuid;
begin
  lock table public.groups in exclusive mode;
  if exists (select 1 from public.groups) then raise exception 'already_set_up'; end if;
  insert into public.groups (name) values (trim(p_group_name)) returning id into g;
  insert into public.members (group_id, user_id, name, building, role, status, is_owner)
  values (g, (select private.my_user_id()), trim(p_name), trim(p_building), 'admin', 'approved', true);
  insert into public.invites (group_id, code) values (g, private.new_code());
  return g;
end $$;

create function public.join_group(p_code text, p_name text, p_building text) returns text
language plpgsql security definer set search_path = '' as $$
declare g uuid; current_status text;
begin
  select group_id into g from public.invites where code = p_code;
  if g is null then raise exception 'bad_invite'; end if;
  insert into public.members (group_id, user_id, name, building)
  values (g, (select private.my_user_id()), trim(p_name), trim(p_building))
  on conflict (group_id, user_id) do nothing;
  select status into current_status from public.members
  where group_id = g and user_id = (select private.my_user_id());
  return current_status;
end $$;

-- Any admin can add admins. Only the owner can take the role away from someone else,
-- and the owner keeps it until they hand the group over, so a group always has an admin.
create function public.set_member(p_member uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.members; me public.members;
begin
  select * into t from public.members where id = p_member;
  if t.id is null then raise exception 'not_admin'; end if;
  perform private.require_admin(t.group_id);
  -- serialise role changes, then read both rows again
  perform 1 from public.groups where id = t.group_id for update;
  me := private.require_admin(t.group_id);
  select * into t from public.members where id = p_member;

  if p_action in ('remove', 'demote') then
    if t.is_owner then raise exception 'owner_stays'; end if;
    if t.role = 'admin' and t.id <> me.id and not me.is_owner then raise exception 'owner_only'; end if;
  end if;

  if p_action = 'approve' then
    update public.members set status = 'approved' where id = t.id and status <> 'approved';
  elsif p_action = 'remove' then
    update public.members set status = 'removed', role = 'member' where id = t.id;
  elsif p_action = 'promote' then
    if t.status <> 'approved' then raise exception 'not_member'; end if;
    update public.members set role = 'admin' where id = t.id;
  elsif p_action = 'demote' then
    update public.members set role = 'member' where id = t.id;
  elsif p_action = 'hand_over' then
    if not me.is_owner then raise exception 'owner_only'; end if;
    if t.role <> 'admin' or t.status <> 'approved' then raise exception 'not_member'; end if;
    update public.members set is_owner = false where id = me.id;
    update public.members set is_owner = true where id = t.id;
  else raise exception 'bad_action';
  end if;
  perform private.log(me, 'member_' || p_action, t.id);
end $$;

create function public.new_invite(p_group uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare me public.members; c text := private.new_code();
begin
  me := private.require_admin(p_group);
  update public.invites set code = c, created_at = now() where group_id = p_group;
  perform private.log(me, 'invite_replaced', null);
  return c;
end $$;

-- ---------------------------------------------------------------- recommending

create function private.save_experience(
  me public.members, p_person uuid, p_times int, p_again boolean, p_comment text, p_relative boolean
) returns void
language plpgsql set search_path = '' as $$
begin
  if p_times > 0 and p_again is null then raise exception 'again_missing'; end if;
  insert into public.experiences as x
    (group_id, person_id, member_id, times_used, would_call_again, comment, is_relative)
  values (me.group_id, p_person, me.id, p_times, case when p_times > 0 then p_again end,
          trim(coalesce(p_comment, '')), coalesce(p_relative, false))
  on conflict (person_id, member_id) do update set
    times_used = excluded.times_used, would_call_again = excluded.would_call_again,
    comment = excluded.comment, is_relative = excluded.is_relative,
    status = 'pending', updated_at = now();
  perform private.refresh_listing(p_person);
end $$;

create function public.recommend(
  p_group uuid, p_name text, p_phone text, p_jobs text[], p_landmark text, p_hours text,
  p_comes_home boolean, p_times int, p_again boolean, p_comment text, p_relative boolean,
  p_agreed boolean, p_question uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.members; clean text; person public.people; existed boolean := false;
begin
  me := private.require_member(p_group);
  clean := private.clean_phone(p_phone);
  if clean is null then raise exception 'bad_phone'; end if;
  if p_agreed is not true then raise exception 'not_agreed'; end if;
  if coalesce(array_length(p_jobs, 1), 0) not between 1 and 4 then raise exception 'job_missing'; end if;
  if exists (select 1 from public.blocked_numbers where group_id = p_group and phone = clean) then
    raise exception 'blocked_number';
  end if;

  insert into public.people (group_id, added_by, name, phone, landmark, hours, comes_home)
  values (p_group, me.id, trim(p_name), clean, trim(coalesce(p_landmark, '')), trim(coalesce(p_hours, '')), coalesce(p_comes_home, false))
  on conflict (group_id, phone) do nothing
  returning * into person;

  if person.id is null then
    select * into person from public.people where group_id = p_group and phone = clean for update;
    existed := person.status <> 'removed';
    if not existed then
      update public.people set status = 'pending', added_by = me.id, name = trim(p_name),
        landmark = trim(coalesce(p_landmark, '')), hours = trim(coalesce(p_hours, '')),
        comes_home = coalesce(p_comes_home, false)
      where id = person.id;
      delete from public.person_jobs where person_id = person.id;
    end if;
  end if;

  if not existed then
    insert into public.person_jobs (person_id, job_id)
    select person.id, j from unnest(p_jobs) as j on conflict do nothing;
  end if;

  perform private.save_experience(me, person.id, p_times, p_again, p_comment, p_relative);

  if p_question is not null then
    insert into public.answers (question_id, person_id, member_id)
    select q.id, person.id, me.id from public.questions q
    where q.id = p_question and q.group_id = p_group
    on conflict do nothing;
  end if;
  return jsonb_build_object('id', person.id, 'existed', existed);
end $$;

create function public.add_experience(
  p_person uuid, p_times int, p_again boolean, p_comment text, p_relative boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare g uuid; s text; me public.members;
begin
  select group_id, status into g, s from public.people where id = p_person;
  if g is null then raise exception 'not_member'; end if;
  me := private.require_member(g);
  if s <> 'listed' then raise exception 'not_listed'; end if;
  perform private.save_experience(me, p_person, p_times, p_again, p_comment, p_relative);
end $$;

create function public.delete_my_experience(p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare g uuid; me public.members;
begin
  select group_id into g from public.people where id = p_person;
  if g is null then raise exception 'not_member'; end if;
  me := private.require_member(g);
  delete from public.experiences where person_id = p_person and member_id = me.id;
  perform private.refresh_listing(p_person);
end $$;

-- An admin cannot approve their own recommendation while another admin exists.
create function public.review_experience(p_experience uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.experiences; me public.members;
begin
  select * into x from public.experiences where id = p_experience for update;
  if x.id is null then raise exception 'not_admin'; end if;
  me := private.require_admin(x.group_id);
  if p_approve and x.member_id = me.id and exists (
    select 1 from public.members
    where group_id = x.group_id and role = 'admin' and status = 'approved' and id <> me.id
  ) then raise exception 'own_recommendation'; end if;
  update public.experiences set status = case when p_approve then 'approved' else 'rejected' end where id = x.id;
  perform private.refresh_listing(x.person_id);
  perform private.log(me, case when p_approve then 'experience_approve' else 'experience_reject' end, x.id);
end $$;

create function public.update_person(
  p_person uuid, p_name text, p_phone text, p_landmark text, p_hours text, p_comes_home boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare g uuid; me public.members; clean text;
begin
  select group_id into g from public.people where id = p_person;
  if g is null then raise exception 'not_admin'; end if;
  me := private.require_admin(g);
  clean := private.clean_phone(p_phone);
  if clean is null then raise exception 'bad_phone'; end if;
  if exists (select 1 from public.blocked_numbers where group_id = g and phone = clean) then
    raise exception 'blocked_number';
  end if;
  if exists (select 1 from public.people where group_id = g and phone = clean and id <> p_person) then
    raise exception 'phone_taken';
  end if;
  update public.people set name = trim(p_name), phone = clean, landmark = trim(coalesce(p_landmark, '')),
    hours = trim(coalesce(p_hours, '')), comes_home = coalesce(p_comes_home, false)
  where id = p_person;
  perform private.log(me, 'person_update', p_person);
end $$;

-- ---------------------------------------------------------------- reports

-- Two neighbours reporting the same person hides the entry until an admin looks.
create function public.report_person(p_person uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.people; me public.members;
begin
  select * into p from public.people where id = p_person for update;
  if p.id is null then raise exception 'not_member'; end if;
  me := private.require_member(p.group_id);
  if p.status <> 'listed' then raise exception 'not_listed'; end if;
  insert into public.reports (group_id, person_id, member_id, reason)
  values (p.group_id, p.id, me.id, trim(p_reason))
  on conflict (person_id, member_id) where not resolved do update set reason = excluded.reason;
  if (select count(*) from public.reports where person_id = p.id and not resolved) >= 2 then
    update public.people set status = 'hidden' where id = p.id;
  end if;
end $$;

create function public.settle_person(p_person uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.people; me public.members;
begin
  select * into p from public.people where id = p_person for update;
  if p.id is null then raise exception 'not_admin'; end if;
  me := private.require_admin(p.group_id);
  if p_action = 'keep' then
    update public.people set status = 'listed' where id = p.id and status = 'hidden';
    update public.reports set resolved = true where person_id = p.id and not resolved;
  elsif p_action = 'block' then
    -- the person asked not to be listed: forget them, remember only the number
    insert into public.blocked_numbers (group_id, phone) values (p.group_id, p.phone) on conflict do nothing;
    delete from public.people where id = p.id;
  elsif p_action = 'remove' then
    delete from public.people where id = p.id;
  else raise exception 'bad_action';
  end if;
  perform private.log(me, 'person_' || p_action, p.id);
end $$;

-- ---------------------------------------------------------------- questions

create function public.ask(p_group uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me public.members; q uuid;
begin
  me := private.require_member(p_group);
  if (select count(*) from public.questions where member_id = me.id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'too_many_questions';
  end if;
  insert into public.questions (group_id, member_id, body) values (p_group, me.id, trim(p_body)) returning id into q;
  return q;
end $$;

create function public.answer(p_question uuid, p_person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare g uuid; me public.members;
begin
  select group_id into g from public.questions where id = p_question;
  if g is null then raise exception 'not_member'; end if;
  me := private.require_member(g);
  if not exists (select 1 from public.people where id = p_person and group_id = g and status = 'listed') then
    raise exception 'not_listed';
  end if;
  insert into public.answers (question_id, person_id, member_id) values (p_question, p_person, me.id)
  on conflict do nothing;
end $$;

-- The asker marks their question solved; the asker or an admin can delete it.
create function public.settle_question(p_question uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare q public.questions; me public.members;
begin
  select * into q from public.questions where id = p_question;
  if q.id is null then raise exception 'not_member'; end if;
  me := private.require_member(q.group_id);
  if q.member_id <> me.id and me.role <> 'admin' then raise exception 'not_admin'; end if;
  if p_action = 'close' then update public.questions set closed = true where id = q.id;
  elsif p_action = 'reopen' then update public.questions set closed = false where id = q.id;
  elsif p_action = 'delete' then delete from public.questions where id = q.id;
  else raise exception 'bad_action';
  end if;
end $$;

-- ---------------------------------------------------------------- function access

revoke execute on all functions in schema public from public, anonymous, authenticated;
revoke execute on all functions in schema private from public, anonymous;
revoke execute on all functions in schema private from authenticated;
grant execute on function private.my_user_id(), private.my_groups(), private.my_admin_groups(), private.my_member_ids() to authenticated;
grant execute on function
  public.needs_setup(), public.create_first_group(text, text, text), public.join_group(text, text, text),
  public.set_member(uuid, text), public.new_invite(uuid),
  public.recommend(uuid, text, text, text[], text, text, boolean, int, boolean, text, boolean, boolean, uuid),
  public.add_experience(uuid, int, boolean, text, boolean), public.delete_my_experience(uuid),
  public.review_experience(uuid, boolean), public.update_person(uuid, text, text, text, text, boolean),
  public.report_person(uuid, text), public.settle_person(uuid, text),
  public.ask(uuid, text), public.answer(uuid, uuid), public.settle_question(uuid, text)
to authenticated;

-- ---------------------------------------------------------------- jobs

insert into public.jobs (id, name, words, min_neighbours, sensitive, sort) values
  ('plumber', 'سبّاك', '{سباك,سباكة,مواسير,حنفية,تسريب,صرف}', 1, false, 10),
  ('electrician', 'كهربائي', '{كهربائي,كهرباء,كهربا,نور,لوحة}', 1, false, 20),
  ('cars', 'عربيات', '{عربيات,عربية,سيارات,ميكانيكي,فايبر,اكصدام,سمكري,دوكو,كاوتش,بطارية}', 1, false, 30),
  ('lawyer', 'محامي', '{محامي,محامية,عقد,عقود,قضية,شهر عقاري}', 1, true, 40),
  ('doctor', 'دكتور', '{دكتور,دكتورة,طبيب,عيادة,اسنان,اطفال,جلدية,باطنة}', 1, true, 50),
  ('carpenter', 'نجّار', '{نجار,خشب,مطبخ,باب,دولاب}', 1, false, 60),
  ('ac', 'تكييف', '{تكييف,تكييفات,فريون,تبريد}', 1, false, 70),
  ('appliances', 'أجهزة منزلية', '{اجهزة,غسالة,تلاجة,بوتاجاز,سخان,ديب فريزر}', 1, false, 80),
  ('painter', 'نقّاش', '{نقاش,دهان,دهانات,بويه,حيطان}', 1, false, 90),
  ('tiles', 'محارة وسيراميك', '{محارة,سيراميك,بلاط,رخام,مبلط,تشطيب}', 1, false, 100),
  ('metal', 'حدّاد وألوميتال', '{حداد,حديد,الوميتال,شباك,شبابيك}', 1, false, 110),
  ('satellite', 'دش وإنترنت', '{دش,رسيفر,انترنت,راوتر,كاميرات}', 1, false, 120),
  ('moving', 'نقل عفش', '{نقل,عفش,ونش,اثاث}', 1, false, 130),
  ('cleaning', 'تنظيف', '{تنظيف,نظافة,سجاد,شغالة}', 2, false, 140),
  ('nanny', 'جليسة أطفال', '{جليسة,ناني,حضانة,اطفال}', 2, false, 150),
  ('tutor', 'مدرّس', '{مدرس,مدرسة,دروس,درس,مستر}', 2, false, 160),
  ('nurse', 'تمريض', '{تمريض,ممرض,ممرضة,حقن}', 2, true, 170),
  ('vet', 'بيطري', '{بيطري,قطط,كلاب}', 1, false, 180),
  ('garden', 'جنايني', '{جنايني,جنينة,زرع,شجر}', 1, false, 190),
  ('other', 'حاجة تانية', '{}', 1, false, 999);
