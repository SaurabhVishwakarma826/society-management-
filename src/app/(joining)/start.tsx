import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { DeleteAccount } from '@/features/member/delete-account';
import { takeInviteCode } from '@/features/member/invite-link';
import { api } from '@/lib/api';
import { useSession } from '@/state/session';
import { useLoad } from '@/state/use-load';
import { Button, Card, Confirm, Icon, type IconName, Row, Screen, space, Txt } from '@/ui';

export default function Start() {
  const { t } = useTranslation('member');
  const { session, me, refresh, signOut } = useSession();
  const asked = useLoad(session ? `waiting:${session.user.id}` : null, api.myWaiting);
  const check = async () => { await Promise.all([asked.reload(), refresh()]); };
  const [leaving, setLeaving] = useState(false);
  useFocusEffect(useCallback(() => {
    const code = takeInviteCode();
    if (code) router.push({ pathname: '/join', params: { code } });
    // An admin may have said yes since the last visit.
    else void refresh();
  }, [refresh]));
  const more = (testID: string, icon: IconName, title: string, hint: string, go: () => void) => (
    <Card testID={testID} label={`${title}. ${hint}`} onPress={go}>
      <Row style={{ flexWrap: 'nowrap', gap: space.m }}><Icon name={icon} size={36} /><View style={{ flex: 1 }}><Txt bold>{title}</Txt><Txt size="small" muted>{hint}</Txt></View><Icon name="chevron-right" /></Row>
    </Card>
  );
  return (
    <Screen title={t('start.title')} back={!!me} onRefresh={check} right={<Button testID="language" kind="soft" icon="translate" title="भाषा" onPress={() => router.push('/language')} />}>
      {me && (
        <Card tone="good" testID="in-society">
          <Txt bold>{t('start.inSociety', { society: me.society.name })}</Txt>
          <Button testID="open-society" icon="home" title={t('start.openSociety')} onPress={() => router.replace('/home')} />
        </Card>
      )}
      {asked.data?.map((r) => (r.status === 'waiting' ? (
        <Card key={r.id} tone="warn" testID="waiting-request">
          <Txt size="title" bold>{t('start.waiting')}</Txt>
          <Txt>{t('start.waitingBody', { name: r.full_name, flat: r.flat_label, society: r.society_name })}</Txt>
          <Button testID="check-again" icon="refresh" title={t('start.check')} onPress={check} />
        </Card>
      ) : <Card key={r.id} tone="bad" testID="request-rejected"><Txt>{t('start.rejected', { society: r.society_name })}</Txt></Card>))}
      <View style={{ gap: space.m, paddingVertical: space.m }}>
        <Txt size="title" bold center>{t('start.hello')}</Txt>
        <Button testID="start-code" icon="ticket-confirmation" title={t('start.code')} onPress={() => router.push('/join')} />
      </View>
      <Txt bold>{t('start.noCode')}</Txt>
      {more('start-ask', 'account-question', t('start.ask'), t('start.askHint'), () => router.push('/ask-to-join'))}
      {more('start-create', 'home-plus', t('start.create'), t('start.createHint'), () => router.push('/create-society'))}
      {more('start-events', 'party-popper', t('start.events'), t('start.eventsHint'), () => router.push('/open-events'))}
      {!me && (
        <>
          <Txt size="small" muted>{t('start.pull')}</Txt>
          {session?.user.email && <Txt size="small" muted>{t('start.signedIn', { email: session.user.email })}</Txt>}
          <Button testID="sign-out" kind="soft" icon="logout" title={t('signOut')} onPress={() => setLeaving(true)} />
          <DeleteAccount />
        </>
      )}
      <Confirm visible={leaving} title={t('settings.signOutTitle')} body={t('settings.signOutBody')} yes={t('signOut')} onNo={() => setLeaving(false)} onYes={() => { setLeaving(false); void signOut(); }} />
    </Screen>
  );
}
