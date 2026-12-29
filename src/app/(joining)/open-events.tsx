import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { IconLine, isOver, WhereWhen } from '@/features/member/event-parts';
import { PeopleCount, ShortList } from '@/features/member/parts';
import { api } from '@/lib/api';
import type { PublicEvent } from '@/lib/types';
import { useSession } from '@/state/session';
import { useAction, useLoad } from '@/state/use-load';
import { Button, Card, Confirm, ErrorNote, Field, Listen, Loaded, Pill, Screen, Txt } from '@/ui';

export default function OpenEvents() {
  const { t } = useTranslation('member');
  const { session } = useSession();
  const load = useLoad(session ? `open-events:${session.user.id}` : null, api.listPublicEvents);
  return (
    <Screen title={t('open.title')} onRefresh={load.reload}>
      <Txt>{t('open.intro')}</Txt>
      <Card tone="good" testID="no-money"><IconLine icon="hand-coin">{t('open.noMoney')}</IconLine></Card>
      <Loaded load={load} empty={t('open.empty')} isEmpty={(d) => !d.some(isShown)}>
        {(all) => <ShortList items={all.filter(isShown)}>{(e) => <OpenEvent key={e.event_id} event={e} onChanged={load.reload} />}</ShortList>}
      </Loaded>
    </Screen>
  );
}
/** A cancelled event matters only to someone who said they would come. */
const isShown = (e: PublicEvent) => !isOver(e.starts_at) && (e.status === 'active' || !!e.my_people_count);

function OpenEvent({ event: e, onChanged }: { event: PublicEvent; onChanged: () => Promise<void> }) {
  const { t } = useTranslation('member');
  const { session, me, memberships } = useSession();
  const { busy, error, run, clear } = useAction();
  const [form, setForm] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [name, setName] = useState(me?.full_name ?? String(session?.user.user_metadata?.full_name ?? ''));
  const [people, setPeople] = useState(e.my_people_count ?? 1);
  const own = !!memberships?.some((m) => m.society.id === e.society_id);
  const going = e.my_people_count;
  const id = e.event_id;
  return (
    <Card testID={`open-event-${id}`}>
      <Txt size="title" bold>{e.title}</Txt>
      <IconLine icon="home-group">{t('open.by', { society: [e.society_name, e.city].filter(Boolean).join(', ') })}</IconLine>
      <WhereWhen startsAt={e.starts_at} place={e.place} />
      {e.details && <><Txt>{e.details}</Txt><Listen text={`${e.title}. ${e.details}`} /></>}
      {e.status === 'cancelled' ? <><Pill tone="bad" icon="cancel" title={t('events.cancelled')} /><Txt>{t('events.cancelledBody')}</Txt></>
        : own ? <Txt muted>{t('open.own')}</Txt>
          : form ? (
            <>
              <Field testID={`guest-name-${id}`} label={t('open.name')} value={name} onChangeText={(v) => { setName(v); clear(); }} autoComplete="name" maxLength={80} />
              <PeopleCount label={t('open.people')} hint={t('open.peopleHint')} value={people} onChange={setPeople} />
              <Txt size="small" muted>{t('open.share')}</Txt>
              <ErrorNote error={error} />
              <Button testID={`guest-send-${id}`} icon="check" title={t('open.send')} busy={busy} disabled={!name.trim()}
                onPress={() => run(async () => { await api.joinPublicEvent(id, name.trim(), people); await onChanged(); setForm(false); })} />
              <Button testID={`guest-close-${id}`} kind="soft" title={t('close')} disabled={busy} onPress={() => { setForm(false); clear(); }} />
            </>
          ) : going ? (
            <>
              <Card tone="good" testID={`going-${id}`}><IconLine icon="check-circle">{t('open.coming', { count: going })}</IconLine></Card>
              <ErrorNote error={error} />
              <Button testID={`guest-change-${id}`} kind="soft" icon="pencil" title={t('open.change')} onPress={() => { setPeople(going); setForm(true); }} />
              <Button testID={`guest-cancel-${id}`} kind="danger" icon="close" title={t('open.cancel')} onPress={() => setLeaving(true)} />
            </>
          ) : <Button testID={`guest-join-${id}`} icon="hand-wave" title={t('open.join')} onPress={() => setForm(true)} />}
      {own && me?.society.id === e.society_id && <Button testID={`own-event-${id}`} kind="soft" icon="calendar" title={t('openIt')} onPress={() => router.push({ pathname: '/event/[id]', params: { id } })} />}
      <Confirm visible={leaving} title={t('open.cancelTitle')} body={t('open.cancelBody')} yes={t('open.cancelYes')} busy={busy} onNo={() => setLeaving(false)}
        onYes={async () => { await run(async () => { await api.leavePublicEvent(id); await onChanged(); }); setLeaving(false); }} />
    </Card>
  );
}
