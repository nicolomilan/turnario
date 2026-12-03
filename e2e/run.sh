#!/bin/bash
# Esegue il collaudo e scrive sempre last.json (esito) e log.txt (registro)
cd "$(dirname "$0")"
exec > >(tee log.txt) 2>&1
set -x
if [ "$EVENT" = "push" ]; then
  V=$(grep -o "const APP_V='[^']*'" ../index.html | head -1)
  for i in $(seq 1 30); do curl -s "https://nicolomilan.github.io/turnario/?t=$(date +%s)" | grep -q "$V" && break; sleep 20; done
fi
npm install --no-audit --no-fund || { echo '{"ok":0,"ko":1,"sk":0,"failures":["npm install fallito"]}' > last.json; exit 0; }
npx playwright install --with-deps chromium webkit || { echo '{"ok":0,"ko":1,"sk":0,"failures":["installazione dei browser fallita"]}' > last.json; exit 0; }
npx playwright test; echo "esito playwright: $?"
node summary.js
