/** Only ever redirect inside the app. */
export function safeNext(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  try {
    const url = new URL(value, "http://app.invalid");
    return url.origin === "http://app.invalid" ? url.pathname + url.search : "/";
  } catch {
    return "/";
  }
}
