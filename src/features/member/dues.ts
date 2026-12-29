import type { MyDue } from '@/lib/types';

export interface DuesSummary { count: number; total: number; firstDate: string | null; waiting: number }

/** What this person still has to pay, over all their flats in the society. */
export function sumDues(dues: MyDue[]): DuesSummary {
  const open = dues.filter((d) => d.included && d.state === 'due');
  const dates = open.flatMap((d) => (d.due_on ? [d.due_on] : [])).sort();
  const add = (list: MyDue[]) => list.reduce((sum, d) => sum + d.amount_paise, 0);
  return { count: open.length, total: add(open), firstDate: dates[0] ?? null, waiting: add(dues.filter((d) => d.included && d.state === 'waiting')) };
}

const rank = (d: MyDue) => (!d.included ? 3 : d.state === 'due' ? 0 : d.state === 'waiting' ? 1 : 2);
/** To pay first (earliest date on top), then waiting, then paid (newest on top), then not included. */
export function sortDues(dues: MyDue[]): MyDue[] {
  return [...dues].sort((a, b) => rank(a) - rank(b)
    || (rank(a) === 2 ? (b.paid_on ?? '').localeCompare(a.paid_on ?? '') : (a.due_on ?? '9999').localeCompare(b.due_on ?? '9999')));
}
