#!/usr/bin/env bash
# Bring up the full local dev stack: Docker (colima) + Supabase + Expo Web.
# Run from the repo root: bash scripts/dev_up.sh
set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "→ Starting colima (Docker) if not already running..."
if ! docker info >/dev/null 2>&1; then
  colima start --cpu 4 --memory 4
fi

echo "→ Starting Supabase (postgres + auth + REST + edge)..."
supabase start --exclude vector,realtime,storage-api,inbucket,studio || true

echo "→ Connection info:"
supabase status 2>/dev/null | grep -E 'Project URL|Publishable|DB URL' || true

echo "→ Starting Expo Web on http://localhost:8082..."
cd app
if [ ! -d node_modules ]; then npm install --legacy-peer-deps; fi
npx expo start --web --port 8082
