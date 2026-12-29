import { printAsync } from 'expo-print';
import { Platform } from 'react-native';

import { sharePdf } from '@/lib/share-pdf';
import { receiptHtml, type ReceiptPage } from './receipt-html';

/** Shares the receipt as a PDF. In a browser it opens the print page instead. */
export async function shareReceipt(page: ReceiptPage, receiptNo: number | null): Promise<void> {
  const html = receiptHtml(page);
  if (Platform.OS === 'web') { await printAsync({ html }); return; }
  await sharePdf(html, `${page.title} ${receiptNo ?? ''}`, page.title);
}
