import type { Metadata } from "next";
import Link from "@/components/link";
import { GoogleMark } from "@/components/icons";
import { cookies } from "next/headers";
import { ActionForm, Submit, TapButton } from "@/components/ui";
import { safeNext } from "@/lib/safe-next";
import { confirmEmail, forgot, newPassphrase, resendCode, signIn, signUp, withGoogle } from "./actions";

export const metadata: Metadata = { title: "الدخول" };

type Props = { searchParams: Promise<{ mode?: string; next?: string; error?: string }> };

export default async function Login({ searchParams }: Props) {
  const { mode, next: rawNext, error } = await searchParams;
  const next = safeNext(rawNext);
  const to = (m?: string) => `/login?${new URLSearchParams({ ...(m && { mode: m }), ...(next !== "/" && { next }) })}`;
  const joining = mode === "join";
  const forgotten = mode === "forgot";
  const known = (await cookies()).get("login_email")?.value;

  const email = (
    <label className="field">
      الإيميل
      <input name="email" type="email" className="ltr" autoComplete="email" required maxLength={200} />
    </label>
  );

  const code = (
    <label className="field">
      الكود
      <input name="code" className="ltr" inputMode="numeric" autoComplete="one-time-code" required maxLength={12} />
    </label>
  );

  return (
    <main className="page">
      <div className="wall name-sign" style={{ marginTop: "1vh" }}>
        <h1>خدمات</h1>
        <p>{next.startsWith("/join/") ? "جارك بيدعوك تدخل دليل الجيران" : "ناس جرّبها جيرانك"}</p>
      </div>
      {error && (
        <p className="error">
          {error === "account_not_linked"
            ? "الإيميل ده عليه حساب بجملة سر لسه ماتأكدش. ادخل بجملة السر وأكّده بالكود، وبعدها جوجل هيشتغل."
            : "الدخول بجوجل ماكملش. جرّب تاني."}
        </p>
      )}

      {mode === "code" && known ? (
        <>
          <h2 className="section">أكّد إيميلك</h2>
          <p>بعتنا كود على <bdi>{known}</bdi>. لو مالقيتوش، بص في الـ Spam. لو عندك حساب قبل كده، ادخل بيه على طول.</p>
          <ActionForm action={confirmEmail} submit={<Submit>أكّد وادخل</Submit>}>
            <input type="hidden" name="next" value={next} />
            <input type="hidden" name="email" value={known} />
            {code}
          </ActionForm>
          <div className="row">
            <TapButton action={resendCode.bind(null, known)}>ابعت كود جديد</TapButton>
            <Link className="link plain" href={to()}>رجوع للدخول</Link>
          </div>
        </>
      ) : mode === "reset" && known ? (
        <>
          <h2 className="section">جملة سر جديدة</h2>
          <p>لو <bdi>{known}</bdi> مسجّل عندنا، هتلاقي عليه كود. اكتبه هنا واختار جملة سر جديدة.</p>
          <ActionForm action={newPassphrase} submit={<Submit>احفظ وادخل</Submit>}>
            <input type="hidden" name="next" value={next} />
            <input type="hidden" name="email" value={known} />
            {code}
            <label className="field">
              جملة السر الجديدة
              <input name="passphrase" type="password" className="ltr" autoComplete="new-password" minLength={12} maxLength={72} required />
              <small>١٢ حرف على الأقل. ٣ أو ٤ كلمات تفتكرها أحسن من كلمة صعبة.</small>
            </label>
          </ActionForm>
          <Link className="link" href={to("forgot")}>ابعت كود جديد</Link>
        </>
      ) : forgotten ? (
        <>
          <h2 className="section">نسيت جملة السر؟</h2>
          <ActionForm action={forgot} submit={<Submit>ابعتلي كود</Submit>}>
            <input type="hidden" name="next" value={next} />
            {email}
          </ActionForm>
          <Link className="link" href={to()}>رجوع للدخول</Link>
        </>
      ) : (
        <>
          <ActionForm action={withGoogle} submit={<Submit className="button white wide"><GoogleMark />ادخل بحساب جوجل</Submit>}>
            <input type="hidden" name="next" value={next} />
          </ActionForm>
          <p className="or">أو بالإيميل</p>
          <ActionForm key={mode} action={joining ? signUp : signIn} submit={<Submit>{joining ? "اعمل الحساب" : "ادخل"}</Submit>}>
            <input type="hidden" name="next" value={next} />
            {email}
            <label className="field">
              جملة السر
              <input name="passphrase" type="password" className="ltr" autoComplete={joining ? "new-password" : "current-password"} minLength={joining ? 12 : undefined} maxLength={72} required />
              {joining && <small>١٢ حرف على الأقل. ٣ أو ٤ كلمات تفتكرها أحسن من كلمة صعبة.</small>}
            </label>
          </ActionForm>
          <div className="row">
            <Link className="link" href={to(joining ? undefined : "join")}>{joining ? "عندي حساب" : "أول مرة؟ اعمل حساب"}</Link>
            {!joining && <Link className="link plain" href={to("forgot")}>نسيت جملة السر</Link>}
          </div>
        </>
      )}
    </main>
  );
}
