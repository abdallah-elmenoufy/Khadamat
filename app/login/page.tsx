import type { Metadata } from "next";
import Link from "next/link";
import { GoogleMark } from "@/components/icons";
import { ActionForm, Submit } from "@/components/ui";
import { safeNext } from "@/lib/safe-next";
import { forgot, signIn, signUp, withGoogle } from "./actions";

export const metadata: Metadata = { title: "الدخول" };

type Props = { searchParams: Promise<{ mode?: string; next?: string; problem?: string }> };

export default async function Login({ searchParams }: Props) {
  const { mode, next: rawNext, problem } = await searchParams;
  const next = safeNext(rawNext);
  const to = (m?: string) => `/login?${new URLSearchParams({ ...(m && { mode: m }), ...(next !== "/" && { next }) })}`;
  const joining = mode === "join";
  const forgotten = mode === "forgot";

  const email = (
    <label className="field">
      الإيميل
      <input name="email" type="email" className="ltr" autoComplete="email" required maxLength={200} />
    </label>
  );

  return (
    <main className="page">
      <div className="wall name-sign" style={{ marginTop: "8vh" }}>
        <h1>خدمات</h1>
        <p>{next.startsWith("/join/") ? "جارك بيدعوك تدخل دليل الجيران" : "ناس جرّبها جيرانك"}</p>
      </div>
      {problem === "link" && <p className="error">اللينك ده قديم أو اتفتح قبل كده. جرّب تدخل تاني.</p>}

      {forgotten ? (
        <>
          <h2 className="section">نسيت جملة السر؟</h2>
          <ActionForm action={forgot} submit={<Submit>ابعتلي رسالة</Submit>}>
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
