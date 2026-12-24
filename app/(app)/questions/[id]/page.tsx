import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Glasses } from "@/components/glasses";
import { Glass, Icon } from "@/components/icons";
import { jobNames } from "@/components/person-row";
import { ActionForm, Submit, TapButton } from "@/components/ui";
import { answerQuestion, settleQuestion } from "@/lib/actions";
import { ago, trustLine } from "@/lib/arabic";
import { byTrust, suggestFor } from "@/lib/search";
import { getJobs, getPeople, requireMember } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "سؤال" };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function Question({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMember();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: q }, jobs, people, head] = await Promise.all([
    supabase.from("questions").select("id, body, closed, created_at, member_id, members(name, status), answers(person_id)").eq("id", id).maybeSingle(),
    getJobs(),
    getPeople(),
    headers(),
  ]);
  if (!q) notFound();
  const author = q.members as unknown as { name: string; status: string } | null;
  const answered = new Set(q.answers.map((a) => a.person_id));
  const answers = people.filter((p) => answered.has(p.id)).sort(byTrust);
  const likely = suggestFor(people, jobs, q.body).filter((p) => !answered.has(p.id));
  const rest = people.filter((p) => !answered.has(p.id) && !likely.includes(p));
  const mine = q.member_id === me.id;

  const host = head.get("x-forwarded-host") ?? head.get("host");
  const link = `${head.get("x-forwarded-proto") ?? "http"}://${host}/questions/${q.id}`;
  const share = `https://wa.me/?text=${encodeURIComponent(`${q.body}\nلو تعرف حد جرّبته، رشّحه هنا:\n${link}`)}`;

  return (
    <main className="page with-tabs">
      <Link className="back" href="/questions"><Icon name="back" />الأسئلة</Link>
      <div className="stack tight">
        <h1 className="title break" style={{ fontSize: "2rem" }}>{q.body}</h1>
        <p className="quiet">{author?.status === "approved" ? author.name : "جار سابق"} سأل {ago(q.created_at)}{q.closed && "، والموضوع اتحل"}</p>
      </div>

      {answers.map((p) => (
        <Link key={p.id} href={`/p/${p.id}`} className="question">
          <h2>{p.name}</h2>
          <span className="quiet">{[jobNames(p, jobs), p.landmark].filter(Boolean).join("، ")}</span>
          <Glasses person={p} />
          <span>{trustLine(p)}</span>
        </Link>
      ))}
      {answers.length === 0 && <p className="glasses"><Glass full={false} /><span>لسه محدّش رد. الترشيح الجديد بيظهر بعد موافقة الأدمن.</span></p>}

      {!q.closed && (
        <>
          <Link className="button" href={`/recommend?question=${q.id}`}>أعرف حد</Link>
          <a className="button dark" href={share} target="_blank" rel="noreferrer"><Icon name="chat" />ابعت السؤال على الواتساب</a>
          {likely.length + rest.length > 0 && (
            <details>
              <summary className="link">هو موجود في الدليل</summary>
              <ActionForm action={answerQuestion.bind(null, q.id)} submit={<Submit className="button blue wide">رد بيه</Submit>}>
                <label className="field">
                  اختاره
                  <select name="person" required defaultValue={likely[0]?.id ?? ""}>
                    <option value="" disabled>اختار اسم</option>
                    {[...likely, ...rest].map((p) => <option key={p.id} value={p.id}>{p.name}، {jobNames(p, jobs)}</option>)}
                  </select>
                </label>
              </ActionForm>
            </details>
          )}
        </>
      )}
      {(mine || me.role === "admin") && (
        <div className="row">
          <TapButton action={settleQuestion.bind(null, q.id, q.closed ? "reopen" : "close")} className="link">{q.closed ? "افتح السؤال تاني" : "اتحل خلاص"}</TapButton>
          <TapButton action={settleQuestion.bind(null, q.id, "delete")} className="link danger" confirm="السؤال هيتمسح. الناس اللي اترشّحت هتفضل في الدليل.">امسح السؤال</TapButton>
        </div>
      )}
    </main>
  );
}
