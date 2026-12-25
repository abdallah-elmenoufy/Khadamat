import "server-only";
import { PostgrestClient } from "@supabase/postgrest-js";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";

/** The signed-in neighbour's database token, or a trip to the login page. */
const getToken = cache(async (): Promise<string> => {
  const { data, error } = await auth.token();
  if (data?.token) return data.token;
  if (error && error.status !== 401) throw new Error(`Neon Auth: ${error.code ?? error.status}`);
  redirect("/login");
});

/** Acts as the signed-in neighbour, so row-level security applies. */
export async function createClient() {
  return new PostgrestClient(process.env.NEON_DATA_API_URL!, {
    headers: { Authorization: `Bearer ${await getToken()}` },
  });
}

export async function getUserId(): Promise<string> {
  // Neon Auth handed us this token over HTTPS, and the database checks its signature on every query.
  return JSON.parse(Buffer.from((await getToken()).split(".")[1], "base64url").toString()).sub;
}
