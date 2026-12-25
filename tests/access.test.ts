// Runs against a throwaway database: npm run test:access starts it, and removes it afterwards
import { PostgrestClient } from "@supabase/postgrest-js";
import { SignJWT } from "jose";
import { execFileSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";

const url = "http://127.0.0.1:54331";
const key = new TextEncoder().encode("local-only-secret-for-the-access-tests");
const anon = new PostgrestClient(url);

const sql = (q: string) =>
  execFileSync("docker", ["exec", "khadamat-test-db-1", "psql", "-U", "postgres", "-qtAc", q]).toString().trim();

/** A signed-in neighbour, with the kind of token Neon Auth issues. */
async function signUp(name: string): Promise<PostgrestClient> {
  const user = sql(`insert into neon_auth."user" (email) values ('${name}@example.com') returning id`);
  const token = await new SignJWT({ role: "authenticated" }).setProtectedHeader({ alg: "HS256" }).setSubject(user).setExpirationTime("10m").sign(key);
  return new PostgrestClient(url, { headers: { Authorization: `Bearer ${token}` } });
}

let group: string;
let code: string;
const c: Record<string, PostgrestClient> = {};
const id: Record<string, string> = {};

const call = async (who: PostgrestClient, fn: string, args: Record<string, unknown> = {}) => {
  const { data, error } = await who.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
};
const suggest = (who: PostgrestClient, over: Record<string, unknown> = {}) =>
  call(who, "recommend", {
    p_group: group, p_name: "الأسطى حسن", p_phone: "01001234567", p_jobs: ["cars"], p_landmark: "قدام المدرسة",
    p_hours: "", p_comes_home: false, p_times: 2, p_again: true, p_comment: "شغل كويس", p_relative: false, p_agreed: true, ...over,
  });
const directory = async (who: PostgrestClient) => (await who.from("directory").select("*").eq("status", "listed")).data ?? [];
const reviewAll = async (who: PostgrestClient, approve = true) => {
  const { data } = await who.from("experiences").select("id").eq("status", "pending");
  for (const x of data ?? []) await call(who, "review_experience", { p_experience: x.id, p_approve: approve });
};

beforeAll(async () => {
  sql(`truncate public.groups cascade; delete from neon_auth."user"`);
  for (const n of ["admin", "admin2", "mona", "karim", "stranger", "waiting"]) c[n] = await signUp(n);
  group = await call(c.admin, "create_first_group", { p_group_name: "جيران", p_name: "Admin", p_building: "1" });
  code = (await c.admin.from("invites").select("code").single()).data!.code;
  for (const n of ["admin2", "mona", "karim", "waiting"]) {
    expect(await call(c[n], "join_group", { p_code: code, p_name: n, p_building: "2" })).toBe("pending");
  }
  const { data } = await c.admin.from("members").select("id, name");
  for (const m of data!) id[m.name] = m.id;
  for (const n of ["admin2", "mona", "karim"]) await call(c.admin, "set_member", { p_member: id[n], p_action: "approve" });
  await call(c.admin, "set_member", { p_member: id.admin2, p_action: "promote" });
}, 60_000);

describe("who can see what", () => {
  it("a second person cannot claim the install", async () => {
    await expect(call(c.stranger, "create_first_group", { p_group_name: "xx", p_name: "xx", p_building: "" })).rejects.toThrow("already_set_up");
  });
  it("signed-out visitors reach nothing", async () => {
    for (const t of ["groups", "members", "people", "experiences", "directory", "jobs", "invites"]) {
      expect((await anon.from(t).select("*")).error, t).not.toBeNull();
    }
    await expect(suggest(anon)).rejects.toThrow();
  });
  it("a request that lost the caller's identity is refused, never answered with an empty list", async () => {
    await suggest(c.mona, { p_phone: "01033333333" });
    const token = await new SignJWT({ role: "authenticated" }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("10m").sign(key);
    const nobody = new PostgrestClient(url, { headers: { Authorization: `Bearer ${token}` } });
    for (const t of ["groups", "members", "people", "experiences", "directory", "invites"]) {
      expect((await nobody.from(t).select("*")).error?.message, t).toBe("identity_missing");
    }
    for (const [fn, args] of [["needs_setup", {}], ["join_group", { p_code: code, p_name: "xx", p_building: "" }], ["ask", { p_group: group, p_body: "نجار كويس" }]] as const) {
      await expect(call(nobody, fn, args), fn).rejects.toThrow("identity_missing");
    }
    await expect(suggest(nobody)).rejects.toThrow("identity_missing");
    await reviewAll(c.admin, false);
  });
  it("strangers and waiting members see no neighbours or people", async () => {
    await suggest(c.mona);
    await reviewAll(c.admin);
    expect(await directory(c.karim)).toHaveLength(1);
    for (const n of ["stranger", "waiting"]) {
      expect(await directory(c[n]), n).toEqual([]);
      expect((await c[n].from("groups").select("*")).data, n).toEqual([]);
      expect((await c[n].from("experiences").select("*")).data, n).toEqual([]);
      await expect(suggest(c[n], { p_phone: "01111111111" })).rejects.toThrow("not_member");
    }
    expect((await c.stranger.from("members").select("*")).data).toEqual([]);
    expect((await c.waiting.from("members").select("name")).data).toEqual([{ name: "waiting" }]);
  });
  it("only admins read the invite, reports and log", async () => {
    for (const t of ["invites", "reports", "blocked_numbers", "admin_log"]) expect((await c.mona.from(t).select("*")).data, t).toEqual([]);
  });
  it("nobody writes to tables directly", async () => {
    expect((await c.mona.from("members").update({ role: "admin" }).eq("id", id.mona)).error).not.toBeNull();
    expect((await c.mona.from("people").insert({ group_id: group, name: "xx", phone: "1" })).error).not.toBeNull();
    expect((await c.admin.from("experiences").delete().neq("id", group)).error).not.toBeNull();
  });
  it("members cannot use admin functions", async () => {
    await expect(call(c.mona, "set_member", { p_member: id.mona, p_action: "promote" })).rejects.toThrow("not_admin");
    await expect(call(c.mona, "new_invite", { p_group: group })).rejects.toThrow("not_admin");
  });
});

describe("recommending", () => {
  it("shows a new person only after an admin approves", async () => {
    const r = await suggest(c.karim, { p_phone: "+20 111 222 3334", p_name: "عم رجب", p_jobs: ["plumber"] });
    expect((await directory(c.mona)).some((p) => p.id === r.id)).toBe(false);
    expect((await c.mona.from("people").select("id").eq("id", r.id)).data).toEqual([]);
    expect((await c.karim.from("people").select("id").eq("id", r.id)).data).toHaveLength(1);
    await reviewAll(c.admin);
    expect((await directory(c.mona)).some((p) => p.id === r.id)).toBe(true);
  });
  it("treats every way of writing a number as one person", async () => {
    const a = await suggest(c.karim, { p_phone: "0020 100 123 4567" });
    const b = await suggest(c.admin2, { p_phone: "٠١٠٠١٢٣٤٥٦٧", p_times: 1, p_again: false });
    expect([a.existed, b.existed, a.id === b.id]).toEqual([true, true, true]);
    await reviewAll(c.admin);
    const p = (await directory(c.mona)).find((x) => x.id === a.id)!;
    expect(p).toMatchObject({ neighbours: 3, uses: 5, again: 2, not_again: 1, phone: "+201001234567" });
  });
  it("refuses bad numbers, missing consent and missing answers", async () => {
    await expect(suggest(c.mona, { p_phone: "12345" })).rejects.toThrow("bad_phone");
    await expect(suggest(c.mona, { p_phone: "01222222222", p_agreed: false })).rejects.toThrow("not_agreed");
    await expect(suggest(c.mona, { p_phone: "01222222222", p_again: null })).rejects.toThrow("again_missing");
    await expect(suggest(c.mona, { p_phone: "01222222222", p_jobs: [] })).rejects.toThrow("job_missing");
  });
  it("an admin cannot approve their own while another admin exists", async () => {
    await suggest(c.admin, { p_phone: "01233333333", p_name: "أ. نادية", p_jobs: ["lawyer"] });
    await expect(reviewAll(c.admin)).rejects.toThrow("own_recommendation");
    await reviewAll(c.admin2);
    expect((await directory(c.mona)).some((p) => p.phone === "+201233333333")).toBe(true);
  });
  it("waits for two neighbours for people who enter the home", async () => {
    const nanny = { p_phone: "01555555555", p_name: "أم سارة", p_jobs: ["nanny"] };
    await suggest(c.mona, nanny);
    await reviewAll(c.admin);
    expect((await directory(c.karim)).some((p) => p.phone === "+201555555555")).toBe(false);
    await suggest(c.admin2, { ...nanny, p_times: 0, p_again: null });
    await reviewAll(c.admin);
    expect((await directory(c.karim)).some((p) => p.phone === "+201555555555")).toBe(false);
    await suggest(c.karim, nanny);
    await reviewAll(c.admin);
    expect((await directory(c.karim)).some((p) => p.phone === "+201555555555")).toBe(true);
  });
  it("editing an experience hides the edit, not the person", async () => {
    const p = (await directory(c.karim)).find((x) => x.phone === "+201112223334")!;
    await call(c.karim, "add_experience", { p_person: p.id, p_times: 3, p_again: true, p_comment: "تعديل", p_relative: false });
    expect((await directory(c.mona)).some((x) => x.id === p.id)).toBe(true);
    expect((await c.mona.from("experiences").select("comment").eq("person_id", p.id)).data).toEqual([]);
    await reviewAll(c.admin);
    expect((await c.mona.from("experiences").select("comment").eq("person_id", p.id)).data).toEqual([{ comment: "تعديل" }]);
  });
  it("a rejected newcomer never appears, and can be suggested again", async () => {
    const x = { p_phone: "01099999999", p_name: "فلان" };
    await suggest(c.mona, x);
    await reviewAll(c.admin, false);
    expect((await directory(c.mona)).some((p) => p.phone === "+201099999999")).toBe(false);
    expect((await suggest(c.karim, x)).existed).toBe(false);
    await reviewAll(c.admin, false);
  });
});

describe("questions", () => {
  it("links an approved answer to the question", async () => {
    const q = await call(c.mona, "ask", { p_group: group, p_body: "نجار شاطر يا جماعة" });
    const r = await suggest(c.karim, { p_phone: "01066666666", p_name: "عم سيد", p_jobs: ["carpenter"], p_question: q });
    expect((await c.mona.from("answers").select("person_id").eq("question_id", q)).data).toEqual([]);
    await reviewAll(c.admin);
    expect((await c.mona.from("answers").select("person_id").eq("question_id", q)).data).toEqual([{ person_id: r.id }]);
    await expect(call(c.karim, "settle_question", { p_question: q, p_action: "delete" })).rejects.toThrow("not_admin");
    await call(c.mona, "settle_question", { p_question: q, p_action: "close" });
    expect((await c.stranger.from("questions").select("*")).data).toEqual([]);
  });
});

describe("reports and leaving", () => {
  it("two reports hide an entry until an admin settles it", async () => {
    const p = (await directory(c.mona)).find((x) => x.phone === "+201112223334")!;
    await call(c.mona, "report_person", { p_person: p.id, p_reason: "الرقم مقفول" });
    await call(c.mona, "report_person", { p_person: p.id, p_reason: "الرقم مقفول خالص" });
    expect((await directory(c.karim)).some((x) => x.id === p.id)).toBe(true);
    await call(c.karim, "report_person", { p_person: p.id, p_reason: "مش بيرد" });
    expect((await directory(c.karim)).some((x) => x.id === p.id)).toBe(false);
    await call(c.admin, "settle_person", { p_person: p.id, p_action: "keep" });
    expect((await directory(c.karim)).some((x) => x.id === p.id)).toBe(true);
  });
  it("someone who asked to be removed cannot be added back", async () => {
    const p = (await directory(c.mona)).find((x) => x.phone === "+201112223334")!;
    await call(c.admin, "settle_person", { p_person: p.id, p_action: "block" });
    expect(sql(`select count(*) from public.experiences where person_id = '${p.id}'`)).toBe("0");
    await expect(suggest(c.mona, { p_phone: "01112223334" })).rejects.toThrow("blocked_number");
  });
  it("replacing the invite kills the old link", async () => {
    await call(c.admin, "new_invite", { p_group: group });
    await expect(call(c.stranger, "join_group", { p_code: code, p_name: "stranger", p_building: "" })).rejects.toThrow("bad_invite");
  });
  it("a removed member loses access and cannot rejoin alone", async () => {
    await call(c.admin, "set_member", { p_member: id.karim, p_action: "remove" });
    expect(await directory(c.karim)).toEqual([]);
    const fresh = (await c.admin.from("invites").select("code").single()).data!.code;
    expect(await call(c.karim, "join_group", { p_code: fresh, p_name: "karim", p_building: "" })).toBe("removed");
  });
  it("any admin can add an admin, but only the owner can take it away", async () => {
    await call(c.admin2, "set_member", { p_member: id.mona, p_action: "promote" });
    await expect(call(c.admin2, "set_member", { p_member: id.mona, p_action: "demote" })).rejects.toThrow("owner_only");
    await expect(call(c.admin2, "set_member", { p_member: id.mona, p_action: "remove" })).rejects.toThrow("owner_only");
    await call(c.admin, "set_member", { p_member: id.mona, p_action: "demote" });
    await expect(call(c.mona, "new_invite", { p_group: group })).rejects.toThrow("not_admin");
  });
  it("nobody can demote or remove the owner", async () => {
    for (const who of [c.admin, c.admin2]) {
      for (const p_action of ["demote", "remove"]) {
        await expect(call(who, "set_member", { p_member: id.Admin, p_action })).rejects.toThrow("owner_stays");
      }
    }
    await expect(call(c.admin2, "set_member", { p_member: id.admin2, p_action: "hand_over" })).rejects.toThrow("owner_only");
  });
  it("the owner can hand the group to another admin, then step down", async () => {
    await expect(call(c.admin, "set_member", { p_member: id.mona, p_action: "hand_over" })).rejects.toThrow("not_member");
    await call(c.admin, "set_member", { p_member: id.admin2, p_action: "hand_over" });
    await call(c.admin, "set_member", { p_member: id.Admin, p_action: "demote" });
    await expect(call(c.admin2, "set_member", { p_member: id.admin2, p_action: "demote" })).rejects.toThrow("owner_stays");
  });
});
