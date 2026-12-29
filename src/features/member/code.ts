const LENGTH = 8;

/** Makes a typed or pasted code usable: capitals, no spaces or dashes. Also accepts a whole invite link or message. */
export function cleanCode(text: string): string {
  const linked = /[?&]code=([^&#\s]+)/i.exec(text)?.[1] ?? text;
  return linked.toUpperCase().replace(/%20|[^A-Z0-9]/g, '');
}
export const isFullCode = (code: string) => code.length === LENGTH;

/** The code inside an invite link. Google sign-in also comes back with ?code=, so only /join links count. */
export function codeFromLink(url: string | null): string | null {
  if (!url || !/(^|\/)join\/?\?/i.test(url)) return null;
  const code = cleanCode(url);
  return isFullCode(code) ? code : null;
}

/** A 10-digit Indian mobile number, '' when nothing is typed, or null when it is not usable. */
export function cleanPhone(text: string): string | null {
  const digits = text.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d))).replace(/\D/g, '');
  if (!digits) return text.trim() ? null : '';
  const local = digits.replace(/^(?:91|0)(?=\d{10}$)/, '');
  return local.length === 10 ? local : null;
}
