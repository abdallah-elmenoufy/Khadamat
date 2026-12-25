"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/ui";
import { explain } from "./errors";
import { requireMember } from "./session";
import { createClient } from "./supabase/server";

// Every rule is checked inside the database functions these call (see supabase/migrations).

const text = (data: FormData, key: string) => String(data.get(key) ?? "").trim();

async function call(fn: string, args: Record<string, unknown>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error && !/^[a-z_]+$/.test(error.message)) console.error(fn, error.code, error.message);
  return { data, error };
}

async function change(fn: string, args: Record<string, unknown>, done?: string): Promise<FormState> {
  const { error } = await call(fn, args);
  if (error) return { error: explain(error) };
  revalidatePath("/", "layout");
  return { done };
}

const experience = (data: FormData) => {
  const p_times = Number(data.get("times") ?? 0);
  const again = data.get("again");
  return {
    p_times,
    p_again: p_times > 0 && again ? again === "yes" : null,
    p_comment: text(data, "comment"),
    p_relative: data.get("relative") === "on",
  };
};

export async function createGroup(_: FormState, data: FormData): Promise<FormState> {
  const { error } = await call("create_first_group", {
    p_group_name: text(data, "group"), p_name: text(data, "name"), p_building: text(data, "building"),
  });
  if (error) return { error: explain(error) };
  redirect("/admin");
}

export async function joinGroup(code: string, _: FormState, data: FormData): Promise<FormState> {
  const { error } = await call("join_group", { p_code: code, p_name: text(data, "name"), p_building: text(data, "building") });
  if (error) return { error: explain(error) };
  redirect("/welcome");
}

export async function recommend(question: string | null, _: FormState, data: FormData): Promise<FormState> {
  const me = await requireMember();
  const { data: result, error } = await call("recommend", {
    p_group: me.group_id,
    p_name: text(data, "name"),
    p_phone: text(data, "phone"),
    p_jobs: data.getAll("jobs").map(String),
    p_landmark: text(data, "landmark"),
    p_hours: text(data, "hours"),
    p_comes_home: data.get("comes_home") === "on",
    p_agreed: data.get("agreed") === "on",
    p_question: question,
    ...experience(data),
  });
  if (error) return { error: explain(error) };
  revalidatePath("/", "layout");
  return {
    done: result.existed
      ? "الرقم ده موجود في الدليل، فضفنا تجربتك عليه. هتظهر للجيران بعد موافقة الأدمن."
      : "وصل الترشيح. هيظهر للجيران بعد موافقة الأدمن.",
  };
}

export async function addExperience(person: string, _: FormState, data: FormData) {
  return change("add_experience", { p_person: person, ...experience(data) }, "وصلت تجربتك. هتظهر للجيران بعد موافقة الأدمن.");
}
export async function deleteMyExperience(person: string) {
  const result = await change("delete_my_experience", { p_person: person });
  if (result.error) return result;
  redirect("/me");
}
export async function reportPerson(person: string, _: FormState, data: FormData): Promise<FormState> {
  const { error } = await call("report_person", { p_person: person, p_reason: text(data, "reason") });
  if (error) return { error: explain(error) };
  // no revalidation here: a second report hides the entry, and this page would turn into "not found"
  return { done: "وصل البلاغ للأدمن. شكراً." };
}
export async function updatePerson(person: string, _: FormState, data: FormData) {
  return change("update_person", {
    p_person: person, p_name: text(data, "name"), p_phone: text(data, "phone"), p_landmark: text(data, "landmark"),
    p_hours: text(data, "hours"), p_comes_home: data.get("comes_home") === "on",
  }, "اتحفظ التعديل.");
}
export async function settlePerson(person: string, action: "keep" | "remove" | "block") {
  const result = await change("settle_person", { p_person: person, p_action: action });
  if (result.error) return result;
  redirect("/admin");
}
export async function reviewExperience(id: string, approve: boolean) {
  return change("review_experience", { p_experience: id, p_approve: approve });
}
export async function setMember(id: string, action: "approve" | "remove" | "promote" | "demote" | "hand_over") {
  return change("set_member", { p_member: id, p_action: action });
}
export async function newInvite(): Promise<FormState> {
  const me = await requireMember();
  return change("new_invite", { p_group: me.group_id }, "اللينك القديم مابقاش شغال. ابعت الجديد.");
}

export async function askQuestion(_: FormState, data: FormData): Promise<FormState> {
  const me = await requireMember();
  const { data: id, error } = await call("ask", { p_group: me.group_id, p_body: text(data, "body") });
  if (error) return { error: explain(error) };
  revalidatePath("/questions");
  redirect(`/questions/${id}`);
}
export async function answerQuestion(question: string, _: FormState, data: FormData) {
  return change("answer", { p_question: question, p_person: text(data, "person") }, "وصل ردّك.");
}
export async function settleQuestion(question: string, action: "close" | "reopen" | "delete") {
  const result = await change("settle_question", { p_question: question, p_action: action });
  if (result.error || action !== "delete") return result;
  redirect("/questions");
}
