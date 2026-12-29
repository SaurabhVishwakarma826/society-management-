import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '@/lib/api';
import { useLoad } from '@/state/use-load';
import { Button, Card, colors, Loaded, Row, space, Txt } from '@/ui';
import { Note } from './parts';
import { pickPhoto, type Shot } from './photo';

const PREVIEW = { width: '100%', height: 260, backgroundColor: colors.bg } as const;

/** Take or choose one photo. It is shrunk here and sent when the form is saved. */
export function PhotoPick({ title, shot, onChange }: { title: string; shot: Shot | null; onChange: (s: Shot | null) => void }) {
  const { t } = useTranslation('officer');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'no-camera' | 'failed' | null>(null);
  async function pick(from: 'camera' | 'gallery') {
    setBusy(true); setProblem(null);
    const got = await pickPhoto(from);
    setBusy(false);
    if (typeof got === 'object') onChange(got);
    else if (got !== 'cancelled') setProblem(got);
  }
  return (
    <Card testID="photo-box">
      <Txt bold>{title}</Txt>
      {shot && <Image source={{ uri: shot.uri }} style={PREVIEW} contentFit="contain" accessibilityLabel={title} />}
      {problem && <Txt bold tone="bad">{t(problem === 'failed' ? 'photo.failed' : 'photo.noCamera')}</Txt>}
      <Button testID="photo-camera" kind="soft" icon="camera" title={t('photo.camera')} busy={busy} onPress={() => pick('camera')} />
      <Button testID="photo-gallery" kind="soft" icon="image" title={t('photo.gallery')} disabled={busy} onPress={() => pick('gallery')} />
      {shot && <Button testID="photo-remove" kind="danger" icon="close-circle" title={t('photo.removeIt')} disabled={busy} onPress={() => onChange(null)} />}
    </Card>
  );
}

/** A stored photo. Starts as a button to save data, or already open with `open`. */
export function PhotoView({ path, open = false }: { path: string | null; open?: boolean }) {
  const { t } = useTranslation('officer');
  const [shown, setShown] = useState(open);
  if (!path) return <Row><Txt muted>{t('photo.none')}</Txt></Row>;
  return shown ? <Opened path={path} /> : <Button testID="photo-see" kind="soft" icon="image" title={t('photo.see')} onPress={() => setShown(true)} />;
}

function Opened({ path }: { path: string }) {
  const { t } = useTranslation('officer');
  const link = useLoad(`photo:${path}`, () => api.proofUrl(path));
  const [broken, setBroken] = useState(false);
  const [full, setFull] = useState(false);
  if (broken) return <><Note icon="image-off" tone="bad">{t('photo.failed')}</Note><Button testID="photo-retry" kind="soft" icon="refresh" title={t('common:tryAgain')} onPress={() => { setBroken(false); void link.reload(); }} /></>;
  return (
    <Loaded load={link}>
      {(url) => (
        <>
          <Image source={{ uri: url, cacheKey: path }} style={PREVIEW} contentFit="contain" onError={() => setBroken(true)} accessibilityLabel={t('photo.see')} />
          <Button testID="photo-bigger" kind="soft" icon="magnify-plus" title={t('photo.bigger')} onPress={() => setFull(true)} />
          {full && <Full url={url} cacheKey={path} onClose={() => setFull(false)} />}
        </>
      )}
    </Loaded>
  );
}

function Full({ url, cacheKey, onClose }: { url: string; cacheKey: string; onClose: () => void }) {
  const { t } = useTranslation('officer');
  const { width } = useWindowDimensions();
  const [ratio, setRatio] = useState(1.4);
  const [zoom, setZoom] = useState(1);
  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <ScrollView style={{ flex: 1 }}>
          <ScrollView horizontal>
            <Image source={{ uri: url, cacheKey }} style={{ width: width * zoom, height: width * zoom * ratio }} contentFit="contain" onLoad={(e) => setRatio(e.source.height / e.source.width)} />
          </ScrollView>
        </ScrollView>
        <View style={{ padding: space.m, gap: space.s }}>
          <Button testID="photo-zoom" kind="soft" icon={zoom > 1 ? 'magnify-minus' : 'magnify-plus'} title={t(zoom > 1 ? 'photo.smaller' : 'photo.bigger')} onPress={() => setZoom(zoom > 1 ? 1 : 2.5)} />
          <Button testID="photo-close" icon="arrow-left" title={t('common:goBack')} onPress={onClose} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}
