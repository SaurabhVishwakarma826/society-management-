import type { Member } from '@/lib/types';

export interface Home { id: string; label: string; names: string }

/** A2, A10, B1: numbers inside flat names sort as numbers. */
export function compareFlats(a: string, b: string): number {
  const cut = (s: string) => s.toLowerCase().match(/\d+|\D+/g) ?? [];
  const x = cut(a), y = cut(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const both = /^\d/.test(x[i]) && /^\d/.test(y[i]);
    const d = both ? Number(x[i]) - Number(y[i]) : x[i] < y[i] ? -1 : x[i] > y[i] ? 1 : 0;
    if (d) return d;
  }
  return x.length - y.length;
}
/** Same rule as flats.label_key in the database: A-203, A 203 and a203 are one home; 1-12 and 11-2 stay two. */
const flatKey = (s: string) => s.trim().toLowerCase().replace(/[\s–-]+/g, '-').replace(/(?<![0-9])-|-(?![0-9])/g, '');
export const sameFlat = (a: string, b: string) => flatKey(a) === flatKey(b);
/** "A 203" when the list has "A-203": the database would make a second home, and that flat would be asked to pay twice. */
export function otherSpelling(label: string, members: Member[]): string | null {
  const loose = (s: string) => s.replace(/[^\p{L}\p{N}\p{M}]/gu, '').toLowerCase();
  if (!loose(label) || members.some((m) => sameFlat(m.flat_label, label))) return null;
  return members.find((m) => loose(m.flat_label) === loose(label))?.flat_label ?? null;
}

/** One line per flat, however many people live there. */
export function homesOf(members: Member[]): Home[] {
  const homes = new Map<string, Home>();
  for (const m of members) {
    const h = homes.get(m.flat_id);
    if (h) h.names += `, ${m.full_name}`;
    else homes.set(m.flat_id, { id: m.flat_id, label: m.flat_label, names: m.full_name });
  }
  return [...homes.values()].sort((a, b) => compareFlats(a.label, b.label));
}

/** Typed phone -> clean phone. null when empty, undefined when it is not a phone number. */
export function toPhone(text: string): string | null | undefined {
  const plain = text.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d))).replace(/[\s().-]/g, '');
  if (!plain) return null;
  const indian = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(plain);
  if (indian) return indian[1];
  return /^\+\d{8,15}$/.test(plain) ? plain : undefined;
}
export function whatsappUrl(phone: string, text: string): string {
  const clean = toPhone(phone) ?? phone;
  const digits = clean.replace(/\D/g, '');
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(text)}`;
}

// Days are plain YYYY-MM-DD text, so no time zone can shift them.
const text = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => text(new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000));
export const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
export function monthStart(day: string, plus = 0): string {
  const [y, m] = day.split('-').map(Number);
  return text(new Date(Date.UTC(y, m - 1 + plus, 1)));
}
export const monthEnd = (day: string) => addDays(monthStart(day, 1), -1);
export const nextSunday = (day: string) => addDays(day, 7 - weekday(day));
/** An instant as an India day and 24-hour time. */
export function indiaParts(iso: string): { date: string; hhmm: string } {
  const s = new Date(new Date(iso).getTime() + 330 * 60000).toISOString();
  return { date: s.slice(0, 10), hhmm: s.slice(11, 16) };
}
