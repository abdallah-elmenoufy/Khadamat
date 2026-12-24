import { fold } from "./arabic";
import type { Job, Person } from "./types";

const FILLER = new Set(
  "حد يعرف عايز عاوز عايزين محتاج محتاجين بتاع بتاعه في من على عن يا جماعه لو سمحتم كويس شاطر ممتاز رقم اي او مع عند ييجي النهارده بكره صباح مساء الخير الفل السلام عليكم"
    .split(" ")
    .map(fold),
);

/** Drop "ال" and joined prefixes such as "بال" and "لل" so الكهربائي matches كهربائي. */
function stem(word: string): string {
  const bare = word.replace(/^(?:وال|بال|فال|كال|لل|ال)(?=.{3})/, "");
  return bare;
}

export function terms(query: string): string[] {
  return fold(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 1 && !FILLER.has(w))
    .map(stem);
}

const wordsOf = (text: string) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(stem);

const hit = (term: string, words: string[]) => words.some((w) => w.startsWith(term));

export function jobMatches(job: Job, query: string): boolean {
  const t = terms(query);
  const words = [job.name, ...job.words].flatMap(wordsOf);
  return t.length > 0 && t.some((term) => hit(term, words));
}

function wordsForPerson(person: Person, jobs: Job[]) {
  const mine = jobs.filter((j) => person.job_ids.includes(j.id));
  return {
    job: mine.flatMap((j) => [j.name, ...j.words]).flatMap(wordsOf),
    own: wordsOf(`${person.name} ${person.landmark}`),
  };
}

/** Best-trusted first: more neighbours who would call again, fewer who would not. */
export const byTrust = (a: Person, b: Person) =>
  b.again - b.not_again - (a.again - a.not_again) || b.uses - a.uses || a.name.localeCompare(b.name, "ar");

/** Every meaningful word typed must match the person's job, name or place. */
export function searchPeople(people: Person[], jobs: Job[], query: string): Person[] {
  const t = terms(query);
  if (t.length === 0) return [];
  return people
    .filter((p) => {
      const w = wordsForPerson(p, jobs);
      return t.every((term) => hit(term, w.job) || hit(term, w.own));
    })
    .sort(byTrust);
}

/** People who may already answer a question: looser, but the job itself must match. */
export function suggestFor(people: Person[], jobs: Job[], question: string): Person[] {
  const t = terms(question).filter((w) => w.length > 2);
  return people.filter((p) => t.some((term) => hit(term, wordsForPerson(p, jobs).job))).sort(byTrust);
}
