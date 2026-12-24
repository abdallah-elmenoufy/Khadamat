import { fold } from "./arabic";
import { findPhone } from "./phone";
import { jobMatches } from "./search";
import type { Job } from "./types";

const PLACE = /^(?:.*\s)?(?:قدام|امام|جنب|بجوار|ورا|خلف|فوق|تحت|شارع|ميدان|الحي|حي|مول|عماره|محور|ناصيه)(?:\s|$)/;

export type Pasted = { name: string; phone: string; landmark: string; jobs: string[] };

/** Read a forwarded WhatsApp message into the recommendation form. The person checks it after. */
export function readPaste(text: string, jobs: Job[]): Pasted {
  const found = findPhone(text);
  const lines = (found ? text.replace(found.raw, "\n") : text)
    .split(/\n/)
    // "[24/12/2026, 9:15 AM] Name: message" is what WhatsApp adds when several messages are copied
    .map((l) => l.replace(/^\s*\[[^\]]*\]\s*[^:]{1,40}:\s*/, "").replace(/^[\s:،,\-–.+]+|[\s:،,\-–.+]+$/g, ""))
    .filter((l) => /\p{L}/u.test(l));

  const places = lines.filter((l) => PLACE.test(fold(l)));
  const first = lines.find((l) => !places.includes(l)) ?? "";
  const name = first.split(/\s+[-–]\s+|[:،,]/)[0].trim().slice(0, 80);
  return {
    name,
    phone: found?.phone ?? "",
    landmark: places.join("، ").slice(0, 200),
    jobs: jobs.filter((j) => jobMatches(j, lines.filter((l) => !places.includes(l)).join(" "))).map((j) => j.id).slice(0, 4),
  };
}
