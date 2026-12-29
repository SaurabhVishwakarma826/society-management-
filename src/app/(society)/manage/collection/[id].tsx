import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable } from 'react-native';

import { guard, Heading, Line, MethodPick, Missing, MoneyField, Note, useOffice } from '@/features/officer/parts';
import { api } from '@/lib/api';
import { day, rupees, toPaise } from '@/lib/format';
import type { Charge, CollectionTotals, Method } from '@/lib/types';
import { useAction, useLoad } from '@/state/use-load';
import { Button, Card, Confirm, ErrorNote, Field, Icon, type IconName, Loaded, Row, Screen, TAP, Txt } from '@/ui';

export default guard((c) => c.officer, Collection);

type Ask = { kind: 'got' | 'not' | 'out' | 'in' | 'fix'; home: Charge } | { kind: 'amount' | 'cancel' };

function Collection() {
  const { t, id: societyId, lang } = useOffice();
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useLoad(`collection:${id}`, async () => {
    const c = (await api.listCollections(societyId)).find((x) => x.collection_id === id);
    return c ? { c, homes: c.can_manage ? await api.listCharges(id) : [] } : 'gone' as const;
  });
  const [ask, setAsk] = useState<Ask | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const done = async () => { setAsk(null); setOpen(null); await load.reload(); };
  return (
    <Screen title={load.data && load.data !== 'gone' ? load.data.c.title : t('collections.title')} onRefresh={load.reload}>
      <Loaded load={load}>
        {(d) => {
          if (d === 'gone') return <Note icon="cash-remove" testID="gone">{t('collections.gone')}</Note>;
          const { c, homes } = d;
          const active = c.status === 'open';
          const row = (h: Charge) => <Home key={h.id} h={h} active={active} open={open === h.id} onToggle={() => setOpen(open === h.id ? null : h.id)} onAsk={(kind) => setAsk({ kind, home: h })} />;
          const part = (title: string, list: Charge[], empty?: ReactNode) => (list.length || empty ? <><Heading>{title} ({list.length})</Heading>{list.length ? list.map(row) : empty}</> : null);
          const included = homes.filter((h) => h.included);
          return (
            <>
              <Card testID="totals">
                {!active && <Txt bold tone="bad">{t('collections.cancelled')}</Txt>}
                <Txt>{t('collections.each', { amount: rupees(c.amount_paise) })}{c.due_on ? ` · ${t('collections.lastDate', { date: day(c.due_on, lang) })}` : ''}</Txt>
                <Txt bold>{t('collections.paid', { paid: c.homes_paid, all: c.homes_included })}</Txt>
                <Line label={t('collections.expected')} value={rupees(c.expected_paise)} />
                <Line label={t('collections.received')} value={rupees(c.received_paise)} />
                {active && <Line label={t('collections.toCome')} value={rupees(Math.max(0, c.expected_paise - c.received_paise))} bold />}
              </Card>
              {!c.can_manage ? <Note icon="eye">{t('collections.notYours')}</Note> : (
                <>
                  {part(t('collections.check'), included.filter((h) => h.state === 'waiting'), <Txt muted>{t('collections.noWaiting')}</Txt>)}
                  {part(t('collections.unpaid'), included.filter((h) => h.state === 'due'))}
                  {part(t('collections.paidHead'), included.filter((h) => h.state === 'paid'))}
                  {part(t('collections.out'), homes.filter((h) => !h.included))}
                  {active && (
                    <>
                      <Button testID="change-amount" kind="soft" icon="pencil" title={t('collections.changeAmount')} onPress={() => setAsk({ kind: 'amount' })} />
                      <Button testID="cancel-collection" kind="danger" icon="cash-remove" title={t('collections.cancel')} onPress={() => setAsk({ kind: 'cancel' })} />
                    </>
                  )}
                </>
              )}
              {ask && <Question ask={ask} c={c} homes={homes} onDone={done} onClose={() => setAsk(null)} />}
            </>
          );
        }}
      </Loaded>
    </Screen>
  );
}

/** Homes waiting for a check show their buttons at once. Others open with a tap, to keep a long list short. */
function Home({ h, active, open, onToggle, onAsk }: { h: Charge; active: boolean; open: boolean; onToggle: () => void; onAsk: (kind: 'got' | 'not' | 'out' | 'in' | 'fix') => void }) {
  const { t } = useOffice();
  const waiting = h.included && h.state === 'waiting';
  const looks: { icon: IconName; word: string } = !h.included ? { icon: 'home-minus', word: 'not_included' } : { icon: h.state === 'paid' ? 'check-circle' : h.state === 'waiting' ? 'clock-outline' : 'cash-clock', word: h.state };
  const button = (kind: 'got' | 'not' | 'out' | 'in' | 'fix', icon: IconName, title: string, look: 'main' | 'soft' | 'danger') => <Button testID={`${kind}-${h.flat_label}`} icon={icon} kind={look} title={title} onPress={() => onAsk(kind)} />;
  const own = <Row style={{ flexWrap: 'nowrap' }}><Icon name="lock" /><Txt style={{ flex: 1 }}>{t('collections.own')}</Txt></Row>;
  const actions = waiting ? (h.is_mine ? own : <>{button('got', 'check', t('collections.gotIt'), 'main')}{button('not', 'close-circle', t('collections.notGot'), 'danger')}</>)
    : h.state === 'paid' ? (h.is_mine ? own : button('fix', 'undo', t('collections.fix'), 'soft'))
      : !active ? null
        : !h.included ? button('in', 'home-plus', t('collections.putBack'), 'soft')
          : <>{h.is_mine ? own : button('got', 'check', t('collections.mark'), 'main')}{button('out', 'home-minus', t('collections.leaveOut'), 'soft')}</>;
  return (
    <Card tone={waiting ? 'warn' : 'plain'} testID={`charge-${h.flat_label}`}>
      <Pressable testID={`home-${h.flat_label}`} disabled={waiting || !actions} accessibilityRole="button" accessibilityState={{ expanded: waiting || open }} aria-expanded={waiting || open} accessibilityLabel={`${t('flat', { flat: h.flat_label })}, ${h.people}, ${t(`common:state.${looks.word}`)}`} onPress={onToggle}
        style={{ minHeight: TAP, justifyContent: 'center' }}>
        <Row style={{ flexWrap: 'nowrap' }}>
          <Txt bold style={{ flex: 1 }}>{t('flat', { flat: h.flat_label })}{h.is_mine ? ` (${t('you')})` : ''}</Txt>
          {h.included && <Txt bold>{rupees(h.amount_paise)}</Txt>}
          {!waiting && !!actions && <Icon name={open ? 'chevron-up' : 'chevron-down'} />}
        </Row>
        {!!h.people && <Txt size="small" muted>{h.people}</Txt>}
        <Row><Icon name={looks.icon} size={20} /><Txt size="small" bold>{t(`common:state.${looks.word}`)}</Txt></Row>
      </Pressable>
      {waiting && h.claimed_method && <Txt>{t('collections.says', { method: t(`common:method.${h.claimed_method}`) })}{h.claimed_ref ? ` · ${t('collections.ref', { ref: h.claimed_ref })}` : ''}</Txt>}
      {(waiting || open) && actions}
    </Card>
  );
}

/** Mounted fresh for each question, so one question keeps one request id through every retry. */
function Question({ ask, c, homes, onDone, onClose }: { ask: Ask; c: CollectionTotals; homes: Charge[]; onDone: () => Promise<void>; onClose: () => void }) {
  const { t } = useOffice();
  const act = useAction();
  const home = 'home' in ask ? ask.home : null;
  const [requestId] = useState(() => randomUUID());
  const [method, setMethod] = useState<Method | null>(home?.claimed_method ?? null);
  const [ref, setRef] = useState(home?.claimed_ref ?? '');
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState('');
  const [tried, setTried] = useState(false);
  const paise = toPaise(amount);
  const go = async (fn: () => Promise<unknown>) => { if (await act.run(fn)) await onDone(); };
  const base = { visible: true, busy: act.busy, onNo: onClose };
  const error = <ErrorNote error={act.error} />;
  const flat = { flat: home?.flat_label ?? '' };
  const total = (after: number) => t('collections.nowTotal', { before: rupees(c.expected_paise), after: rupees(after) });

  if (ask.kind === 'cancel') return <Confirm {...base} danger title={t('collections.cancelTitle', { title: c.title })} body={t('collections.cancelBody')} yes={t('collections.cancelYes')} onYes={() => go(() => api.cancelCollection(c.collection_id))}>{error}</Confirm>;
  if (ask.kind === 'amount') {
    const unpaid = homes.filter((h) => h.included && h.state === 'due').length;
    const same = paise === c.amount_paise;
    return (
      <Confirm {...base} title={t('collections.changeAmount')} yes={t('collections.changeYes')} onYes={() => { setTried(true); if (paise && !same) void go(() => api.changeAmount(c.collection_id, paise)); }}>
        <Txt>{t('collections.each', { amount: rupees(c.amount_paise) })}</Txt>
        <MoneyField testID="new-amount" label={t('collections.newAmount')} value={amount} onChange={setAmount} />
        {paise && !same && <Txt bold>{t('collections.changeTitle', { old: rupees(c.amount_paise), new: rupees(paise) })}</Txt>}
        {same && <Txt bold tone="warn">{t('collections.sameAmount')}</Txt>}
        <Note icon="alert" tone="warn">{t('collections.changeBody', { homes: t('homes', { count: unpaid }) })}</Note>
        {tried && !paise && <Missing list={[t('collections.newAmount')]} />}
        {error}
      </Confirm>
    );
  }
  if (!home) return null;
  switch (ask.kind) {
    case 'got': return (
      <Confirm {...base} title={t('collections.gotTitle', { ...flat, amount: rupees(home.amount_paise) })} body={t('collections.gotBody')} yes={t('collections.gotYes')}
        onYes={() => { setTried(true); if (method) void go(() => api.confirmPayment({ p_charge: home.id, p_method: method, p_reference: method === 'cash' ? null : ref.trim() || null, p_request_id: requestId })); }}>
        <MethodPick label={t('collections.how')} value={method} onChange={setMethod} />
        {method && method !== 'cash' && <Field testID="reference" label={`${t('collections.refLabel')} (${t('common:optional')})`} value={ref} onChangeText={setRef} autoCapitalize="characters" maxLength={60} />}
        {tried && !method && <Missing list={[t('collections.how')]} />}
        {error}
      </Confirm>
    );
    case 'not': return <Confirm {...base} danger title={t('collections.notTitle', flat)} body={t('collections.notBody')} yes={t('collections.notYes')} onYes={() => go(() => api.rejectPayment(home.id))}>{error}</Confirm>;
    case 'out': return (
      <Confirm {...base} title={t('collections.outTitle', flat)} yes={t('collections.outYes')} onYes={() => go(() => api.setIncluded(home.id, false))}>
        <Txt bold>{total(c.expected_paise - home.amount_paise)}</Txt><Txt>{t('sum.same', { amount: rupees(c.amount_paise) })}</Txt>{error}
      </Confirm>
    );
    case 'in': return (
      <Confirm {...base} title={t('collections.inTitle', flat)} yes={t('collections.inYes')} onYes={() => go(() => api.setIncluded(home.id, true))}>
        <Txt bold>{total(c.expected_paise + c.amount_paise)}</Txt>{error}
      </Confirm>
    );
    case 'fix': return (
      <Confirm {...base} danger title={t('collections.fixTitle', flat)} body={t('collections.fixBody', { amount: rupees(home.amount_paise) })} yes={t('collections.fixYes')}
        onYes={() => { setTried(true); if (reason.trim() && home.ledger_id) void go(() => api.reverseEntry(home.ledger_id!, reason.trim())); }}>
        <Field testID="reason" label={t('collections.fixWhy')} value={reason} onChangeText={setReason} maxLength={300} />
        {tried && !reason.trim() && <Missing list={[t('collections.fixWhy')]} />}
        {error}
      </Confirm>
    );
  }
}
