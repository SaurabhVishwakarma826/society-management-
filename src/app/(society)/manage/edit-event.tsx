import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { indiaParts } from '@/features/officer/helpers';
import { guard, Missing, Note, useOffice } from '@/features/officer/parts';
import { DayPick, TimePick } from '@/features/officer/when';
import { api } from '@/lib/api';
import { indiaInstant, isPast } from '@/lib/format';
import type { SocietyEvent } from '@/lib/types';
import { useAction, useLoad } from '@/state/use-load';
import { Button, Confirm, ErrorNote, Field, Loaded, Screen } from '@/ui';

export default guard((c) => c.event, EditEvent);

function EditEvent() {
  const { t, id: societyId } = useOffice();
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useLoad(`event:${id}`, async () => (await api.listEvents(societyId)).find((e) => e.id === id) ?? 'gone' as const);
  return (
    <Screen title={t('event.editTitle')}>
      <Loaded load={load}>
        {(e) => {
          if (e === 'gone') return <Note icon="calendar-remove" testID="gone">{t('event.gone')}</Note>;
          if (!e.can_manage) return <Note icon="lock" tone="warn" testID="no-access">{t('noAccess.body')}</Note>;
          return e.status === 'cancelled' ? <Note icon="calendar-remove" tone="warn" testID="cancelled">{t('event.cancelled')}</Note> : <Form e={e} />;
        }}
      </Loaded>
    </Screen>
  );
}

function Form({ e }: { e: SocietyEvent }) {
  const { t } = useOffice();
  const act = useAction();
  const old = indiaParts(e.starts_at);
  const [title, setTitle] = useState(e.title);
  const [details, setDetails] = useState(e.details ?? '');
  const [place, setPlace] = useState(e.place ?? '');
  const [date, setDate] = useState<string | null>(old.date);
  const [hhmm, setHhmm] = useState(old.hhmm);
  const [ask, setAsk] = useState<'save' | 'cancel' | null>(null);
  const [tried, setTried] = useState(false);
  const missing = title.trim() ? [] : [t('event.name')];
  const moved = date !== old.date || hhmm !== old.hhmm;
  const past = moved && !!date && isPast(indiaInstant(date, hhmm));
  const go = async (fn: () => Promise<unknown>) => { if (await act.run(fn)) { setAsk(null); router.back(); } };
  const close = () => { setAsk(null); act.clear(); };
  return (
    <>
      <Field testID="title" label={t('event.name')} value={title} onChangeText={setTitle} maxLength={80} />
      <Field testID="details" label={`${t('event.details')} (${t('common:optional')})`} value={details} onChangeText={setDetails} multiline maxLength={1000} />
      <DayPick label={t('event.date')} value={date} onChange={setDate} quick={['today', 'tomorrow', 'sunday']} />
      <TimePick label={t('event.time')} value={hhmm} onChange={setHhmm} />
      {past && <Note icon="alert" tone="warn">{t('event.past')}</Note>}
      <Field testID="place" label={`${t('event.place')} (${t('common:optional')})`} value={place} onChangeText={setPlace} maxLength={120} />
      {tried && <Missing list={missing} />}
      <Button testID="save-event" icon="check" title={t('common:save')} disabled={past} onPress={() => { setTried(true); if (missing.length === 0) setAsk('save'); }} />
      <Button testID="cancel-event" kind="danger" icon="calendar-remove" title={t('event.cancel')} onPress={() => setAsk('cancel')} />
      <Confirm visible={ask === 'save'} title={t('event.editTell')} body={t('event.editTellBody')} yes={t('common:save')} busy={act.busy} onNo={close}
        onYes={() => go(() => api.updateEvent({ p_event: e.id, p_title: title.trim(), p_details: details.trim() || null, p_place: place.trim() || null, p_starts_at: moved && date ? indiaInstant(date, hhmm) : e.starts_at }))}>
        <ErrorNote error={act.error} />
      </Confirm>
      <Confirm visible={ask === 'cancel'} danger title={t('event.cancelTitle', { title: e.title })} body={t('event.cancelBody')} yes={t('event.cancelYes')} busy={act.busy} onNo={close} onYes={() => go(() => api.cancelEvent(e.id))}>
        <ErrorNote error={act.error} />
      </Confirm>
    </>
  );
}
