import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Speech from 'expo-speech';
import { router } from 'expo-router';
import { type ComponentProps, type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput,
  type StyleProp, type TextInputProps, type TextStyle, View, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { ApiError } from '@/lib/api';
import { colors, font, radius, space, TAP } from './theme';

export { colors, font, radius, space, TAP };
export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type Tone = 'plain' | 'good' | 'warn' | 'bad';
const toneText = { plain: colors.text, good: colors.good, warn: colors.warn, bad: colors.bad };
const toneSoft = { plain: colors.card, good: colors.goodSoft, warn: colors.warnSoft, bad: colors.badSoft };

export function Icon({ name, size = 28, color = colors.primary }: { name: IconName; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}

export function Txt({ children, size = 'body', bold, tone = 'plain', muted, center, style }: {
  children: ReactNode; size?: keyof typeof font; bold?: boolean; tone?: Tone; muted?: boolean; center?: boolean; style?: StyleProp<TextStyle>;
}) {
  return (
    <Text style={[
      // Devanagari marks above and below the line need the extra height.
      { fontSize: font[size], lineHeight: font[size] * 1.5, color: muted ? colors.muted : toneText[tone] },
      bold && { fontWeight: '700' }, center && { textAlign: 'center' }, style,
    ]}>{children}</Text>
  );
}

/** Page frame: back button, title, pull to refresh. `footer` stays above the keyboard. */
export function Screen({ title, children, back = true, right, onRefresh, footer }: {
  title: string; children: ReactNode; back?: boolean; right?: ReactNode; onRefresh?: () => Promise<unknown> | void; footer?: ReactNode;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.head}>
          {back && (
            <Pressable accessibilityRole="button" accessibilityLabel={t('back')} testID="back" style={s.headBtn}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
              <Icon name="arrow-left" size={30} />
            </Pressable>
          )}
          <View style={{ flex: 1 }}><Txt size="title" bold>{title}</Txt></View>
          {right}
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}
          refreshControl={onRefresh ? (
            <RefreshControl refreshing={busy} onRefresh={async () => { setBusy(true); try { await onRefresh(); } finally { setBusy(false); } }} />
          ) : undefined}>
          {children}
        </ScrollView>
        {footer && <View style={s.footer}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children, tone = 'plain', onPress, label, testID, style }: {
  children: ReactNode; tone?: Tone; onPress?: () => void; label?: string; testID?: string; style?: StyleProp<ViewStyle>;
}) {
  const look = [s.card, { backgroundColor: toneSoft[tone] }, style];
  if (!onPress) return <View testID={testID} style={look}>{children}</View>;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [look, { minHeight: TAP }, pressed && { opacity: 0.7 }]}>{children}</Pressable>
  );
}

export function Button({ title, onPress, icon, kind = 'main', busy, disabled, testID }: {
  title: string; onPress: () => void; icon?: IconName; kind?: 'main' | 'soft' | 'danger'; busy?: boolean; disabled?: boolean; testID?: string;
}) {
  const bg = kind === 'main' ? colors.primary : kind === 'danger' ? colors.badSoft : colors.primarySoft;
  const fg = kind === 'main' ? colors.onPrimary : kind === 'danger' ? colors.bad : colors.primary;
  const off = disabled || busy;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off} onPress={onPress} style={({ pressed }) => [s.btn, { backgroundColor: bg }, off && { opacity: 0.5 }, pressed && { opacity: 0.8 }]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} color={fg} size={26} /> : null}
      <Text style={{ color: fg, fontSize: font.body, lineHeight: font.body * 1.5, fontWeight: '700', textAlign: 'center', flexShrink: 1 }}>{title}</Text>
    </Pressable>
  );
}

/** Big picture-and-word button for the home and manage pages. Lay out inside <Tiles>. */
export function Tile({ title, icon, onPress, badge, testID }: { title: string; icon: IconName; onPress: () => void; badge?: number; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={badge ? `${title}, ${badge}` : title} onPress={onPress}
      style={({ pressed }) => [s.tile, pressed && { backgroundColor: colors.primarySoft }]}>
      <Icon name={icon} size={44} />
      <Txt bold center>{title}</Txt>
      {!!badge && <View style={s.badge}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{badge}</Text></View>}
    </Pressable>
  );
}
export function Tiles({ children }: { children: ReactNode }) { return <View style={s.tiles}>{children}</View>; }

export function Field({ label, hint, style, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <Txt bold>{label}</Txt>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.muted} {...props}
        style={[s.input, props.multiline && { minHeight: 110, textAlignVertical: 'top' }, style]} />
      {hint && <Txt size="small" muted>{hint}</Txt>}
    </View>
  );
}

/** Pick one from a few large choices. */
export function Choice<V extends string>({ label, value, options, onChange }: {
  label?: string; value: V | null; options: { value: V; title: string; icon?: IconName; hint?: string }[]; onChange: (v: V) => void;
}) {
  return (
    <View style={{ gap: space.s }} accessibilityRole="radiogroup">
      {label && <Txt bold>{label}</Txt>}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} testID={`choice-${o.value}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={o.title}
            onPress={() => onChange(o.value)} style={[s.choice, on && { borderColor: colors.primary, backgroundColor: colors.primarySoft }]}>
            <Icon name={on ? 'radiobox-marked' : 'radiobox-blank'} />
            {o.icon && <Icon name={o.icon} />}
            <View style={{ flex: 1 }}><Txt bold={on}>{o.title}</Txt>{o.hint && <Txt size="small" muted>{o.hint}</Txt>}</View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Check({ title, hint, value, onChange, testID }: { title: string; hint?: string; value: boolean; onChange: (v: boolean) => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked: value }} aria-checked={value} accessibilityLabel={title}
      onPress={() => onChange(!value)} style={[s.choice, value && { borderColor: colors.primary }]}>
      <Icon name={value ? 'checkbox-marked' : 'checkbox-blank-outline'} />
      <View style={{ flex: 1 }}><Txt>{title}</Txt>{hint && <Txt size="small" muted>{hint}</Txt>}</View>
    </Pressable>
  );
}

/** Status is always icon plus words, never colour alone. */
export function Pill({ title, tone = 'plain', icon }: { title: string; tone?: Tone; icon?: IconName }) {
  return (
    <View style={[s.pill, { backgroundColor: tone === 'plain' ? colors.line : toneSoft[tone] }]}>
      {icon && <Icon name={icon} size={20} color={toneText[tone]} />}
      <Txt size="small" bold tone={tone}>{title}</Txt>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.s, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function ErrorNote({ error, onRetry }: { error: ApiError | null; onRetry?: () => void }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <Card tone="bad" testID="error">
      <Row style={{ flexWrap: 'nowrap' }}><Icon name="alert-circle" color={colors.bad} /><Txt style={{ flex: 1 }}>{t(`error.${error.code}`)}</Txt></Row>
      {onRetry && <Button title={t('tryAgain')} icon="refresh" kind="soft" onPress={onRetry} />}
    </Card>
  );
}

/** Shows loading, error or children for a useLoad() result. */
export function Loaded<D>({ load, children, empty, isEmpty }: {
  load: { data: D | null; error: ApiError | null; reload: () => Promise<void> }; children: (d: D) => ReactNode; empty?: string; isEmpty?: (d: D) => boolean;
}) {
  const { t } = useTranslation();
  if (load.error && load.data === null) return <ErrorNote error={load.error} onRetry={load.reload} />;
  if (load.data === null) return <View style={{ padding: space.xl }}><ActivityIndicator size="large" color={colors.primary} accessibilityLabel={t('loading')} /></View>;
  const none = isEmpty ? isEmpty(load.data) : Array.isArray(load.data) && load.data.length === 0;
  return (
    <>
      <ErrorNote error={load.error} onRetry={load.reload} />
      {none && empty ? <Card><Txt muted center>{empty}</Txt></Card> : children(load.data)}
    </>
  );
}

/** Ask before anything that cannot be undone. Works on web too, unlike Alert. */
export function Confirm({ visible, title, body, yes, danger, busy, onYes, onNo, children }: {
  visible: boolean; title: string; body?: string; yes: string; danger?: boolean; busy?: boolean; onYes: () => void; onNo: () => void; children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onNo}>
      <View style={s.shade}>
        <ScrollView style={s.sheet} contentContainerStyle={{ gap: space.m, padding: space.l }} keyboardShouldPersistTaps="handled">
          <Txt size="title" bold>{title}</Txt>
          {body && <Txt>{body}</Txt>}
          {children}
          <Button testID="confirm-yes" title={yes} kind={danger ? 'danger' : 'main'} busy={busy} onPress={onYes} />
          <Button testID="confirm-no" title={t('goBack')} kind="soft" disabled={busy} onPress={onNo} />
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Reads text aloud. Hidden when the phone has no voice for the language. */
export function Listen({ text }: { text: string }) {
  const { t, i18n } = useTranslation();
  const [can, setCan] = useState(false);
  const [on, setOn] = useState(false);
  const lang = i18n.language;
  useEffect(() => {
    let live = true;
    Speech.getAvailableVoicesAsync()
      .then((v) => { if (live) setCan(v.some((x) => x.language.toLowerCase().startsWith(lang))); })
      .catch(() => { if (live) setCan(false); });
    return () => { live = false; Speech.stop(); };
  }, [lang]);
  if (!can) return null;
  const stop = () => setOn(false);
  return (
    <Button kind="soft" icon={on ? 'stop' : 'volume-high'} title={on ? t('stop') : t('listen')} onPress={() => {
      if (on) { Speech.stop(); setOn(false); return; }
      Speech.stop(); // a new press replaces whatever is being read
      setOn(true);
      Speech.speak(text, { language: `${lang}-IN`, rate: 0.9, onDone: stop, onStopped: stop, onError: stop });
    }} />
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m, minHeight: 64, borderBottomWidth: 1, borderColor: colors.line },
  headBtn: { width: TAP, height: TAP, alignItems: 'center', justifyContent: 'center', marginLeft: -space.s },
  body: { padding: space.m, gap: space.m, paddingBottom: space.xl * 2, width: '100%', maxWidth: 640, alignSelf: 'center' },
  footer: { padding: space.m, gap: space.s, borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  card: { borderRadius: radius, borderWidth: 1, borderColor: colors.line, padding: space.m, gap: space.s },
  btn: { minHeight: TAP, borderRadius: radius, paddingHorizontal: space.m, paddingVertical: space.s, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m },
  tile: { flexGrow: 1, flexBasis: '44%', minHeight: 124, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', padding: space.s, gap: space.xs },
  badge: { position: 'absolute', top: 10, right: 10, minWidth: 28, height: 28, borderRadius: 14, paddingHorizontal: 6, backgroundColor: colors.bad, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: TAP, borderWidth: 1.5, borderColor: colors.muted, borderRadius: radius, paddingHorizontal: space.m, paddingVertical: space.s, fontSize: font.body, backgroundColor: colors.card, color: colors.text },
  choice: { minHeight: TAP, flexDirection: 'row', alignItems: 'center', gap: space.s, padding: space.s, paddingHorizontal: space.m, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius, backgroundColor: colors.card },
  pill: { flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 2 },
  shade: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { flexGrow: 0, maxHeight: '90%', backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
