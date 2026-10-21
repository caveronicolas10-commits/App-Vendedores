// Permite que Node corra el código de src/ en las pruebas: resuelve el alias "@/" y los
// imports relativos sin extensión, igual que Metro en la app.
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@/')) {
      return next(pathToFileURL(`${SRC}${specifier.slice(2)}.ts`).href, context);
    }
    if (specifier.startsWith('.') && !/\.\w+$/.test(specifier)) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
});
