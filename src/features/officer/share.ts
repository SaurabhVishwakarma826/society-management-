// In a browser this Linking opens a new tab. The one from expo-linking would replace the page and lose the code.
import { Linking, Share } from 'react-native';

import { whatsappUrl } from './helpers';

/** Both return false when nothing opened, so the screen can say what to do instead. */
export async function openWhatsapp(phone: string, text: string): Promise<boolean> {
  try { await Linking.openURL(whatsappUrl(phone, text)); return true; } catch { return false; }
}
export async function shareText(message: string): Promise<boolean> {
  try { await Share.share({ message }); return true; } catch (e) { return (e as Error).name === 'AbortError'; }
}
