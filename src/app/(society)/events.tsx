import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EventCard, isOver } from '@/features/member/event-parts';
import { ShortList } from '@/features/member/parts';
import { api } from '@/lib/api';
import type { SocietyEvent } from '@/lib/types';
import { useSociety } from '@/state/session';
import { useLoad } from '@/state/use-load';
import { Button, Card, Loaded, Screen, Txt } from '@/ui';

export default function Events() {
  const { t } = useTranslation('member');
  const { societyId, can } = useSociety();
  const load = useLoad(societyId && `events:${societyId}`, () => api.listEvents(societyId!));
  const card = (e: SocietyEvent) => <EventCard key={e.id} event={e} onPress={() => router.push({ pathname: '/event/[id]', params: { id: e.id } })} />;
  return (
    <Screen title={t('events.title')} onRefresh={load.reload}>
      <Txt size="title" bold>{t('events.ours')}</Txt>
      {can.event && <Button testID="new-event" kind="soft" icon="plus" title={t('events.add')} onPress={() => router.push('/manage/new-event')} />}
      <Loaded load={load}>
        {(all) => {
          const next = all.filter((e) => !isOver(e.starts_at)).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
          return next.length ? <ShortList items={next}>{card}</ShortList> : <Card testID="no-events"><Txt muted center>{t('events.noOurs')}</Txt></Card>;
        }}
      </Loaded>
      <Txt size="title" bold>{t('events.others')}</Txt>
      <Card>
        <Txt>{t('events.othersBody')}</Txt>
        <Button testID="see-open-events" kind="soft" icon="earth" title={t('events.seeOpen')} onPress={() => router.push('/open-events')} />
      </Card>
      {load.data?.some((e) => isOver(e.starts_at)) && (
        <>
          <Txt size="title" bold>{t('events.earlier')}</Txt>
          <ShortList step={5} items={load.data.filter((e) => isOver(e.starts_at)).sort((a, b) => b.starts_at.localeCompare(a.starts_at))}>{card}</ShortList>
        </>
      )}
    </Screen>
  );
}
