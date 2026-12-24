import { Directory } from "@/components/directory";
import { getGroupName, getJobs, getPeople, requireMember } from "@/lib/session";

export default async function Home({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  await requireMember();
  const [{ job }, group, jobs, people] = await Promise.all([searchParams, getGroupName(), getJobs(), getPeople()]);
  return (
    <main className="page with-tabs">
      <header className="row">
        <span className="brand">خدمات</span>
        <span className="quiet">{group}</span>
      </header>
      <Directory key={job} people={people} jobs={jobs} jobId={job} />
    </main>
  );
}
