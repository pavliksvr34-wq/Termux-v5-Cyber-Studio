#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
MODULE_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT

PACKAGE_DIR="$MODULE_DIR/app/src/main/java/com/pavliksvr34/cyberstudio/companion"
TEST_DIR="$MODULE_DIR/app/src/test/java/com/pavliksvr34/cyberstudio/companion"
javac -encoding UTF-8 -d "$TEMP_DIR" \
  "$PACKAGE_DIR/ScenarioDescriptor.java" \
  "$PACKAGE_DIR/ScenarioRegistry.java" \
  "$PACKAGE_DIR/FixedScenarioRegistry.java" \
  "$PACKAGE_DIR/PackageName.java" \
  "$PACKAGE_DIR/PackageSearchQuery.java" \
  "$PACKAGE_DIR/PackageActionRequest.java" \
  "$PACKAGE_DIR/FileWriteRequest.java" \
  "$PACKAGE_DIR/StarterTemplateCatalog.java" \
  "$PACKAGE_DIR/StarterProjectRequest.java" \
  "$PACKAGE_DIR/TermuxHomeDocument.java" \
  "$PACKAGE_DIR/TermuxScriptRequest.java" \
  "$PACKAGE_DIR/FixedTermuxCommand.java" \
  "$TEST_DIR/StateChangeRequestSmokeTest.java"
java -cp "$TEMP_DIR" com.pavliksvr34.cyberstudio.companion.StateChangeRequestSmokeTest
