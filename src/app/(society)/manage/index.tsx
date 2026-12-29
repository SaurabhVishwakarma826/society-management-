import { type Href, router } from 'expo-router';

import { Heading, guard, useOffice } from '@/features/officer/parts';
import { api } from '@/lib/api';
import { useLoad } from '@/state/use-load';
import { ErrorNote, type IconName, Screen, Tile, Tiles } from '@/ui';

export default guard((c) => c.officer, Manage);

function Manage() {
  const { t, id, me, can } = useOffice();
  // The tiles never wait for these numbers.
  const waiting = useLoad(`manage:${me.member_id}`, async () => {
    const [requests, members, collections, spending] = await Promise.all([
      can.admin ? api.listJoinRequests(id) : [], can.admin ? api.listMembers(id) : [], api.listCollections(id), can.money ? api.listExpenseRequests(id) : [],
    ]);
    return {
      requests: requests.length,
      powers: members.filter((m) => m.joined && !m.powers_approved && m.role !== 'member' && !m.is_me).length,
      payments: collections.filter((c) => c.can_manage && c.status === 'open').reduce((n, c) => n + c.homes_waiting, 0),
      spending: spending.filter((e) => !e.mine).length,
    };
  });
  const n = waiting.data;
  const tile = (key: string, icon: IconName, href: Href, badge?: number) => <Tile key={key} testID={`tile-${key}`} title={t(`manage.${key}`)} icon={icon} badge={badge} onPress={() => router.push(href)} />;
  return (
    <Screen title={t('manage.title')} onRefresh={waiting.reload}>
      <ErrorNote error={waiting.error} onRetry={waiting.reload} />
      <Heading>{t('manage.money')}</Heading>
      <Tiles>
        {tile('collections', 'cash-check', '/manage/collections', n?.payments)}
        {can.money && tile('approvals', 'check-decagram', '/manage/approvals', n?.spending)}
        {tile('addExpense', 'cash-minus', '/manage/add-expense')}
        {can.money && tile('newDues', 'home-plus', '/manage/new-dues')}
        {can.money && tile('addIncome', 'cash-plus', '/manage/add-income')}
        {can.money && tile('monthCheck', 'bank-check', '/manage/month-check')}
      </Tiles>
      {can.admin && (
        <>
          <Heading>{t('manage.peopleHead')}</Heading>
          <Tiles>
            {tile('people', 'account-group', '/manage/people')}
            {tile('requests', 'account-question', '/manage/requests', n?.requests)}
            {!!n?.powers && tile('powers', 'shield-check', '/manage/people', n.powers)}
          </Tiles>
        </>
      )}
      {can.event && (
        <>
          <Heading>{t('manage.eventsHead')}</Heading>
          <Tiles>
            {tile('newEvent', 'calendar-plus', '/manage/new-event')}
            {can.notice && tile('newNotice', 'bullhorn', '/manage/new-notice')}
          </Tiles>
        </>
      )}
      {(can.admin || can.money) && (
        <>
          <Heading>{t('manage.societyHead')}</Heading>
          <Tiles>{tile('society', 'office-building-cog', '/manage/society')}</Tiles>
        </>
      )}
    </Screen>
  );
}
