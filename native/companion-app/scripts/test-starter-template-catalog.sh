#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
MODULE_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT

javac -d "$TEMP_DIR" \
  "$MODULE_DIR/app/src/main/java/com/pavliksvr34/cyberstudio/companion/StarterTemplateCatalog.java" \
  "$MODULE_DIR/app/src/test/java/com/pavliksvr34/cyberstudio/companion/StarterTemplateCatalogSmokeTest.java"
java -cp "$TEMP_DIR" com.pavliksvr34.cyberstudio.companion.StarterTemplateCatalogSmokeTest
