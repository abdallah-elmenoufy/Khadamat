import { neighbours } from "@/lib/arabic";
import type { Person } from "@/lib/types";
import { Glass } from "./icons";

/** One glass of tea per neighbour who tried this person, up to five. */
export function Glasses({ person }: { person: Person }) {
  const n = person.neighbours;
  return (
    <span className="glasses">
      {n === 0 ? <Glass full={false} /> : Array.from({ length: Math.min(n, 5) }, (_, i) => <Glass key={i} />)}
      <span>{n === 0 ? `${person.name}، لسه محدّش جرّبه` : `${neighbours(n)} ${n === 1 ? "جرّب" : "جرّبوا"} ${person.name}`}</span>
    </span>
  );
}
