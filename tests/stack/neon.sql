-- the parts of a Neon branch that db/schema.sql relies on
create role authenticator login password 'local' noinherit;
create role anonymous nologin;
create role authenticated nologin;
grant anonymous, authenticated to authenticator;

create schema auth;
create function auth.uid() returns uuid language sql stable as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;

create schema neon_auth;
create table neon_auth."user" (id uuid primary key default gen_random_uuid(), email text not null unique);
