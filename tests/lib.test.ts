import { describe, expect, it } from "vitest";
import { ago, blockNumber, fold, neighbours, times, trustLine } from "@/lib/arabic";
import { readPaste } from "@/lib/paste";
import { findPhone, showPhone } from "@/lib/phone";
import { searchPeople, suggestFor } from "@/lib/search";
import type { Job, Person } from "@/lib/types";

const job = (id: string, name: string, words: string[]): Job => ({ id, name, words, min_neighbours: 1, sensitive: false });
const jobs = [
  job("cars", "عربيات", ["عربية", "ميكانيكي", "فايبر", "اكصدام"]),
  job("electrician", "كهربائي", ["كهرباء", "كهربا"]),
  job("plumber", "سبّاك", ["سباكة", "تسريب"]),
];
const person = (id: string, name: string, job_ids: string[], extra: Partial<Person> = {}): Person => ({
  id, name, job_ids, phone: "+201001234567", landmark: "", hours: "", comes_home: false, status: "listed",
  created_at: "2026-01-01", neighbours: 1, uses: 1, again: 1, not_again: 0, last_at: null, ...extra,
});
const people = [
  person("hassan", "الأسطى حسن", ["cars"], { landmark: "الحي السادس، قدام المدرسة" }),
  person("ragab", "عم رجب", ["plumber"]),
  person("ahmed", "أحمد", ["electrician"], { again: 3 }),
];
const ids = (list: Person[]) => list.map((p) => p.id);

describe("Arabic text", () => {
  it("folds spelling variants", () => {
    expect(fold("سبّاك أحمد")).toBe(fold("سباك احمد"));
    expect(fold("عربية")).toBe(fold("عربيه"));
  });
  it("reads a building number only when that is all there is", () => {
    expect(["عمارة ١٢", "عماره 7", "٩", "فيلا ٣ شارع ٥", ""].map((b) => blockNumber(b))).toEqual(["١٢", "٧", "٩", null, null]);
  });
  it("counts the Arabic way", () => {
    expect([1, 2, 3, 10, 11, 103].map(neighbours)).toEqual(["جار واحد", "جارين", "٣ جيران", "١٠ جيران", "١١ جار", "١٠٣ جيران"]);
    expect(times(2)).toBe("مرتين");
  });
  it("says plainly who would call again", () => {
    expect(trustLine({ neighbours: 3, uses: 5, again: 3, not_again: 0 })).toBe("٣ جيران جرّبوه ٥ مرات، وكلهم هيكلموه تاني.");
    expect(trustLine({ neighbours: 4, uses: 4, again: 3, not_again: 1 })).toContain("٣ هيكلموه تاني، و١ لأ");
    expect(trustLine({ neighbours: 0, uses: 0, again: 0, not_again: 0 })).toBe("محدّش من الجيران جرّبه لسه.");
  });
  it("writes dates in words", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    expect(ago("2026-12-24T09:00:00Z", now)).toBe("النهارده");
    expect(ago("2026-10-20T09:00:00Z", now)).toBe("من شهرين");
    expect(ago("2025-12-24T09:00:00Z", now)).toBe("من سنة");
  });
});

describe("search", () => {
  it("finds a job from everyday words", () => {
    expect(ids(searchPeople(people, jobs, "حد يعرف حد بتاع فايبر"))).toEqual(["hassan"]);
    expect(ids(searchPeople(people, jobs, "سباك"))).toEqual(["ragab"]);
    expect(ids(searchPeople(people, jobs, "الكهربائي"))).toEqual(["ahmed"]);
  });
  it("narrows by place and name", () => {
    expect(ids(searchPeople(people, jobs, "عربيات الحي السادس"))).toEqual(["hassan"]);
    expect(ids(searchPeople(people, jobs, "عربيات الحي التامن"))).toEqual([]);
    expect(ids(searchPeople(people, jobs, "احمد"))).toEqual(["ahmed"]);
  });
  it("suggests people for a loosely worded question", () => {
    expect(ids(suggestFor(people, jobs, "عايز حد يلزق اكصدام العربية في اكتوبر"))).toEqual(["hassan"]);
    expect(suggestFor(people, jobs, "حد يعرف محل ورد")).toEqual([]);
  });
});

describe("phones", () => {
  it("reads the ways Egyptians write a number", () => {
    for (const t of ["01001234567", "+20 100 123 4567", "0020 1001234567", "٠١٠٠١٢٣٤٥٦٧", "010-0123-4567"]) {
      expect(findPhone(t)?.phone).toBe("01001234567");
    }
    expect(findPhone("الدور 12 شقة 5")).toBeNull();
  });
  it("shows a stored number the local way", () => {
    expect(showPhone("+201001234567")).toBe("010 0123 4567");
    expect(showPhone("19123")).toBe("19123");
  });
});

describe("pasting a WhatsApp message", () => {
  it("splits name, number, job and landmark", () => {
    expect(readPaste("الأسطى حسن - صيانة فايبر السيارات\n+20 100 123 4567\nقدام المدرسة\nجنب محل قطع الغيار", jobs)).toEqual({
      name: "الأسطى حسن", phone: "01001234567", landmark: "قدام المدرسة، جنب محل قطع الغيار", jobs: ["cars"],
    });
  });
  it("drops the sender WhatsApp adds to copied messages", () => {
    expect(readPaste("[24/12/2026, 9:15 AM] Karim: عم رجب سباك 01001234567", jobs)).toMatchObject({ phone: "01001234567", jobs: ["plumber"] });
  });
  it("survives a message with nothing useful", () => {
    expect(readPaste("👍", jobs)).toEqual({ name: "", phone: "", landmark: "", jobs: [] });
  });
});
