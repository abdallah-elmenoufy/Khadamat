import { westernDigits } from "./arabic";

// The database cleans and checks numbers (private.clean_phone); these only read and show them.

const CANDIDATE = /(?:\+|00)?[0-9][0-9\s().-]{7,17}[0-9]/g;

/** The first Egyptian phone number in a piece of text, as the person would dial it. */
export function findPhone(text: string): { phone: string; raw: string } | null {
  const western = westernDigits(text);
  for (const m of western.matchAll(CANDIDATE)) {
    const digits = m[0].replace(/\D/g, "").replace(/^(0020|20)(?=\d{8,})/, "0");
    if (/^01[0125]\d{8}$/.test(digits) || /^0[2-9]\d{7,8}$/.test(digits)) {
      return { phone: digits, raw: text.slice(m.index, m.index + m[0].length) };
    }
  }
  return null;
}

/** +201001234567 becomes 010 0123 4567, the way it is written in Egypt. */
export function showPhone(phone: string): string {
  if (!phone.startsWith("+20")) return phone;
  const local = `0${phone.slice(3)}`;
  return local.length === 11 ? `${local.slice(0, 3)} ${local.slice(3, 7)} ${local.slice(7)}` : local;
}

export const isMobile = (phone: string) => /^\+201[0125]\d{8}$/.test(phone);

export const whatsappLink = (phone: string) => `https://wa.me/${phone.slice(1)}`;
