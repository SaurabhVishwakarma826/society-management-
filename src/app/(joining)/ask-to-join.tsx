import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { cleanCode, cleanPhone, isFullCode } from '@/features/member/code';
import { api, toApiError } from '@/lib/api';
import type { ErrorCode } from '@/lib/types';
import { useSession } from '@/state/session';
import { useAction } from '@/state/use-load';
import { Button, Card, ErrorNote, Field, Icon, Screen, space, Txt } from '@/ui';

// Anything else could tell a stranger whether the society ID exists, so it gets the usual answer.
const SHOWN: ErrorCode[] = ['OFFLINE', 'UNKNOWN', 'BAD_INPUT', 'TOO_MANY_TRIES'];

export default function AskToJoin() {
  const { t } = useTranslation('member');
  const { session } = useSession();
  const { busy, error, run, clear } = useAction();
  const [id, setId] = useState('');
  const [name, setName] = useState(String(session?.user.user_metadata?.full_name ?? ''));
  const [flat, setFlat] = useState('');
  const [phone, setPhone] = useState('');
  const [bad, setBad] = useState<'id' | 'phone' | null>(null);
  const [sent, setSent] = useState(false);

  async function send() {
    const p_phone = cleanPhone(phone);
    if (!isFullCode(id)) { setBad('id'); return; }
    if (p_phone === null) { setBad('phone'); return; }
    const ok = await run(async () => {
      try { await api.requestJoin({ p_join_id: id, p_name: name.trim(), p_flat: flat.trim(), p_phone: p_phone || null }); } catch (e) {
        if (SHOWN.includes(toApiError(e).code)) throw e;
      }
    });
    if (ok) setSent(true);
  }
  if (sent) return (
    <Screen title={t('ask.done')} back={false}>
      <View style={{ alignItems: 'center', padding: space.m }}><Icon name="send-check" size={88} /></View>
      <Card testID="ask-sent"><Txt>{t('ask.doneBody')}</Txt></Card>
      <Button testID="ask-ok" title={t('ask.ok')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/start'))} />
    </Screen>
  );
  const edit = (set: (v: string) => void) => (v: string) => { set(v); setBad(null); clear(); };
  return (
    <Screen title={t('ask.title')}>
      <Txt>{t('ask.intro')}</Txt>
      <Field testID="ask-id" label={t('ask.id')} hint={t('ask.idHint')} value={id} onChangeText={edit((v) => setId(cleanCode(v)))} autoCapitalize="characters" autoCorrect={false} autoComplete="off"
        keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'} />
      {bad === 'id' && <Card tone="warn" testID="ask-id-bad"><Txt>{t('join.bad')}</Txt></Card>}
      <Field testID="ask-name" label={t('ask.name')} value={name} onChangeText={edit(setName)} autoComplete="name" maxLength={80} />
      <Field testID="ask-flat" label={t('ask.flat')} value={flat} onChangeText={edit(setFlat)} autoCorrect={false} maxLength={20} />
      <Field testID="ask-phone" label={t('ask.phone')} hint={t('ask.phoneHint')} value={phone} onChangeText={edit(setPhone)} keyboardType="phone-pad" autoComplete="tel" maxLength={16} />
      {bad === 'phone' && <Card tone="warn" testID="ask-phone-bad"><Txt>{t('ask.badPhone')}</Txt></Card>}
      {/* This limit is for the whole day; the usual text speaks of one hour. */}
      {error?.code === 'TOO_MANY_TRIES' ? <Card tone="bad" testID="ask-too-many"><Txt>{t('ask.tooMany')}</Txt></Card> : <ErrorNote error={error} />}
      <Button testID="ask-send" icon="send" title={t('ask.send')} busy={busy} disabled={!id || !name.trim() || !flat.trim()} onPress={send} />
    </Screen>
  );
}
