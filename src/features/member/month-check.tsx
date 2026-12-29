import { useTranslation } from 'react-i18next';

import { day, month, rupees } from '@/lib/format';
import type { MonthCheck } from '@/lib/types';
import { useSociety } from '@/state/session';
import { Card, colors, Icon, Row, Txt } from '@/ui';
import { PhotoButton } from './parts';

/** Newest check: does the bank and cash agree with the app? */
export function LatestCheck({ checks }: { checks: MonthCheck[] }) {
  const { t } = useTranslation('member');
  const { lang } = useSociety();
  const last = [...checks].sort((a, b) => b.month.localeCompare(a.month) || b.created_at.localeCompare(a.created_at))[0];
  if (!last) return <Card testID="month-check"><Txt muted>{t('money.noCheck')}</Txt></Card>;
  const actual = last.bank_paise + last.cash_paise;
  const gap = actual - last.app_balance_paise;
  const amount = rupees(Math.abs(gap));
  return (
    <Card testID="month-check" tone={gap ? 'warn' : 'good'}>
      <Txt bold>{t('money.check', { month: month(last.month, lang) })}</Txt>
      <Row style={{ justifyContent: 'space-between' }}><Txt>{t('money.inApp')}</Txt><Txt bold>{rupees(last.app_balance_paise)}</Txt></Row>
      <Row style={{ justifyContent: 'space-between' }}><Txt>{t('money.inBank')}</Txt><Txt bold>{rupees(actual)}</Txt></Row>
      <Row style={{ flexWrap: 'nowrap' }}>
        <Icon name={gap ? 'alert-circle' : 'check-circle'} color={gap ? colors.warn : colors.good} />
        <Txt bold style={{ flex: 1 }}>{gap ? t(gap < 0 ? 'money.less' : 'money.more', { amount }) : t('money.match')}</Txt>
      </Row>
      <Txt size="small" muted>{t('money.checkedBy', { name: last.checked_by_name, date: day(last.created_at, lang) })}</Txt>
      {last.photo_path && <PhotoButton testID="check-photo" path={last.photo_path} title={t('money.passbook')} />}
    </Card>
  );
}
