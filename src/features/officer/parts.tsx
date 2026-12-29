import { router, Stack, useFocusEffect } from 'expo-router';
import { type ComponentType, type ReactNode, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Pressable, View } from 'react-native';

import { rupees, toPaise } from '@/lib/format';
import type { can } from '@/lib/roles';
import type { Method } from '@/lib/types';
import { useSociety } from '@/state/session';
import { Button, Card, Check, colors, Field, Icon, type IconName, radius, Row, Screen, space, TAP, Txt } from '@/ui';
import type { Home } from './helpers';

/** Everything an officer page needs. Only for pages wrapped in guard(), where a society is always open. */
export function useOffice() {
  const v = useSociety();
  const { t } = useTranslation('officer');
  return { ...v, t, me: v.me!, society: v.me!.society, id: v.me!.society.id };
}

/** Shows the page only to people whose post allows it. The database checks every action again. */
export function guard(allow: (c: ReturnType<typeof can>) => boolean, Page: ComponentType) {
  return function Guarded() {
    const { t } = useTranslation('officer');
    const { me, can: mine } = useSociety();
    if (me && allow(mine)) return <Page key={me.member_id} />;
    const waiting = !!me && me.role !== 'member' && !me.powers_approved;
    return (
      <Screen title={t('noAccess.title')}>
        <Note icon={waiting ? 'account-clock' : 'lock'} tone="warn" testID="no-access">{t(waiting ? 'noAccess.wait' : 'noAccess.body')}</Note>
      </Screen>
    );
  };
}

export function Note({ icon = 'information', tone = 'plain', children, testID }: { icon?: IconName; tone?: 'plain' | 'good' | 'warn' | 'bad'; children: ReactNode; testID?: string }) {
  const color = { plain: colors.primary, good: colors.good, warn: colors.warn, bad: colors.bad }[tone];
  return <Card tone={tone} testID={testID}><Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><Icon name={icon} color={color} /><Txt style={{ flex: 1 }}>{children}</Txt></Row></Card>;
}

export function Heading({ children }: { children: ReactNode }) { return <Txt size="title" bold style={{ marginTop: space.s }}>{children}</Txt>; }

/** Labels of what is still empty: need(!name && 'Name') */
export const need = (...labels: (string | false)[]) => labels.filter((x) => x !== false);
/** Says what is still empty, after the person pressed the main button. */
export function Missing({ list }: { list: string[] }) {
  const { t } = useTranslation('officer');
  return list.length ? <Row style={{ flexWrap: 'nowrap' }}><Icon name="alert" color={colors.warn} /><Txt tone="warn" bold style={{ flex: 1 }}>{t('missing', { what: list.join(', ') })}</Txt></Row> : null;
}

/** Label on the left, amount on the right. */
export function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return <Row style={{ justifyContent: 'space-between' }}><Txt muted={!bold} bold={bold}>{label}</Txt><Txt bold>{value}</Txt></Row>;
}

export interface Option<V extends string> { value: V; title: string; hint?: string; icon?: IconName }
/** Small buttons side by side. `columns` makes an even grid, used for pictures and hours. */
export function Chips<V extends string>({ label, value, options, onChange, testID, columns }: {
  label?: string; value: V | null; options: Option<V>[]; onChange: (v: V) => void; testID: string; columns?: number;
}) {
  return (
    <View style={{ gap: space.s }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {label && <Txt bold>{label}</Txt>}
      <Row>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} testID={`${testID}-${o.value}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={o.hint ? `${o.title}, ${o.hint}` : o.title} onPress={() => onChange(o.value)}
              style={[{ minHeight: TAP, minWidth: TAP, borderRadius: radius, borderWidth: 1.5, borderColor: on ? colors.primary : colors.line, backgroundColor: on ? colors.primarySoft : colors.card, paddingHorizontal: space.s + 2, paddingVertical: space.xs, alignItems: 'center', justifyContent: 'center' },
                columns ? { flexBasis: `${Math.floor(100 / columns) - 4}%`, flexGrow: 1 } : null]}>
              {o.icon && <Icon name={on ? 'check-circle' : o.icon} />}
              <Txt center bold={on}>{o.title}</Txt>
              {o.hint && <Txt size="small" muted center>{o.hint}</Txt>}
            </Pressable>
          );
        })}
      </Row>
    </View>
  );
}

const METHODS: { value: Method; icon: IconName }[] = [{ value: 'cash', icon: 'cash' }, { value: 'upi', icon: 'cellphone-check' }, { value: 'bank', icon: 'bank' }, { value: 'cheque', icon: 'checkbook' }];
export function MethodPick({ label, value, onChange }: { label: string; value: Method | null; onChange: (m: Method) => void }) {
  const { t } = useTranslation('officer');
  return <Chips testID="method" label={label} value={value} onChange={onChange} columns={2} options={METHODS.map((m) => ({ ...m, title: t(`common:method.${m.value}`) }))} />;
}

/** Typed amount with the same amount written back in rupees, so an extra zero is easy to see. */
export function MoneyField({ label, value, onChange, hint, testID, zero }: { label: string; value: string; onChange: (v: string) => void; hint?: string; testID: string; zero?: boolean }) {
  const { t } = useTranslation('officer');
  const paise = toPaise(value, zero);
  return (
    <View style={{ gap: space.xs }}>
      <Field testID={testID} label={`${label} (₹)`} value={value} onChangeText={onChange} keyboardType="decimal-pad" hint={hint} maxLength={14} />
      {paise !== null ? <Txt size="title" bold tone="good">{rupees(paise)}</Txt> : value.trim() ? <Txt size="small" bold tone="bad">{t('amountBad')}</Txt> : null}
    </View>
  );
}

/** The live sum. Shows the total before and after leaving homes out. */
export function SumCard({ homes, out, amount }: { homes: number; out: number; amount: number }) {
  const { t } = useTranslation('officer');
  const line = (count: number) => t('sum.line', { homes: t('homes', { count }), amount: rupees(amount), total: rupees(count * amount) });
  return (
    <Card tone="good" testID="sum">
      <Txt bold>{t('sum.all')}</Txt>
      <Txt>{line(homes)}</Txt>
      {out > 0 && <><Txt bold>{t('sum.after', { homes: t('homes', { count: out }) })}</Txt><Txt>{line(homes - out)}</Txt></>}
      <Txt>{t('sum.expected')}</Txt>
      <View testID="sum-total"><Txt size="big" bold tone="good">{rupees((homes - out) * amount)}</Txt></View>
      <Txt size="small">{t('sum.same', { amount: rupees(amount) })}</Txt>
    </Card>
  );
}

/** Tick list of homes. Everyone starts included; removing a tick leaves that home out. */
export function HomePick({ homes, out, onChange }: { homes: Home[]; out: string[]; onChange: (ids: string[]) => void }) {
  const { t } = useTranslation('officer');
  const [find, setFind] = useState('');
  const q = find.trim().toLowerCase();
  const shown = q ? homes.filter((h) => `${h.label} ${h.names}`.toLowerCase().includes(q)) : homes;
  return (
    <>
      <Txt>{t('sum.tapToLeave')}</Txt>
      {homes.length > 12 && <Field testID="find-home" label={t('people.search')} value={find} onChangeText={setFind} />}
      {shown.map((h) => (
        <Check key={h.id} testID={`home-${h.label}`} title={t('flat', { flat: h.label })} hint={out.includes(h.id) ? `${h.names} · ${t('common:state.not_included')}` : h.names}
          value={!out.includes(h.id)} onChange={(on) => onChange(on ? out.filter((x) => x !== h.id) : [...out, h.id])} />
      ))}
      {shown.length === 0 && <Txt muted center>{t('people.none')}</Txt>}
      {out.length === homes.length && <Note icon="alert" tone="warn">{t('sum.noneLeft')}</Note>}
    </>
  );
}

/** One question at a time. The phone's back button goes one step back instead of losing the form. */
export function StepScreen({ title, head, step, total, onBack, children, footer }: {
  title: string; head: string; step: number; total: number; onBack: () => void; children: ReactNode; footer: ReactNode;
}) {
  const { t } = useTranslation('officer');
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (step === 0) return false; onBack(); return true; });
    return () => sub.remove();
  }, [step, onBack]));
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: step === 0 }} />
      <Screen key={step} title={title} back={step === 0} footer={<>{footer}{step > 0 && <Button testID="step-back" kind="soft" icon="arrow-left" title={t('previous')} onPress={onBack} />}</>}>
        <Txt muted bold>{t('step', { n: step + 1, total })}</Txt>
        <Txt size="title" bold>{head}</Txt>
        {children}
      </Screen>
    </>
  );
}

/** Shown after something was saved. */
export function DoneScreen({ title, text, warn, more, onMore }: { title: string; text: string; warn?: boolean; more: string; onMore: () => void }) {
  const { t } = useTranslation('officer');
  return (
    <Screen title={title} back={false}>
      <View style={{ alignItems: 'center', gap: space.m, paddingVertical: space.l }} testID="done">
        <Icon name={warn ? 'clock-outline' : 'check-circle'} size={96} color={warn ? colors.warn : colors.good} />
        <Txt size="title" bold center>{text}</Txt>
      </View>
      <Button testID="done-ok" icon="check" title={t('common:done')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/manage'))} />
      <Button testID="done-more" icon="plus" kind="soft" title={more} onPress={onMore} />
    </Screen>
  );
}
