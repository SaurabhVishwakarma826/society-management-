import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { signInWithGoogle, testSignIn } from '@/lib/auth';
import { useSession } from '@/state/session';
import { Button, Card, Field, Icon, Screen, space, Txt } from '@/ui';

export default function Login() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { session } = useSession();
  async function go(fn: () => Promise<unknown>) {
    setBusy(true); setFailed(null);
    try { await fn(); } catch (e) { setFailed(__DEV__ ? `${t('login.failed')} (${(e as Error).message})` : t('login.failed')); } finally { setBusy(false); }
  }
  if (session) return <Redirect href="/" />;
  return (
    <Screen title={t('appName')} back={false} right={<Button kind="soft" icon="translate" title="भाषा" onPress={() => router.push('/language')} />}>
      <View style={{ alignItems: 'center', gap: space.s, paddingVertical: space.l }}>
        <Icon name="home-group" size={96} />
        <Txt size="big" bold center>{t('login.title')}</Txt>
        <Txt center>{t('login.body')}</Txt>
      </View>
      {failed && <Card tone="bad" testID="login-error"><Txt>{failed}</Txt></Card>}
      <Button testID="google" icon="google" title={t('login.google')} busy={busy} onPress={() => go(signInWithGoogle)} />
      <Txt size="small" muted center>{t('login.why')}</Txt>
      {__DEV__ && (
        <Card>
          <Txt bold>{t('login.testTitle')}</Txt>
          <Field testID="test-email" label={t('login.email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <Field testID="test-password" label={t('login.password')} value={password} onChangeText={setPassword} secureTextEntry />
          <Button testID="test-login" kind="soft" title={t('login.testGo')} disabled={busy || !email || password.length < 6} onPress={() => go(() => testSignIn(email.trim(), password))} />
        </Card>
      )}
    </Screen>
  );
}
