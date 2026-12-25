import type { Metadata } from "next";
import Link from "next/link";
import { AskBox } from "@/components/ask-box";
import { Pane } from "@/components/icons";
import { askQuestion } from "@/lib/actions";
import { ago, triedBy } from "@/lib/arabic";
import { byTrust } from "@/lib/search";
import { getJobs, getPeople, requireMember } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "الأسئلة" };

export default async function Questions({ searchParams }: { searchParams: Promise<{ ask?: string }> }) {
  await requireMember();
  const supabase = await createClient();
  const [{ ask }, jobs, people, { data, error }] = await Promise.all([
    searchParams,
    getJobs(),
    getPeople(),
    supabase
      .from("questions")
      .select("id, body, closed, created_at, members(name, status), answers(person_id)")
      .order("closed")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  if (error) throw error;

  return (
    <main className="page with-tabs">
      <AskBox action={askQuestion} people={people} jobs={jobs} initial={(ask ?? "").slice(0, 200)} />
      {data.length === 0 && <p>محدّش سأل لسه. لو مش لاقي حد في الدليل، اسأل هنا.</p>}
      {data.map((q) => {
        const author = q.members as unknown as { name: string; status: string } | null;
        const answers = q.answers.flatMap((a) => people.find((p) => p.id === a.person_id) ?? []).sort(byTrust);
        return (
          <article key={q.id} className="question">
            <Pane lit={answers.length > 0} />
            <div>
              <Link href={`/questions/${q.id}`}><h2>{q.body}</h2></Link>
              <span className="quiet">{author?.status === "approved" ? author.name : "جار سابق"}، {ago(q.created_at)}{q.closed && "، اتحل"}</span>
              {answers.slice(0, 2).map((p) => <p key={p.id}>{triedBy(p)}</p>)}
              {!q.closed && <Link className={answers.length ? "link" : "button small"} href={`/recommend?question=${q.id}`}>{answers.length ? "أعرف حد تاني" : "أعرف حد، نوّر الشباك"}</Link>}
            </div>
          </article>
        );
      })}
    </main>
  );
}
