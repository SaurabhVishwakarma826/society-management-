import { router } from 'expo-router';
import { useState } from 'react';

import { monthStart } from '@/features/officer/helpers';
import { Chips, guard, Heading, Line, Missing, MoneyField, need, useOffice } from '@/features/officer/parts';
import { type Shot, sendPhoto } from '@/features/officer/photo';
import { PhotoPick, PhotoView } from '@/features/officer/photo-box';
import { monthRows } from '@/features/officer/statement';
import { api } from '@/lib/api';
import { day, month as showMonth, rupees, toPaise, today } from '@/lib/format';
import type { MonthCheck } from '@/lib/types';
import { useAction, useLoad } from '@/state/use-load';
import { Button, Card, Confirm, ErrorNote, Icon, Listen, Loaded, Row, Screen, Txt } from '@/ui';

export default guard((c) => c.money, MonthCheckPage);

function MonthCheckPage() {
  const { t, id, lang } = useOffice();
  const load = useLoad(`check:${id}`, async () => { const [rows, checks] = await Promise.all([api.listMoney(id), api.listMonthChecks(id)]); return { rows, checks }; });
  const act = useAction();
  const [month, setMonth] = useState(monthStart(today()));
  const [bank, setBank] = useState('');
  const [cash, setCash] = useState('');
  const [shot, setShot] = useState<Shot | null>(null);
  const [tried, setTried] = useState(false);
  const [ask, setAsk] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [saved, setSaved] = useState<MonthCheck | null>(null);
  const bankPaise = toPaise(bank, true), cashPaise = toPaise(cash, true);
  const both = bankPaise !== null && cashPaise !== null ? bankPaise + cashPaise : null;
  const missing = need(bankPaise === null && t('check.bank'), cashPaise === null && t('check.cash'));

  async function save() {
    if (bankPaise === null || cashPaise === null) return;
    setPhotoFailed(false);
    const ok = await act.run(async () => {
      let path: string | null = null;
      if (shot) { try { path = await sendPhoto(id, shot); } catch (e) { setPhotoFailed(true); throw e; } }
      setSaved(await api.saveMonthCheck({ p_society: id, p_month: month, p_bank_paise: bankPaise, p_cash_paise: cashPaise, p_photo_path: path }));
    });
    if (ok) { setAsk(false); setBank(''); setCash(''); setShot(null); setTried(false); await load.reload(); }
  }
  return (
    <Screen title={t('check.title')} onRefresh={load.reload}>
      <Txt>{t('check.intro')}</Txt>
      {saved && <Result check={saved} title={showMonth(saved.month, lang)} />}
      <Loaded load={load}>
        {({ rows, checks }) => {
          const app = monthRows(rows, month).closing;
          const started = checks.length > 0 || rows.some((r) => r.category === 'opening_balance' && !r.reversed && r.reverses_no === null);
          return (
            <>
              {!started && (
                <Card tone="warn" testID="no-opening">
                  <Txt>{t('check.startNote')}</Txt>
                  <Button testID="add-opening" kind="soft" icon="piggy-bank" title={t('check.startAdd')} onPress={() => router.push('/manage/add-income?category=opening_balance')} />
                </Card>
              )}
              <Chips testID="month" label={t('check.month')} value={month} onChange={setMonth} options={[0, -1, -2].map((n) => monthStart(today(), n)).map((m) => ({ value: m, title: showMonth(m, lang) }))} />
              <Card testID="app-balance"><Txt>{t('check.app')}</Txt><Txt size="big" bold>{rupees(app)}</Txt></Card>
              <MoneyField testID="bank" label={t('check.bank')} hint={t('check.bankHint')} value={bank} onChange={setBank} zero />
              <MoneyField testID="cash" label={t('check.cash')} hint={t('check.cashHint')} value={cash} onChange={setCash} zero />
              <PhotoPick title={`${t('photo.passbook')} (${t('common:optional')})`} shot={shot} onChange={setShot} />
              {tried && <Missing list={missing} />}
              <Button testID="save-check" icon="bank-check" title={t('check.save')} onPress={() => { setTried(true); if (!missing.length) setAsk(true); }} />
              <Heading>{t('check.old')}</Heading>
              {checks.length === 0 && <Txt muted>{t('check.none')}</Txt>}
              {checks.map((c) => (
                <Card key={c.id} testID={`check-${c.month}`}>
                  <Txt bold>{showMonth(c.month, lang)}</Txt>
                  <Compare app={c.app_balance_paise} real={c.bank_paise + c.cash_paise} short />
                  <Txt size="small" muted>{t('check.by', { name: c.checked_by_name, date: day(c.created_at, lang) })}</Txt>
                  {c.photo_path && <PhotoView path={c.photo_path} />}
                </Card>
              ))}
              {/* The comparison comes before saving, so a typing mistake can still be corrected. */}
              <Confirm visible={ask} title={t('check.confirmTitle', { month: showMonth(month, lang) })} body={t('check.confirmBody')} yes={t('check.save')} busy={act.busy} onYes={save} onNo={() => { setAsk(false); act.clear(); setPhotoFailed(false); }}>
                <Compare app={app} real={both ?? 0} />
                {photoFailed && <Txt bold tone="bad">{t('photo.uploadFailed')}</Txt>}
                <ErrorNote error={act.error} />
              </Confirm>
            </>
          );
        }}
      </Loaded>
    </Screen>
  );
}

/** Says what the difference may mean. It never blames anyone. */
function useWords(app: number, real: number) {
  const { t } = useOffice();
  const gap = real - app;
  const amount = { amount: rupees(Math.abs(gap)) };
  return gap === 0 ? { ok: true, head: t('check.match'), why: t('check.matchWhy') } : { ok: false, head: t(gap > 0 ? 'check.more' : 'check.less', amount), why: `${t(gap > 0 ? 'check.moreWhy' : 'check.lessWhy')} ${t('check.calm')}` };
}
function Compare({ app, real, short }: { app: number; real: number; short?: boolean }) {
  const { t } = useOffice();
  const w = useWords(app, real);
  return (
    <>
      <Line label={t('check.app')} value={rupees(app)} />
      <Line label={t('check.total')} value={rupees(real)} />
      <Row style={{ flexWrap: 'nowrap' }}><Icon name={w.ok ? 'check-circle' : 'scale-unbalanced'} /><Txt bold tone={w.ok ? 'good' : 'warn'} style={{ flex: 1 }}>{w.head}</Txt></Row>
      {!short && <Txt>{w.why}</Txt>}
    </>
  );
}
function Result({ check, title }: { check: MonthCheck; title: string }) {
  const app = check.app_balance_paise, real = check.bank_paise + check.cash_paise;
  const w = useWords(app, real);
  return <Card tone={w.ok ? 'good' : 'warn'} testID="check-result"><Txt size="title" bold>{title}</Txt><Compare app={app} real={real} /><Listen text={`${w.head} ${w.why}`} /></Card>;
}
