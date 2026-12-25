"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/ui";
import { westernDigits } from "@/lib/arabic";
import { auth } from "@/lib/neon/auth";
import { safeNext } from "@/lib/safe-next";
import { UNNAMED } from "./unnamed";

const EMAIL = "login_email";
const text = (data: FormData, key: string) => String(data.get(key) ?? "").trim();
const secret = (data: FormData) => String(data.get("passphrase") ?? "");
const code = (data: FormData) => westernDigits(text(data, "code")).replace(/\D/g, "");

// The SDK renames the codes that Neon Auth sends; these are its names.
function explain(error: { code?: string; status?: number }): string {
  switch (error.code) {
    case "invalid_credentials":
      return "الإيميل أو جملة السر مش مظبوطين.";
    case "weak_password":
      return "جملة السر لازم تكون من ١٢ لـ ٧٢ حرف. اكتب ٣ أو ٤ كلمات مثلاً.";
    case "email_address_invalid":
    case "validation_failed":
      return "الإيميل مش مظبوط. راجعه وجرّب تاني.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "محاولات كتير ورا بعض. استنى شوية وجرّب تاني.";
    default:
      console.error("sign-in", error.status, error.code);
      return "حصلت مشكلة ومدخلتش. جرّب تاني.";
  }
}

/** Wrong, expired and tried-too-often codes come back alike. */
const explainCode = (error: { code?: string; status?: number }) =>
  error.code !== "weak_password" && [400, 403].includes(error.status ?? 0)
    ? "الكود غلط أو وقته خلص. راجعه، أو اطلب كود جديد."
    : explain(error);

const tooShort = (passphrase: string) => passphrase.length < 12 && { error: explain({ code: "weak_password" }) };

/** Go and type the code we emailed. A short-lived cookie remembers the address, so it stays out of the URL. */
async function askForCode(mode: "code" | "reset", email: string, next: string): Promise<never> {
  (await cookies()).set(EMAIL, email, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 1800, path: "/login" });
  redirect(`/login?${new URLSearchParams({ mode, ...(next !== "/" && { next }) })}`);
}

export async function withGoogle(_: FormState, data: FormData): Promise<FormState> {
  // Next.js has already checked that Origin matches the host; Neon Auth checks it against its trusted domains.
  const origin = (await headers()).get("origin") ?? "";
  const { data: google, error } = await auth.signIn.social({
    provider: "google",
    callbackURL: origin + safeNext(data.get("next")),
    errorCallbackURL: `${origin}/login`,
  });
  if (error || !google?.url) return { error: explain(error ?? {}) };
  redirect(google.url);
}

export async function signIn(_: FormState, data: FormData): Promise<FormState> {
  const email = text(data, "email");
  const next = safeNext(data.get("next"));
  const { error } = await auth.signIn.email({ email, password: secret(data) });
  // the passphrase was right, and a fresh code is on its way
  if (error?.code === "email_not_confirmed") return askForCode("code", email, next);
  if (error) return { error: explain(error) };
  redirect(next);
}

export async function signUp(_: FormState, data: FormData): Promise<FormState> {
  const email = text(data, "email");
  const password = secret(data);
  const short = tooShort(password);
  if (short) return short;
  // The answer is the same when the email already has an account, so nobody can probe for members.
  const { error } = await auth.signUp.email({ email, password, name: UNNAMED });
  if (error) return { error: explain(error) };
  return askForCode("code", email, safeNext(data.get("next")));
}

export async function confirmEmail(_: FormState, data: FormData): Promise<FormState> {
  const { error } = await auth.emailOtp.verifyEmail({ email: text(data, "email"), otp: code(data) });
  if (error) return { error: explainCode(error) };
  (await cookies()).delete({ name: EMAIL, path: "/login" });
  redirect(safeNext(data.get("next")));
}

export async function resendCode(email: string): Promise<FormState> {
  const { error } = await auth.emailOtp.sendVerificationOtp({ email, type: "email-verification" });
  return error ? { error: explain(error) } : { done: "بعتنا كود جديد." };
}

export async function forgot(_: FormState, data: FormData): Promise<FormState> {
  const email = text(data, "email");
  const { error } = await auth.emailOtp.sendVerificationOtp({ email, type: "forget-password" });
  if (error) return { error: explain(error) };
  return askForCode("reset", email, safeNext(data.get("next")));
}

export async function newPassphrase(_: FormState, data: FormData): Promise<FormState> {
  const email = text(data, "email");
  const password = secret(data);
  const short = tooShort(password);
  if (short) return short;
  const { error } = await auth.emailOtp.resetPassword({ email, otp: code(data), password });
  if (error) return { error: explainCode(error) };
  (await cookies()).delete({ name: EMAIL, path: "/login" });
  return signIn({}, data);
}

export async function signOut() {
  await auth.signOut();
  redirect("/login");
}
