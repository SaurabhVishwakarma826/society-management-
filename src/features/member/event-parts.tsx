import { useTranslation } from 'react-i18next';

import { day, time } from '@/lib/format';
import type { SocietyEvent } from '@/lib/types';
import { useSociety } from '@/state/session';
import { Card, colors, Icon, type IconName, Pill, Row, Txt } from '@/ui';

export function IconLine({ icon, children }: { icon: IconName; children: string }) {
  return <Row style={{ flexWrap: 'nowrap' }}><Icon name={icon} size={24} color={colors.muted} /><Txt style={{ flex: 1 }}>{children}</Txt></Row>;
}

/** An event stays on top for half a day after it starts. */
export const isOver = (startsAt: string) => new Date(startsAt).getTime() < Date.now() - 12 * 3600000;

export function WhereWhen({ startsAt, place }: { startsAt: string; place: string | null }) {
  const { t } = useTranslation('member');
  const { lang } = useSociety();
  return (
    <>
      <IconLine icon="calendar">{t('events.at', { date: day(startsAt, lang), time: time(startsAt) })}</IconLine>
      {place && <IconLine icon="map-marker">{place}</IconLine>}
    </>
  );
}

export function EventCard({ event, onPress }: { event: SocietyEvent; onPress: () => void }) {
  const { t } = useTranslation('member');
  return (
    <Card testID={`event-${event.id}`} label={event.title} onPress={onPress}>
      <Row style={{ flexWrap: 'nowrap' }}><Txt size="title" bold style={{ flex: 1 }}>{event.title}</Txt><Icon name="chevron-right" /></Row>
      <WhereWhen startsAt={event.starts_at} place={event.place} />
      {event.status === 'cancelled' ? <Pill tone="bad" icon="cancel" title={t('events.cancelled')} />
        : <Pill icon={event.visibility === 'open' ? 'earth' : 'home-group'} title={t(event.visibility === 'open' ? 'events.everyone' : 'events.onlyUs')} />}
    </Card>
  );
}
