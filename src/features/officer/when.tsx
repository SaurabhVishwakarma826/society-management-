import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { day as showDay, indiaInstant, month as showMonth, time as showTime, today } from '@/lib/format';
import { useSociety } from '@/state/session';
import { colors, Icon, radius, Row, space, TAP, Txt } from '@/ui';
import { addDays, monthEnd, monthStart, nextSunday, weekday } from './helpers';
import { Chips } from './parts';

export type Quick = 'today' | 'tomorrow' | 'yesterday' | 'sunday' | 'in7' | 'in15' | 'monthEnd';
function quickDay(q: Quick): string {
  const now = today();
  switch (q) {
    case 'today': return now;
    case 'tomorrow': return addDays(now, 1);
    case 'yesterday': return addDays(now, -1);
    case 'sunday': return nextSunday(now);
    case 'in7': return addDays(now, 7);
    case 'in15': return addDays(now, 15);
    case 'monthEnd': return monthEnd(now);
  }
}

/** Quick choices first, then a wall calendar. `none` adds a "no date" choice, sent as null. */
export function DayPick({ label, value, onChange, quick, min, max, none, testID = 'date' }: {
  label: string; value: string | null | undefined; onChange: (day: string | null) => void; quick: Quick[]; min?: string; max?: string; none?: string; testID?: string;
}) {
  const { t } = useTranslation('officer');
  const { lang } = useSociety();
  const days = quick.map((q) => ({ q, day: quickDay(q) })).filter((x, i, all) => all.findIndex((y) => y.day === x.day) === i);
  const match = days.find((x) => x.day === value)?.q;
  const [open, setOpen] = useState(!!value && !match);
  const chosen = open ? 'other' : value === null ? 'none' : match ?? null;
  return (
    <View style={{ gap: space.s }}>
      <Chips<Quick | 'other' | 'none'> testID={testID} label={label} value={chosen}
        options={[...days.map((x) => ({ value: x.q, title: t(`when.${x.q}`), hint: showDay(x.day, lang).replace(/ \d+$/, '') })), ...(none ? [{ value: 'none' as const, title: none }] : []), { value: 'other' as const, title: t('when.otherDay'), icon: 'calendar' as const }]}
        onChange={(v) => { if (v === 'other') { setOpen(true); return; } setOpen(false); onChange(v === 'none' ? null : quickDay(v)); }} />
      {open && <Calendar value={value ?? null} min={min} max={max} onPick={onChange} testID={testID} />}
      {value && <Txt bold tone="good">{t(`when.d${weekday(value)}`)}, {showDay(value, lang)}</Txt>}
    </View>
  );
}

function Calendar({ value, min, max, onPick, testID }: { value: string | null; min?: string; max?: string; onPick: (day: string) => void; testID: string }) {
  const { t } = useTranslation('officer');
  const { lang } = useSociety();
  const [first, setFirst] = useState(monthStart(value ?? today()));
  const last = monthEnd(first);
  const cells: (string | null)[] = Array(weekday(first)).fill(null);
  for (let d = first; d <= last; d = addDays(d, 1)) cells.push(d);
  const width = `${100 / 7}%` as const;
  const arrow = (icon: 'chevron-left' | 'chevron-right', name: string, plus: number, off: boolean) => (
    <Pressable testID={`${testID}-${plus < 0 ? 'earlier' : 'later'}`} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ disabled: off }} disabled={off} onPress={() => setFirst(monthStart(first, plus))}
      style={{ width: TAP, height: TAP, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.3 : 1 }}><Icon name={icon} size={36} /></Pressable>
  );
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: space.xs }}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        {arrow('chevron-left', t('when.prevMonth'), -1, !!min && first <= min)}
        <Txt bold center>{showMonth(first, lang)}</Txt>
        {arrow('chevron-right', t('when.nextMonth'), 1, !!max && last >= max)}
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => <View key={d} style={{ width }}><Txt size="small" bold muted center>{t(`when.d${d}`)}</Txt></View>)}
        {cells.map((d, i) => {
          if (!d) return <View key={`e${i}`} style={{ width, height: TAP }} />;
          const on = d === value, off = (!!min && d < min) || (!!max && d > max);
          return (
            <Pressable key={d} testID={`${testID}-${d}`} accessibilityRole="button" accessibilityLabel={showDay(d, lang)} accessibilityState={{ selected: on, disabled: off }} aria-selected={on} disabled={off} onPress={() => onPick(d)}
              style={{ width, height: TAP, alignItems: 'center', justifyContent: 'center', borderRadius: radius, backgroundColor: on ? colors.primary : undefined, opacity: off ? 0.3 : 1 }}>
              <Txt bold={on} style={on ? { color: colors.onPrimary } : undefined}>{Number(d.slice(8))}</Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const QUICK_TIMES = ['10:00', '17:00', '18:00', '19:00', '20:00'];
const PARTS: { key: 'morning' | 'afternoon' | 'evening' | 'night'; hours: number[] }[] = [
  { key: 'morning', hours: [5, 6, 7, 8, 9, 10, 11] }, { key: 'afternoon', hours: [12, 13, 14, 15] }, { key: 'evening', hours: [16, 17, 18, 19] }, { key: 'night', hours: [20, 21, 22, 23, 0, 1, 2, 3, 4] },
];
const pad = (n: number | string) => String(n).padStart(2, '0');
const clock = (hhmm: string) => showTime(indiaInstant('2027-01-01', hhmm));

/** Common times first, then hours grouped by part of the day, then quarter hours. */
export function TimePick({ label, value, onChange }: { label: string; value: string | null; onChange: (hhmm: string) => void }) {
  const { t } = useTranslation('officer');
  const [open, setOpen] = useState(!!value && !QUICK_TIMES.includes(value));
  const [hour, minute] = value ? value.split(':') : [null, '00'];
  const minutes = ['00', '15', '30', '45'];
  if (!minutes.includes(minute)) minutes.push(minute);
  return (
    <View style={{ gap: space.s }}>
      <Chips testID="time" label={label} value={open ? 'other' : value} onChange={(v) => { if (v === 'other') setOpen(true); else { setOpen(false); onChange(v); } }}
        options={[...QUICK_TIMES.map((x) => ({ value: x, title: clock(x) })), { value: 'other', title: t('when.otherTime'), icon: 'clock-outline' }]} />
      {open && PARTS.map((p) => (
        <Chips key={p.key} testID="hour" label={t(`when.${p.key}`)} value={hour} onChange={(h) => onChange(`${h}:${minute}`)}
          options={p.hours.map((h) => ({ value: pad(h), title: clock(`${pad(h)}:00`).replace(':00', '') }))} />
      ))}
      {open && hour && <Chips testID="minute" label={t('when.minute')} value={minute} onChange={(m) => onChange(`${hour}:${m}`)} options={minutes.map((m) => ({ value: m, title: `:${m}` }))} />}
      {value && <Txt bold tone="good">{clock(value)}</Txt>}
    </View>
  );
}
