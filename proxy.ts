import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/neon/auth";

const guard = auth.middleware({ loginUrl: "/login" });
const VERIFIER = "neon_auth_session_verifier";

/** Finish a Google sign-in, refresh the session cookie, and send signed-out visitors to the login page. */
export async function proxy(request: NextRequest) {
  const response = await guard(request);
  const target = response.headers.get("location");
  if (!target || new URL(target, request.url).pathname !== "/login") return response;

  // come back to the same page after signing in
  const wanted = new URL(request.url);
  const failed = wanted.searchParams.has(VERIFIER) || wanted.searchParams.has("error");
  wanted.searchParams.delete(VERIFIER);
  wanted.searchParams.delete("error");
  const login = new URL("/login", request.url);
  if (wanted.pathname !== "/") login.searchParams.set("next", wanted.pathname + wanted.search);
  if (failed) login.searchParams.set("error", "google");
  const redirect = NextResponse.redirect(login);
  for (const cookie of response.headers.getSetCookie()) redirect.headers.append("Set-Cookie", cookie);
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|manifest.webmanifest|robots.txt|icon|apple-icon|favicon.ico).*)"],
};
