import { createNeonAuth } from "@neon/auth/next/server";

/** Sign-in runs on Neon Auth. The session lives in secure, HTTP-only cookies on our own domain. */
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
  logLevel: "error",
});
