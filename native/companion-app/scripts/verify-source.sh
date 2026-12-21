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
assert activities[0].attrib.get(android + "name") == ".MainActivity"
assert activities[0].attrib.get(android + "exported") == "true"
receivers = application.findall("receiver")
assert len(receivers) == 1
assert receivers[0].attrib.get(android + "name") == ".RunCommandCallbackReceiver"
assert receivers[0].attrib.get(android + "exported") == "false"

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
production_id = property_value(gradle_block("production"), "applicationId")
sandbox_block = gradle_block("sandbox")
sandbox_suffix = property_value(sandbox_block, "applicationIdSuffix")
assert default_id == "com.pavliksvr34.cyberstudio"
assert production_id is None  # production inherits the preserved default applicationId.
assert sandbox_suffix == ".test", sandbox_suffix
assert default_id + sandbox_suffix == "com.pavliksvr34.cyberstudio.test"
assert 'versionNameSuffix "-test"' in sandbox_block
assert "com.termux" not in build


def resources(path):
    return ET.parse(module / path).getroot()

def string_map(root):
    return {node.attrib.get("name"): node.text for node in root.findall("string")}

main_default = string_map(resources("app/src/main/res/values/strings.xml"))
main_ru = string_map(resources("app/src/main/res/values-ru/strings.xml"))
main_en = string_map(resources("app/src/main/res/values-en/strings.xml"))
sandbox_default = string_map(resources("app/src/sandbox/res/values/strings.xml"))
sandbox_ru = string_map(resources("app/src/sandbox/res/values-ru/strings.xml"))
sandbox_en = string_map(resources("app/src/sandbox/res/values-en/strings.xml"))
expected_native_strings = {
    "app_name", "clear_history_title", "clear_history_message", "clear_history_button",
    "clear_history_pending_title", "clear_history_pending_message", "clear_history_failed_notice", "copy_setting_clipboard_label",
    "copy_setting_failed_notice", "copy_starter_template_label", "share_report_subject", "share_report_chooser",
    "share_result_unavailable_notice", "share_report_heading", "share_report_status",
    "share_report_time", "share_report_exit_code", "share_report_termux_error",
    "share_report_message", "share_report_stdout", "share_report_stderr",
    "share_report_truncated", "share_report_local_only",
    "package_action_confirm_title", "package_action_cancel", "package_action_confirm_button",
    "package_action_confirmation_summary", "package_action_refresh_warning", "package_action_upgrade_warning",
    "package_action_install_warning", "package_action_remove_warning", "package_action_generic_warning",
    "package_action_confirmation_limits", "state_change_cancel", "file_action_confirm_title",
    "file_write_confirm_button", "file_write_confirmation_message", "project_create_confirm_title",
    "project_create_confirm_button", "project_create_confirmation_message", "script_run_confirm_title",
    "script_run_confirm_button", "script_run_confirmation_message",
}
assert set(main_default) == set(main_ru) == set(main_en) == expected_native_strings
assert set(sandbox_default) == set(sandbox_ru) == set(sandbox_en) == {"app_name"}
assert main_default["app_name"] == main_ru["app_name"] == main_en["app_name"] == "Cyber Studio"
assert "история задач Cyber Studio" in main_ru["clear_history_message"]
assert "не отменяет" in main_ru["clear_history_message"]
assert "task history" in main_en["clear_history_message"]
assert "Termux" in main_en["clear_history_message"]
assert sandbox_default["app_name"] == sandbox_ru["app_name"] == "Cyber Studio — тестовая версия"
assert sandbox_en["app_name"] == "Cyber Studio Test"

java_sources = list((module / "app/src/main/java").rglob("*.java"))
all_java = "\n".join(path.read_text(encoding="utf-8") for path in java_sources)
for forbidden in (
    "import com.termux",
    "Runtime.getRuntime()",
    "new ProcessBuilder",
    "android.permission.INTERNET",
    "TermuxActivity",
    "TermuxService",
    "TerminalView",
    "bash -c",
):
    assert forbidden not in all_java, forbidden

bridge_path = module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/CompanionHostBridge.java"
bridge = bridge_path.read_text(encoding="utf-8")
for required in (
    "getDashboardState",
    "openTermux",
    "requestRunCommandPermission",
    "submitConnectionCheck",
    "getTaskSnapshot",
    "getLatestTaskSnapshot",
    "getRecentTaskSnapshots",
    "searchTermuxPackages",
    "inspectTermuxPackage",
    "chooseTermuxDestination",
    "getTermuxDestinationState",
    "forgetTermuxDestination",
    "requestTermuxTextFileWrite",
    "requestStarterProjectCreate",
    "getLatestFileActionState",
    "pickTermuxScript",
    "getSelectedTermuxScript",
    "requestRunSelectedTermuxScript",
    "getLatestScriptRunState",
    "pickPayloadFile",
    "getLatestPayloadInspection",
    "copyStarterTemplate",
    "copyExternalAppsSetting",
    "shareTaskResult",
    "requestClearSavedHistory",
):
    assert required in bridge, f"bridge method missing: {required}"
assert "public String copyStarterTemplate(String templateId)" in bridge
assert "activity.copyStarterTemplateFromUi(templateId)" in bridge
assert "copyStarterTemplate(String templateId, String" not in bridge
for forbidden in ("runCommand(String", "executeShell", "bash -c", "ProcessBuilder", "getConnectionCheckPlaceholderResult"):
    assert forbidden not in bridge, forbidden

client_path = module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/AndroidTermuxRunCommandClient.java"
client = client_path.read_text(encoding="utf-8")
for required in (
    '"com.termux.RUN_COMMAND"',
    '"com.termux.RUN_COMMAND_PATH"',
    '"com.termux.RUN_COMMAND_ARGUMENTS"',
    '"com.termux.RUN_COMMAND_PENDING_INTENT"',
    '"app-shell"',
    "FixedTermuxCommand.connectionCheck()",
    "FixedTermuxCommand.packageSearch(rawQuery)",
    "FixedTermuxCommand.packageDetails(rawName)",
    "FixedTermuxCommand.packageAction(request)",
    "FixedTermuxCommand.selectedScript(request)",
    "TermuxHomeDocument.HOME_PATH",
    "request.documentPath()",
    "request.sha256()",
    "command.executable()",
    "command.arguments()",
    "FLAG_MUTABLE",
    "setClassName(TermuxPackageChecker.TERMUX_PACKAGE_NAME",
    "FixedScenarioRegistry.CONNECTION_CHECK_ID",
    "FixedScenarioRegistry.PACKAGE_SEARCH_ID",
    "FixedScenarioRegistry.PACKAGE_DETAILS_ID",
):
    assert required in client, required
for forbidden in ("getStringExtra", "getStringArrayExtra", "shellText", "userCommand", "ProcessBuilder", "new String[]"):
    assert forbidden not in client, forbidden

fixed_command_path = module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/FixedTermuxCommand.java"
fixed_command = fixed_command_path.read_text(encoding="utf-8")
for required in (
    '"/data/data/com.termux/files/usr/bin/printf"',
    '"/data/data/com.termux/files/usr/bin/apt-cache"',
    '"CYBER_STUDIO_RUN_COMMAND_OK',
    '"--no-generate", "search", query',
    '"--no-generate", "show", packageName',
    "PackageSearchQuery.normalize(rawQuery)",
    "PackageName.normalize(rawPackageName)",
    "static FixedTermuxCommand selectedScript(",
    "request.documentPath()",
    "interpreter.executable",
    "this.arguments = arguments.clone()",
    "return arguments.clone()",
):
    assert required in fixed_command, required
for forbidden in ("Runtime.getRuntime()", "ProcessBuilder", "shell", "java.net.", '"com.termux.RUN_COMMAND"'):
    assert forbidden not in fixed_command, forbidden
fixed_command_test = module / "app/src/test/java/com/pavliksvr34/cyberstudio/companion/FixedTermuxCommandSmokeTest.java"
assert fixed_command_test.is_file(), f"Fixed Termux command tests missing: {fixed_command_test}"
assert (module / "scripts/test-fixed-termux-command.sh").is_file()

registry = (module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/FixedScenarioRegistry.java").read_text(encoding="utf-8")
for scenario_id in (
    "connection_check", "package_search", "package_details", "package_index_refresh",
    "package_install", "package_upgrade", "package_remove", "selected_script_python", "selected_script_node",
):
    assert f'"{scenario_id}"' in registry, scenario_id
assert registry.count("new ScenarioDescriptor(") == 9
assert "Arrays.asList(" in registry and "SCRIPT_RUN_PYTHON, SCRIPT_RUN_NODE" in registry
assert "Collections.unmodifiableList" in registry

callback_path = module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/RunCommandCallbackReceiver.java"
callback = callback_path.read_text(encoding="utf-8")
for required in (
    '"result"', '"stdout"', '"stderr"', '"exitCode"', '"err"', '"errmsg"',
    '"stdout_original_length"', '"stderr_original_length"',
    "TaskResultParser.parse(", "repository.save(", "saveInvalidResult(",
    "catch (RuntimeException ignored)",
):
    assert required in callback, required

parser = (module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/TaskResultParser.java").read_text(encoding="utf-8")
for required in (
    "hasExpectedSuccessOutput(scenarioId, stdout)",
    "PACKAGE_SEARCH_ID.equals(scenarioId)",
    "PACKAGE_DETAILS_ID.equals(scenarioId)",
    "EXPECTED_MARKER.equals(normalized)",
    "[Process completed - press Enter]", "replace(\"\\r\\n\", \"\\n\")",
    "MAX_OUTPUT_CHARS = 4096",
    "Status.TERMUX_ERROR",
    "Status.COMMAND_FAILED",
    "Status.INVALID_RESULT",
    "parseLength(",
):
    assert required in parser, required

task_repository_interface = (module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/TaskRepository.java").read_text(encoding="utf-8")
assert "boolean clearAll()" in task_repository_interface
repository = (module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/SharedPreferencesTaskRepository.java").read_text(encoding="utf-8")
assert "Context.MODE_PRIVATE" in repository
assert "MAX_RECORDS = 12" in repository
assert "TaskRecord.fromJson" in repository
assert "listRecent(int limit)" in repository
assert "public boolean clearAll()" in repository
assert 'editor.remove(LATEST_TASK_ID)' in repository
assert 'if (key.startsWith(TASK_PREFIX)) editor.remove(key)' in repository
assert "preferences.clear()" not in repository

checker = (module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/AndroidTermuxPackageChecker.java").read_text(encoding="utf-8")
assert "getPermissionInfo" in checker
assert "service.exported" in checker and "service.enabled" in checker
assert "RUN_COMMAND_PERMISSION.equals(service.permission)" in checker

activity_path = module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/MainActivity.java"
activity = activity_path.read_text(encoding="utf-8")
for required in (
    "setAllowFileAccess(false)",
    "setAllowContentAccess(false)",
    "setBlockNetworkLoads(true)",
    "MIXED_CONTENT_NEVER_ALLOW",
    "assets/cyberstudio/index.html",
    "requestPermissions(",
    '"allow-external-apps=true"',
    "ClipData.newPlainText(",
    "Intent.ACTION_SEND",
    "Intent.createChooser(",
    "formatShareReport(",
    "confirmClearTaskHistoryFromUi(",
    "new AlertDialog.Builder(this)",
    "taskRepository.clearAll()",
    "hasPendingTaskRecords()",
    "showPendingHistoryAlert()",
    "setOnDismissListener(",
    "REQUEST_PICK_PAYLOAD_FILE",
    "Intent.ACTION_OPEN_DOCUMENT",
    "Intent.CATEGORY_OPENABLE",
    "Intent.EXTRA_LOCAL_ONLY",
    "Intent.ACTION_OPEN_DOCUMENT_TREE",
    "FLAG_GRANT_PERSISTABLE_URI_PERMISSION",
    "takePersistableUriPermission(",
    "releasePersistableUriPermission(",
    "inspectTermuxTree(",
    "DocumentsContract.createDocument(",
    "safeTermuxDocumentId(",
    "writeDocument(",
    "requestTermuxTextFileWriteFromUi(",
    "requestStarterProjectCreateFromUi(",
    "R.string.file_write_confirmation_message",
    "R.string.project_create_confirmation_message",
    "R.string.script_run_confirmation_message",
    "Looper.myLooper() != Looper.getMainLooper()",
    "scriptRunSubmissionInFlight",
    "UNKNOWN_TASK_GRACE_WINDOW_MS = 45_000L",
    "hasRecentPendingStateChangingTask()",
    "age < UNKNOWN_TASK_GRACE_WINDOW_MS",
    "private boolean hasPendingTaskRecords()",
    "if (age < 0 || age < UNKNOWN_TASK_GRACE_WINDOW_MS) return true;",
    '"content".equals(selectedUri.getScheme())',
    "onActivityResult(int requestCode, int resultCode, Intent data)",
    "OpenableColumns.DISPLAY_NAME",
    "TermuxHomeDocument.validateHomeDocumentId(",
    "TermuxHomeDocument.validateScriptPath(",
    "readSelectedTermuxScript(",
    "readBoundedScriptBytes(",
    "hasSafeScriptText(",
    "TermuxScriptRequest.create(",
    "sha256(bytes)",
    "resolver.openInputStream(uri)",
    "PayloadFileAnalyzer.analyze(input",
    "payloadInspectionExecutor.execute(",
    "copyStarterTemplateFromUi(String templateId)",
    "StarterTemplateCatalog.find(templateId)",
    "R.string.copy_starter_template_label",
    "template.content",
    "shutdownNow()",
):
    assert required in activity, required
assert "ACTION_GET_CONTENT" not in activity
assert "takePersistableUriPermission" in activity
assert "cyberstudio-companion" not in activity

file_write_request_path = module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/FileWriteRequest.java"
file_write_request = file_write_request_path.read_text(encoding="utf-8")
for required in (
    "MAX_NAME_CHARS = 96",
    "MAX_CONTENT_BYTES = 32 * 1024",
    "rawContent.getBytes(StandardCharsets.UTF_8)",
    "hasSafeTextCharacters(rawContent)",
    "public static boolean isValidName(String value)",
    "Character.isHighSurrogate(character)",
    "character >= 0x202a && character <= 0x202e",
):
    assert required in file_write_request, required

home_document_path = module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/TermuxHomeDocument.java"
home_document = home_document_path.read_text(encoding="utf-8")
for required in (
    'HOME_PATH = "/data/data/com.termux/files/home"',
    "MAX_DOCUMENT_ID_CHARS = 2048",
    "documentId.startsWith(HOME_PATH + \"/\")",
    '"..".equals(component)',
    "public static String validateScriptPath(",
    "return finalComponent.equals(displayName) ? validId : null;",
):
    assert required in home_document, required
for required in (
    'PYTHON("python", "/data/data/com.termux/files/usr/bin/python"',
    'NODE("node", "/data/data/com.termux/files/usr/bin/node"',
    'fileName.endsWith(".py")',
    'fileName.endsWith(".js")',
):
    assert required in home_document, required

script_request_path = module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/TermuxScriptRequest.java"
script_request = script_request_path.read_text(encoding="utf-8")
for required in (
    "MAX_SCRIPT_BYTES = 256 * 1024",
    "TermuxHomeDocument.validateScriptPath(documentPath, displayName)",
    'sha256.matches("[0-9a-f]{64}")',
    "FixedScenarioRegistry.SCRIPT_RUN_PYTHON_ID",
    "FixedScenarioRegistry.SCRIPT_RUN_NODE_ID",
):
    assert required in script_request, required

state_change_test_path = module / "app/src/test/java/com/pavliksvr34/cyberstudio/companion/StateChangeRequestSmokeTest.java"
assert state_change_test_path.is_file(), f"State-change request tests missing: {state_change_test_path}"
assert (module / "scripts/test-state-change-requests.sh").is_file()
state_change_test = state_change_test_path.read_text(encoding="utf-8")
for required in (
    "testTextFileRequests()",
    "testStarterProjects()",
    "testTermuxHomeDocumentPolicy()",
    "testSelectedScriptRequests()",
    "fixed Python executable",
    "fixed Node executable",
):
    assert required in state_change_test, required

repo_root = module.parent.parent
termux_provider_path = repo_root / "native/termux-app/app/src/main/java/com/termux/filepicker/TermuxDocumentsProvider.java"
if not termux_provider_path.is_file():
    # Сабмодуль native/termux-app не входит в перенос companion-app:
    # контрактные проверки выполняются только когда сабмодуль присутствует.
    print("SKIP: native/termux-app отсутствует — контрактные проверки Termux пропущены")
else:
    termux_provider = termux_provider_path.read_text(encoding="utf-8")
    for required in (
        "private static final File BASE_DIR = TermuxConstants.TERMUX_HOME_DIR;",
        "return file.getAbsolutePath();",
        "SandboxFilePathPolicy.resolveInsideRoot(homeDirectory, file)",
        "SandboxFilePathPolicy.resolveChild(homeDirectory, parent, candidateName)",
    ):
        assert required in termux_provider, required
    termux_manifest = (repo_root / "native/termux-app/app/src/main/AndroidManifest.xml").read_text(encoding="utf-8")
    assert 'android:authorities="${TERMUX_PACKAGE_NAME}.documents"' in termux_manifest
    termux_constants = (repo_root / "native/termux-app/termux-shared/src/main/java/com/termux/shared/termux/TermuxConstants.java").read_text(encoding="utf-8")
    assert 'TERMUX_HOME_DIR_PATH = TERMUX_FILES_DIR_PATH + "/home"' in termux_constants

payload_analyzer_path = module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/PayloadFileAnalyzer.java"
payload_analyzer = payload_analyzer_path.read_text(encoding="utf-8")
for required in (
    "MAX_BYTES = 32 * 1024 * 1024",
    "HEADER_BYTES = 64",
    "MessageDigest.getInstance(\"SHA-256\")",
    "new CRC32()",
    "boolean hashComplete = reachedEof",
    "boolean limitReached = !reachedEof && bytesRead >= MAX_BYTES",
    "Do not read beyond the cap",
    "cleanMetadata(displayName, 180)",
    "cleanMetadata(declaredMimeType, 120)",
    "Character.FORMAT",
    'return "unknown"',
):
    assert required in payload_analyzer, required
for forbidden in (
    "FileInputStream",
    "Runtime.getRuntime()",
    "new ProcessBuilder",
    "java.net.",
    "takePersistableUriPermission",
):
    assert forbidden not in payload_analyzer, forbidden

payload_test_path = module / "app/src/test/java/com/pavliksvr34/cyberstudio/companion/PayloadFileAnalyzerSmokeTest.java"
assert payload_test_path.is_file(), f"Payload analyzer tests missing: {payload_test_path}"
payload_test = payload_test_path.read_text(encoding="utf-8")
for required in (
    "testHardByteLimit()",
    "testExactByteLimitIsConservative()",
    "testReadFailurePropagates()",
    "testKnownSignatures()",
    "testHeaderBound()",
):
    assert required in payload_test, required
assert (module / "scripts/test-payload-file-analyzer.sh").is_file()

starter_catalog_path = module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/StarterTemplateCatalog.java"
starter_catalog = starter_catalog_path.read_text(encoding="utf-8")
for required in (
    'PYTHON_HELLO = "python-hello"',
    'NODE_HELLO = "node-hello"',
    'CPP_HELLO = "cpp-hello"',
    "public static Template find(String templateId)",
    "templateId.length() > 32",
    "if (template.id.equals(templateId)) return template",
):
    assert required in starter_catalog, required
for forbidden in ("Runtime.getRuntime()", "ProcessBuilder", "java.net.", "ACTION_CREATE_DOCUMENT", "RUN_COMMAND"):
    assert forbidden not in starter_catalog, forbidden
starter_test_path = module / "app/src/test/java/com/pavliksvr34/cyberstudio/companion/StarterTemplateCatalogSmokeTest.java"
assert starter_test_path.is_file(), f"Starter-template tests missing: {starter_test_path}"
assert (module / "scripts/test-starter-template-catalog.sh").is_file()
package_query_path = module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/PackageSearchQuery.java"
package_query = package_query_path.read_text(encoding="utf-8")
for required in (
    "MIN_LENGTH = 2",
    "MAX_LENGTH = 64",
    "rawQuery == null || rawQuery.length() > MAX_LENGTH",
    "rawQuery.charAt(start) == '-'",
    "rawQuery.charAt(start) == ' '",
    "rawQuery.charAt(end - 1) == ' '",
    "character != '-' && character != '_'",
):
    assert required in package_query, required
for forbidden in ("Pattern.compile", "Runtime.getRuntime()", "ProcessBuilder", "shell", "java.net."):
    assert forbidden not in package_query, forbidden
package_search_test_path = module / "app/src/test/java/com/pavliksvr34/cyberstudio/companion/PackageSearchQuerySmokeTest.java"
assert package_search_test_path.is_file(), f"Package-search query tests missing: {package_search_test_path}"
assert (module / "scripts/test-package-search-query.sh").is_file()
package_name_path = module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/PackageName.java"
package_name = package_name_path.read_text(encoding="utf-8")
for required in (
    "MAX_LENGTH = 64",
    "rawName.length() > MAX_LENGTH",
    "isLowercaseLetterOrDigit(rawName.charAt(0))",
    "character != '+' && character != '-' && character != '.'",
):
    assert required in package_name, required
for forbidden in ("Pattern.compile", "Runtime.getRuntime()", "ProcessBuilder", "shell", "java.net."):
    assert forbidden not in package_name, forbidden
package_name_test_path = module / "app/src/test/java/com/pavliksvr34/cyberstudio/companion/PackageNameSmokeTest.java"
assert package_name_test_path.is_file(), f"Package-name tests missing: {package_name_test_path}"
assert (module / "scripts/test-package-name.sh").is_file()
package_input_validation_path = module / "web/src/packageInputValidation.ts"
package_input_validation = package_input_validation_path.read_text(encoding="utf-8")
for required in (
    "MAX_PACKAGE_INPUT_LENGTH = 64",
    "typeof value !== \"string\"",
    "query.charAt(0) === \"-\"",
    "query.charCodeAt(i)",
    "value.charCodeAt(0)",
    "code !== 32 && code !== 45 && code !== 95",
    "code !== 43 && code !== 45 && code !== 46",
):
    assert required in package_input_validation, required
for forbidden in ("Runtime.getRuntime()", "ProcessBuilder", "java.net.", "eval("):
    assert forbidden not in package_input_validation, forbidden
app_source_for_starters = (module / "web/src/App.tsx").read_text(encoding="utf-8")
for required in (
    'id: "python-hello"', 'fileName: "hello.py"', 'content: `def main() -> None:',
    'id: "node-hello"', 'fileName: "index.js"', 'content: `"use strict";',
    'id: "cpp-hello"', 'fileName: "main.cpp"', 'std::cout << "Hello from Cyber Studio!\\\\n";',
    "copyStarterTemplate(selectedStarterTemplate.id)",
    "searchTermuxPackages(query)",
    "inspectTermuxPackage(packageDetailsName)",
    "requestTermuxTextFileWrite(fileName, fileContent)",
    "requestStarterProjectCreate(projectName, selectedStarterTemplateId)",
    "requestRunSelectedTermuxScript()",
    "FILE_ACTION_SCENARIOS",
    "SCRIPT_ACTION_SCENARIOS",
    "fileActionBusy",
    "scriptRunBusy",
    "getTaskSnapshot(activeFileActionTaskId)",
    "getTaskSnapshot(activeScriptTaskId)",
    'className="termux-file-tools"',
    'className="script-run-panel"',
    "maxLength={96}",
    "maxLength={32768}",
    'PACKAGE_DETAILS_SCENARIO_ID = "package_details"',
    'PACKAGE_SEARCH_SCENARIO_ID = "package_search"',
):
    assert required in app_source_for_starters, required
client_web = (module / "app/src/main/java/com/pavliksvr34/cyberstudio/companion/security/LocalOnlyWebViewClient.java").read_text(encoding="utf-8")
assert "import androidx.webkit.WebViewAssetLoader;" in client_web
assert "Blocked by local-only policy" in client_web

for forbidden_name in ("bootstrap", "prefix", "termux-runtime"):
    assert not any(path.name.lower() == forbidden_name for path in (module / "app/src/main").rglob("*"))

web_html = (module / "web/index.html").read_text(encoding="utf-8")
localization = (module / "web/src/i18n.ts").read_text(encoding="utf-8")
app_source = (module / "web/src/App.tsx").read_text(encoding="utf-8")
diagnostics = (module / "web/src/taskDiagnostics.ts").read_text(encoding="utf-8")
assert 'connectionExternalAppsDisabled' in localization
assert 'isExternalAppsPolicyError(task.termuxErrorMessage)' in app_source
assert 'includes("allow-external-apps")' in diagnostics
assert '<html lang="ru">' in web_html
assert 'const english = {' in localization and 'const russian:' in localization
assert 'return "ru";' in localization
assert "getPreferredLanguage" in localization

bundle = module / "app/src/main/assets/cyberstudio/index.html"
assert bundle.is_file(), f"Vite bundle missing: {bundle}"
print("PASS: isolated wrapper identity, validated fixed Termux argv/state changes, private task history, bounded SAF inspection/writes, fixed starter projects, selected-script checks, and local-only WebView checks")
PY
