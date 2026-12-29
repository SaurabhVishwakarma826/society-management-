import { useLocalSearchParams } from 'expo-router';

import { guard, Line, Note, useOffice } from '@/features/officer/parts';
import { api } from '@/lib/api';
import { useLoad } from '@/state/use-load';
import { Card, Loaded, Screen, Txt } from '@/ui';

export default guard((c) => c.event, Guests);

function Guests() {
  const { t } = useOffice();
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useLoad(`guests:${id}`, () => api.listGuests(id));
  return (
    <Screen title={t('guests.title')} onRefresh={load.reload}>
      <Note icon="account-cash">{t('guests.note')}</Note>
      <Loaded load={load} empty={t('guests.empty')}>
        {(guests) => (
          <>
            <Card tone="good" testID="guest-total">
              <Txt bold>{t('guests.total')}</Txt>
              <Txt size="big" bold tone="good">{guests.reduce((n, g) => n + g.people_count, 0)}</Txt>
            </Card>
            {guests.map((g) => <Card key={g.id}><Line bold label={g.guest_name} value={t('persons', { count: g.people_count })} /></Card>)}
          </>
        )}
      </Loaded>
    </Screen>
  );
}
