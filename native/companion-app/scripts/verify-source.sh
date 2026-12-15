#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
MODULE_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"

python3 - "$MODULE_DIR" <<'PY'
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET

module = Path(sys.argv[1])
manifest_path = module / "app/src/main/AndroidManifest.xml"
manifest = ET.parse(manifest_path).getroot()
android = "{http://schemas.android.com/apk/res/android}"

permissions = [node.attrib.get(android + "name") for node in manifest.findall("uses-permission")]
assert permissions == ["com.termux.permission.RUN_COMMAND"], permissions
queries = manifest.find("queries")
assert queries is not None
queried = [node.attrib.get(android + "name") for node in queries.findall("package")]
assert queried == ["com.termux"], queried
assert "sharedUserId" not in manifest.attrib

application = manifest.find("application")
assert application is not None
assert application.attrib.get(android + "allowBackup") == "false"
assert application.attrib.get(android + "usesCleartextTraffic") == "false"
activities = application.findall("activity")
assert len(activities) == 1
assert activities[0].attrib.get(android + "exported") == "true"
receiver = application.find("receiver")
assert receiver is not None and receiver.attrib.get(android + "exported") == "false"

build = (module / "app/build.gradle").read_text(encoding="utf-8")
assert 'namespace "com.pavliksvr34.cyberstudio.companion"' in build
assert "compileSdk 36" in build and "targetSdk 36" in build
assert 'flavorDimensions += "identity"' in build

def gradle_block(name):
    match = re.search(r"\b" + re.escape(name) + r"\s*\{([^{}]*)\}", build)
    assert match, f"missing Gradle block: {name}"
    return match.group(1)

def property_value(block, key):
    match = re.search(r'^\s*' + re.escape(key) + r'\s+"([^"]+)"', block, re.MULTILINE)
    return match.group(1) if match else None

default_id = property_value(gradle_block("defaultConfig"), "applicationId")
production_block = gradle_block("production")
sandbox_block = gradle_block("sandbox")
production_id = property_value(production_block, "applicationId")
sandbox_suffix = property_value(sandbox_block, "applicationIdSuffix")
assert default_id == production_id == "com.pavliksvr34.cyberstudio", (default_id, production_id)
assert sandbox_suffix == ".test", sandbox_suffix
assert default_id + sandbox_suffix == "com.pavliksvr34.cyberstudio.test"
assert 'versionNameSuffix "-test"' in sandbox_block
def resources(path):
    return ET.parse(module / path).getroot()

def string_value(root, name):
    return next((node.text for node in root.findall("string") if node.attrib.get("name") == name), None)

main_default = resources("app/src/main/res/values/strings.xml")
main_ru = resources("app/src/main/res/values-ru/strings.xml")
main_en = resources("app/src/main/res/values-en/strings.xml")
sandbox_default = resources("app/src/sandbox/res/values/strings.xml")
sandbox_ru = resources("app/src/sandbox/res/values-ru/strings.xml")
sandbox_en = resources("app/src/sandbox/res/values-en/strings.xml")
assert string_value(main_default, "app_name") == "Cyber Studio"
assert string_value(main_ru, "app_name") == "Cyber Studio"
assert string_value(main_en, "app_name") == "Cyber Studio"
assert string_value(sandbox_default, "app_name") == "Cyber Studio — тестовая версия"
assert string_value(sandbox_ru, "app_name") == "Cyber Studio — тестовая версия"
assert string_value(sandbox_en, "app_name") == "Cyber Studio Test"
placeholder_default = string_value(main_default, "connection_check_placeholder_result")
placeholder_ru = string_value(main_ru, "connection_check_placeholder_result")
placeholder_en = string_value(main_en, "connection_check_placeholder_result")
assert placeholder_default == placeholder_ru
assert re.search(r"[А-Яа-яЁё]", placeholder_default)
assert "Intent" in placeholder_default and "Intent" in placeholder_en
assert not re.search(r"[А-Яа-яЁё]", placeholder_en)
assert "com.termux" not in build

java_sources = list((module / "app/src/main/java").rglob("*.java"))
all_java = "\n".join(path.read_text(encoding="utf-8") for path in java_sources)
assert "import com.termux" not in all_java
for forbidden in ("Runtime.getRuntime()", "new ProcessBuilder", "android.permission.INTERNET"):
    assert forbidden not in all_java, forbidden
bridge = (module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/CompanionHostBridge.java").read_text(encoding="utf-8")
for forbidden in ("runCommand(String", "executeShell", "bash -c", "ProcessBuilder"):
    assert forbidden not in bridge, forbidden
assert "getPreferredLanguage" in bridge
assert "LocaleList.getDefault()" in bridge
assert "Locale.getDefault()" in bridge
assert "getDashboardState" in bridge
assert "requestRunCommandPermission" in bridge
assert "getConnectionCheckPlaceholderResult" in bridge

activity = (module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/MainActivity.java").read_text(encoding="utf-8")
for required in ("setAllowFileAccess(false)", "setAllowContentAccess(false)", "setBlockNetworkLoads(true)", "MIXED_CONTENT_NEVER_ALLOW"):
    assert required in activity, required
client = (module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/security/LocalOnlyWebViewClient.java").read_text(encoding="utf-8")
assert "Blocked by local-only policy" in client
for forbidden in ("TermuxActivity", "TermuxService", "TerminalView", "Runtime.getRuntime()", "new ProcessBuilder"):
    assert forbidden not in all_java, forbidden

for forbidden_name in ("bootstrap", "prefix", "termux-runtime"):
    assert not any(path.name.lower() == forbidden_name for path in (module / "app/src/main").rglob("*"))

web_html = (module / "web/index.html").read_text(encoding="utf-8")
localization = (module / "web/src/i18n.ts").read_text(encoding="utf-8")
assert '<html lang="ru">' in web_html
assert 'const english = {' in localization and 'const russian:' in localization
assert 'return "ru";' in localization
assert "getPreferredLanguage" in localization

bundle = module / "app/src/main/assets/cyberstudio/index.html"
assert bundle.is_file(), f"Vite bundle missing: {bundle}"
print("PASS: manifest, locale resources and WebView checks; production ID=com.pavliksvr34.cyberstudio; sandbox ID=com.pavliksvr34.cyberstudio.test; no sharedUserId or embedded Termux runtime")
PY
