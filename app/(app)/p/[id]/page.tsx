import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExperienceFields } from "@/components/experience-fields";
import { Icon, Pane } from "@/components/icons";
import { jobNames } from "@/components/person-row";
import { ActionForm, Submit, TapButton } from "@/components/ui";
import { addExperience, deleteMyExperience, reportPerson, settlePerson, updatePerson } from "@/lib/actions";
import { ago, blockNumber, isOld, trustLine } from "@/lib/arabic";
import { isMobile, showPhone, whatsappLink } from "@/lib/phone";
import { getJobs, requireMember } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import type { Person } from "@/lib/types";

export const metadata: Metadata = { title: "ترشيح" };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMember();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const [{ data }, { data: rows }, jobs] = await Promise.all([
    supabase.from("directory").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("experiences")
      .select("id, member_id, times_used, would_call_again, comment, is_relative, status, updated_at, members(name, building, status)")
      .eq("person_id", id)
      .order("updated_at", { ascending: false }),
    getJobs(),
  ]);
  if (!data) notFound();
  const person = data as Person;
  const mine = rows?.find((r) => r.member_id === me.id);
  const shown = rows?.filter((r) => r.status === "approved") ?? [];
  const sensitive = jobs.some((j) => j.sensitive && person.job_ids.includes(j.id));

  return (
    <main className="page with-tabs">
      <header className="wall top">
        <Link className="back" href="/"><Icon name="back" />الدليل</Link>
        <div>
          <h1>{person.name}</h1>
          <p>{jobNames(person, jobs)}</p>
        </div>
        <div className={isMobile(person.phone) ? "pair" : "stack"}>
          <a className="button" href={`tel:${person.phone}`}><Icon name="phone" />اتصل</a>
          {isMobile(person.phone) && <a className="button light" href={whatsappLink(person.phone)} target="_blank" rel="noreferrer"><Icon name="chat" />واتساب</a>}
        </div>
      </header>
      {person.status !== "listed" && <p className="notice">{person.status === "hidden" ? "مخفي عن الجيران لحد ما الأدمن يراجع البلاغات." : "لسه مش ظاهر للجيران."}</p>}
      <p style={{ fontSize: "1.2rem", fontWeight: 800 }}>{trustLine(person)}</p>
      {isOld(person.last_at) && <p className="notice">آخر حد جرّبه {ago(person.last_at!)}. اتأكد من الرقم والسعر.</p>}

      <div className="stack">
        <p className="fact"><Icon name="phone" /><span dir="ltr">{showPhone(person.phone)}</span></p>
        {person.landmark && <p className="fact"><Icon name="pin" /><span>{person.landmark}</span></p>}
        {person.comes_home && <p className="fact"><Icon name="home" /><span>بييجي لحد البيت</span></p>}
        {person.hours && <p className="fact"><Icon name="clock" /><span>{person.hours}</span></p>}
      </div>

      <section className="stack">
        <h2 className="section">الجيران قالوا إيه</h2>
        {shown.length === 0 && <p>لسه مفيش كلام من الجيران.</p>}
        {shown.map((r) => {
          const author = r.members as unknown as { name: string; building: string; status: string } | null;
          const known = author?.status === "approved" ? author : null;
          const block = blockNumber(known?.building);
          return (
            <div key={r.id} className="panel said">
              <Pane lit={r.times_used > 0} wide>{block ? <>عمارة<strong>{block}</strong></> : <Icon name="home" />}</Pane>
              <div>
              <p className="break">{r.comment || (r.times_used === 0 ? "أعرفه، بس ماجرّبتوش بنفسي." : r.would_call_again ? "هكلّمه تاني." : "مش هكلّمه تاني.")}</p>
              {r.comment && r.would_call_again === false && <p className="danger">مش هيكلّمه تاني</p>}
              <p className="quiet">
                {[known?.name ?? "جار سابق", !block && known?.building, ago(r.updated_at), r.is_relative && "قريبه أو شغله"].filter(Boolean).join("، ")}
              </p>
              </div>
            </div>
          );
        })}
      </section>

      {mine?.status === "pending" && <p className="notice">تجربتك وصلت، ومستنية موافقة الأدمن.</p>}
      {mine?.status === "rejected" && <p className="notice">الأدمن ماوافقش على كلامك هنا. تقدر تعدّله وتبعته تاني.</p>}
      {person.status === "listed" && (
        <details>
          <summary className="button white wide">{mine ? "عدّل تجربتك" : "أنا جرّبته كمان"}</summary>
          <div className="stack" style={{ paddingTop: "1rem" }}>
            <ActionForm action={addExperience.bind(null, id)} submit={<Submit>ابعت تجربتك</Submit>}>
              <ExperienceFields sensitive={sensitive} initial={mine && { times: mine.times_used, again: mine.would_call_again, comment: mine.comment, relative: mine.is_relative }} />
            </ActionForm>
          </div>
        </details>
      )}
      {mine && <TapButton action={deleteMyExperience.bind(null, id)} className="link danger" confirm="هنمسح كلامك عنه. لو مفيش حد غيرك رشّحه، هيختفي من الدليل.">امسح تجربتي</TapButton>}
      {person.status === "listed" && (
        <details>
          <summary className="link plain">فيه معلومة غلط؟</summary>
          <ActionForm action={reportPerson.bind(null, id)} submit={<Submit className="button dark wide">بلّغ الأدمن</Submit>}>
            <label className="field">إيه الغلط؟<input name="reason" required minLength={3} maxLength={300} placeholder="الرقم مقفول" /></label>
          </ActionForm>
        </details>
      )}

      {me.role === "admin" && (
        <details>
          <summary className="link plain">تعديل الأدمن</summary>
          <div className="stack">
            <ActionForm action={updatePerson.bind(null, id)} submit={<Submit className="button dark wide">احفظ التعديل</Submit>}>
              <label className="field">الاسم<input name="name" defaultValue={person.name} required minLength={2} maxLength={80} /></label>
              <label className="field">الرقم<input name="phone" type="tel" className="ltr" defaultValue={showPhone(person.phone)} required maxLength={30} /></label>
              <label className="field">المكان بالعلامات<input name="landmark" defaultValue={person.landmark} maxLength={200} /></label>
              <label className="field">المواعيد<input name="hours" defaultValue={person.hours} maxLength={120} /></label>
              <label className="check"><input type="checkbox" name="comes_home" defaultChecked={person.comes_home} />بييجي لحد البيت</label>
            </ActionForm>
            <TapButton action={settlePerson.bind(null, id, "remove")} className="link danger" confirm="هيتمسح هو وكل كلام الجيران عنه. مفيش رجوع.">امسحه من الدليل</TapButton>
            <TapButton action={settlePerson.bind(null, id, "block")} className="link danger" confirm="هيتمسح نهائي، ومحدّش هيقدر يضيف رقمه تاني.">هو طلب إنه يتشال</TapButton>
          </div>
        </details>
      )}
    </main>
  );
}
