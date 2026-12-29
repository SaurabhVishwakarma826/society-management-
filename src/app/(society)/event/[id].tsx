import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { IconLine, WhereWhen } from '@/features/member/event-parts';
import { Fact } from '@/features/member/parts';
import { api } from '@/lib/api';
import { rupees } from '@/lib/format';
import type { SocietyEvent } from '@/lib/types';
import { useSociety } from '@/state/session';
import { useLoad } from '@/state/use-load';
import { Button, Card, colors, Icon, Listen, Loaded, Pill, Row, Screen, space, Txt } from '@/ui';

export default function EventPage() {
  const { t } = useTranslation('member');
  const { t: c } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { societyId } = useSociety();
  const events = useLoad(societyId && `events:${societyId}`, () => api.listEvents(societyId!));
  const groups = useLoad(societyId && `collections:${societyId}`, () => api.listCollections(societyId!));
  const dues = useLoad(societyId && `dues:${societyId}`, () => api.myDues(societyId!));
  const event = events.data?.find((e) => e.id === id);
  return (
    <Screen title={event?.title ?? t('events.title')} onRefresh={() => Promise.all([events.reload(), groups.reload(), dues.reload()])}>
      <Loaded load={events}>
        {() => !event ? <Card testID="no-event"><Txt muted center>{c('error.NOT_FOUND')}</Txt></Card> : (
          <>
            <About event={event} />
            {event.collection_id ? (
              <>
                <Loaded load={dues}>
                  {(list) => <>{list.filter((d) => d.event_id === id).map((d) => (
                    <Card key={d.charge_id} testID={`my-due-${d.charge_id}`}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Txt bold>{t('events.yours')} ({d.flat_label})</Txt>
                        <Pill tone={!d.included ? 'plain' : d.state === 'paid' ? 'good' : 'warn'} icon={!d.included ? 'minus-circle' : d.state === 'paid' ? 'check-circle' : 'clock-outline'} title={c(`state.${d.included ? d.state : 'not_included'}`)} />
                      </Row>
                      {d.included && <Txt size="big" bold>{rupees(d.amount_paise)}</Txt>}
                      {d.included && d.state !== 'paid' && <Button testID="go-dues" icon="cash" title={t('events.goDues')} onPress={() => router.push('/dues')} />}
                    </Card>
                  ))}</>}
                </Loaded>
                <Loaded load={groups}>
                  {(list) => {
                    const g = list.find((x) => x.collection_id === event.collection_id);
                    return g ? (
                      <Card testID="event-homes">
                        <Txt bold>{t('events.collection')}</Txt>
                        <IconLine icon="home-group">{t('events.homesPaid', { paid: g.homes_paid, total: g.homes_included })}</IconLine>
                        <Row style={{ justifyContent: 'space-between' }}><Txt>{t('events.expected')}</Txt><Txt bold>{rupees(g.expected_paise)}</Txt></Row>
                        <Row style={{ justifyContent: 'space-between' }}><Txt>{t('events.received')}</Txt><Txt bold tone="good">{rupees(g.received_paise)}</Txt></Row>
                      </Card>
                    ) : null;
                  }}
                </Loaded>
              </>
            ) : <Card><Txt>{t('events.free')}</Txt></Card>}
            <Button testID="event-money-link" kind="soft" icon="safe" title={t('events.seeMoney')} onPress={() => router.push({ pathname: '/money', params: { event: event.id, title: event.title } })} />
            {event.can_manage && <ForCommittee event={event} />}
          </>
        )}
      </Loaded>
    </Screen>
  );
}

function About({ event: e }: { event: SocietyEvent }) {
  const { t } = useTranslation('member');
  return (
    <>
      {e.status === 'cancelled' && <Card tone="bad" testID="event-cancelled"><Row style={{ flexWrap: 'nowrap' }}><Icon name="cancel" color={colors.bad} /><View style={{ flex: 1 }}><Txt bold tone="bad">{t('events.cancelled')}</Txt><Txt>{t('events.cancelledBody')}</Txt></View></Row></Card>}
      <Card testID="event-about">
        <WhereWhen startsAt={e.starts_at} place={e.place} />
        <Pill icon={e.visibility === 'open' ? 'earth' : 'home-group'} title={t(e.visibility === 'open' ? 'events.everyone' : 'events.onlyUs')} />
        {e.amount_paise !== null && <IconLine icon="cash">{t('events.perHome', { amount: rupees(e.amount_paise) })}</IconLine>}
        {e.leftover_note && <Fact label={t('events.leftover')}>{e.leftover_note}</Fact>}
        {e.details && <><Txt>{e.details}</Txt><Listen text={`${e.title}. ${e.details}`} /></>}
      </Card>
    </>
  );
}

function ForCommittee({ event: e }: { event: SocietyEvent }) {
  const { t } = useTranslation('member');
  const active = e.status === 'active';
  return (
    <View testID="event-committee" style={{ gap: space.s }}>
      <Txt size="title" bold>{t('events.committee')}</Txt>
      {e.collection_id && <Button testID="manage-homes" kind="soft" icon="home-group" title={t('events.homesList')} onPress={() => router.push({ pathname: '/manage/collection/[id]', params: { id: e.collection_id! } })} />}
      <Button testID="manage-spend" kind="soft" icon="cart" title={t('events.spend')} onPress={() => router.push({ pathname: '/manage/add-expense', params: { event: e.id } })} />
      {e.visibility === 'open' && <Button testID="manage-guests" kind="soft" icon="account-multiple" title={t('events.guests')} onPress={() => router.push({ pathname: '/manage/guests', params: { id: e.id } })} />}
      {active && <Button testID="manage-edit" kind="soft" icon="pencil" title={t('events.edit')} onPress={() => router.push({ pathname: '/manage/edit-event', params: { id: e.id } })} />}
    </View>
  );
}
