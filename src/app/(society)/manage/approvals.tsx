import { useState } from 'react';

import { whatFor } from '@/features/officer/money-form';
import { guard, Note, useOffice } from '@/features/officer/parts';
import { PhotoView } from '@/features/officer/photo-box';
import { api } from '@/lib/api';
import { day, rupees } from '@/lib/format';
import type { ExpenseRequest } from '@/lib/types';
import { useAction, useLoad } from '@/state/use-load';
import { Button, Card, Confirm, ErrorNote, Loaded, Screen, Txt } from '@/ui';

export default guard((c) => c.money, Approvals);

function Approvals() {
  const { t, id, lang } = useOffice();
  const load = useLoad(`approvals:${id}`, () => api.listExpenseRequests(id));
  const act = useAction();
  const [ask, setAsk] = useState<{ e: ExpenseRequest; kind: 'approve' | 'reject' | 'takeBack' } | null>(null);
  async function decide() {
    if (!ask) return;
    if (await act.run(() => api.decideExpense(ask.e.id, ask.kind === 'approve'))) { setAsk(null); await load.reload(); }
  }
  const kind = ask?.kind ?? 'approve';
  const words = ask ? { amount: rupees(ask.e.amount_paise), what: whatFor(t, ask.e.category, ask.e.note), name: ask.e.entered_by_name } : { amount: '', what: '', name: '' };
  return (
    <Screen title={t('approvals.title')} onRefresh={load.reload}>
      <Loaded load={load} empty={t('approvals.empty')}>
        {(all) => all.map((e) => (
          <Card key={e.id} testID={`expense-${e.amount_paise / 100}`}>
            <Txt size="big" bold>{rupees(e.amount_paise)}</Txt>
            <Txt size="title" bold>{t(`category.${e.category}`, { defaultValue: e.category })}</Txt>
            {e.note && <Txt>{e.note}</Txt>}
            <Txt muted>{day(e.happened_on, lang)} · {t(`common:method.${e.method}`)}</Txt>
            <Txt muted>{t('approvals.by', { name: e.entered_by_name })}</Txt>
            <PhotoView path={e.photo_path} open />
            {e.mine ? (
              <>
                <Note icon="account-clock" tone="warn">{t('approvals.mine')}</Note>
                <Button testID={`take-back-${e.amount_paise / 100}`} kind="danger" icon="undo" title={t('approvals.takeBack')} onPress={() => setAsk({ e, kind: 'takeBack' })} />
              </>
            ) : (
              <>
                <Button testID={`approve-${e.amount_paise / 100}`} icon="check" title={t('approvals.approve')} onPress={() => setAsk({ e, kind: 'approve' })} />
                <Button testID={`reject-${e.amount_paise / 100}`} kind="danger" icon="close-circle" title={t('approvals.reject')} onPress={() => setAsk({ e, kind: 'reject' })} />
              </>
            )}
          </Card>
        ))}
      </Loaded>
      <Confirm visible={!!ask} danger={kind !== 'approve'} title={t(`approvals.${kind}Title`, words)} body={t(`approvals.${kind}Body`, words)} yes={t(`approvals.${kind}Yes`)} busy={act.busy} onYes={decide} onNo={() => { setAsk(null); act.clear(); }}>
        <ErrorNote error={act.error} />
      </Confirm>
    </Screen>
  );
}
