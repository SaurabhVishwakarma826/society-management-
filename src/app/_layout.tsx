import '@/i18n';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { SessionProvider } from '@/state/session';
import { colors } from '@/ui/theme';

/**
 * Each section checks access in its own layout and sends people to `/`, which picks the right page.
 * Stack.Protected is not used here: when a guard changed, the redirect ran before the new page
 * was registered and signing out left an empty screen.
 */
export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </SessionProvider>
  );
}
