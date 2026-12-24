import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, Submit } from "@/components/ui";
import { joinGroup } from "@/lib/actions";
import { getMembership } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "ادخل مع جيرانك" };

export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (await getMembership()) redirect("/welcome");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const googleName = data?.claims.user_metadata?.full_name;

  return (
    <main className="page">
      <h1 className="title">ادخل مع جيرانك</h1>
      <p>اكتب اسمك زي ما الجيران يعرفوه، علشان الأدمن يوافق عليك.</p>
      <ActionForm action={joinGroup.bind(null, code)} submit={<Submit>ابعت الطلب</Submit>}>
        <label className="field">اسمك<input name="name" required minLength={2} maxLength={60} autoComplete="name" defaultValue={typeof googleName === "string" ? googleName.slice(0, 60) : ""} /></label>
        <label className="field">العمارة أو الشارع<input name="building" required maxLength={40} placeholder="عمارة ١٢" /></label>
      </ActionForm>
    </main>
  );
}
