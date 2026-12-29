import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/state/session';
import { colors } from '@/ui/theme';

/** Joining and open events: signed in, no society needed. */
export default function Layout() {
  const { session } = useSession();
  if (!session) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
