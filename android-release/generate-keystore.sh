#!/usr/bin/env bash
set -euo pipefail

# Dedicated Release Keystore Generator for Filelinx (ir.filelinx.app)
# Usage:
#   FILELINX_KEYSTORE_PASSWORD="your-password" bash android-release/generate-keystore.sh

PASSWORD="${FILELINX_KEYSTORE_PASSWORD:-}"
if [ -z "$PASSWORD" ]; then
  read -rsp "Enter keystore password (min 6 chars): " PASSWORD
  echo ""
fi

OUT_FILE="android-release/filinex-release.keystore"
ALIAS="filinex"

if command -v keytool >/dev/null 2>&1; then
  keytool -genkeypair -v \
    -storetype PKCS12 \
    -keystore "$OUT_FILE" \
    -alias "$ALIAS" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=Filinex, OU=Mobile, O=Filinex, L=Tehran, ST=Tehran, C=IR" \
    -storepass "$PASSWORD" \
    -keypass "$PASSWORD"
else
  openssl req -x509 -newkey rsa:2048 -sha256 -days 10000 -nodes \
    -keyout android-release/.tmp.key \
    -out android-release/.tmp.crt \
    -subj "/CN=Filelinx/OU=Mobile/O=Filelinx/L=Tehran/ST=Tehran/C=IR"
  openssl pkcs12 -export \
    -in android-release/.tmp.crt \
    -inkey android-release/.tmp.key \
    -out "$OUT_FILE" \
    -name "$ALIAS" \
    -passout "pass:$PASSWORD"
  openssl x509 -in android-release/.tmp.crt -noout -fingerprint -sha256
  rm -f android-release/.tmp.key android-release/.tmp.crt
fi

chmod 600 "$OUT_FILE"
echo "Keystore ready at: $OUT_FILE (Alias: $ALIAS)"
