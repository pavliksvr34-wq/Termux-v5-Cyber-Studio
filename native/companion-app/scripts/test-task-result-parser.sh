#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
MODULE_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT

javac -d "$TEMP_DIR" \
  "$MODULE_DIR/app/src/main/java/com/pavliksvr34/cyberstudio/companion/ScenarioDescriptor.java" \
  "$MODULE_DIR/app/src/main/java/com/pavliksvr34/cyberstudio/companion/ScenarioRegistry.java" \
  "$MODULE_DIR/app/src/main/java/com/pavliksvr34/cyberstudio/companion/FixedScenarioRegistry.java" \
  "$MODULE_DIR/app/src/main/java/com/pavliksvr34/cyberstudio/companion/TaskResultParser.java" \
  "$MODULE_DIR/app/src/test/java/com/pavliksvr34/cyberstudio/companion/TaskResultParserSmokeTest.java"
java -cp "$TEMP_DIR" com.pavliksvr34.cyberstudio.companion.TaskResultParserSmokeTest
