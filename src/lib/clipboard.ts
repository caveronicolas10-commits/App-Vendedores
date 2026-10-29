import { requireOptionalNativeModule } from 'expo';
import { Share } from 'react-native';

/**
 * Copia un texto al portapapeles. expo-clipboard es nativo: en una build sin el módulo abre el
 * menú de compartir con el texto (que también tiene "Copiar"), para que la app no falle.
 */
export async function copyText(text: string): Promise<'copied' | 'shared'> {
  if (requireOptionalNativeModule('ExpoClipboard')) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Clipboard = require('expo-clipboard') as typeof import('expo-clipboard');
    await Clipboard.setStringAsync(text);
    return 'copied';
  }
  await Share.share({ message: text });
  return 'shared';
}
