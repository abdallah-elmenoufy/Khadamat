import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, Submit } from "@/components/ui";
import { signOut } from "@/app/login/actions";
import { createGroup } from "@/lib/actions";
import { getMembership } from "@/lib/session";
import { createClient } from "@/lib/neon/db";

export const metadata: Metadata = { title: "أهلاً" };

export default async function Welcome() {
  const member = await getMembership();
  if (member?.status === "approved") redirect("/");
  const db = await createClient();
  const { data: needsSetup, error } = member ? { data: false } : await db.rpc("needs_setup");
  if (error) throw error;

  return (
    <main className="page">
      {needsSetup ? (
        <>
          <h1 className="title">افتح دليل جيرانك</h1>
          <p>إنت أول واحد هنا، فهتبقى الأدمن. بعدها هتاخد لينك تبعته للجيران.</p>
          <ActionForm action={createGroup} submit={<Submit>افتح الدليل</Submit>}>
            <label className="field">اسم المجموعة<input name="group" required minLength={2} maxLength={60} placeholder="جيران أكتوبر" /></label>
            <label className="field">اسمك<input name="name" required minLength={2} maxLength={60} autoComplete="name" /></label>
            <label className="field">العمارة أو الشارع<input name="building" maxLength={40} placeholder="عمارة ١٢" /></label>
          </ActionForm>
        </>
      ) : member?.status === "pending" ? (
        <>
          <h1 className="title">فاضل خطوة</h1>
          <p>طلبك وصل للأدمن يا {member.name}. أول ما يوافق، افتح الصفحة دي تاني وهتلاقي الدليل.</p>
          <a className="button dark" href="/">شوف لو الأدمن وافق</a>
        </>
      ) : member ? (
        <>
          <h1 className="title">حسابك متوقف</h1>
          <p>الأدمن شال حسابك من المجموعة. كلّمه لو فيه غلطة.</p>
        </>
      ) : (
        <>
          <h1 className="title">محتاج دعوة</h1>
          <p>الدليل ده للجيران بس. اطلب لينك الدعوة من الأدمن وافتحه من هنا.</p>
        </>
      )}
      <form action={signOut}><button className="link plain">اخرج من الحساب ده</button></form>
    </main>
  );
}
