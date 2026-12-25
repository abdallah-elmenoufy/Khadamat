import Link from "@/components/link";
import { neighbours } from "@/lib/arabic";
import type { Job, Person } from "@/lib/types";

export const jobNames = (person: Pick<Person, "job_ids">, jobs: Job[]) =>
  jobs.filter((j) => person.job_ids.includes(j.id)).map((j) => j.name).join("، ");

export function PersonRow({ person, jobs }: { person: Person; jobs: Job[] }) {
  const where = person.landmark || (person.comes_home ? "بييجي البيت" : "");
  return (
    <Link href={`/p/${person.id}`} className="person-row">
      <span style={{ minWidth: 0 }}>
        <strong>{person.name}</strong>
        <span className="quiet">{[jobNames(person, jobs), where].filter(Boolean).join("، ")}</span>
      </span>
      <span className="tried">
        {person.neighbours === 0 ? "لسه محدّش جرّبه" : `${neighbours(person.neighbours)} ${person.neighbours === 1 ? "جرّبه" : "جرّبوه"}`}
      </span>
    </Link>
  );
}
