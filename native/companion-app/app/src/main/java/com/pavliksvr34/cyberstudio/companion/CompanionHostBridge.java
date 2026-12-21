package com.pavliksvr34.cyberstudio.companion;

import android.os.Build;
import android.os.LocaleList;
import android.webkit.JavascriptInterface;

import java.util.Locale;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Narrow bridge for external Termux launch, status, permission request, and fixed typed actions. */
public final class CompanionHostBridge {

    private final MainActivity activity;
    private final TermuxPackageChecker packageChecker;
    private final TermuxRunCommandClient commandClient;
    private final ScenarioRegistry scenarioRegistry;
    private final TaskRepository taskRepository;

    public CompanionHostBridge(
        MainActivity activity,
        TermuxPackageChecker packageChecker,
        TermuxRunCommandClient commandClient,
        ScenarioRegistry scenarioRegistry,
        TaskRepository taskRepository
    ) {
        this.activity = activity;
        this.packageChecker = packageChecker;
        this.commandClient = commandClient;
        this.scenarioRegistry = scenarioRegistry;
        this.taskRepository = taskRepository;
    }

    /** Returns the Android system locale list for the bundled UI language selector. */
    @JavascriptInterface
    public String getPreferredLanguage() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            LocaleList locales = LocaleList.getDefault();
            if (locales.size() > 0) return locales.toLanguageTags();
        }
        return Locale.getDefault().toLanguageTag();
    }

    /** Reports package/service/permission facts only. It does not inspect Termux private files. */
    @JavascriptInterface
    public String getDashboardState() {
        TermuxPackageChecker.Snapshot snapshot = packageChecker.inspect();
        JSONObject json = new JSONObject();
        try {
            json.put("nativeHost", true);
            json.put("termuxInstalled", snapshot.termuxInstalled);
            json.put("termuxVersionName", snapshot.versionName == null ? JSONObject.NULL : snapshot.versionName);
            json.put("runCommandPermissionDeclared", snapshot.runCommandPermissionDeclared);
            json.put("runCommandPermissionGranted", snapshot.runCommandPermissionGranted);
            json.put("runCommandServiceAvailable", snapshot.runCommandServiceAvailable);
        } catch (JSONException ignored) {
            return "{}";
        }
        return json.toString();
    }

    /** Opens only the installed Termux launcher; the caller supplies no component or command. */
    @JavascriptInterface
    public String openTermux() {
        return activity.openTermuxFromUi();
    }

    /** Requests only the Android RUN_COMMAND permission, after an explicit user tap in the UI. */
    @JavascriptInterface
    public void requestRunCommandPermission() {
        activity.runOnUiThread(activity::requestRunCommandPermissionFromUi);
    }

    /** Dispatches the registry's fixed printf marker. No user-provided command/argument is accepted. */
    @JavascriptInterface
    public String submitConnectionCheck() {
        ScenarioDescriptor scenario = scenarioRegistry.findById(FixedScenarioRegistry.CONNECTION_CHECK_ID);
        return commandClient.submit(scenario).toJson();
    }

    /** Searches only the existing local package index with a native-validated term; no update/install occurs. */
    @JavascriptInterface
    public String searchTermuxPackages(String query) {
        ScenarioDescriptor scenario = scenarioRegistry.findById(FixedScenarioRegistry.PACKAGE_SEARCH_ID);
        if (scenario == null) {
            return new TermuxRunCommandClient.SubmissionResult(
                TermuxRunCommandClient.SubmissionResult.Status.UNSUPPORTED_SCENARIO,
                null,
                "Package search is not enabled."
            ).toJson();
        }
        return commandClient.searchPackages(query).toJson();
    }

    /**
     * Shows a native confirmation for one fixed package action. The WebView supplies only an action ID
     * and a JSON array of package-name data; executable, flags, and argv remain native-owned.
     */
    @JavascriptInterface
    public String requestPackageAction(String actionId, String packageNamesJson) {
        String[] packageNames = parsePackageNames(packageNamesJson);
        if (packageNames == null) return "INVALID_PACKAGE_LIST";
        PackageActionRequest request = PackageActionRequest.create(actionId, packageNames);
        if (request == null) return "INVALID_PACKAGE_LIST";
        return activity.requestPackageActionFromUi(request);
    }

    /** Returns the last native confirmation/submission state, without exposing a command string. */
    @JavascriptInterface
    public String getLatestPackageActionState() {
        return activity.getLatestPackageActionStateJson();
    }

    private static String[] parsePackageNames(String encoded) {
        if (encoded == null || encoded.length() > PackageActionRequest.MAX_TOTAL_NAME_CHARS + 64) return null;
        try {
            JSONArray array = new JSONArray(encoded);
            if (array.length() > PackageActionRequest.MAX_PACKAGES) return null;
            String[] values = new String[array.length()];
            for (int index = 0; index < array.length(); index++) {
                Object value = array.get(index);
                if (!(value instanceof String)) return null;
                values[index] = (String) value;
            }
            return values;
        } catch (JSONException | RuntimeException ignored) {
            return null;
        }
    }

    /** Looks up one fixed package name in the existing cache; it does not install or refresh anything. */
    @JavascriptInterface
    public String inspectTermuxPackage(String packageName) {
        ScenarioDescriptor scenario = scenarioRegistry.findById(FixedScenarioRegistry.PACKAGE_DETAILS_ID);
        if (scenario == null) {
            return new TermuxRunCommandClient.SubmissionResult(
                TermuxRunCommandClient.SubmissionResult.Status.UNSUPPORTED_SCENARIO,
                null,
                "Package metadata lookup is not enabled."
            ).toJson();
        }
        return commandClient.inspectPackage(packageName).toJson();
    }

    /** Reads a bounded task record. The identifier must be a UUID-shaped task ID. */
    @JavascriptInterface
    public String getTaskSnapshot(String taskId) {
        if (taskId == null || !taskId.matches("[0-9a-fA-F-]{36}")) return notFoundJson();
        TaskRecord record = taskRepository.get(taskId);
        return record == null ? notFoundJson() : record.toJson();
    }

    @JavascriptInterface
    public String getLatestTaskSnapshot() {
        TaskRecord record = taskRepository.getLatest();
        return record == null ? notFoundJson() : record.toJson();
    }

    /** Opens the Android document picker; only the user-selected file is read and never executed. */
    @JavascriptInterface
    public String pickPayloadFile() {
        return activity.pickPayloadFileFromUi();
    }

    /** Returns bounded metadata for the last user-selected file; no URI is exposed to JavaScript. */
    @JavascriptInterface
    public String getLatestPayloadInspection() {
        return activity.getLatestPayloadInspectionJson();
    }

    /** Copies one allowlisted starter-source ID; free-form source and command strings are rejected. */
    @JavascriptInterface
    public String copyStarterTemplate(String templateId) {
        return activity.copyStarterTemplateFromUi(templateId);
    }

    /** Opens Android SAF to select a writable directory from the separately installed Termux HOME provider. */
    @JavascriptInterface
    public String chooseTermuxDestination() {
        return activity.pickTermuxDirectoryFromUi();
    }

    /** Returns only the selected folder's display name and capability state; never exposes its URI or path. */
    @JavascriptInterface
    public String getTermuxDestinationState() {
        return activity.getTermuxDirectoryStateJson();
    }

    /** Revokes Cyber Studio's remembered SAF grant without changing Termux files. */
    @JavascriptInterface
    public String forgetTermuxDestination() {
        return activity.forgetTermuxDirectoryFromUi();
    }

    /** Requests a native confirmation before creating one bounded UTF-8 text document via the selected SAF grant. */
    @JavascriptInterface
    public String requestTermuxTextFileWrite(String fileName, String content) {
        return activity.requestTermuxTextFileWriteFromUi(fileName, content);
    }

    /** Requests a native confirmation before creating one allowlisted, dependency-free starter project. */
    @JavascriptInterface
    public String requestStarterProjectCreate(String projectName, String templateId) {
        return activity.requestStarterProjectCreateFromUi(projectName, templateId);
    }

    /** Returns the last local file/project action state without exposing its URI or content. */
    @JavascriptInterface
    public String getLatestFileActionState() {
        return activity.getLatestFileActionStateJson();
    }

    /** Opens a picker for one .py/.js file from the Termux DocumentsProvider. */
    @JavascriptInterface
    public String pickTermuxScript() {
        return activity.pickTermuxScriptFromUi();
    }

    /** Returns script metadata and a bounded text preview only; no document URI/path is exposed. */
    @JavascriptInterface
    public String getSelectedTermuxScript() {
        return activity.getSelectedTermuxScriptJson();
    }

    /** Requests per-run native confirmation; the script path comes only from the native SAF selection. */
    @JavascriptInterface
    public String requestRunSelectedTermuxScript() {
        return activity.requestRunSelectedTermuxScriptFromUi();
    }

    /** Returns the latest run-submission state; task output remains in the bounded task repository. */
    @JavascriptInterface
    public String getLatestScriptRunState() {
        return activity.getLatestScriptRunStateJson();
    }

    /** Copies the one documented Termux setup property; this does not edit Termux files. */
    @JavascriptInterface
    public String copyExternalAppsSetting() {
        activity.copyExternalAppsSettingFromUi();
        return "COPY_REQUESTED";
    }

    /** Opens the Android share sheet for one saved result; no command or arbitrary text is accepted. */
    @JavascriptInterface
    public String shareTaskResult(String taskId) {
        if (taskId == null || !taskId.matches("[0-9a-fA-F-]{36}")) return "NOT_SHAREABLE";
        TaskRecord record = taskRepository.get(taskId);
        if (record == null || TaskRecord.PENDING.equals(record.status)) return "NOT_SHAREABLE";
        activity.shareTaskResult(record);
        return "SHARE_REQUESTED";
    }

    /** Shows a native confirmation before clearing Cyber Studio's private task results only. */
    @JavascriptInterface
    public void requestClearSavedHistory() {
        activity.confirmClearTaskHistoryFromUi();
    }

    /** Returns only the bounded recent task history stored by Cyber Studio itself. */
    @JavascriptInterface
    public String getRecentTaskSnapshots() {
        JSONArray array = new JSONArray();
        for (TaskRecord record : taskRepository.listRecent(6)) {
            try {
                array.put(new JSONObject(record.toJson()));
            } catch (JSONException ignored) {
                // Skip a record that cannot be serialized; do not fail the whole history response.
            }
        }
        return array.toString();
    }

    private static String notFoundJson() {
        JSONObject json = new JSONObject();
        try {
            json.put("status", "NOT_FOUND");
        } catch (JSONException ignored) {
            return "{}";
        }
        return json.toString();
    }
}
