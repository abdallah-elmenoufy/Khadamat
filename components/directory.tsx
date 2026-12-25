"use client";

import Link from "@/components/link";
import { useMemo, useState } from "react";
import { recommendations } from "@/lib/arabic";
import { byTrust, jobMatches, searchPeople } from "@/lib/search";
import type { Job, Person } from "@/lib/types";
import { Icon } from "./icons";
import { PersonRow } from "./person-row";

export function Directory({ people, jobs, jobId }: { people: Person[]; jobs: Job[]; jobId?: string }) {
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const job = jobs.find((j) => j.id === jobId);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of people) for (const id of p.job_ids) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  }, [people]);

  const typed = query.trim().length > 1;
  const results = typed ? searchPeople(people, jobs, query) : job ? people.filter((p) => p.job_ids.includes(job.id)).sort(byTrust) : null;
  const wantedJob = typed ? jobs.find((j) => jobMatches(j, query)) : job;

  // jobs with people first, then the most common ones, so the building always has lit windows at the top
  const windows = [...jobs].sort((a, b) => Number(counts.has(b.id)) - Number(counts.has(a.id)));
  const shown = showAll ? windows : windows.slice(0, 8);

  return (
    <>
      {job && !typed ? (
        <>
          <Link className="back" href="/"><Icon name="back" />كل المهن</Link>
          <h1 className="title">{job.name}</h1>
        </>
      ) : (
        <h1 className="title big">محتاج مين؟</h1>
      )}
      <label className="search">
        <Icon name="search" size={24} />
        <span className="visually-hidden">ابحث في الدليل</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="سبّاك، محامي، فايبر عربيات" enterKeyHint="search" autoComplete="off" />
      </label>

      {results ? (
        <section className="stack" aria-live="polite">
          {results.length > 0 ? (
            <ul className="list">{results.map((p) => <li key={p.id}><PersonRow person={p} jobs={jobs} /></li>)}</ul>
          ) : (
            <p>لسه محدّش رشّح حد في ده.</p>
          )}
          <div className="pair">
            <Link className="button" href={typed ? `/questions?ask=${encodeURIComponent(query.trim())}` : `/questions?ask=${encodeURIComponent(job?.name ?? "")}`}>اسأل الجيران</Link>
            <Link className="button white" href={wantedJob ? `/recommend?job=${wantedJob.id}` : "/recommend"}>أعرف حد</Link>
          </div>
        </section>
      ) : (
        <>
          <div className="building">
            <div className="wall">
              <ul className="windows">
                {shown.map((j) => (
                  <li key={j.id}>
                    <Link className={counts.has(j.id) ? "window lit" : "window"} href={`/?job=${j.id}`}>
                      <Icon name={j.id} size={32} />
                      <strong>{j.name}</strong>
                      <small>{counts.has(j.id) ? recommendations(counts.get(j.id)!) : "لسه مفيش"}</small>
                    </Link>
                  </li>
                ))}
                {windows.length > 8 && (
                  <li>
                    <button type="button" className="window" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
                      <Icon name={showAll ? "minus" : "plus"} size={32} />
                      <strong>{showAll ? "اعرض أقل" : "كل المهن"}</strong>
                    </button>
                  </li>
                )}
              </ul>
              <Link className="door" href="/questions"><Icon name="ask" size={24} />مش لاقي حد؟ اسأل الجيران</Link>
            </div>
          </div>
          <section className="stack tight">
            <h2 className="section">اترشّح قريب</h2>
            {people.length > 0 ? (
              <ul className="list">{people.slice(0, 5).map((p) => <li key={p.id}><PersonRow person={p} jobs={jobs} /></li>)}</ul>
            ) : (
              <div className="stack">
                <p>الدليل لسه فاضي. ابدأ بحد جرّبته بنفسك.</p>
                <Link className="button" href="/recommend">رشّح أول واحد</Link>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
