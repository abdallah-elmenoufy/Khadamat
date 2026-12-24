import { Tabs } from "@/components/ui";
import { getMembership } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

/** How many things wait for this admin. Row-level security returns nothing to anyone else. */
async function waitingForAdmin(): Promise<number> {
  const member = await getMembership();
  if (member?.role !== "admin" || member.status !== "approved") return 0;
  const supabase = await createClient();
  const head = { count: "exact", head: true } as const;
  const counts = await Promise.all([
    supabase.from("members").select("*", head).eq("status", "pending"),
    supabase.from("experiences").select("*", head).eq("status", "pending"),
    supabase.from("reports").select("*", head).eq("resolved", false),
  ]);
  return counts.reduce((sum, c) => sum + (c.count ?? 0), 0);
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Tabs waiting={await waitingForAdmin()} />
    </>
  );
}
