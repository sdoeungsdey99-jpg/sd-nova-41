#!/bin/bash
# SD Nova 4.1 — Build + Verify + Push GitHub + Tell Vercel to deploy
# Usage:
#   ./deploy.sh                 -> build, verify, push, trigger Vercel, check live version
#   ./deploy.sh set-hook "URL"  -> save Vercel Deploy Hook URL once (kept local, never committed)
set -e
cd "$(dirname "$0")"

HOOK_FILE=".vercel-hook"
SITE="https://sd-nova-41.vercel.app"

if [ "$1" = "set-hook" ]; then
  [ -z "$2" ] && { echo "សូមដាក់ URL: ./deploy.sh set-hook \"https://api.vercel.com/v1/integrations/deploy/...\""; exit 1; }
  echo "$2" > "$HOOK_FILE"
  chmod 600 "$HOOK_FILE"
  echo "✅ បានរក្សាទុក Deploy Hook ហើយ។ ពេលក្រោយគ្រាន់តែរត់ ./deploy.sh"
  exit 0
fi

echo "▶ 1/4 Build"
npm run build
echo "▶ 2/4 Verify"
npm run verify

echo "▶ 3/4 Push ទៅ GitHub (origin/main)"
if [ -n "$(git status --porcelain)" ]; then
  echo "⚠️  មានការកែប្រែមិនទាន់ Commit — សូម Commit មុន រួចរត់ម្ដងទៀត។"
  git status -s
  exit 1
fi
git push origin main

LOCAL_VER=$(node -p "require('./version.json').version")

echo "▶ 4/4 ប្រាប់ Vercel ឲ្យ Deploy"
if [ -f "$HOOK_FILE" ]; then
  curl -s -X POST "$(cat "$HOOK_FILE")"
  echo
elif command -v npx >/dev/null 2>&1; then
  npx --yes vercel --prod
else
  echo "❌ មិនទាន់មាន Deploy Hook។ សូមរត់: ./deploy.sh set-hook \"URL\""
  exit 1
fi

echo "⏳ រង់ចាំ Vercel Build (~60 វិនាទី)..."
for i in 1 2 3 4 5 6 7 8; do
  sleep 15
  LIVE_VER=$(curl -s "$SITE/version.json?t=$(date +%s)" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{console.log(JSON.parse(s).version)}catch(e){console.log('?')}})")
  echo "   Live: v$LIVE_VER / Local: v$LOCAL_VER"
  if [ "$LIVE_VER" = "$LOCAL_VER" ]; then
    echo "✅ Vercel បានអាប់ដេតជា v$LIVE_VER ហើយ: $SITE"
    exit 0
  fi
done
echo "⚠️  Vercel នៅមិនទាន់ឡើង v$LOCAL_VER — សូមមើល Deployments ក្នុង Vercel Dashboard។"
