import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { homesOf, monthStart } from '@/features/officer/helpers';
import { Chips, guard, HomePick, Missing, MoneyField, need, Note, StepScreen, SumCard, useOffice } from '@/features/officer/parts';
import { DayPick } from '@/features/officer/when';
import { api } from '@/lib/api';
import { day, month, toPaise, today } from '@/lib/format';
import { useAction, useLoad } from '@/state/use-load';
import { Button, Card, ErrorNote, Field, Loaded, Txt } from '@/ui';

export default guard((c) => c.money, NewDues);

function NewDues() {
  const { t, id, lang } = useOffice();
  const members = useLoad(`homes:${id}`, () => api.listMembers(id));
  const act = useAction();
  const unsure = useRef(false);
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [due, setDue] = useState<string | null | undefined>(undefined);
  const [out, setOut] = useState<string[]>([]);
  const homes = homesOf(members.data ?? []);
  const paise = toPaise(amount);
  const missing = step === 0 ? need(!title.trim() && t('dues.name'), !paise && t('dues.amount'), due === undefined && t('dues.due')) : [];
  const blocked = step === 1 && (!members.data || homes.length === 0 || out.length === homes.length);
  const names = [0, 1].map((n) => monthStart(today(), n)).map((m) => ({ value: m, title: t('dues.quick', { month: month(m, lang) }) }));

  async function publish() {
    if (!paise) return;
    let collectionId = '';
    const ok = await act.run(async () => {
      // After a lost connection it may already exist. Sending it twice would ask every home to pay twice.
      const same = unsure.current ? (await api.listCollections(id)).find((c) => c.title === title.trim() && c.amount_paise === paise && !c.event_id && c.status === 'open') : undefined;
      unsure.current = true;
      collectionId = same?.collection_id ?? (await api.createDues({ p_society: id, p_title: title.trim(), p_amount_paise: paise, p_due_on: due ?? null, p_excluded_flats: out })).collection_id;
    });
    if (ok) router.replace(`/manage/collection/${collectionId}`);
  }
  const back = () => { setTried(false); act.clear(); setStep((s) => Math.max(0, s - 1)); };
  return (
    <StepScreen title={t('dues.title')} head={t(['dues.what', 'dues.leave', 'dues.check'][step])} step={step} total={3} onBack={back} footer={(
      <>
        {tried && <Missing list={missing} />}
        {step === 2
          ? <Button testID="publish" icon="send" title={t('dues.publish')} busy={act.busy} onPress={publish} />
          : <Button testID="next" icon="arrow-right" title={t('common:next')} disabled={blocked} onPress={() => { setTried(true); if (missing.length === 0) { setTried(false); setStep(step + 1); } }} />}
      </>
    )}>
      {step === 0 && (
        <>
          <Chips testID="quick" value={names.find((n) => n.title === title)?.value ?? null} onChange={(v) => setTitle(names.find((n) => n.value === v)!.title)} options={names} />
          <Field testID="title" label={t('dues.name')} hint={t('dues.nameHint')} value={title} onChangeText={setTitle} maxLength={80} />
          <MoneyField testID="amount" label={t('dues.amount')} value={amount} onChange={setAmount} />
          <DayPick testID="due" label={t('dues.due')} value={due} onChange={setDue} quick={['in7', 'in15', 'monthEnd']} min={today()} none={t('when.noDate')} />
        </>
      )}
      {step === 1 && (
        <Loaded load={members} empty={t('sum.noHomes')}>
          {() => <><SumCard homes={homes.length} out={out.length} amount={paise ?? 0} /><HomePick homes={homes} out={out} onChange={setOut} /></>}
        </Loaded>
      )}
      {step === 2 && (
        <>
          <Card testID="review">
            <Txt size="title" bold>{title}</Txt>
            <Txt>{t('dues.due')}: {due ? day(due, lang) : t('when.noDate')}</Txt>
          </Card>
          <SumCard homes={homes.length} out={out.length} amount={paise ?? 0} />
          {out.length > 0 && <Txt>{t('common:state.not_included')}: {homes.filter((h) => out.includes(h.id)).map((h) => h.label).join(', ')}</Txt>}
          <Note icon="bullhorn">{t('everyoneTold')}</Note>
          <ErrorNote error={act.error} />
          {act.error?.code === 'OFFLINE' && <Txt>{t('dues.retry')}</Txt>}
        </>
      )}
    </StepScreen>
  );
}
