#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sha256sum --check SHA256SUMS
unzip -t apk/ElectroPro-v0.6.0-debug.apk >/dev/null
echo "APK íntegro y checksum válido"
