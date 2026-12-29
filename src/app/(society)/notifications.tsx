import { type Href, router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ShortList } from '@/features/member/parts';
import { api } from '@/lib/api';
import { day, rupees, time } from '@/lib/format';
import type { AppNotification, NotificationType } from '@/lib/types';
import { useSociety } from '@/state/session';
import { useLoad } from '@/state/use-load';
import { Card, Icon, type IconName, Loaded, Pill, Row, Screen, Txt } from '@/ui';

const ICONS: Record<NotificationType, IconName> = {
  notice: 'bullhorn', event: 'party-popper', due: 'cash-clock', payment_confirmed: 'check-circle', payment_rejected: 'alert-circle', payment_reversed: 'undo-variant',
  join_request: 'account-question', joined: 'account-plus', powers_needed: 'shield-account', expense_waiting: 'cart', payment_disputed: 'flag', member_blocked: 'account-cancel',
};

function target({ type, params: p }: AppNotification): Href {
  switch (type) {
    case 'notice': return '/notices';
    case 'event': return p.event_id ? { pathname: '/event/[id]', params: { id: String(p.event_id) } } : '/events';
    case 'payment_confirmed': return p.ledger_id ? { pathname: '/receipt/[id]', params: { id: String(p.ledger_id) } } : '/dues';
    case 'due': case 'payment_rejected': case 'payment_reversed': return '/dues';
    case 'join_request': case 'member_blocked': return '/manage/requests';
    case 'joined': case 'powers_needed': return '/manage/people';
    case 'expense_waiting': return '/manage/approvals';
    case 'payment_disputed': return p.collection_id ? { pathname: '/manage/collection/[id]', params: { id: String(p.collection_id) } } : '/money';
  }
}

export default function Notifications() {
  const { t } = useTranslation('member');
  const { societyId, lang } = useSociety();
  const load = useLoad(societyId && `messages:${societyId}`, () => api.listNotifications(societyId!));
  const hasNew = !!load.data?.some((m) => !m.read_at);
  // Marked after they are on screen; the "New" labels stay until the list loads again.
  const marked = useRef<string | null>(null);
  useEffect(() => {
    if (!hasNew || !societyId || marked.current === societyId) return;
    marked.current = societyId;
    api.markNotificationsRead(societyId).catch(() => { marked.current = null; });
  }, [hasNew, societyId, load.data]);
  const words = (m: AppNotification) => {
    const p = m.params;
    return t(`messages.${m.type}`, { title: p.title ?? '', name: p.name ?? '', flat: p.flat ?? '', by: p.by ?? '', amount: rupees(Number(p.amount_paise ?? 0)) });
  };
  return (
    <Screen title={t('messages.title')} onRefresh={load.reload}>
      <Loaded load={load} empty={t('messages.empty')}>
        {(list) => (
          <ShortList items={list.filter((m) => m.type in ICONS)}>
            {(m) => (
              <Card key={m.id} testID={`message-${m.id}`} label={words(m)} onPress={() => router.push(target(m))}>
                <Row style={{ flexWrap: 'nowrap' }}>
                  <Icon name={ICONS[m.type]} size={34} />
                  <View style={{ flex: 1 }}>
                    <Txt bold={!m.read_at}>{words(m)}</Txt>
                    <Txt size="small" muted>{day(m.created_at, lang)}, {time(m.created_at)}</Txt>
                  </View>
                  <Icon name="chevron-right" />
                </Row>
                {!m.read_at && <Pill tone="warn" icon="circle-medium" title={t('messages.isNew')} />}
              </Card>
            )}
          </ShortList>
        )}
      </Loaded>
    </Screen>
  );
}
