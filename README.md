# ElectroPro v0.6.0

Repositorio de distribución y documentación del APK **ElectroPro v0.6.0-debug**.

ElectroPro es una aplicación Android híbrida basada en Capacitor para trabajo técnico eléctrico. El APK contiene módulos para cálculo eléctrico, circuitos, caída de tensión, materiales, presupuestos, planos, reportes, importación normativa y visualización 3D.

## Descarga

- [ElectroPro-v0.6.0-debug.apk](apk/ElectroPro-v0.6.0-debug.apk)
- SHA-256: ver [`SHA256SUMS`](SHA256SUMS)

## Instalación en Android

1. Descarga el APK desde la sección `apk/`.
2. En Android, habilita temporalmente la instalación desde esta fuente si el sistema lo solicita.
3. Instala el APK y verifica que el identificador sea `com.electropro.app`.
4. Para una distribución pública o de producción debe generarse una compilación `release` firmada; este archivo es `debug`.

## Contenido recuperado

La carpeta [`extracted-web/`](extracted-web/) contiene los recursos web presentes dentro del APK, incluidos los módulos JavaScript recuperables, estilos, iconos y manifiesto PWA. No representa el proyecto Gradle original: se obtuvo del artefacto compilado.

## Auditoría del artefacto

- Plataforma: Android / Capacitor.
- App ID: `com.electropro.app`.
- Plugins detectados: Capacitor App, Filesystem y Share.
- Configuración de red: `cleartext=false` y `androidScheme=https`.
- Tipo de compilación: `debug`.
- El nombre del APK indica `v0.6.0`, mientras que el motor embebido declara `electropro-engine/0.5.0`; esta diferencia debe resolverse en la próxima compilación.
- No se encontraron claves privadas ni endpoints de API propios en los recursos recuperados.

## Verificación

En Linux o macOS:

```bash
./scripts/verify-apk.sh
```

## Limitación importante

Este repositorio conserva el APK entregado y los recursos que pueden recuperarse de él. No incluye el código fuente Android/Gradle original ni permite reproducir el APK byte por byte. Para mantener una licencia o redistribución concreta debe añadirse la licencia original del proyecto; no se inventa una licencia para este artefacto.


## Palabras clave para búsqueda

Android, Capacitor, PWA, ingeniería eléctrica, cálculo de circuitos, caída de tensión, planos, presupuestos, reportes y módulos web offline.
