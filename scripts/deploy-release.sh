#!/usr/bin/env bash
set -euo pipefail
archive=${1:?archive required}
release=${2:?git SHA required}
checksum=${3:?sha256 required}
[[ "$release" =~ ^[0-9a-f]{40}$ && "$checksum" =~ ^[0-9a-f]{64}$ ]]
[[ "$archive" == "/tmp/lumyn-release-${release}.tar.gz" ]]
printf '%s  %s\n' "$checksum" "$archive" | sha256sum --check --status
current=/home/ubuntu/lumyn
candidate="/home/ubuntu/lumyn-candidate-${release}"
backup="/home/ubuntu/lumyn.before-${release}"
failed="/home/ubuntu/lumyn.failed-${release}"
test -s "$current/.next/BUILD_ID"
previous_release=legacy
if [ -f "$current/release.json" ]; then
  previous_release=$(node -e 'const fs=require("node:fs"); const value=JSON.parse(fs.readFileSync(process.argv[1],"utf8")).release; if(!/^[a-f0-9]{40}$/.test(value)) process.exit(1); process.stdout.write(value)' "$current/release.json")
fi
test ! -e "$candidate" && test ! -e "$backup" && test ! -e "$failed"
mkdir "$candidate"
tar -xzf "$archive" -C "$candidate"
for name in .env .env.production .env.production.local; do
  if [ -f "$current/$name" ]; then cp -p "$current/$name" "$candidate/$name"; fi
done
key_file=/home/ubuntu/.lumyn-server-actions.key
if [ ! -f "$key_file" ]; then
  node - "$current/.next/server/server-reference-manifest.json" "$key_file" <<'JS'
const fs = require('node:fs');
const manifest = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const key = manifest.encryptionKey;
if (typeof key !== 'string' || ![16, 24, 32].includes(Buffer.from(key, 'base64').length)) throw new Error('Invalid Server Actions key');
fs.writeFileSync(process.argv[3], key + '\n', { flag: 'wx', mode: 0o600 });
JS
fi
chmod 600 "$key_file"
export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="$(cat "$key_file")"
cd "$candidate"
export LUMYN_RELEASE="$release" NEXT_PUBLIC_PRIVATE_POST_MEDIA=0 ACCOUNT_DELETION_JOBS_ENABLED=0
if [ "${LUMYN_REUSE_DEPENDENCIES:-0}" = 1 ]; then
  cmp -s "$current/package-lock.json" package-lock.json
  cmp -s "$current/package.json" package.json
  test -d "$current/node_modules"
  cp -al "$current/node_modules" "$candidate/node_modules"
  printf 'Reusing installed dependencies with identical package manifests.\n'
else
  npm ci --no-fund --no-audit
fi
npm test
npm run lint
npm run typecheck
npm audit --omit=dev --audit-level=moderate
npm run build
node scripts/verify-action-continuity.mjs "$current/.next/server/server-reference-manifest.json" "$candidate/.next/server/server-reference-manifest.json"
printf '{"release":"%s","sha256":"%s"}\n' "$release" "$checksum" > release.json
node scripts/check-candidate.mjs
cp -a --update=none "$current/.next/static/." "$candidate/.next/static/"
cd /home/ubuntu
stopped=0
renamed=0
rollback() {
  result=$?
  trap - ERR
  if [ "$renamed" -eq 1 ]; then
    pm2 stop lumyn >/dev/null || true
    if [ -d "$current" ] && [ ! -e "$failed" ]; then mv "$current" "$failed"; fi
    if [ -d "$backup" ] && [ ! -e "$current" ]; then mv "$backup" "$current"; fi
  fi
  if [ "$stopped" -eq 1 ]; then LUMYN_RELEASE="$previous_release" pm2 restart lumyn --update-env >/dev/null || true; fi
  printf 'Release failed; previous Lumyn directory restored when necessary.\n' >&2
  exit "$result"
}
trap rollback ERR
stopped=1
pm2 stop lumyn >/dev/null
mv "$current" "$backup"
renamed=1
mv "$candidate" "$current"
pm2 restart lumyn --update-env >/dev/null
cd "$current"
for attempt in {1..30}; do
  if curl --fail --silent --max-time 2 http://127.0.0.1:3002/api/health >/dev/null; then break; fi
  sleep 0.5
done
node scripts/verify-release.mjs http://127.0.0.1:3002 "$release"
node scripts/verify-release.mjs https://lumyn.space "$release"
trap - ERR
printf 'DEPLOYED: release=%s backup=%s\n' "$release" "$backup"
