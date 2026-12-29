import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { api } from '@/lib/api';

/** A shrunk photo waiting to be sent. `path` is set once it is stored, so trying again does not send it twice. */
export interface Shot { uri: string; base64: string; path?: string }
export type ShotResult = Shot | 'cancelled' | 'no-camera' | 'failed';

export async function pickPhoto(from: 'camera' | 'gallery'): Promise<ShotResult> {
  try {
    if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'no-camera';
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const picked = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (picked.canceled) return 'cancelled';
    // Bills are often tall, so the height limit only stops very long screenshots.
    const image = await ImageManipulator.manipulate(picked.assets[0].uri, { maxWidth: 1200, maxHeight: 3000 }).renderAsync();
    // WebP keeps small print readable in about half the space of JPEG: a 4.6 MB camera photo becomes about 70 KB.
    const saved = await image.saveAsync({ format: SaveFormat.WEBP, compress: 0.5, base64: true });
    return saved.base64 ? { uri: saved.uri, base64: saved.base64 } : 'failed';
  } catch {
    return 'failed';
  }
}

export async function sendPhoto(societyId: string, shot: Shot): Promise<string> {
  shot.path ??= await api.uploadProof(societyId, Uint8Array.from(atob(shot.base64), (c) => c.charCodeAt(0)).buffer);
  return shot.path;
}
