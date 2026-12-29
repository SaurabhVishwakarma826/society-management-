import { File, Paths } from 'expo-file-system';
import { printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';

/**
 * Makes a PDF and opens the phone's share window (WhatsApp, print and so on). Phones only.
 * The PDF is saved again in this app's own folder under a readable name: expo-print's own copy
 * has a random name, and Expo Go refuses to share it.
 */
export async function sharePdf(html: string, name: string, title: string): Promise<void> {
  const { base64 } = await printToFileAsync({ html, base64: true });
  if (!base64) throw new Error('The PDF is empty');
  const file = new File(Paths.cache, `${name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'My-Society'}.pdf`);
  await file.write(base64, { encoding: 'base64' });
  await shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title });
}
