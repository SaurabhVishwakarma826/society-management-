import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { homesOf } from '@/features/officer/helpers';
import { guard, HomePick, Missing, MoneyField, need, Note, StepScreen, SumCard, useOffice } from '@/features/officer/parts';
import { DayPick, TimePick } from '@/features/officer/when';
import { api } from '@/lib/api';
import { day, indiaInstant, isPast, rupees, time, toPaise, today } from '@/lib/format';
import { useAction, useLoad } from '@/state/use-load';
import { Button, Card, Choice, ErrorNote, Field, Icon, Listen, Loaded, Row, Txt } from '@/ui';

export default guard((c) => c.event, NewEvent);

function NewEvent() {
  const { t, id, lang } = useOffice();
  const members = useLoad(`homes:${id}`, () => api.listMembers(id));
  const act = useAction();
  const unsure = useRef(false);
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [date, setDate] = useState<string | null>(null);
  const [hhmm, setHhmm] = useState<string | null>(null);
  const [place, setPlace] = useState('');
  const [who, setWho] = useState<'society' | 'open' | null>(null);
  const [collect, setCollect] = useState<'yes' | 'no' | null>(null);
  const [amount, setAmount] = useState('');
  const [due, setDue] = useState<string | null | undefined>(undefined);
  const [leftover, setLeftover] = useState('');
  const [out, setOut] = useState<string[]>([]);

  const homes = homesOf(members.data ?? []);
  const paise = toPaise(amount);
  const startsAt = date && hhmm ? indiaInstant(date, hhmm) : null;
  const past = !!startsAt && isPast(startsAt);
  const tooFew = who === 'open' && !!members.data && members.data.filter((m) => m.joined).length < 3;
  const steps = ['what', 'when', 'who', 'money', ...(collect === 'yes' ? ['leave'] : []), 'check'] as ('what' | 'when' | 'who' | 'money' | 'leave' | 'check')[];
  const now = steps[step];
  const missing = {
    what: need(!title.trim() && t('event.name')),
    when: need(!date && t('event.date'), !hhmm && t('event.time')),
    who: need(!who && t('event.who')),
    money: need(!collect && t('event.money'), collect === 'yes' && !paise && t('event.amount'), collect === 'yes' && due === undefined && t('event.due')),
    leave: need(), check: need(),
  }[now];
  const blocked = (now === 'when' && past) || (now === 'who' && tooFew) || (now === 'leave' && (!members.data || homes.length === 0 || out.length === homes.length));

  const back = () => { setTried(false); act.clear(); setStep((s) => Math.max(0, s - 1)); };
  const next = () => { setTried(true); if (missing.length || blocked) return; setTried(false); setStep(step + 1); };
  async function publish() {
    if (!startsAt || !who || past) { setStep(1); return; }
    let eventId = '';
    const ok = await act.run(async () => {
      // After a lost connection the event may already exist. Sending it twice would ask every home to pay twice.
      const same = unsure.current ? (await api.listEvents(id)).find((e) => e.title === title.trim() && Date.parse(e.starts_at) === Date.parse(startsAt) && e.status === 'active') : undefined;
      unsure.current = true;
      eventId = same?.id ?? (await api.createEvent({
        p_society: id, p_title: title.trim(), p_details: details.trim() || null, p_place: place.trim() || null, p_starts_at: startsAt, p_visibility: who,
        p_amount_paise: collect === 'yes' ? paise : null, p_due_on: collect === 'yes' ? due ?? null : null, p_leftover_note: collect === 'yes' ? leftover.trim() || null : null, p_excluded_flats: collect === 'yes' ? out : [],
      })).event_id;
    });
    if (ok) router.replace(`/event/${eventId}`);
  }
  const heads = { what: t('event.what'), when: t('event.when'), who: t('event.who'), money: t('event.money'), leave: t('event.leave'), check: t('event.check') };
  const whenText = startsAt ? `${day(startsAt, lang)}, ${time(startsAt)}` : '';
  const fact = (icon: 'calendar' | 'map-marker' | 'earth' | 'home-group' | 'clock-outline' | 'piggy-bank' | 'text', text: string) => <Row style={{ flexWrap: 'nowrap' }}><Icon name={icon} /><Txt style={{ flex: 1 }}>{text}</Txt></Row>;

  return (
    <StepScreen title={t('event.newTitle')} head={heads[now]} step={step} total={steps.length} onBack={back} footer={(
      <>
        {tried && <Missing list={missing} />}
        {now === 'check'
          ? <Button testID="publish" icon="bullhorn" title={t('event.publish')} busy={act.busy} onPress={publish} />
          : <Button testID="next" icon="arrow-right" title={t('common:next')} disabled={blocked} onPress={next} />}
      </>
    )}>
      {now === 'what' && (
        <>
          <Field testID="title" label={t('event.name')} hint={t('event.nameHint')} value={title} onChangeText={setTitle} maxLength={80} />
          <Field testID="details" label={`${t('event.details')} (${t('common:optional')})`} value={details} onChangeText={setDetails} multiline maxLength={1000} />
        </>
      )}
      {now === 'when' && (
        <>
          <DayPick label={t('event.date')} value={date ?? undefined} onChange={setDate} quick={['today', 'tomorrow', 'sunday']} min={today()} />
          <TimePick label={t('event.time')} value={hhmm} onChange={setHhmm} />
          {past && <Note icon="alert" tone="warn">{t('event.past')}</Note>}
          <Field testID="place" label={`${t('event.place')} (${t('common:optional')})`} hint={t('event.placeHint')} value={place} onChangeText={setPlace} maxLength={120} />
        </>
      )}
      {now === 'who' && (
        <>
          <Choice value={who} onChange={setWho} options={[{ value: 'society', title: t('event.society'), hint: t('event.societyHint'), icon: 'home-group' }, { value: 'open', title: t('event.open'), hint: t('event.openHint'), icon: 'earth' }]} />
          {who === 'open' && <Note icon="account-cash">{t('event.openNote')}</Note>}
          {tooFew && <Note icon="alert" tone="warn" testID="too-few">{t('common:error.TOO_FEW_MEMBERS')}</Note>}
        </>
      )}
      {now === 'money' && (
        <>
          <Choice value={collect} onChange={setCollect} options={[{ value: 'no', title: t('event.noMoney'), icon: 'gift' }, { value: 'yes', title: t('event.yesMoney'), icon: 'cash-multiple' }]} />
          {who === 'open' && collect === 'yes' && <Note icon="account-cash">{t('event.openNote')}</Note>}
          {collect === 'yes' && (
            <>
              <MoneyField testID="amount" label={t('event.amount')} value={amount} onChange={setAmount} />
              <DayPick testID="due" label={t('event.due')} value={due} onChange={setDue} quick={['in7', 'in15', 'monthEnd']} min={today()} none={t('when.noDate')} />
              <Field testID="leftover" label={`${t('event.leftover')} (${t('common:optional')})`} hint={t('event.leftoverHint')} value={leftover} onChangeText={setLeftover} maxLength={200} />
            </>
          )}
        </>
      )}
      {now === 'leave' && (
        <Loaded load={members} empty={t('sum.noHomes')}>
          {() => <><SumCard homes={homes.length} out={out.length} amount={paise ?? 0} /><HomePick homes={homes} out={out} onChange={setOut} /></>}
        </Loaded>
      )}
      {now === 'check' && (
        <>
          <Card testID="review">
            <Txt size="title" bold>{title}</Txt>
            {!!details.trim() && fact('text', details.trim())}
            {fact('calendar', whenText)}
            {!!place.trim() && fact('map-marker', place.trim())}
            {fact(who === 'open' ? 'earth' : 'home-group', t(who === 'open' ? 'event.open' : 'event.society'))}
            {collect === 'yes' && due && fact('clock-outline', `${t('event.due')}: ${day(due, lang)}`)}
            {collect === 'yes' && !!leftover.trim() && fact('piggy-bank', leftover.trim())}
          </Card>
          {who === 'open' && <Note icon="account-cash">{t('event.openNote')}</Note>}
          {collect === 'yes' && paise ? <SumCard homes={homes.length} out={out.length} amount={paise} /> : <Note icon="gift">{t('event.free')}</Note>}
          {collect === 'yes' && out.length > 0 && <Txt>{t('common:state.not_included')}: {homes.filter((h) => out.includes(h.id)).map((h) => h.label).join(', ')}</Txt>}
          <Listen text={`${title}. ${whenText}. ${place}. ${collect === 'yes' && paise ? t('sum.same', { amount: rupees(paise) }) : t('event.free')}`} />
          <Note icon="bullhorn">{t('everyoneTold')}</Note>
          <ErrorNote error={act.error} />
          {act.error?.code === 'OFFLINE' && <Txt>{t('event.retry')}</Txt>}
        </>
      )}
    </StepScreen>
  );
}
