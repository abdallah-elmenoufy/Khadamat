import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Job, Member, Person } from "./types";

export const getMembership = cache(async (): Promise<Member | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login");
  const { data, error } = await supabase
    .from("members")
    .select("*")
    .eq("user_id", auth.claims.sub)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
});

/** The signed-in neighbour, or a redirect to whatever they still have to do. */
export async function requireMember(): Promise<Member> {
  const member = await getMembership();
  if (member?.status !== "approved") redirect("/welcome");
  return member;
}

export async function requireAdmin(): Promise<Member> {
  const member = await requireMember();
  if (member.role !== "admin") redirect("/");
  return member;
}

export const getGroupName = cache(async (): Promise<string> => {
  const supabase = await createClient();
  const { data } = await supabase.from("groups").select("name").limit(1).maybeSingle();
  return data?.name ?? "";
});

export const getJobs = cache(async (): Promise<Job[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("jobs").select("id, name, words, min_neighbours, sensitive").order("sort");
  if (error) throw error;
  return data;
});

export const getPeople = cache(async (): Promise<Person[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("directory")
    .select("*")
    .eq("status", "listed")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Person[];
});
