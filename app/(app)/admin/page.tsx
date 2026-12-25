import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { InviteLink } from "@/components/invite-link";
import { jobNames } from "@/components/person-row";
import { TapButton } from "@/components/ui";
import { newInvite, reviewExperience, setMember, settlePerson } from "@/lib/actions";
import { ago, times } from "@/lib/arabic";
import { showPhone } from "@/lib/phone";
import { getGroupName, getJobs, requireAdmin } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import type { Member } from "@/lib/types";

export const metadata: Metadata = { title: "شغل الأدمن" };

type Review = {
  id: string; member_id: string; times_used: number; would_call_again: boolean | null; comment: string; is_relative: boolean; updated_at: string;
  members: { name: string } | null;
  people: { id: string; name: string; phone: string; landmark: string; status: string; person_jobs: { job_id: string }[] };
};
type Report = { person_id: string; reason: string; members: { name: string } | null; people: { name: string; status: string } };

export default async function Admin() {
  const me = await requireAdmin();
  const supabase = await createClient();
  const [members, reviews, reports, half, invite, group, jobs, head] = await Promise.all([
    supabase.from("members").select("*").order("created_at"),
    supabase
      .from("experiences")
      .select("id, member_id, times_used, would_call_again, comment, is_relative, updated_at, members(name), people(id, name, phone, landmark, status, person_jobs(job_id))")
      .eq("status", "pending")
      .order("updated_at"),
    supabase.from("reports").select("person_id, reason, members(name), people(name, status)").eq("resolved", false).order("created_at"),
    supabase.from("directory").select("id, name, job_ids, neighbours").eq("status", "pending").gt("neighbours", 0),
    supabase.from("invites").select("code").maybeSingle(),
    getGroupName(),
    getJobs(),
    headers(),
  ]);
  for (const r of [members, reviews, reports, half, invite]) if (r.error) throw r.error;

  const everyone = members.data as Member[];
  const joining = everyone.filter((m) => m.status === "pending");
  const approved = everyone.filter((m) => m.status === "approved");
  const removed = everyone.filter((m) => m.status === "removed");
  const team = approved.filter((m) => m.role === "admin");
  const neighbours = approved.filter((m) => m.role !== "admin");
  const admins = team.length;
  const waiting = reviews.data as unknown as Review[];
  const byPerson = Map.groupBy(reports.data as unknown as Report[], (r) => r.person_id);
  const link = `${head.get("x-forwarded-proto") ?? "http"}://${head.get("x-forwarded-host") ?? head.get("host")}/join/${invite.data?.code}`;
  const nothing = joining.length + waiting.length + byPerson.size === 0;

  return (
    <main className="page with-tabs">
      <Link className="back" href="/me"><Icon name="back" />أنا</Link>
      <h1 className="title">شغل الأدمن</h1>
      {nothing && <p>مفيش حاجة مستنياك.</p>}

      {joining.length > 0 && (
        <section className="stack">
          <h2 className="section">عايزين يدخلوا</h2>
          {joining.map((m) => (
            <div key={m.id} className="panel stack">
              <p className="break"><strong>{m.name}</strong>{m.building && `، ${m.building}`}</p>
              <div className="pair">
                <TapButton action={setMember.bind(null, m.id, "approve")} className="button small wide">أعرفه، دخّله</TapButton>
                <TapButton action={setMember.bind(null, m.id, "remove")} className="button small white wide">ارفض</TapButton>
              </div>
            </div>
          ))}
        </section>
      )}

      {waiting.length > 0 && (
        <section className="stack">
          <h2 className="section">ترشيحات محتاجة موافقة</h2>
          <p className="quiet">وافق على وصف الشغل، حتى لو التجربة وحشة. ارفض الشتيمة والاتهامات والعناوين وأسماء الأولاد.</p>
          {waiting.map((x) => {
            const own = x.member_id === me.id && admins > 1;
            return (
              <div key={x.id} className="panel stack">
                <div className="break">
                  <Link href={`/p/${x.people.id}`}><strong>{x.people.name}</strong></Link>
                  <p className="quiet">{jobNames({ job_ids: x.people.person_jobs.map((j) => j.job_id) }, jobs)}{x.people.status === "listed" && "، موجود في الدليل"}</p>
                  <p className="quiet"><span dir="ltr">{showPhone(x.people.phone)}</span>{x.people.landmark && `، ${x.people.landmark}`}</p>
                </div>
                {x.comment && <p className="break">{x.comment}</p>}
                <p className="quiet">
                  {[x.members?.name, x.times_used === 0 ? "يعرفه بس، ماجرّبوش" : `جرّبه ${times(x.times_used)}`, x.would_call_again !== null && (x.would_call_again ? "هيكلّمه تاني" : "مش هيكلّمه تاني"), x.is_relative && "قريبه أو شغله", ago(x.updated_at)].filter(Boolean).join("، ")}
                </p>
                {own ? (
                  <p className="notice">ده ترشيحك. أدمن تاني لازم يوافق عليه.</p>
                ) : (
                  <div className="pair">
                    <TapButton action={reviewExperience.bind(null, x.id, true)} className="button small wide">وافق</TapButton>
                    <TapButton action={reviewExperience.bind(null, x.id, false)} className="button small white wide">ارفض</TapButton>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {byPerson.size > 0 && (
        <section className="stack">
          <h2 className="section">بلاغات</h2>
          {[...byPerson].map(([id, list]) => (
            <div key={id} className="panel stack">
              <p><Link href={`/p/${id}`}><strong>{list[0].people.name}</strong></Link>{list[0].people.status === "hidden" && "، مخفي دلوقتي"}</p>
              {list.map((r, i) => <p key={i} className="break">{r.reason} <span className="quiet">({r.members?.name})</span></p>)}
              <div className="pair">
                <TapButton action={settlePerson.bind(null, id, "keep")} className="button small wide">راجعته، سيبه</TapButton>
                <Link className="button small white" href={`/p/${id}`}>عدّله أو امسحه</Link>
              </div>
            </div>
          ))}
        </section>
      )}

      {half.data!.length > 0 && (
        <section className="stack tight">
          <h2 className="section">محتاجين جار تاني يكون جرّبهم</h2>
          <ul className="list">{half.data!.map((p) => <li key={p.id}><Link className="person-row" href={`/p/${p.id}`}><strong>{p.name}</strong><span className="quiet">{jobNames(p, jobs)}</span></Link></li>)}</ul>
        </section>
      )}

      <section className="stack">
        <h2 className="section">ادعي جيرانك</h2>
        <InviteLink link={link} group={group} />
        <TapButton action={newInvite} className="link plain" confirm="اللينك الحالي هيقف، ولازم تبعت الجديد.">غيّر اللينك</TapButton>
      </section>

      <section className="stack">
        <h2 className="section">الأدمنز</h2>
        <ul className="list">
          {team.map((m) => {
            const mine = m.id === me.id;
            const canChange = !m.is_owner && (me.is_owner || mine);
            const label = [m.is_owner ? "صاحب المجموعة" : "أدمن", mine && "إنت"].filter(Boolean).join("، ");
            const line = <><span><strong>{m.name}</strong><span className="quiet">{m.building}</span></span><span className="quiet">{label}</span></>;
            return (
              <li key={m.id}>
                {canChange ? (
                  <details>
                    <summary className="person-row">{line}</summary>
                    <div className="stack tight">
                      <TapButton action={setMember.bind(null, m.id, "demote")} className="link" confirm={mine ? "هتبقى جار عادي، ومش هتشوف شغل الأدمن." : "هيفضل في المجموعة، بس مش هيوافق على حاجة."}>{mine ? "سيب الأدمن" : "شيله من الأدمن"}</TapButton>
                      {me.is_owner && <TapButton action={setMember.bind(null, m.id, "hand_over")} className="link danger" confirm={`${m.name} هيبقى صاحب المجموعة، وهيقدر يشيلك من الأدمن. إنت هتفضل أدمن.`}>سلّمه المجموعة</TapButton>}
                    </div>
                  </details>
                ) : <div className="person-row">{line}</div>}
              </li>
            );
          })}
        </ul>
        {neighbours.length > 0 ? (
          <details className="panel">
            <summary className="link"><Icon name="plus" />ضيف أدمن</summary>
            <p className="quiet">الأدمن بيدخّل الجيران ويوافق على الترشيحات ويضيف أدمنز زيه.</p>
            <ul className="list">
              {neighbours.map((m) => (
                <li key={m.id} className="person-row"><span><strong>{m.name}</strong><span className="quiet">{m.building}</span></span><TapButton action={setMember.bind(null, m.id, "promote")} className="button small">خلّيه أدمن</TapButton></li>
              ))}
            </ul>
          </details>
        ) : admins < 2 && <p className="quiet">علشان تضيف أدمن، ابعتله لينك الدعوة ودخّله الأول.</p>}
      </section>

      <section className="stack tight">
        <h2 className="section">الجيران</h2>
        {neighbours.length === 0 && <p className="quiet">لسه محدّش دخل غير الأدمنز.</p>}
        <ul className="list">
          {neighbours.map((m) => (
            <li key={m.id}>
              <details>
                <summary className="person-row"><span><strong>{m.name}</strong><span className="quiet">{m.building}</span></span></summary>
                <TapButton action={setMember.bind(null, m.id, "remove")} className="link danger" confirm="مش هيقدر يشوف الدليل تاني. كلامه هيفضل باسم «جار سابق».">شيله من المجموعة</TapButton>
              </details>
            </li>
          ))}
        </ul>
        {removed.length > 0 && (
          <details>
            <summary className="link plain">مرفوضين أو خرجوا</summary>
            <ul className="list">
              {removed.map((m) => (
                <li key={m.id} className="person-row"><strong>{m.name}</strong><TapButton action={setMember.bind(null, m.id, "approve")} className="link">رجّعه</TapButton></li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </main>
  );
}
