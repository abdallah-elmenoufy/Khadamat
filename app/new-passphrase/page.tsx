import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/ui";
import { newPassphrase } from "../login/actions";

export const metadata: Metadata = { title: "جملة سر جديدة" };

export default function NewPassphrase() {
  return (
    <main className="page">
      <h1 className="title">جملة سر جديدة</h1>
      <ActionForm action={newPassphrase} submit={<Submit>احفظ جملة السر</Submit>}>
        <label className="field">
          جملة السر الجديدة
          <input name="passphrase" type="password" className="ltr" autoComplete="new-password" minLength={12} maxLength={72} required />
          <small>١٢ حرف على الأقل. ٣ أو ٤ كلمات تفتكرها أحسن من كلمة صعبة.</small>
        </label>
      </ActionForm>
    </main>
  );
}
