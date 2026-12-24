import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

/** Lands here from Google (`code`) and from the confirmation and new-passphrase emails (`token_hash`). */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const next = safeNext(q.get("next"));
  const supabase = await createClient();

  const code = q.get("code");
  const token_hash = q.get("token_hash");
  const type = q.get("type");
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : token_hash && (type === "email" || type === "recovery")
      ? await supabase.auth.verifyOtp({ type: type as EmailOtpType, token_hash })
      : { error: new Error("missing code") };

  return NextResponse.redirect(new URL(error ? "/login?problem=link" : next, request.url));
}
