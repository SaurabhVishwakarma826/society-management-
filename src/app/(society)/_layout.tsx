import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/state/session';
import { colors } from '@/ui/theme';

/** Everything here needs a society, so screens can rely on `me`. */
export default function Layout() {
  const { session, me } = useSession();
  if (!session || !me) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
