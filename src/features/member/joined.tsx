import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { View } from 'react-native';

import { useSession } from '@/state/session';
import { useAction } from '@/state/use-load';
import { Button, ErrorNote, Icon, colors, Screen, space } from '@/ui';

/** Good-news page after joining or making a society. Opening waits until the new membership has loaded. */
export function Joined({ memberId, title, openTitle, children }: { memberId: string; title: string; openTitle: string; children: ReactNode }) {
  const { memberships, membershipsError, refresh } = useSession();
  const { busy, run } = useAction();
  const loaded = !!memberships?.some((m) => m.member_id === memberId);
  return (
    <Screen title={title} back={false}>
      <View style={{ alignItems: 'center', padding: space.m }}><Icon name="check-circle" size={96} color={colors.good} /></View>
      {children}
      {loaded ? <Button testID="open-society" icon="home" title={openTitle} onPress={() => router.replace('/')} />
        : membershipsError ? <ErrorNote error={membershipsError} onRetry={refresh} />
          : <Button testID="open-society" icon="home" title={openTitle} busy={busy} onPress={() => run(refresh)} />}
    </Screen>
  );
}

/** Loads the new membership and makes it the one being viewed. */
export function useEnter() {
  const { refresh, chooseMembership } = useSession();
  return async (memberId: string) => { await refresh(); await chooseMembership(memberId); };
}
