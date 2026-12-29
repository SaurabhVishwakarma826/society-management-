import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { cleanCode, isFullCode } from '@/features/member/code';
import { takeInviteCode } from '@/features/member/invite-link';
import { api, ApiError } from '@/lib/api';
import type { InvitePreview } from '@/lib/types';
import { useAction } from '@/state/use-load';
import { Button, Card, ErrorNote, Field, font, Icon, Screen, space, Txt } from '@/ui';

/** A new link starts the page again from the beginning. */
export default function Join() {
  const params = useLocalSearchParams<{ code?: string }>();
  const linked = cleanCode(typeof params.code === 'string' ? params.code : '');
  return <JoinForm key={linked} linked={linked} />;
}

function JoinForm({ linked }: { linked: string }) {
  const { t } = useTranslation('member');
  const { t: c } = useTranslation();
  const { busy, error, run, clear } = useAction();
  const [code, setCode] = useState(linked);
  const [bad, setBad] = useState(false);
  const [person, setPerson] = useState<InvitePreview | null>(null);
  const [notMe, setNotMe] = useState(false);
  const [sent, setSent] = useState(false);

  const look = useCallback((value: string) => run(async () => {
    const found = await api.previewInvite(value);
    if (!found.ok) throw new ApiError(found.error ?? 'BAD_CODE');
    setPerson(found);
  }), [run]);
  // From a link the code is already known, so go straight to "Is this you?".
  useEffect(() => {
    takeInviteCode();
    if (!isFullCode(linked)) return;
    void look(linked);
  }, [linked, look]);

  async function claim() {
    const ok = await run(async () => {
      const got = await api.claimInvite(code);
      if (!got.ok) throw new ApiError(got.error ?? 'BAD_CODE');
    });
    // If only the answer was lost on a weak network, /start still shows the waiting request.
    if (ok) setSent(true);
  }
  function restart() { setPerson(null); setNotMe(false); setCode(''); clear(); }

  if (sent) return (
    <Screen title={t('join.sent')} back={false}>
      <View style={{ alignItems: 'center', padding: space.m }}><Icon name="send-check" size={88} /></View>
      <Card testID="join-sent"><Txt>{t('join.sentBody', { society: person?.society_name ?? '' })}</Txt><Txt>{t('join.sentHint')}</Txt></Card>
      <Button testID="join-ok" title={t('join.ok')} onPress={() => router.replace('/start')} />
    </Screen>
  );
  if (person) return (
    <Screen title={t('join.areYou')}>
      <Card testID="join-person" style={{ alignItems: 'center' }}>
        <Icon name="account-circle" size={80} />
        <Txt size="big" bold center>{person.full_name}</Txt>
        <Txt size="title" center>{t('flat', { flat: person.flat_label })}</Txt>
        <Txt center>{t('join.at', { society: person.society_name })}</Txt>
      </Card>
      <ErrorNote error={error} />
      {notMe ? (
        <Card tone="warn" testID="not-me"><Txt>{t('join.notMe')}</Txt><Button testID="other-code" kind="soft" title={t('join.other')} onPress={restart} /></Card>
      ) : (
        <View style={{ gap: space.m }}>
          <Txt size="small" muted>{t('join.note')}</Txt>
          <Button testID="join-yes" icon="check" title={t('join.yes')} busy={busy} onPress={claim} />
          <Button testID="join-no" kind="soft" icon="close" title={t('join.no')} disabled={busy} onPress={() => { clear(); setNotMe(true); }} />
        </View>
      )}
    </Screen>
  );
  return (
    <Screen title={t('join.title')}>
      {/* This Android keyboard has letters and numbers together and does not guess words. */}
      <Field testID="code" label={t('join.label')} hint={t('join.hint')} value={code} autoCapitalize="characters" autoCorrect={false} autoComplete="off"
        keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'} style={{ fontSize: font.big, letterSpacing: 4, textAlign: 'center' }}
        onChangeText={(v) => { setCode(cleanCode(v)); setBad(false); clear(); }} />
      {bad && <Card tone="warn" testID="code-bad"><Txt>{t('join.bad')}</Txt></Card>}
      <ErrorNote error={error} />
      <Button testID="code-next" icon="arrow-right" title={c('next')} busy={busy} disabled={!code} onPress={() => { if (isFullCode(code)) void look(code); else setBad(true); }} />
    </Screen>
  );
}
