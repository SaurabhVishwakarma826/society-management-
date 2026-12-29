import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Fact } from '@/features/member/parts';
import { shareReceipt } from '@/features/member/receipt';
import { api } from '@/lib/api';
import { day, rupees } from '@/lib/format';
import type { MyDue } from '@/lib/types';
import { useSociety } from '@/state/session';
import { useAction, useLoad } from '@/state/use-load';
import { Button, Card, Confirm, ErrorNote, Loaded, Pill, Screen, Txt } from '@/ui';

export default function ReceiptPage() {
  const { t } = useTranslation('member');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { societyId } = useSociety();
  const load = useLoad(societyId && `dues:${societyId}`, () => api.myDues(societyId!));
  // The payment message knows only the money entry, so that ID opens the receipt too.
  const find = (list: MyDue[]) => list.find((d) => d.charge_id === id || d.ledger_id === id);
  return (
    <Screen title={t('receipt.title')} onRefresh={load.reload}>
      <Loaded load={load}>
        {(list) => {
          const due = find(list);
          if (due?.state === 'paid') return <Receipt due={due} />;
          return <Card tone="warn" testID="no-receipt"><Txt>{t('receipt.notReady')}</Txt><Button testID="see-dues" kind="soft" icon="cash" title={t('receipt.seeDues')} onPress={() => router.replace('/dues')} /></Card>;
        }}
      </Loaded>
    </Screen>
  );
}

function Receipt({ due: d }: { due: MyDue }) {
  const { t } = useTranslation('member');
  const { t: c } = useTranslation();
  const { society, lang } = useSociety();
  const share = useAction();
  const wrong = useAction();
  const [asking, setAsking] = useState(false);
  const [told, setTold] = useState(false);
  if (!society) return null;
  const lines: [string, string][] = [
    [t('receipt.no'), String(d.receipt_no ?? '-')], [t('receipt.home'), t('flat', { flat: d.flat_label })], [t('receipt.forWhat'), d.title],
    ...(d.paid_on ? [[t('receipt.date'), day(d.paid_on, lang)] as [string, string]] : []),
  ];
  return (
    <>
      <Card testID="receipt">
        <Txt size="title" bold>{society.name}</Txt>
        <Pill tone="good" icon="check-circle" title={c('state.paid')} />
        <Txt size="big" bold>{rupees(d.amount_paise)}</Txt>
        {lines.map(([label, value]) => <Fact key={label} label={label}>{value}</Fact>)}
      </Card>
      <Button testID="receipt-share" icon="share-variant" title={t('receipt.share')} busy={share.busy} onPress={() => share.run(() => shareReceipt({
        lang, title: t('receipt.title'), society: society.name, address: [society.address, society.city].filter(Boolean).join(', '), amount: rupees(d.amount_paise), lines, foot: t('receipt.foot'),
      }, d.receipt_no))} />
      {share.error && <Card tone="bad" testID="share-failed"><Txt>{t('receipt.shareFailed')}</Txt></Card>}
      {told ? <Card tone="good" testID="wrong-sent"><Txt>{t('receipt.wrongDone')}</Txt></Card>
        : d.ledger_id && <Button testID="receipt-wrong" kind="soft" icon="flag" title={t('receipt.wrong')} onPress={() => { wrong.clear(); setAsking(true); }} />}
      <ErrorNote error={wrong.error} />
      <Confirm visible={asking} title={t('receipt.wrongTitle')} body={t('receipt.wrongBody')} yes={t('receipt.wrongYes')} busy={wrong.busy} onNo={() => setAsking(false)}
        onYes={async () => { if (await wrong.run(() => api.disputePayment(d.ledger_id!))) setTold(true); setAsking(false); }} />
    </>
  );
}
