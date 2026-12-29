import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { sortDues } from '@/features/member/dues';
import { CopyText, ShortList } from '@/features/member/parts';
import { upiLink } from '@/features/member/upi';
import { api } from '@/lib/api';
import { day, rupees, today } from '@/lib/format';
import type { Method, MyDue } from '@/lib/types';
import { useSociety } from '@/state/session';
import { useAction, useLoad } from '@/state/use-load';
import { Button, Card, Choice, ErrorNote, Field, type IconName, Loaded, Pill, Row, Screen, Txt } from '@/ui';

export default function Dues() {
  const { t } = useTranslation('member');
  const { society, societyId } = useSociety();
  const load = useLoad(societyId && `dues:${societyId}`, () => api.myDues(societyId!));
  // Only one form is open at a time, so a payment cannot be reported for the wrong line.
  const [openId, setOpenId] = useState<string | null>(null);
  if (!society) return null;
  const manyFlats = new Set(load.data?.map((d) => d.flat_id)).size > 1;
  const owes = load.data?.some((d) => d.included && d.state === 'due');
  return (
    <Screen title={t('dues.title')} onRefresh={load.reload}>
      {owes && society.upi_id && (
        <Card testID="upi-card"><Txt bold>{t('dues.upiTitle')}</Txt><CopyText testID="upi-id">{society.upi_id}</CopyText><Txt size="small">{t('dues.upiNote')}</Txt></Card>
      )}
      <Loaded load={load} empty={t('dues.empty')}>
        {(list) => <ShortList items={sortDues(list)}>{(d) => <Due key={d.charge_id} due={d} showFlat={manyFlats} open={openId === d.charge_id} setOpen={(on) => setOpenId(on ? d.charge_id : null)} reload={load.reload} />}</ShortList>}
      </Loaded>
    </Screen>
  );
}

const METHODS: { value: Method; icon: IconName }[] = [{ value: 'cash', icon: 'cash' }, { value: 'upi', icon: 'cellphone' }, { value: 'bank', icon: 'bank' }, { value: 'cheque', icon: 'checkbook' }];

function Due({ due: d, showFlat, open, setOpen, reload }: { due: MyDue; showFlat: boolean; open: boolean; setOpen: (on: boolean) => void; reload: () => Promise<void> }) {
  const { t } = useTranslation('member');
  const { t: c } = useTranslation();
  const { lang, society } = useSociety();
  const { busy, error, run, clear } = useAction();
  const [method, setMethod] = useState<Method | null>(null);
  const [ref, setRef] = useState('');
  const [sent, setSent] = useState(false);
  const [noUpi, setNoUpi] = useState(false);
  const id = d.charge_id;
  const upiId = Platform.OS === 'web' ? null : society?.upi_id;
  const pill = !d.included ? <Pill icon="minus-circle" title={c('state.not_included')} />
    : d.state === 'paid' ? <Pill tone="good" icon="check-circle" title={c('state.paid')} />
      : d.state === 'waiting' ? <Pill tone="warn" icon="clock-outline" title={c('state.waiting')} />
        : <Pill tone="warn" icon="cash-clock" title={c('state.due')} />;
  async function report() {
    if (!method) return;
    if (await run(async () => { await api.reportPayment(id, method, (method !== 'cash' && ref.trim()) || null); await reload(); })) { setSent(true); setOpen(false); }
  }
  return (
    <Card testID={`due-${id}`}>
      <Txt bold>{d.title}</Txt>
      {showFlat && <Txt muted>{t('flat', { flat: d.flat_label })}</Txt>}
      <Row style={{ justifyContent: 'space-between' }}><Txt size="big" bold>{rupees(d.amount_paise)}</Txt>{pill}</Row>
      {d.included && d.state === 'due' && d.due_on && <Txt>{t(d.due_on < today() ? 'dues.dateWas' : 'dues.payBy', { date: day(d.due_on, lang) })}</Txt>}
      {!d.included && <Txt>{t('dues.notIncluded')}</Txt>}
      {d.included && d.state === 'waiting' && <>{sent && <Txt bold>{t('dues.sent')}</Txt>}<Txt>{t('dues.waiting')}</Txt></>}
      {d.state === 'paid' && (
        <>
          {d.paid_on && <Txt>{t('dues.paidOn', { date: day(d.paid_on, lang) })}</Txt>}
          <Button testID={`receipt-${id}`} kind="soft" icon="receipt" title={t('dues.receipt')} onPress={() => router.push({ pathname: '/receipt/[id]', params: { id } })} />
        </>
      )}
      {d.included && d.state === 'due' && !open && (
        <>
          {upiId && (
            <Button testID={`upi-${id}`} icon="cellphone" title={t('dues.upiPay')} onPress={() => {
              setNoUpi(false);
              Linking.openURL(upiLink({ upiId, name: society!.name, paise: d.amount_paise, note: `${d.flat_label} ${d.title}` })).catch(() => setNoUpi(true));
            }} />
          )}
          {noUpi && <Card tone="warn" testID="no-upi"><Txt>{t('dues.noUpi')}</Txt></Card>}
          <Button testID={`paid-${id}`} kind={upiId ? 'soft' : 'main'} icon="check" title={t('dues.iPaid')} onPress={() => { clear(); setSent(false); setOpen(true); }} />
        </>
      )}
      {d.included && d.state === 'due' && open && (
        <>
          <Choice label={t('dues.how')} value={method} onChange={setMethod} options={METHODS.map((m) => ({ ...m, title: c(`method.${m.value}`) }))} />
          {method && method !== 'cash' && <Field testID="payment-ref" label={t('dues.ref')} hint={t('dues.refHint')} value={ref} onChangeText={setRef} autoCorrect={false} maxLength={60} />}
          <ErrorNote error={error} />
          <Button testID="payment-send" icon="send" title={t('dues.send')} busy={busy} disabled={!method} onPress={report} />
          <Button testID="payment-back" kind="soft" title={c('goBack')} disabled={busy} onPress={() => setOpen(false)} />
        </>
      )}
    </Card>
  );
}
