import type { Metadata } from "next";
import { RecommendForm } from "@/components/recommend-form";
import { recommend } from "@/lib/actions";
import { getJobs, requireMember } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "رشّح حد" };

type Props = { searchParams: Promise<{ job?: string; question?: string }> };

export default async function Recommend({ searchParams }: Props) {
  await requireMember();
  const [{ job, question }, jobs] = await Promise.all([searchParams, getJobs()]);
  const supabase = await createClient();
  const { data: q } = question
    ? await supabase.from("questions").select("id, body").eq("id", question).maybeSingle()
    : { data: null };
  return (
    <main className="page with-tabs">
      <h1 className="title">رشّح حد تثق فيه</h1>
      {q && <p className="break">ردّك على: {q.body}</p>}
      <RecommendForm jobs={jobs} job={job} action={recommend.bind(null, q?.id ?? null)} backTo={q ? `/questions/${q.id}` : "/"} />
    </main>
  );
}
