#!/bin/bash
# Accende l'iPhone simulato, apre il sito di questo ramo in Safari, esegue scenario.json e registra lo schermo.
set -uo pipefail
cd "$(dirname "$0")"; mkdir -p out
python3 -m http.server 4321 --bind 127.0.0.1 --directory ../.. > /dev/null 2>&1 &
trap 'kill $(jobs -p) 2>/dev/null' EXIT
curl -sf https://nicolomilan.github.io/turnario/sito.html -o ../../zz-prima.html
curl -sf https://nicolomilan.github.io/turnario/sito-prova.html -o ../../sito-prova-vecchia.html
UDID=$(xcrun simctl list devices available -j | node -e '
  let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
    const all=Object.entries(JSON.parse(s).devices).filter(([k])=>/iOS/.test(k)).sort(([a],[b])=>a.localeCompare(b,"en",{numeric:true})).flatMap(([k,v])=>v.map(d=>({...d,os:k})));
    const d=all.filter(x=>/^iPhone \d+$/.test(x.name)).pop()||all.filter(x=>/iPhone/.test(x.name)).pop();
    console.error("Telefono:",d.name,d.os);console.log(d.udid)})')
[ -n "$UDID" ] || { echo "Nessun iPhone simulato disponibile"; exit 1; }
xcrun simctl boot "$UDID" || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl spawn "$UDID" defaults write -g AppleLanguages -array it-IT
xcrun simctl spawn "$UDID" defaults write -g AppleLocale -string it_IT
npx appium --log out/appium.log --log-level info > /dev/null 2>&1 &
for i in $(seq 1 60); do curl -sf http://127.0.0.1:4723/status > /dev/null && break; sleep 1; done
UDID="$UDID" node prova.mjs; ESITO=$?
# fotogrammi: 4 al secondo, 24 per foglio, per guardare il movimento senza aprire il video
for v in out/*.mp4; do ffmpeg -nostdin -loglevel error -y -i "$v" -vf "fps=4,scale=200:-1,tile=8x3" "${v%.mp4}-fogli-%02d.jpg"; done
exit $ESITO
