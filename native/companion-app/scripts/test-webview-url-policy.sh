#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
MODULE_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
JAVA_SOURCE="$MODULE_DIR/app/src/main/java/com/pavliksvr34/cyberstudio/companion/security/BundledAssetUrlPolicy.java"
TEST_SOURCE="$MODULE_DIR/app/src/test/java/com/pavliksvr34/cyberstudio/companion/security/BundledAssetUrlPolicySmokeTest.java"
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT

javac -d "$TEMP_DIR" "$JAVA_SOURCE" "$TEST_SOURCE"
java -cp "$TEMP_DIR" com.pavliksvr34.cyberstudio.companion.security.BundledAssetUrlPolicySmokeTest
