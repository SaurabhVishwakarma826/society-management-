import { useState } from 'react';
import { Platform } from 'react-native';

import { api } from '@/lib/api';
import { day, month as showMonth, rupees, today } from '@/lib/format';
import { sharePdf } from '@/lib/share-pdf';
import type { MoneyRow } from '@/lib/types';
import { useAction } from '@/state/use-load';
import { Button, Card, ErrorNote, Txt } from '@/ui';
import { monthStart } from './helpers';
import { Chips, useOffice } from './parts';
import { type Line, monthRows, splitHomes, statementHtml } from './statement';

/** One month of the money record as a PDF to print or share. */
export function StatementCard() {
  const { t, id, society, lang } = useOffice();
  const act = useAction();
  const [month, setMonth] = useState(monthStart(today(), -1));
  const [failed, setFailed] = useState(false);
  const hidden = !society.show_unpaid_names;

  function html(all: MoneyRow[]): string {
    const { rows, ...totals } = monthRows(all, month);
    const { groups, rest } = hidden ? splitHomes(rows) : { groups: [], rest: rows };
    const lines: Line[] = [
      ...groups.map((g) => ({ no: '', date: '', title: g.title, detail: t('homes', { count: g.homes }), method: '', came: g.paise, went: null, by: '' })),
      ...rest.map((r) => ({
        no: r.entry_no === null ? '' : String(r.entry_no), date: r.happened_on ? day(r.happened_on, lang) : '',
        title: [r.category ? t(`category.${r.category}`, { defaultValue: r.category }) : r.title, r.flat_label && t('flat', { flat: r.flat_label })].filter(Boolean).join(' · '),
        detail: [r.reverses_no !== null && t('report.opposite', { no: r.reverses_no }), r.note].filter(Boolean).join('. '),
        method: r.method ? t(`common:method.${r.method}`) : '', came: r.kind === 'income' ? r.amount_paise : null, went: r.kind === 'expense' ? r.amount_paise : null,
        by: [r.recorded_by, r.approved_by && t('report.okBy', { name: r.approved_by })].filter(Boolean).join('. '),
      })),
    ];
    const w = (k: string) => t(`report.${k}`);
    return statementHtml({
      lang, society: society.name, address: [society.address, society.city].filter(Boolean).join(', '), month: showMonth(month, lang), totals, lines, money: rupees, hidden,
      w: { heading: w('heading'), opening: w('opening'), came: w('came'), went: w('went'), closing: w('closing'), no: w('no'), date: w('date'), what: w('what'), how: w('how'), in: w('in'), out: w('out'), by: w('by'), hidden: w('hidden'), empty: w('empty'), sign: w('sign'), made: t('report.made', { date: day(today(), lang) }) },
    });
  }
  async function make() {
    setFailed(false);
    await act.run(async () => {
      const page = html(await api.listMoney(id));
      try {
        const name = `${society.name} ${showMonth(month, lang)}`;
        await sharePdf(page, name, name);
      } catch { setFailed(true); }
    });
  }
  return (
    <Card testID="statement">
      <Txt size="title" bold>{t('report.title')}</Txt>
      <Txt>{t('report.body')}</Txt>
      <Chips testID="report-month" value={month} onChange={setMonth} options={[0, -1, -2, -3, -4, -5].map((n) => monthStart(today(), n)).map((m) => ({ value: m, title: showMonth(m, lang) }))} />
      {hidden && <Txt size="small" muted>{t('report.hidden')}</Txt>}
      {/* In a browser expo-print prints the page on screen, not this paper. */}
      {Platform.OS === 'web' ? <Txt bold tone="warn">{t('report.web')}</Txt> : <Button testID="make-pdf" icon="file-pdf-box" title={t('report.make')} busy={act.busy} onPress={make} />}
      {failed && <Txt bold tone="bad">{t('report.failed')}</Txt>}
      <ErrorNote error={act.error} />
    </Card>
  );
}
