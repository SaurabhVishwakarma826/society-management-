import { router } from 'expo-router';

import type { Lang } from '@/lib/types';
import { useSession } from '@/state/session';
import { Button, Screen, space, Txt } from '@/ui';
import { View } from 'react-native';

const LANGS: { value: Lang; title: string }[] = [{ value: 'mr', title: 'मराठी' }, { value: 'hi', title: 'हिन्दी' }, { value: 'en', title: 'English' }];

/** Shown before anyone can read the app, so it uses all three languages at once. */
export default function Language() {
  const { lang, setLang } = useSession();
  return (
    <Screen title="भाषा / Language" back={!!lang}>
      <Txt center>तुमची भाषा निवडा{'\n'}अपनी भाषा चुनें{'\n'}Choose your language</Txt>
      <View style={{ gap: space.m, marginTop: space.m }}>
        {LANGS.map((l) => (
          <Button key={l.value} testID={`lang-${l.value}`} title={l.title} kind={lang === l.value ? 'main' : 'soft'} icon={lang === l.value ? 'check' : undefined}
            onPress={async () => { const first = !lang; await setLang(l.value); if (!first && router.canGoBack()) router.back(); else router.replace('/'); }} />
        ))}
      </View>
    </Screen>
  );
}
