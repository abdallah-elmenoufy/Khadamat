import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, Submit } from "@/components/ui";
import { joinGroup } from "@/lib/actions";
import { UNNAMED } from "@/app/login/unnamed";
import { getMembership } from "@/lib/session";
import { auth } from "@/lib/neon/auth";

export const metadata: Metadata = { title: "ادخل مع جيرانك" };

export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (await getMembership()) redirect("/welcome");
  const { data } = await auth.getSession();
  // Google tells us a name; someone who came by email types it here
  const known = data?.user.name ?? "";

  return (
    <main className="page">
      <h1 className="title">ادخل مع جيرانك</h1>
      <p>اكتب اسمك زي ما الجيران يعرفوه، علشان الأدمن يوافق عليك.</p>
      <ActionForm action={joinGroup.bind(null, code)} submit={<Submit>ابعت الطلب</Submit>}>
        <label className="field">اسمك<input name="name" required minLength={2} maxLength={60} autoComplete="name" defaultValue={known === UNNAMED ? "" : known.slice(0, 60)} /></label>
        <label className="field">العمارة أو الشارع<input name="building" required maxLength={40} placeholder="عمارة ١٢" /></label>
      </ActionForm>
    </main>
  );
}
