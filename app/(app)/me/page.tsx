import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/app/login/actions";
import { getGroupName, requireMember } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "أنا" };

const STATUS = { pending: "مستني الأدمن", approved: "ظاهر للجيران", rejected: "الأدمن ماوافقش" } as Record<string, string>;

export default async function Me() {
  const me = await requireMember();
  const supabase = await createClient();
  const [{ data: mine }, group] = await Promise.all([
    supabase.from("experiences").select("id, status, people(id, name, status)").eq("member_id", me.id).order("updated_at", { ascending: false }),
    getGroupName(),
  ]);

  return (
    <main className="page with-tabs">
      <div>
        <h1 className="title break">{me.name}</h1>
        <p className="quiet">{[me.building, group, me.role === "admin" && "أدمن"].filter(Boolean).join("، ")}</p>
      </div>
      {me.role === "admin" && <Link className="button" href="/admin">شغل الأدمن</Link>}
      <section className="stack tight">
        <h2 className="section">ترشيحاتي</h2>
        {!mine?.length && <p>لسه مارشّحتش حد. كل اسم تضيفه بيوفّر على جار مشوار.</p>}
        <ul className="list">
          {mine?.map((x) => {
            const person = x.people as unknown as { id: string; name: string; status: string } | null;
            // a rejected or hidden person is no longer readable by the neighbour who added them
            const waiting = x.status === "approved" && person?.status === "pending";
            const label = waiting ? "مستني جار تاني" : STATUS[x.status];
            return (
              <li key={x.id}>
                {person ? (
                  <Link className="person-row" href={`/p/${person.id}`}><strong>{person.name}</strong><span className="quiet">{label}</span></Link>
                ) : (
                  <span className="person-row"><strong>اسم مش ظاهر دلوقتي</strong><span className="quiet">{label}</span></span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <div className="row">
        <Link className="link" href="/new-passphrase">جملة سر جديدة</Link>
        <form action={signOut}><button className="link plain">اخرج</button></form>
      </div>
    </main>
  );
}
