import { router } from 'expo-router';

import { guard, Line, useOffice } from '@/features/officer/parts';
import { api } from '@/lib/api';
import { day, rupees } from '@/lib/format';
import type { CollectionTotals } from '@/lib/types';
import { useLoad } from '@/state/use-load';
import { Button, Card, Icon, Loaded, Pill, Row, Screen, Txt } from '@/ui';

export default guard((c) => c.officer, Collections);

/** Things to check first, cancelled ones last. */
const rank = (c: CollectionTotals) => (c.can_manage && c.homes_waiting ? 0 : c.status === 'open' ? 1 : 2);

function Collections() {
  const { t, id, lang, can } = useOffice();
  const load = useLoad(`collections:${id}`, () => api.listCollections(id));
  return (
    <Screen title={t('collections.title')} onRefresh={load.reload} footer={can.money ? <Button testID="new-dues" icon="plus" title={t('manage.newDues')} onPress={() => router.push('/manage/new-dues')} /> : undefined}>
      <Loaded load={load} empty={t('collections.empty')}>
        {(all) => [...all].sort((a, b) => rank(a) - rank(b)).map((c) => (
          <Card key={c.collection_id} testID={`collection-${c.title}`} label={c.title} onPress={() => router.push(`/manage/collection/${c.collection_id}`)}>
            <Row style={{ flexWrap: 'nowrap' }}><Txt bold style={{ flex: 1 }}>{c.title}</Txt><Icon name="chevron-right" /></Row>
            <Row>
              {c.status === 'cancelled' ? <Pill tone="bad" icon="close-circle" title={t('collections.cancelled')} /> : <Pill icon={c.event_id ? 'party-popper' : 'home-city'} title={t(c.event_id ? 'collections.event' : 'collections.maintenance')} />}
              {c.can_manage && c.homes_waiting > 0 && <Pill tone="warn" icon="clock-outline" title={t('collections.toCheck', { homes: t('homes', { count: c.homes_waiting }) })} />}
            </Row>
            <Txt>{t('collections.paid', { paid: c.homes_paid, all: c.homes_included })}</Txt>
            <Line label={t('collections.received')} value={rupees(c.received_paise)} />
            <Line label={t('collections.expected')} value={rupees(c.expected_paise)} />
            {c.due_on && c.status === 'open' && <Txt muted>{t('collections.lastDate', { date: day(c.due_on, lang) })}</Txt>}
          </Card>
        ))}
      </Loaded>
    </Screen>
  );
}
