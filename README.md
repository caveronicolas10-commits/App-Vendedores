# Mis Pasajeros

App Android para vendedores particulares de pasajes de micro. Funciona sin internet: todos los
datos quedan en el teléfono (SQLite).

- Reglas de negocio: [docs/DECISIONES.md](docs/DECISIONES.md)
- Estado, builds y bitácora: [progress.md](progress.md)
- Plan por etapas: `contextplan.md` (fuera del repositorio)
- Repositorio: https://github.com/caveronicolas10-commits/App-Vendedores

## Comandos

```bash
npm install          # dependencias
npm start            # servidor de desarrollo para Expo Go (escanear el QR)
npm run check        # typecheck + lint + pruebas
npx eas-cli@latest build -p android --profile production   # APK en la nube
```

WhatsApp directo, Google Drive, los avisos y copiar la lista del día usan código nativo y no
funcionan en Expo Go. Para probarlos está la build de desarrollo
(`npx eas-cli@latest build -p android --profile development`); con ella instalada, el servidor
se levanta en PowerShell con `$env:APP_VARIANT = 'development'; npx expo start` (sin `--go`).

Expo Go de Play Store puede atrasarse respecto del SDK del proyecto; el APK oficial de cada
versión está en https://github.com/expo/expo-go-releases/releases.
