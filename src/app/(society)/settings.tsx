import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DeleteAccount } from '@/features/member/delete-account';
import { IconLine } from '@/features/member/event-parts';
import { api } from '@/lib/api';
import { useSociety } from '@/state/session';
import { useAction } from '@/state/use-load';
import { Button, Card, Check, Confirm, ErrorNote, Screen, Txt } from '@/ui';

export default function Settings() {
  const { t } = useTranslation('member');
  const { t: c } = useTranslation();
  const { me, session, refresh, signOut } = useSociety();
  const phone = useAction();
  const [showPhone, setShowPhone] = useState<boolean | null>(null);
  const [leaving, setLeaving] = useState(false);
  if (!me) return null;
  // Shows the new choice at once, and goes back to the saved one if it could not be saved.
  async function change(on: boolean) {
    if (phone.busy) return;
    setShowPhone(on);
    await phone.run(async () => { await api.setShowPhone(me!.member_id, on); await refresh(); });
    setShowPhone(null);
  }
  return (
    <Screen title={t('settings.title')}>
      <Card testID="settings-me"><Txt size="title" bold>{me.full_name}</Txt><Txt>{me.society.name}, {t('flat', { flat: me.flat_label })}</Txt>{session?.user.email && <Txt size="small" muted>{session.user.email}</Txt>}</Card>
      <Button testID="settings-language" kind="soft" icon="translate" title={c('language')} onPress={() => router.push('/language')} />
      <Check testID="show-phone" title={t('settings.phone')} hint={t('settings.phoneHint')} value={showPhone ?? me.show_phone} onChange={change} />
      <ErrorNote error={phone.error} />
      <Button testID="another-society" kind="soft" icon="home-plus" title={t('settings.another')} onPress={() => router.push('/start')} />
      <Card testID="privacy">
        <Txt bold>{t('settings.privacy')}</Txt>
        <IconLine icon="account-group">{t('settings.p1')}</IconLine>
        <IconLine icon="shield-account">{t('settings.p2')}</IconLine>
        <IconLine icon="cash">{t(me.society.show_unpaid_names ? 'settings.p3names' : 'settings.p3hidden')}</IconLine>
        <IconLine icon="card-account-details">{t('settings.p4')}</IconLine>
      </Card>
      <Button testID="sign-out" kind="soft" icon="logout" title={t('signOut')} onPress={() => setLeaving(true)} />
      <Confirm visible={leaving} title={t('settings.signOutTitle')} body={t('settings.signOutBody')} yes={t('signOut')} onNo={() => setLeaving(false)} onYes={() => { setLeaving(false); void signOut(); }} />
      <DeleteAccount />
    </Screen>
  );
}
