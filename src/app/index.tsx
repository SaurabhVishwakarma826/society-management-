import { Redirect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { useSession } from '@/state/session';
import { colors, ErrorNote } from '@/ui';

/** Sends each person to the right first page. */
export default function Index() {
  const { t } = useTranslation();
  const { ready, session, lang, memberships, membershipsError, refresh } = useSession();
  if (ready && !lang) return <Redirect href="/language" />;
  if (ready && !session) return <Redirect href="/login" />;
  if (memberships?.length) return <Redirect href="/home" />;
  if (memberships) return <Redirect href="/start" />;
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.bg }}>
      {membershipsError ? <ErrorNote error={membershipsError} onRetry={refresh} /> : <ActivityIndicator size="large" color={colors.primary} accessibilityLabel={t('loading')} />}
    </View>
  );
}
