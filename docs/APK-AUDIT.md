# Auditoría de ElectroPro v0.6.0-debug

## Identidad

- Archivo: `ElectroPro-v0.6.0-debug.apk`
- SHA-256: `9f61042d970886b88290fbe5ae151da4cd609b5581bf5e73127a45fc7c5f81e1`
- App ID: `com.electropro.app`
- Nombre: `ElectroPro`
- Tecnología: Capacitor / Android WebView
- Android Gradle Plugin detectado: `8.13.0`

## Componentes detectados

- `@capacitor/app`
- `@capacitor/filesystem`
- `@capacitor/share`
- Motor web con módulos de cálculo eléctrico, geometría, topología, unifilar, cortocircuito, materiales, precios, presupuestos, planos y reportes.
- Esquema de proyectos versionado hasta `schemaVersion=3`.

## Incongruencia de versión

El nombre de distribución es `v0.6.0`, pero `assets/public/app.js` contiene:

```text
electropro-engine/0.5.0
```

Esto no impide instalar el APK, pero debe corregirse para que el número de versión visible y el motor interno sean coherentes.

## Seguridad y distribución

El artefacto usa HTTPS como esquema Android y no permite tráfico cleartext según `capacitor.config.json`. La compilación es `debug`, por lo que no debe considerarse una versión final de producción. Antes de publicar en Google Play o distribuir a terceros se necesita una compilación `release`, firma controlada y revisión de la licencia de los recursos.
