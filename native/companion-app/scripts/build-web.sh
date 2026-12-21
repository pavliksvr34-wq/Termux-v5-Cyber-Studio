#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
MODULE_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd -- "$MODULE_DIR/../.." && pwd)"

if [[ -x "$MODULE_DIR/web/node_modules/.bin/vite" ]]; then
  VITE_BIN="$MODULE_DIR/web/node_modules/.bin/vite"
elif [[ -x "$REPO_ROOT/node_modules/.bin/vite" ]]; then
  VITE_BIN="$REPO_ROOT/node_modules/.bin/vite"
else
  echo "Vite is not installed. Run npm install in $MODULE_DIR/web or the repository root." >&2
  exit 1
fi

if [[ -x "$MODULE_DIR/web/node_modules/.bin/tsc" ]]; then
  TSC_BIN="$MODULE_DIR/web/node_modules/.bin/tsc"
elif [[ -x "$REPO_ROOT/node_modules/.bin/tsc" ]]; then
  TSC_BIN="$REPO_ROOT/node_modules/.bin/tsc"
else
  echo "TypeScript is not installed. Install the web package dependencies first." >&2
  exit 1
fi

cd "$MODULE_DIR/web"
"$TSC_BIN" --noEmit --project "$MODULE_DIR/web/tsconfig.json"
"$VITE_BIN" build --config "$MODULE_DIR/web/vite.config.ts"
