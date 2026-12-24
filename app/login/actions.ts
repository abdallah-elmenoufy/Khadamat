"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/ui";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

const text = (data: FormData, key: string) => String(data.get(key) ?? "").trim();

async function callbackUrl(next: string) {
  // Next.js has already checked that Origin matches the host; Supabase checks it against its allow list.
  const origin = (await headers()).get("origin");
  return `${origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

function explain(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return "الإيميل أو جملة السر مش مظبوطين.";
    case "email_not_confirmed":
      return "أكّد إيميلك الأول من الرسالة اللي بعتناهالك.";
    case "weak_password":
      return "جملة السر سهلة أو قصيرة. اكتب ١٢ حرف على الأقل، ٣ أو ٤ كلمات مثلاً.";
    case "same_password":
      return "دي نفس جملة السر القديمة. اختار واحدة جديدة.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "محاولات كتير ورا بعض. استنى شوية وجرّب تاني.";
    case "email_address_invalid":
    case "validation_failed":
      return "الإيميل مش مظبوط. راجعه وجرّب تاني.";
    default:
      return "حصلت مشكلة ومدخلتش. جرّب تاني.";
  }
}

export async function withGoogle(_: FormState, data: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { data: oauth, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await callbackUrl(safeNext(data.get("next"))) },
  });
  if (error || !oauth.url) return { error: explain(error?.code) };
  redirect(oauth.url);
}

export async function signIn(_: FormState, data: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: text(data, "email"),
    password: String(data.get("passphrase") ?? ""),
  });
  if (error) return { error: explain(error.code) };
  redirect(safeNext(data.get("next")));
}

export async function signUp(_: FormState, data: FormData): Promise<FormState> {
  const passphrase = String(data.get("passphrase") ?? "");
  if (passphrase.length < 12) return { error: explain("weak_password") };
  const supabase = await createClient();
  const next = safeNext(data.get("next"));
  const { data: result, error } = await supabase.auth.signUp({
    email: text(data, "email"),
    password: passphrase,
    options: { emailRedirectTo: await callbackUrl(next) },
  });
  if (error) return { error: explain(error.code) };
  if (result.session) redirect(next);
  // Supabase answers the same way when the email already has an account, so nobody can probe for members.
  return { done: "بعتنالك رسالة على إيميلك. افتحها واضغط «أكّد إيميلي». لو عندك حساب قبل كده، ادخل بيه على طول." };
}

export async function forgot(_: FormState, data: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(text(data, "email"), {
    redirectTo: await callbackUrl("/new-passphrase"),
  });
  if (error) return { error: explain(error.code) };
  return { done: "لو الإيميل ده مسجّل عندنا، هتلاقي عليه رسالة تختار منها جملة سر جديدة." };
}

export async function newPassphrase(_: FormState, data: FormData): Promise<FormState> {
  const passphrase = String(data.get("passphrase") ?? "");
  if (passphrase.length < 12) return { error: explain("weak_password") };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: passphrase });
  if (error) return { error: explain(error.code) };
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
