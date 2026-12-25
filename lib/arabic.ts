/** Fold spelling variants so that أحمد = احمد and سبّاك = سباك. */
export function fold(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const EASTERN = "٠١٢٣٤٥٦٧٨٩";

export function westernDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(EASTERN.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

export function easternDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => EASTERN[Number(d)]);
}

type Forms = { one: string; two: string; few: string; many: string };

/** Arabic counting: one, two, 3 to 10 take the plural, 11 and up the singular. */
export function count(n: number, f: Forms): string {
  if (n === 1) return f.one;
  if (n === 2) return f.two;
  const rest = n % 100;
  return `${easternDigits(n)} ${rest >= 3 && rest <= 10 ? f.few : f.many}`;
}

export const neighbours = (n: number) =>
  count(n, { one: "جار واحد", two: "جارين", few: "جيران", many: "جار" });

export const times = (n: number) =>
  count(n, { one: "مرة واحدة", two: "مرتين", few: "مرات", many: "مرة" });

export const recommendations = (n: number) =>
  count(n, { one: "ترشيح واحد", two: "ترشيحين", few: "ترشيحات", many: "ترشيح" });

/** "٣ جيران جرّبوه ٥ مرات، وكلهم هيكلموه تاني." */
export function trustLine(p: { neighbours: number; uses: number; again: number; not_again: number }): string {
  if (p.neighbours === 0) return "محدّش من الجيران جرّبه لسه.";
  const verb = p.neighbours === 1 ? "جرّبه" : "جرّبوه";
  const used = `${neighbours(p.neighbours)} ${verb} ${times(p.uses)}`;
  if (p.not_again === 0) {
    const all = p.neighbours === 1 ? "وهيكلمه تاني" : p.neighbours === 2 ? "والاتنين هيكلموه تاني" : "وكلهم هيكلموه تاني";
    return `${used}، ${all}.`;
  }
  if (p.again === 0) {
    return `${used}، ${p.neighbours === 1 ? "ومش هيكلمه تاني" : "ومحدّش هيكلمه تاني"}.`;
  }
  return `${used}: ${easternDigits(p.again)} هيكلموه تاني، و${easternDigits(p.not_again)} لأ.`;
}

export const triedBy = (p: { name: string; neighbours: number }) =>
  p.neighbours === 0 ? `${p.name}، لسه محدّش جرّبه` : `${neighbours(p.neighbours)} ${p.neighbours === 1 ? "جرّب" : "جرّبوا"} ${p.name}`;

/** "عمارة 12" and "12" give "١٢". Anything longer, like a street, gives null. */
export function blockNumber(building = ""): string | null {
  const m = /^(?:عمار[هة]\s*)?(\d{1,4})$/.exec(westernDigits(building.trim()));
  return m && easternDigits(m[1]);
}

export function ago(date: string, now = Date.now()): string {
  const days = Math.floor((now - Date.parse(date)) / 86_400_000);
  if (days < 1) return "النهارده";
  if (days === 1) return "امبارح";
  if (days < 30) return `من ${count(days, { one: "يوم", two: "يومين", few: "أيام", many: "يوم" })}`;
  const months = Math.floor(days / 30);
  if (months < 12) return `من ${count(months, { one: "شهر", two: "شهرين", few: "شهور", many: "شهر" })}`;
  return `من ${count(Math.floor(days / 365) || 1, { one: "سنة", two: "سنتين", few: "سنين", many: "سنة" })}`;
}

export const isOld = (date: string | null, now = Date.now()) =>
  date !== null && now - Date.parse(date) > 365 * 86_400_000;
