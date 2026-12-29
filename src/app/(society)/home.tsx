import { router, useFocusEffect } from 'expo-router';
import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { sumDues } from '@/features/member/dues';
import { HeadButton } from '@/features/member/parts';
import { api } from '@/lib/api';
import { day, rupees, today } from '@/lib/format';
import type { MyDue } from '@/lib/types';
import { useSociety } from '@/state/session';
import { useLoad } from '@/state/use-load';
import { Card, Choice, colors, Icon, Loaded, Row, Screen, space, Tile, Tiles, Txt } from '@/ui';

export default function Home() {
  const { t } = useTranslation('member');
  const { t: c } = useTranslation();
  const { me, memberships, societyId, can, chooseMembership, refresh } = useSociety();
  // Someone who was blocked or removed leaves this page, and a newly approved post shows its work.
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  const [choosing, setChoosing] = useState(false);
  const dues = useLoad(societyId && `dues:${societyId}`, () => api.myDues(societyId!));
  const messages = useLoad(societyId && `messages:${societyId}`, () => api.listNotifications(societyId!));
  if (!me) return null;
  const unread = messages.data?.filter((m) => !m.read_at).length ?? 0;
  return (
    <Screen title={me.society.name} back={false} onRefresh={() => Promise.all([refresh(), dues.reload(), messages.reload()])} right={(
      <Row style={{ flexWrap: 'nowrap', gap: 0 }}>
        <HeadButton testID="bell" icon="bell" title={t('home.messages')} label={unread ? t('home.messagesNew', { n: unread }) : undefined} badge={unread} onPress={() => router.push('/notifications')} />
        <HeadButton testID="settings" icon="cog" title={t('home.settings')} onPress={() => router.push('/settings')} />
      </Row>
    )}>
      {memberships && memberships.length > 1 && (choosing ? (
        <Choice label={t('home.chooseHome')} value={me.member_id} options={memberships.map((m) => ({ value: m.member_id, title: m.society.name, hint: t('flat', { flat: m.flat_label }), icon: 'home' as const }))}
          onChange={(id) => { setChoosing(false); void chooseMembership(id); }} />
      ) : (
        <Card testID="switch-society" label={`${me.society.name}, ${t('flat', { flat: me.flat_label })}. ${t('change')}`} onPress={() => setChoosing(true)}>
          <Row style={{ flexWrap: 'nowrap' }}><Icon name="home" /><Txt style={{ flex: 1 }}>{t('flat', { flat: me.flat_label })}</Txt><Icon name="swap-horizontal" /><Txt bold>{t('change')}</Txt></Row>
        </Card>
      ))}
      {me.role !== 'member' && !me.powers_approved && (
        <Card tone="warn" testID="needs-approval"><Row style={{ flexWrap: 'nowrap' }}><Icon name="account-clock" color={colors.warn} /><Txt style={{ flex: 1 }}>{t('home.needsApproval', { role: me.post_name || c(`role.${me.role}`) })}</Txt></Row></Card>
      )}
      <Loaded load={dues}>{(list) => <DuesCard dues={list} />}</Loaded>
      <Tiles>
        <Tile testID="tile-dues" icon="cash" title={t('home.dues')} onPress={() => router.push('/dues')} />
        <Tile testID="tile-money" icon="safe" title={t('home.money')} onPress={() => router.push('/money')} />
        <Tile testID="tile-events" icon="party-popper" title={t('home.events')} onPress={() => router.push('/events')} />
        <Tile testID="tile-notices" icon="bullhorn" title={t('home.notices')} onPress={() => router.push('/notices')} />
        <Tile testID="tile-members" icon="account-group" title={t('home.members')} onPress={() => router.push('/members')} />
        <Tile testID="tile-help" icon="help-circle" title={t('home.help')} onPress={() => router.push('/help')} />
        {can.officer && <Tile testID="tile-manage" icon="clipboard-account" title={t('home.manage')} onPress={() => router.push('/manage')} />}
      </Tiles>
    </Screen>
  );
}

/** Answers the one question most people open the app for. */
function DuesCard({ dues }: { dues: MyDue[] }) {
  const { t } = useTranslation('member');
  const { lang } = useSociety();
  const { count, total, firstDate, waiting } = sumDues(dues);
  const amount = rupees(total);
  const date = firstDate && day(firstDate, lang);
  const title = !count ? t('home.none') : count > 1 || !firstDate ? t('home.pay', { amount })
    : t(firstDate < today() ? 'home.payWas' : 'home.payBy', { amount, date });
  return (
    <Card testID="dues-card" tone={count ? 'warn' : 'good'} label={`${title}. ${t('home.seeDues')}`} onPress={() => router.push('/dues')}>
      <Row style={{ flexWrap: 'nowrap', gap: space.m }}>
        <Icon name={count ? 'cash-clock' : 'check-circle'} size={48} color={count ? colors.warn : colors.good} />
        <View style={{ flex: 1 }}>
          <Txt size="title" bold>{title}</Txt>
          {count > 1 && <Txt>{date ? t('home.several', { n: count, date }) : t('home.severalNoDate', { n: count })}</Txt>}
          {!count && !waiting && <Txt>{t('home.noneBody')}</Txt>}
          {!!waiting && <Txt>{t('home.waiting', { amount: rupees(waiting) })}</Txt>}
        </View>
        <Icon name="chevron-right" />
      </Row>
    </Card>
  );
}
