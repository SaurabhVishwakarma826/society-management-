import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { MoneyEntry } from '@/features/member/money-entry';
import { LatestCheck } from '@/features/member/month-check';
import { ShortList } from '@/features/member/parts';
import { api } from '@/lib/api';
import { rupees } from '@/lib/format';
import type { MoneySummary } from '@/lib/types';
import { useSociety } from '@/state/session';
import { useLoad } from '@/state/use-load';
import { Button, Card, Loaded, Row, Screen, Txt } from '@/ui';

export default function Money() {
  const { t } = useTranslation('member');
  const { societyId } = useSociety();
  const params = useLocalSearchParams<{ event?: string; title?: string }>();
  const event = params.event || null;
  const key = societyId && `${societyId}:${event ?? 'all'}`;
  const totals = useLoad(key && `totals:${key}`, () => api.moneySummary(societyId!, event));
  const rows = useLoad(key && `money:${key}`, () => api.listMoney(societyId!, event));
  // The bank balance covers the whole society, so it says nothing about one event.
  const checks = useLoad(event ? null : key && `checks:${key}`, () => api.listMonthChecks(societyId!));
  const reload = () => Promise.all([totals.reload(), rows.reload(), checks.reload()]);
  return (
    <Screen title={event && params.title ? params.title : t('money.title')} onRefresh={reload}>
      {event && <Card testID="event-money"><Txt>{t('money.forEvent')}</Txt><Button testID="all-money" kind="soft" icon="safe" title={t('money.seeAll')} onPress={() => router.push('/money')} /></Card>}
      <Loaded load={totals}>{(d) => <Totals d={d} />}</Loaded>
      {!event && <Loaded load={checks}>{(d) => <LatestCheck checks={d} />}</Loaded>}
      <Txt size="title" bold>{t('money.entries')}</Txt>
      <Loaded load={rows} empty={t('money.empty')}>
        {(list) => <ShortList items={list}>{(r) => <MoneyEntry key={r.id} row={r} onChanged={reload} />}</ShortList>}
      </Loaded>
    </Screen>
  );
}

function Totals({ d }: { d: MoneySummary }) {
  const { t: c } = useTranslation();
  const line = (id: string, label: string, paise: number, big?: boolean) => (
    <Row style={{ justifyContent: 'space-between' }}><Txt size={big ? 'title' : 'body'} bold={big}>{label}</Txt><Txt size="big" bold tone={big ? (paise < 0 ? 'bad' : 'good') : 'plain'}>{rupees(paise)}</Txt></Row>
  );
  return (
    <Card testID="money-totals">
      {line('collected', c('money.collected'), d.collected_paise)}
      {line('spent', c('money.spent'), d.spent_paise)}
      {line('left', c('money.left'), d.left_paise, true)}
    </Card>
  );
}
