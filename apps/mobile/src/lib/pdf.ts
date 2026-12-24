import { printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';
export async function openPdf(html: string, title: string) {
  const { uri } = await printToFileAsync({ html });
  await shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title });
}
