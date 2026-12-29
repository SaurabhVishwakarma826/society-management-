import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api, toApiError } from '@/lib/api';
import { rupees, toPaise, today } from '@/lib/format';
import type { Method } from '@/lib/types';
import { useAction, useLoad } from '@/state/use-load';
import { Button, Card, Choice, Confirm, ErrorNote, Field, type IconName, Loaded, Screen, Txt } from '@/ui';
import { Chips, DoneScreen, MethodPick, Missing, MoneyField, need, Note, useOffice } from './parts';
import { type Shot, sendPhoto } from './photo';
import { PhotoPick } from './photo-box';
import { DayPick } from './when';

// The database accepts only these keys. Words are in officer.ts under `category`.
const SPENT: { value: string; icon: IconName }[] = [
  { value: 'lift', icon: 'elevator' }, { value: 'water', icon: 'water' }, { value: 'electricity', icon: 'lightning-bolt' }, { value: 'cleaning', icon: 'broom' }, { value: 'security', icon: 'security' }, { value: 'repair', icon: 'wrench' },
  { value: 'garden', icon: 'flower' }, { value: 'festival', icon: 'party-popper' }, { value: 'salary', icon: 'account-cash' }, { value: 'office', icon: 'file-document' }, { value: 'other', icon: 'dots-horizontal' },
];
/** Money the society had before it started using this app. Written once, and never inside an event. */
const OPENING = 'opening_balance';
const CAME: { value: string; icon: IconName }[] = [
  { value: OPENING, icon: 'piggy-bank' },
  { value: 'hall_rent', icon: 'door-open' }, { value: 'parking', icon: 'parking' }, { value: 'interest', icon: 'percent' }, { value: 'donation', icon: 'hand-coin' }, { value: 'sponsor', icon: 'handshake' }, { value: 'other_income', icon: 'dots-horizontal' },
];
const isOther = (category: string | null) => category === 'other' || category === 'other_income';
/** "Other" says nothing, so the note is shown instead. */
export const whatFor = (t: (key: string, options: { defaultValue: string }) => string, category: string, note: string | null) => (isOther(category) && note) || t(`officer:category.${category}`, { defaultValue: category });

/** One form for spending and for other income. */
export function MoneyForm({ kind }: { kind: 'expense' | 'income' }) {
  const { t, id, society, can } = useOffice();
  const { event, category: asked } = useLocalSearchParams<{ event?: string; category?: string }>();
  const spend = kind === 'expense';
  const events = useLoad(`pots:${id}`, () => api.listEvents(id));
  const act = useAction();
  // One id until it is saved, so a retry on a bad network cannot record the money twice.
  const [requestId, setRequestId] = useState(() => randomUUID());
  // The last try when we never heard back. The database answers a repeated id with the first entry and ignores new details,
  // so changed details need a new id, and the officer must hear that the first try may be saved already.
  const [unsure, setUnsure] = useState<{ details: string; paise: number } | null>(null);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string | null>((spend ? SPENT : CAME).find((c) => c.value === asked)?.value ?? null);
  const [note, setNote] = useState('');
  const [date, setDate] = useState<string | null>(today());
  const [method, setMethod] = useState<Method | null>(null);
  const [shot, setShot] = useState<Shot | null>(null);
  const [eventId, setEventId] = useState<string | null>(event ?? null);
  const opening = !spend && category === OPENING;
  const howLabel = t(spend ? 'money.how' : opening ? 'money.openingHow' : 'money.howIn');
  const choices = spend ? SPENT : eventId ? CAME.filter((c) => c.value !== OPENING) : CAME;
  const [picking, setPicking] = useState(false);
  const [tried, setTried] = useState(false);
  const [ask, setAsk] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [saved, setSaved] = useState<{ paise: number; waiting: boolean } | null>(null);

  const paise = toPaise(amount);
  const second = spend && !!paise && paise > society.second_person_limit_paise;
  const pots = (events.data ?? []).filter((e) => (can.money || e.can_manage) && (e.status === 'active' || e.id === eventId));
  const pot = pots.find((e) => e.id === eventId);
  const missing = need(!paise && t('money.amount'), !category && t(spend ? 'money.forWhat' : 'money.from'), isOther(category) && !note.trim() && t('money.noteNeeded'), !date && t('money.date'), !method && howLabel, !can.money && !eventId && t('money.pickEvent'));

  const details = JSON.stringify([eventId, paise, category, note.trim(), method, date]);
  const changed = unsure !== null && unsure.details !== details;

  async function save() {
    if (!paise || !category || !method || !date) return;
    let waiting = false;
    const requested = changed ? randomUUID() : requestId;
    setRequestId(requested); setPhotoFailed(false);
    const send = async <R,>(call: () => Promise<R>) => {
      try { return await call(); } catch (e) { if (['OFFLINE', 'UNKNOWN'].includes(toApiError(e).code)) setUnsure({ details, paise }); throw e; }
    };
    const ok = await act.run(async () => {
      const a = { p_society: id, p_event: eventId, p_amount_paise: paise, p_category: category, p_note: note.trim() || null, p_method: method, p_happened_on: date, p_request_id: requested };
      if (!spend) { await send(() => api.addIncome(a)); return; }
      let path: string | null = null;
      if (shot) { try { path = await sendPhoto(id, shot); } catch (e) { setPhotoFailed(true); throw e; } }
      waiting = (await send(() => api.addExpense({ ...a, p_photo_path: path }))).waiting;
    });
    if (!ok) return;
    setAsk(false); setSaved({ paise, waiting });
  }
  function another() {
    setRequestId(randomUUID()); setUnsure(null); setAmount(''); setCategory(null); setNote(''); setMethod(null); setShot(null); setTried(false); setSaved(null);
  }

  const title = t(spend ? 'money.expenseTitle' : 'money.incomeTitle');
  if (saved) return <DoneScreen title={title} warn={saved.waiting} text={t(saved.waiting ? 'money.doneWait' : 'money.done', { amount: rupees(saved.paise) })} more={t('money.another')} onMore={another} />;
  const words = { amount: rupees(paise ?? 0), what: category ? whatFor(t, category, note.trim()) : '' };
  return (
    <Screen title={title} footer={<>{tried && <Missing list={missing} />}<Button testID="save-money" icon="check" title={t('common:save')} onPress={() => { setTried(true); if (!missing.length) setAsk(true); }} /></>}>
      {!spend && <Note icon="cash-plus">{t('money.incomeNote')}</Note>}
      {(picking || (!can.money && !eventId)) ? (
        <Card testID="pots">
          <Loaded load={events}>
            {() => (!can.money && pots.length === 0 ? <Txt>{t('money.noEvents')}</Txt> : (
              <Choice label={t('money.pot')} value={eventId ?? (can.money ? 'main' : null)} onChange={(v) => { setEventId(v === 'main' ? null : v); if (v !== 'main' && category === OPENING) setCategory(null); setPicking(false); }}
                options={[...(can.money ? [{ value: 'main', title: t('money.main'), icon: 'home-group' as const }] : []), ...pots.map((e) => ({ value: e.id, title: e.title, icon: 'party-popper' as const }))]} />
            ))}
          </Loaded>
        </Card>
      ) : (
        <Card testID="pot">
          <Txt bold>{eventId ? t('money.event', { title: pot?.title ?? '…' }) : t('money.main')}</Txt>
          <Button testID="change-pot" kind="soft" icon="swap-horizontal" title={t('change')} onPress={() => setPicking(true)} />
        </Card>
      )}
      <MoneyField testID="amount" label={t('money.amount')} value={amount} onChange={setAmount} />
      {second && <Note icon="account-multiple-check" tone="warn" testID="second-person">{t('money.second', { limit: rupees(society.second_person_limit_paise) })}</Note>}
      <Chips testID="category" label={t(spend ? 'money.forWhat' : 'money.from')} columns={3} value={category} onChange={setCategory} options={choices.map((c) => ({ ...c, title: t(`category.${c.value}`) }))} />
      {opening && <Note icon="piggy-bank" testID="opening-note">{t('money.openingNote')}</Note>}
      <Field testID="note" label={isOther(category) ? t('money.noteNeeded') : `${t('money.note')} (${t('common:optional')})`} value={note} onChangeText={setNote} maxLength={300} />
      <DayPick label={t('money.date')} value={date} onChange={setDate} quick={['today', 'yesterday']} max={today()} />
      <MethodPick label={howLabel} value={method} onChange={setMethod} />
      {spend && <PhotoPick title={`${t('photo.bill')} (${t('common:optional')})`} shot={shot} onChange={setShot} />}
      <Confirm visible={ask} title={t(spend ? 'money.confirmTitle' : 'money.confirmInTitle', words)} body={t('money.confirmBody')} yes={t('money.confirmYes')} busy={act.busy} onYes={save} onNo={() => { setAsk(false); act.clear(); setPhotoFailed(false); }}>
        {eventId && <Txt bold>{t('money.event', { title: pot?.title ?? '…' })}</Txt>}
        {second && <Note icon="account-multiple-check" tone="warn">{t('money.confirmWait')}</Note>}
        {spend && !shot && <Note icon="camera" tone="warn">{t('money.noPhoto')}</Note>}
        {changed && <Note icon="alert" tone="warn" testID="maybe-saved">{t(spend ? 'money.maybeSpent' : 'money.maybeCame', { amount: rupees(unsure.paise) })}</Note>}
        {photoFailed && <Txt bold tone="bad">{t('photo.uploadFailed')}</Txt>}
        {opening && act.error?.code === 'ALREADY_DONE' ? <Note icon="alert" tone="warn" testID="opening-done">{t('money.openingDone')}</Note> : <ErrorNote error={act.error} />}
      </Confirm>
    </Screen>
  );
}
