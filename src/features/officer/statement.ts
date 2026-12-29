import type { MoneyRow } from '@/lib/types';

import { monthEnd } from './helpers';

export interface Line { no: string; date: string; title: string; detail: string; method: string; came: number | null; went: number | null; by: string }
export interface Totals { opening: number; came: number; went: number; closing: number }

/** Totals and rows of one month. Money that came minus money spent; reversals are already negative. */
export function monthRows(all: MoneyRow[], first: string): Totals & { rows: MoneyRow[] } {
  // Without dates the totals would be wrong without anyone noticing.
  if (all.some((r) => !r.happened_on)) throw new Error('BAD_INPUT');
  const last = monthEnd(first);
  const add = (rows: MoneyRow[], kind: MoneyRow['kind']) => rows.filter((r) => r.kind === kind).reduce((s, r) => s + r.amount_paise, 0);
  const before = all.filter((r) => r.happened_on! < first);
  const rows = all.filter((r) => r.happened_on! >= first && r.happened_on! <= last)
    .sort((a, b) => (a.happened_on! < b.happened_on! ? -1 : a.happened_on! > b.happened_on! ? 1 : (a.entry_no ?? 0) - (b.entry_no ?? 0)));
  const opening = add(before, 'income') - add(before, 'expense');
  const came = add(rows, 'income'), went = add(rows, 'expense');
  return { opening, came, went, closing: opening + came - went, rows };
}

/** With names hidden, payments from homes become one total per collection: this paper gets passed around. */
export function splitHomes(rows: MoneyRow[]): { groups: { title: string; homes: number; paise: number }[]; rest: MoneyRow[] } {
  const groups = new Map<string, { title: string; homes: number; paise: number }>();
  const rest: MoneyRow[] = [];
  for (const r of rows) {
    if (r.kind !== 'income' || !(r.flat_label || r.is_group)) { rest.push(r); continue; }
    const g = groups.get(r.title) ?? { title: r.title, homes: 0, paise: 0 };
    g.paise += r.amount_paise;
    g.homes += r.homes_count ?? (r.amount_paise < 0 ? -1 : 1);
    groups.set(r.title, g);
  }
  return { groups: [...groups.values()], rest };
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function statementHtml(p: {
  lang: string; society: string; address: string; month: string; totals: Totals; lines: Line[]; money: (paise: number) => string;
  w: Record<'heading' | 'opening' | 'came' | 'went' | 'closing' | 'no' | 'date' | 'what' | 'how' | 'in' | 'out' | 'by' | 'hidden' | 'empty' | 'made' | 'sign', string>; hidden: boolean;
}): string {
  const { w, totals } = p;
  const sum = (label: string, paise: number, big = false) => `<tr${big ? ' class="big"' : ''}><td>${esc(label)}</td><td class="n">${esc(p.money(paise))}</td></tr>`;
  const cell = (paise: number | null) => `<td class="n">${paise === null ? '' : esc(p.money(paise))}</td>`;
  const row = (l: Line) => `<tr><td>${esc(l.no)}</td><td>${esc(l.date)}</td><td>${esc(l.title)}${l.detail ? `<br><small>${esc(l.detail)}</small>` : ''}</td><td>${esc(l.method)}</td>${cell(l.came)}${cell(l.went)}<td>${esc(l.by)}</td></tr>`;
  return `<!DOCTYPE html><html lang="${esc(p.lang)}"><head><meta charset="utf-8"><title>${esc(`${p.society} ${p.month}`)}</title><style>
@page { size: A4; margin: 14mm; }
body { font-family: 'Noto Sans Devanagari', 'Kohinoor Devanagari', 'Nirmala UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; line-height: 1.5; color: #1c1b1a; }
h1 { font-size: 20px; margin: 0; } h2 { font-size: 16px; margin: 12px 0; } p { margin: 4px 0; }
table { width: 100%; border-collapse: collapse; margin: 12px 0; } th, td { border: 1px solid #999; padding: 5px; text-align: left; vertical-align: top; }
th { background: #ddefea; } tr { page-break-inside: avoid; } .n { text-align: right; white-space: nowrap; } .big td { font-weight: 700; font-size: 14px; } .sign { margin-top: 48px; text-align: right; }
</style></head><body>
<h1>${esc(p.society)}</h1>${p.address ? `<p>${esc(p.address)}</p>` : ''}
<h2>${esc(w.heading)}: ${esc(p.month)}</h2>
<table>${sum(w.opening, totals.opening)}${sum(w.came, totals.came)}${sum(w.went, totals.went)}${sum(w.closing, totals.closing, true)}</table>
${p.lines.length ? `<table><thead><tr>${[w.no, w.date, w.what, w.how, w.in, w.out, w.by].map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${p.lines.map(row).join('')}</tbody></table>` : `<p>${esc(w.empty)}</p>`}
${p.hidden ? `<p>${esc(w.hidden)}</p>` : ''}<p><small>${esc(w.made)}</small></p><p class="sign">________________<br>${esc(w.sign)}</p>
</body></html>`;
}
