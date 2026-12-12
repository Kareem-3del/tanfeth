#!/bin/sh
# Builds the bundle (app + fonts + the current filling guide), copies it to the server and restarts the lab.
#   ./deploy/deploy.sh            (run from booklet-lab/; needs the `tanfeeth` ssh alias)
set -eu
cd "$(dirname "$0")/.."
# A restart cuts off whatever the lab is doing, so it does not happen while a run is in progress (FORCE=1 overrides).
BUSY="$(ssh tanfeeth 'docker exec tanfeeth-lab python -c "import urllib.request,json; print(json.load(urllib.request.urlopen(\"http://127.0.0.1:8765/api/stats\"))[\"totals\"][\"busy\"])"' 2>/dev/null || echo 0)"
if [ "$BUSY" != "0" ] && [ "${FORCE:-}" != "1" ]; then
  echo "Not deploying: $BUSY run(s) in progress on the lab. Wait for them, or run with FORCE=1." >&2
  exit 1
fi
BUNDLE="$(mktemp -d)"
trap 'rm -rf "$BUNDLE"' EXIT
(cd frontend && npm run build >/dev/null)
mkdir -p "$BUNDLE/assets/fonts"
rsync -a --exclude '__pycache__' booklet_lab "$BUNDLE/"
cp ../docs/commercial/fonts/IBMPlexSansArabic-*.ttf ../docs/commercial/fonts/OFL.txt "$BUNDLE/assets/fonts/"
(cd ../backend && git show origin/staging:src/modules/competitions/domain/smart-fill-field-guide.ts) > "$BUNDLE/assets/smart-fill-field-guide.ts"
# the Etimad extension offered for download on the lab's "Etimad extension" page (files at the top level of the archive)
EXT_DIR="${ETIMAD_EXTENSION_DIR:-$HOME/ext-morajaa/etimad-collector}"
if [ -f "$EXT_DIR/manifest.json" ]; then
  mkdir -p "$BUNDLE/assets/extension"
  (cd "$EXT_DIR" && zip -qr "$BUNDLE/assets/extension/etimad-collector.zip" . -x "*.DS_Store")
else
  echo "warning: no extension at $EXT_DIR — the download page will say it is unavailable" >&2
fi
cp deploy/Dockerfile "$BUNDLE/Dockerfile"
rsync -az --delete "$BUNDLE/" tanfeeth:/opt/tanfeeth/booklet-lab/
scp -q deploy/docker-compose.lab.yml tanfeeth:/opt/tanfeeth/docker-compose.lab.yml
ssh tanfeeth 'cd /opt/tanfeeth && docker compose -f docker-compose.lab.yml up -d --build 2>&1 | tail -3 && sleep 3 && docker logs tanfeeth-lab 2>&1 | tail -1'
