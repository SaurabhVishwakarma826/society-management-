import type { Lang } from './types';

/** 10000000 paise -> ₹1,00,000. Same digits and grouping in every language; do not use Intl, whose mr-IN grouping differs. */
export function rupees(paise: number): string {
  const abs = Math.abs(Math.round(paise));
  const whole = String(Math.floor(abs / 100));
  const last3 = whole.slice(-3);
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',');
  const cents = abs % 100;
  return `${paise < 0 && abs ? '-' : ''}₹${rest ? `${rest},` : ''}${last3}${cents ? `.${String(cents).padStart(2, '0')}` : ''}`;
}

/** Text typed by a person -> paise, or null if it is not a positive amount. Accepts 1,00,000 and Devanagari digits. */
export function toPaise(text: string, allowZero = false): number | null {
  const plain = text.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d))).replace(/[₹,\s]/g, '');
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(plain)) return null;
  const [whole, part = ''] = plain.split('.');
  const paise = Number(whole) * 100 + Number(part.padEnd(2, '0'));
  return paise > 0 || (allowZero && paise === 0) ? paise : null;
}

const MONTHS: Record<Lang, string[]> = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
  mr: ['जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'],
};
/** India has one fixed offset, so shifting by 5:30 and reading UTC parts is exact. */
function india(value: string): Date {
  const isDay = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return new Date(new Date(isDay ? `${value}T00:00:00Z` : value).getTime() + (isDay ? 0 : 330 * 60000));
}
export function day(value: string, lang: Lang): string {
  const d = india(value);
  return `${d.getUTCDate()} ${MONTHS[lang][d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function month(value: string, lang: Lang): string {
  const d = india(value);
  return `${MONTHS[lang][d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export function time(value: string): string {
  const d = india(value);
  const h = d.getUTCHours();
  return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
/** Today in India as YYYY-MM-DD, optionally some days away. */
export function today(plusDays = 0): string {
  return new Date(Date.now() + 330 * 60000 + plusDays * 86400000).toISOString().slice(0, 10);
}
/** An India date and 24-hour HH:MM as an ISO instant. */
export function indiaInstant(date: string, hhmm: string): string { return new Date(`${date}T${hhmm}:00+05:30`).toISOString(); }
export const isPast = (iso: string) => Date.parse(iso) < Date.now();
