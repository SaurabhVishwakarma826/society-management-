import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/lib/api';
import { useAction } from '@/state/use-load';
import { Button, Card, colors, ErrorNote, font, Icon, type IconName, Row, space, TAP, Txt } from '@/ui';

/** Icon with a word under it, for the top bar of the first page. */
export function HeadButton({ title, label, icon, badge, onPress, testID }: { title: string; label?: string; icon: IconName; badge?: number; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label ?? title} onPress={onPress} style={({ pressed }) => [s.head, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={30} />
      <Txt size="small" bold>{title}</Txt>
      {!!badge && <View style={s.badge}><Text style={s.badgeText}>{badge > 99 ? '99+' : badge}</Text></View>}
    </Pressable>
  );
}

/** A small label with its value underneath. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <View><Txt size="small" muted>{label}</Txt><Txt bold>{children}</Txt></View>;
}

/** Text a person can press and hold to copy, such as a UPI ID. */
export function CopyText({ children, testID }: { children: string; testID?: string }) {
  return <Text testID={testID} selectable style={{ fontSize: font.title, lineHeight: font.title * 1.5, fontWeight: '700', color: colors.text }}>{children}</Text>;
}

export function CallButton({ phone, testID }: { phone: string; testID?: string }) {
  const { t } = useTranslation('member');
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button testID={testID} kind="soft" icon="phone" title={t('call')} onPress={() => { setFailed(false); Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`).catch(() => setFailed(true)); }} />
      {failed && <Txt size="small" tone="bad">{t('noCall', { phone })}</Txt>}
    </>
  );
}

/** Opens a private bill or passbook photo. The link is asked for only when pressed. */
export function PhotoButton({ path, title, testID }: { path: string; title?: string; testID?: string }) {
  const { t } = useTranslation('member');
  const { busy, error, run } = useAction();
  const [url, setUrl] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  return (
    <>
      <Button testID={testID} kind="soft" icon="image" title={title ?? t('photo')} busy={busy} onPress={() => { setBroken(false); void run(async () => setUrl(await api.proofUrl(path))); }} />
      <ErrorNote error={error} />
      <Modal visible={!!url} animationType="fade" onRequestClose={() => setUrl(null)}>
        <SafeAreaView style={s.photoPage}>
          {broken ? <Card tone="bad"><Txt>{t('photoFailed')}</Txt></Card>
            : <Image source={url} style={{ flex: 1 }} contentFit="contain" accessibilityLabel={title ?? t('photoTitle')} onError={() => setBroken(true)} />}
          <Button testID="photo-close" icon="close" title={t('close')} onPress={() => setUrl(null)} />
        </SafeAreaView>
      </Modal>
    </>
  );
}

/** Shows a long list a part at a time, so old phones stay quick. */
export function ShortList<D>({ items, step = 20, children }: { items: D[]; step?: number; children: (item: D) => ReactNode }) {
  const { t } = useTranslation('member');
  const [count, setCount] = useState(step);
  return (
    <>
      {items.slice(0, count).map(children)}
      {items.length > count && <Button testID="show-more" kind="soft" icon="chevron-down" title={t('showMore')} onPress={() => setCount(count + step)} />}
    </>
  );
}

/** Plus and minus buttons, so nobody has to type a number. */
export function PeopleCount({ label, hint, value, onChange }: { label: string; hint?: string; value: number; onChange: (n: number) => void }) {
  const { t } = useTranslation('member');
  const step = (name: 'minus' | 'plus', by: number, words: string) => {
    const off = value + by < 1 || value + by > 20;
    return (
      <Pressable testID={`people-${name}`} accessibilityRole="button" accessibilityLabel={words} accessibilityState={{ disabled: off }} disabled={off}
        onPress={() => onChange(value + by)} style={({ pressed }) => [s.step, (off || pressed) && { opacity: 0.4 }]}>
        <Icon name={name} size={32} />
      </Pressable>
    );
  };
  return (
    <View style={{ gap: space.xs }}>
      <Txt bold>{label}</Txt>
      <Row style={{ gap: space.m }}>
        {step('minus', -1, t('open.fewer'))}
        <View testID="people-value" accessibilityLiveRegion="polite" style={{ minWidth: 48 }}><Txt size="big" bold center>{value}</Txt></View>
        {step('plus', 1, t('open.more'))}
      </Row>
      {hint && <Txt size="small" muted>{hint}</Txt>}
    </View>
  );
}

const s = StyleSheet.create({
  head: { minWidth: TAP, minHeight: TAP, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs },
  badge: { position: 'absolute', top: 0, right: 0, minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 5, backgroundColor: colors.bad, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.onPrimary, fontSize: 14, fontWeight: '700' },
  step: { width: TAP + 8, height: TAP + 8, borderRadius: 999, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  photoPage: { flex: 1, backgroundColor: colors.bg, padding: space.m, gap: space.m },
});
