package com.pavliksvr34.cyberstudio.companion;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.graphics.Color;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.os.Looper;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.view.View;
import android.view.WindowInsets;
import android.provider.OpenableColumns;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.DateFormat;
import java.util.Date;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import org.json.JSONException;
import org.json.JSONObject;

import androidx.webkit.WebViewAssetLoader;

/** Independent Android companion. It opens the user's existing Termux app and never modifies it. */
public final class MainActivity extends Activity {

    private static final int REQUEST_RUN_COMMAND_PERMISSION = 706;
    private static final int REQUEST_PICK_PAYLOAD_FILE = 707;
    private static final int REQUEST_PICK_TERMUX_DIRECTORY = 708;
    private static final int REQUEST_PICK_TERMUX_SCRIPT = 709;
    private static final String TERMUX_DIRECTORY_PREFS = "cyberstudio_termux_directory";
    private static final String TERMUX_DIRECTORY_URI_KEY = "selected_tree_uri";
    private static final String FILE_WRITE_SCENARIO_ID = "termux_file_write";
    private static final String STARTER_PROJECT_SCENARIO_ID = "starter_project_create";
    private static final int MAX_SCRIPT_PREVIEW_CHARS = 4096;
    private static final long UNKNOWN_TASK_GRACE_WINDOW_MS = 45_000L;
    private static final String DASHBOARD_URL =
        "https://appassets.androidplatform.net/assets/cyberstudio/index.html";

    private AndroidTermuxPackageChecker packageChecker;
    private SharedPreferencesTaskRepository taskRepository;
    private AndroidTermuxRunCommandClient commandClient;
    private FixedScenarioRegistry scenarioRegistry;
    private WebView webView;
    private boolean permissionRequestInFlight;
    private final Object packageActionLock = new Object();
    private boolean packageActionConfirmationActive;
    private String latestPackageActionStateJson = "{\"status\":\"IDLE\"}";
    private final Object nativeConfirmationLock = new Object();
    private boolean nativeConfirmationActive;
    private final Object fileActionStateLock = new Object();
    private String latestFileActionStateJson = "{\"status\":\"IDLE\"}";
    private boolean fileActionInFlight;
    private final ExecutorService stateChangeExecutor = Executors.newSingleThreadExecutor();
    private Uri selectedTermuxTreeUri;
    private String selectedTermuxDirectoryName = "";
    private String termuxDirectorySelectionStatus = "NOT_SELECTED";
    private boolean termuxDirectoryPickerInFlight;
    private final Object scriptSelectionLock = new Object();
    private SelectedTermuxScript selectedTermuxScript;
    private String scriptSelectionStatus = "NOT_SELECTED";
    private String scriptSelectionErrorKey = "";
    private boolean scriptPickerInFlight;
    private int scriptSelectionGeneration;
    private String latestScriptRunStateJson = "{\"status\":\"IDLE\"}";
    private boolean scriptRunSubmissionInFlight;
    private final Object payloadInspectionLock = new Object();
    private final ExecutorService payloadInspectionExecutor = Executors.newSingleThreadExecutor();
    private int payloadRequestGeneration;
    private String payloadInspectionStatus = "NOT_RUN";
    private String payloadInspectionErrorKey = "";
    private PayloadFileAnalyzer.Analysis latestPayloadInspection;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(7, 11, 17));
        getWindow().setNavigationBarColor(Color.rgb(7, 11, 17));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().setNavigationBarContrastEnforced(false);
        }

        packageChecker = new AndroidTermuxPackageChecker(getApplicationContext());
        taskRepository = new SharedPreferencesTaskRepository(getApplicationContext());
        scenarioRegistry = new FixedScenarioRegistry();
        commandClient = new AndroidTermuxRunCommandClient(
            getApplicationContext(), packageChecker, taskRepository
        );
        restoreTermuxDirectoryGrant();
        WebView.setWebContentsDebuggingEnabled(false);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(7, 11, 17));
        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(7, 11, 17));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        configureWebView(webView);

        root.addView(webView, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));
        configureSystemBarInsets(root);
        setContentView(root);
        webView.loadUrl(DASHBOARD_URL);
    }

    private void configureWebView(WebView view) {
        WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
            .setDomain("appassets.androidplatform.net")
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();

        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(false);
        settings.setDatabaseEnabled(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setBlockNetworkLoads(true);
        settings.setGeolocationEnabled(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.setSafeBrowsingEnabled(true);
        }

        view.setWebViewClient(new com.pavliksvr34.cyberstudio.companion.security.LocalOnlyWebViewClient(assetLoader));
        view.addJavascriptInterface(
            new CompanionHostBridge(this, packageChecker, commandClient, scenarioRegistry, taskRepository),
            "CyberStudioHost"
        );
    }

    private void configureSystemBarInsets(FrameLayout root) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return;

        getWindow().setDecorFitsSystemWindows(false);
        root.setOnApplyWindowInsetsListener((view, windowInsets) -> {
            Insets systemBars = windowInsets.getInsets(WindowInsets.Type.systemBars());
            webView.setPadding(systemBars.left, systemBars.top, systemBars.right, systemBars.bottom);
            return windowInsets;
        });
        root.requestApplyInsets();
    }

    /** Opens the separately installed official Termux app, with no configuration or file changes. */
    String openTermuxFromUi() {
        if (!packageChecker.inspect().termuxInstalled) return "TERMUX_NOT_INSTALLED";
        final Intent launchIntent = getPackageManager().getLaunchIntentForPackage(TermuxPackageChecker.TERMUX_PACKAGE_NAME);
        if (launchIntent == null) return "LAUNCH_INTENT_UNAVAILABLE";
        runOnUiThread(() -> {
            try {
                startActivity(launchIntent);
            } catch (ActivityNotFoundException | SecurityException ignored) {
                notifyDashboardStateChanged();
            }
        });
        return "OPEN_REQUESTED";
    }

    /** Opens the system picker for one read-only document; no broad storage permission is used. */
    String pickPayloadFileFromUi() {
        final int requestGeneration;
        synchronized (payloadInspectionLock) {
            if ("PICKER_REQUESTED".equals(payloadInspectionStatus) || "PROCESSING".equals(payloadInspectionStatus)) {
                return "BUSY";
            }
            payloadInspectionStatus = "PICKER_REQUESTED";
            payloadInspectionErrorKey = "";
            latestPayloadInspection = null;
            requestGeneration = ++payloadRequestGeneration;
        }

        runOnUiThread(() -> {
            if (isFinishing() || isDestroyed()) {
                updatePayloadInspection(requestGeneration, "ERROR", "PICKER_UNAVAILABLE", null);
                return;
            }
            Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            picker.addCategory(Intent.CATEGORY_OPENABLE);
            picker.setType("*/*");
            picker.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
            try {
                startActivityForResult(picker, REQUEST_PICK_PAYLOAD_FILE);
            } catch (ActivityNotFoundException | SecurityException ignored) {
                updatePayloadInspection(requestGeneration, "ERROR", "PICKER_UNAVAILABLE", null);
            }
        });
        notifyDashboardStateChanged();
        return "PICKER_REQUESTED";
    }

    /** Returns bounded facts only; no URI or file contents beyond a 64-byte header are retained. */
    String getLatestPayloadInspectionJson() {
        synchronized (payloadInspectionLock) {
            JSONObject json = new JSONObject();
            try {
                json.put("status", payloadInspectionStatus);
                json.put("errorKey", payloadInspectionErrorKey);
                if (latestPayloadInspection != null) {
                    json.put("displayName", latestPayloadInspection.displayName);
                    json.put("declaredMimeType", latestPayloadInspection.declaredMimeType);
                    json.put("reportedSize", latestPayloadInspection.reportedSize);
                    json.put("bytesRead", latestPayloadInspection.bytesRead);
                    json.put("hashComplete", latestPayloadInspection.hashComplete);
                    json.put("limitReached", latestPayloadInspection.limitReached);
                    json.put("sha256", latestPayloadInspection.sha256);
                    json.put("crc32", latestPayloadInspection.crc32);
                    json.put("detectedFormat", latestPayloadInspection.detectedFormat);
                    json.put("headerHex", latestPayloadInspection.headerHex);
                }
            } catch (JSONException ignored) {
                return "{}";
            }
            return json.toString();
        }
    }

    /** Requests a native confirmation before any APT action can be dispatched. */
    String requestPackageActionFromUi(PackageActionRequest request) {
        if (request == null) return "INVALID_PACKAGE_LIST";
        if (hasRecentPendingStateChangingTask()) return "BUSY";
        if (!beginNativeConfirmation()) return "BUSY";
        synchronized (packageActionLock) {
            if (packageActionConfirmationActive) {
                finishNativeConfirmation();
                return "BUSY";
            }
            packageActionConfirmationActive = true;
            latestPackageActionStateJson = packageActionStateJson("CONFIRMATION_PENDING", request, null);
        }
        runOnUiThread(() -> showPackageActionConfirmation(request));
        notifyDashboardStateChanged();
        return "CONFIRMATION_PENDING";
    }

    String getLatestPackageActionStateJson() {
        synchronized (packageActionLock) {
            return latestPackageActionStateJson;
        }
    }

    private boolean beginNativeConfirmation() {
        synchronized (nativeConfirmationLock) {
            if (nativeConfirmationActive) return false;
            nativeConfirmationActive = true;
            return true;
        }
    }

    private void finishNativeConfirmation() {
        synchronized (nativeConfirmationLock) {
            nativeConfirmationActive = false;
        }
    }

    private void showNativeConfirmationDialog(
        int titleResource,
        int positiveButtonResource,
        String message,
        Runnable onConfirm,
        Runnable onCancel
    ) {
        if (Looper.myLooper() != Looper.getMainLooper()) {
            runOnUiThread(() -> showNativeConfirmationDialog(
                titleResource, positiveButtonResource, message, onConfirm, onCancel
            ));
            return;
        }
        if (isFinishing() || isDestroyed()) {
            finishNativeConfirmation();
            if (onCancel != null) onCancel.run();
            return;
        }

        final boolean[] completed = { false };
        final Runnable cancelOnce = () -> {
            if (completed[0]) return;
            completed[0] = true;
            finishNativeConfirmation();
            if (onCancel != null) onCancel.run();
        };
        try {
            AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle(titleResource)
                .setMessage(message)
                .setNegativeButton(R.string.state_change_cancel, (ignored, which) -> cancelOnce.run())
                .setPositiveButton(positiveButtonResource, (ignored, which) -> {
                    if (isFinishing() || isDestroyed()) {
                        cancelOnce.run();
                        return;
                    }
                    if (completed[0]) return;
                    completed[0] = true;
                    finishNativeConfirmation();
                    if (onConfirm != null) onConfirm.run();
                })
                .setOnCancelListener(ignored -> cancelOnce.run())
                .setOnDismissListener(ignored -> cancelOnce.run())
                .create();
            dialog.show();
        } catch (RuntimeException ignored) {
            cancelOnce.run();
        }
    }

    private void showPackageActionConfirmation(PackageActionRequest request) {
        if (isFinishing() || isDestroyed()) {
            completePackageActionConfirmation(request, "CONFIRMATION_UNAVAILABLE", null);
            return;
        }

        AlertDialog dialog = new AlertDialog.Builder(this)
            .setTitle(R.string.package_action_confirm_title)
            .setMessage(packageActionConfirmationMessage(request))
            .setNegativeButton(R.string.package_action_cancel, (ignored, which) ->
                completePackageActionConfirmation(request, "CANCELLED", null))
            .setPositiveButton(R.string.package_action_confirm_button, (ignored, which) -> {
                if (isFinishing() || isDestroyed()) {
                    completePackageActionConfirmation(request, "CONFIRMATION_UNAVAILABLE", null);
                    return;
                }
                TermuxRunCommandClient.SubmissionResult result = commandClient.submitPackageAction(request);
                completePackageActionConfirmation(request, result.status.name(), result);
            })
            .setOnCancelListener(ignored -> completePackageActionConfirmation(request, "CANCELLED", null))
            .setOnDismissListener(ignored -> {
                synchronized (packageActionLock) {
                    if (!packageActionConfirmationActive) return;
                }
                completePackageActionConfirmation(request, "CANCELLED", null);
            })
            .create();
        dialog.show();
    }

    private String packageActionConfirmationMessage(PackageActionRequest request) {
        final int actionWarning;
        switch (request.type()) {
            case REFRESH_INDEX:
                actionWarning = R.string.package_action_refresh_warning;
                break;
            case UPGRADE_ALL:
                actionWarning = R.string.package_action_upgrade_warning;
                break;
            case INSTALL:
                actionWarning = R.string.package_action_install_warning;
                break;
            case REMOVE:
                actionWarning = R.string.package_action_remove_warning;
                break;
            default:
                actionWarning = R.string.package_action_generic_warning;
        }
        return getString(R.string.package_action_confirmation_summary, request.summary())
            + "\n\n" + getString(actionWarning)
            + "\n\n" + getString(R.string.package_action_confirmation_limits);
    }

    private void completePackageActionConfirmation(
        PackageActionRequest request,
        String status,
        TermuxRunCommandClient.SubmissionResult result
    ) {
        synchronized (packageActionLock) {
            if (!packageActionConfirmationActive) return;
            packageActionConfirmationActive = false;
            latestPackageActionStateJson = packageActionStateJson(status, request, result);
        }
        finishNativeConfirmation();
        notifyDashboardStateChanged();
    }

    private static String packageActionStateJson(
        String status,
        PackageActionRequest request,
        TermuxRunCommandClient.SubmissionResult result
    ) {
        JSONObject json = new JSONObject();
        try {
            json.put("status", status == null ? "UNKNOWN" : status);
            if (request != null) {
                json.put("scenarioId", request.scenarioId());
                json.put("summary", request.summary());
            }
            json.put("taskId", result == null || result.taskId == null ? JSONObject.NULL : result.taskId);
            json.put("submissionStatus", result == null ? JSONObject.NULL : result.status.name());
            json.put("message", result == null ? "" : result.message);
        } catch (JSONException ignored) {
            return "{\"status\":\"INVALID_STATE\"}";
        }
        return json.toString();
    }

    /** Opens SAF only for the user's Termux HOME folder; no path or URI is accepted from JavaScript. */
    String pickTermuxDirectoryFromUi() {
        if (isNativeConfirmationActive()) return "BUSY";
        synchronized (fileActionStateLock) {
            if (termuxDirectoryPickerInFlight || fileActionInFlight) return "BUSY";
            termuxDirectoryPickerInFlight = true;
            termuxDirectorySelectionStatus = "PICKER_REQUESTED";
        }
        runOnUiThread(() -> {
            if (isFinishing() || isDestroyed()) {
                synchronized (fileActionStateLock) {
                    termuxDirectoryPickerInFlight = false;
                    termuxDirectorySelectionStatus = selectedTermuxTreeUri == null ? "UNAVAILABLE" : "SELECTED";
                }
                notifyDashboardStateChanged();
                return;
            }
            Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            picker.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
            picker.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
                | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
            try {
                startActivityForResult(picker, REQUEST_PICK_TERMUX_DIRECTORY);
            } catch (ActivityNotFoundException | SecurityException ignored) {
                synchronized (fileActionStateLock) {
                    termuxDirectoryPickerInFlight = false;
                    termuxDirectorySelectionStatus = "UNAVAILABLE";
                }
                notifyDashboardStateChanged();
            }
        });
        notifyDashboardStateChanged();
        return "PICKER_REQUESTED";
    }

    String getTermuxDirectoryStateJson() {
        synchronized (fileActionStateLock) {
            JSONObject json = new JSONObject();
            try {
                json.put("status", termuxDirectoryPickerInFlight ? "PICKER_REQUESTED" : selectedTermuxTreeUri != null ? "SELECTED" : termuxDirectorySelectionStatus);
                json.put("displayName", selectedTermuxTreeUri == null ? "" : selectedTermuxDirectoryName);
                json.put("canCreate", selectedTermuxTreeUri != null && !termuxDirectoryPickerInFlight);
                json.put("pickerPending", termuxDirectoryPickerInFlight);
            } catch (JSONException ignored) {
                return "{\"status\":\"INVALID_STATE\"}";
            }
            return json.toString();
        }
    }

    String forgetTermuxDirectoryFromUi() {
        if (isNativeConfirmationActive()) return "BUSY";
        synchronized (fileActionStateLock) {
            if (fileActionInFlight || termuxDirectoryPickerInFlight) return "BUSY";
        }
        clearSelectedTermuxDirectory();
        notifyDashboardStateChanged();
        return "CLEARED";
    }

    private void restoreTermuxDirectoryGrant() {
        SharedPreferences preferences = getSharedPreferences(TERMUX_DIRECTORY_PREFS, MODE_PRIVATE);
        String encoded = preferences.getString(TERMUX_DIRECTORY_URI_KEY, null);
        if (encoded == null || encoded.isEmpty()) return;
        try {
            Uri uri = Uri.parse(encoded);
            TermuxDirectoryInfo info = inspectTermuxTree(uri);
            if (info == null) {
                preferences.edit().remove(TERMUX_DIRECTORY_URI_KEY).apply();
                return;
            }
            synchronized (fileActionStateLock) {
                selectedTermuxTreeUri = uri;
                selectedTermuxDirectoryName = info.displayName;
                termuxDirectorySelectionStatus = "SELECTED";
            }
        } catch (RuntimeException ignored) {
            preferences.edit().remove(TERMUX_DIRECTORY_URI_KEY).apply();
        }
    }

    private void clearSelectedTermuxDirectory() {
        Uri oldUri;
        synchronized (fileActionStateLock) {
            oldUri = selectedTermuxTreeUri;
            selectedTermuxTreeUri = null;
            selectedTermuxDirectoryName = "";
            termuxDirectorySelectionStatus = "NOT_SELECTED";
        }
        if (oldUri != null) {
            try {
                getContentResolver().releasePersistableUriPermission(
                    oldUri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                );
            } catch (SecurityException ignored) {
                // The grant may have been transient or already revoked.
            }
        }
        getSharedPreferences(TERMUX_DIRECTORY_PREFS, MODE_PRIVATE)
            .edit().remove(TERMUX_DIRECTORY_URI_KEY).apply();
    }

    private void acceptTermuxDirectoryResult(int resultCode, Intent data) {
        synchronized (fileActionStateLock) {
            termuxDirectoryPickerInFlight = false;
        }
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            synchronized (fileActionStateLock) {
                termuxDirectorySelectionStatus = selectedTermuxTreeUri == null ? "CANCELLED" : "SELECTED";
            }
            notifyDashboardStateChanged();
            return;
        }

        Uri uri = data.getData();
        int flags = data.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        boolean hasPersistableGrant = (data.getFlags() & Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION) != 0;
        try {
            if (hasPersistableGrant && flags != 0) getContentResolver().takePersistableUriPermission(uri, flags);
        } catch (SecurityException ignored) {
            hasPersistableGrant = false;
        }

        TermuxDirectoryInfo info = inspectTermuxTree(uri);
        if (info == null) {
            if (hasPersistableGrant) {
                try {
                    getContentResolver().releasePersistableUriPermission(
                        uri,
                        Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                    );
                } catch (SecurityException ignored) { }
            }
            clearSelectedTermuxDirectory();
            synchronized (fileActionStateLock) {
                termuxDirectorySelectionStatus = "INVALID_PROVIDER";
            }
            notifyDashboardStateChanged();
            return;
        }

        Uri oldUri;
        synchronized (fileActionStateLock) {
            oldUri = selectedTermuxTreeUri;
            selectedTermuxTreeUri = uri;
            selectedTermuxDirectoryName = info.displayName;
            termuxDirectorySelectionStatus = "SELECTED";
        }
        if (oldUri != null && !oldUri.equals(uri)) {
            try {
                getContentResolver().releasePersistableUriPermission(
                    oldUri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                );
            } catch (SecurityException ignored) { }
        }
        SharedPreferences.Editor editor = getSharedPreferences(TERMUX_DIRECTORY_PREFS, MODE_PRIVATE).edit();
        if (hasPersistableGrant && (flags & Intent.FLAG_GRANT_WRITE_URI_PERMISSION) != 0) {
            editor.putString(TERMUX_DIRECTORY_URI_KEY, uri.toString());
        } else {
            editor.remove(TERMUX_DIRECTORY_URI_KEY);
        }
        editor.apply();
        notifyDashboardStateChanged();
    }

    private TermuxDirectoryInfo inspectTermuxTree(Uri treeUri) {
        if (treeUri == null || !"content".equals(treeUri.getScheme())
            || !(TermuxPackageChecker.TERMUX_PACKAGE_NAME + ".documents").equals(treeUri.getAuthority())
            || !DocumentsContract.isTreeUri(treeUri)) return null;
        if (checkUriPermission(treeUri, android.os.Process.myPid(), android.os.Process.myUid(), Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            != android.content.pm.PackageManager.PERMISSION_GRANTED) return null;

        final String treeDocumentId;
        try {
            treeDocumentId = DocumentsContract.getTreeDocumentId(treeUri);
        } catch (RuntimeException ignored) {
            return null;
        }
        if (TermuxHomeDocument.validateHomeDocumentId(treeDocumentId) == null) return null;
        Uri documentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, treeDocumentId);
        Cursor cursor = null;
        try {
            cursor = getContentResolver().query(documentUri, new String[] {
                Document.COLUMN_DOCUMENT_ID,
                Document.COLUMN_DISPLAY_NAME,
                Document.COLUMN_MIME_TYPE,
                Document.COLUMN_FLAGS
            }, null, null, null);
            if (cursor == null || !cursor.moveToFirst()) return null;
            String returnedId = cursor.getString(cursor.getColumnIndexOrThrow(Document.COLUMN_DOCUMENT_ID));
            String displayName = cursor.getString(cursor.getColumnIndexOrThrow(Document.COLUMN_DISPLAY_NAME));
            String mimeType = cursor.getString(cursor.getColumnIndexOrThrow(Document.COLUMN_MIME_TYPE));
            int flags = cursor.getInt(cursor.getColumnIndexOrThrow(Document.COLUMN_FLAGS));
            if (!treeDocumentId.equals(returnedId)
                || TermuxHomeDocument.validateHomeDocumentId(returnedId) == null
                || !Document.MIME_TYPE_DIR.equals(mimeType)
                || (flags & Document.FLAG_DIR_SUPPORTS_CREATE) == 0) return null;
            String safeName = sanitizeDisplayText(displayName, 120);
            if (safeName.isEmpty()) safeName = "Termux HOME folder";
            return new TermuxDirectoryInfo(treeUri, documentUri, returnedId, safeName);
        } catch (RuntimeException ignored) {
            return null;
        } finally {
            if (cursor != null) cursor.close();
        }
    }

    private static final class TermuxDirectoryInfo {
        final Uri treeUri;
        final Uri documentUri;
        final String documentId;
        final String displayName;

        TermuxDirectoryInfo(Uri treeUri, Uri documentUri, String documentId, String displayName) {
            this.treeUri = treeUri;
            this.documentUri = documentUri;
            this.documentId = documentId;
            this.displayName = displayName;
        }
    }

    private static String sanitizeDisplayText(String value, int limit) {
        if (value == null || value.isEmpty() || limit < 1) return "";
        StringBuilder result = new StringBuilder(Math.min(value.length(), limit));
        for (int index = 0; index < value.length() && result.length() < limit; index++) {
            char character = value.charAt(index);
            if (character < 0x20 || (character >= 0x7f && character <= 0x9f)
                || (character >= 0x202a && character <= 0x202e)
                || (character >= 0x2066 && character <= 0x2069)) continue;
            result.append(character);
        }
        return result.toString().trim();
    }

    String getLatestFileActionStateJson() {
        synchronized (fileActionStateLock) {
            return latestFileActionStateJson;
        }
    }

    String requestTermuxTextFileWriteFromUi(String rawName, String rawContent) {
        FileWriteRequest request = FileWriteRequest.create(rawName, rawContent);
        if (request == null) return "INVALID_FILE_REQUEST";
        if (hasRecentPendingStateChangingTask()) return "BUSY";
        synchronized (fileActionStateLock) {
            if (fileActionInFlight || termuxDirectoryPickerInFlight) return "BUSY";
        }
        TermuxDirectoryInfo destination = getSelectedTermuxDirectory();
        if (destination == null) return "DESTINATION_REQUIRED";
        if (!beginNativeConfirmation()) return "BUSY";

        String summary = "Write text file: " + request.fileName() + " in " + destination.displayName
            + " (" + request.byteLength() + " UTF-8 bytes)";
        String hash = sha256(request.utf8Bytes());
        String preview = sanitizeDisplayText(request.content(), 240);
        if (request.content().length() > 240) preview += "…";
        setLatestFileActionState(fileActionStateJson("CONFIRMATION_PENDING", summary, null, "", ""));
        String message = getString(
            R.string.file_write_confirmation_message,
            request.fileName(), destination.displayName, request.byteLength(), hash, preview
        );
        showNativeConfirmationDialog(
            R.string.file_action_confirm_title,
            R.string.file_write_confirm_button,
            message,
            () -> startConfirmedFileWrite(request, destination, summary),
            () -> {
                setLatestFileActionState(fileActionStateJson("CANCELLED", summary, null, "", ""));
                notifyDashboardStateChanged();
            }
        );
        notifyDashboardStateChanged();
        return "CONFIRMATION_PENDING";
    }

    String requestStarterProjectCreateFromUi(String rawProjectName, String templateId) {
        StarterProjectRequest request = StarterProjectRequest.create(rawProjectName, templateId);
        if (request == null) return "INVALID_PROJECT_REQUEST";
        if (hasRecentPendingStateChangingTask()) return "BUSY";
        synchronized (fileActionStateLock) {
            if (fileActionInFlight || termuxDirectoryPickerInFlight) return "BUSY";
        }
        TermuxDirectoryInfo destination = getSelectedTermuxDirectory();
        if (destination == null) return "DESTINATION_REQUIRED";
        if (!beginNativeConfirmation()) return "BUSY";

        String summary = request.summary() + " in " + destination.displayName;
        String fileNames = request.files()[0].fileName() + ", " + request.files()[1].fileName();
        String message = getString(
            R.string.project_create_confirmation_message,
            request.projectName(), destination.displayName, request.template().fileName, fileNames
        );
        setLatestFileActionState(fileActionStateJson("CONFIRMATION_PENDING", summary, null, "", ""));
        showNativeConfirmationDialog(
            R.string.project_create_confirm_title,
            R.string.project_create_confirm_button,
            message,
            () -> startConfirmedProjectCreate(request, destination, summary),
            () -> {
                setLatestFileActionState(fileActionStateJson("CANCELLED", summary, null, "", ""));
                notifyDashboardStateChanged();
            }
        );
        notifyDashboardStateChanged();
        return "CONFIRMATION_PENDING";
    }

    private TermuxDirectoryInfo getSelectedTermuxDirectory() {
        Uri uri;
        synchronized (fileActionStateLock) {
            uri = selectedTermuxTreeUri;
        }
        return uri == null ? null : inspectTermuxTree(uri);
    }

    private void setLatestFileActionState(String stateJson) {
        synchronized (fileActionStateLock) {
            latestFileActionStateJson = stateJson == null ? "{\"status\":\"INVALID_STATE\"}" : stateJson;
        }
    }

    private static String fileActionStateJson(
        String status,
        String summary,
        String taskId,
        String documentName,
        String errorKey
    ) {
        JSONObject json = new JSONObject();
        try {
            json.put("status", status == null ? "UNKNOWN" : status);
            json.put("summary", summary == null ? "" : summary);
            json.put("taskId", taskId == null ? JSONObject.NULL : taskId);
            json.put("documentName", documentName == null ? "" : documentName);
            json.put("errorKey", errorKey == null ? "" : errorKey);
        } catch (JSONException ignored) {
            return "{\"status\":\"INVALID_STATE\"}";
        }
        return json.toString();
    }

    private void startConfirmedFileWrite(FileWriteRequest request, TermuxDirectoryInfo destination, String summary) {
        synchronized (fileActionStateLock) {
            fileActionInFlight = true;
        }
        String taskId = UUID.randomUUID().toString();
        TaskRecord pending = TaskRecord.pending(taskId, FILE_WRITE_SCENARIO_ID, summary);
        taskRepository.save(pending);
        setLatestFileActionState(fileActionStateJson("PENDING", summary, taskId, "", ""));
        notifyDashboardStateChanged();
        try {
            stateChangeExecutor.execute(() -> performFileWrite(taskId, request, destination, summary));
        } catch (RuntimeException ignored) {
            completeFileActionTask(taskId, TaskRecord.FILE_OPERATION_FAILED, "", "WRITE_NOT_STARTED", summary, "", false);
        }
    }

    private void performFileWrite(String taskId, FileWriteRequest request, TermuxDirectoryInfo destination, String summary) {
        Uri createdUri = null;
        String actualName = "";
        try {
            TermuxDirectoryInfo currentDestination = inspectTermuxTree(destination.treeUri);
            if (currentDestination == null || !destination.documentId.equals(currentDestination.documentId)) {
                completeFileActionTask(taskId, TaskRecord.FILE_OPERATION_FAILED, "", "DESTINATION_UNAVAILABLE", summary, "", false);
                return;
            }
            createdUri = DocumentsContract.createDocument(
                getContentResolver(), currentDestination.documentUri, "text/plain", request.fileName()
            );
            if (createdUri == null) throw new IOException("Document provider returned no new document.");
            actualName = queryDocumentDisplayName(createdUri);
            writeDocument(createdUri, request.utf8Bytes());
            completeFileActionTask(taskId, TaskRecord.SUCCEEDED, "Created new file: " + actualName, "", summary, actualName, false);
        } catch (Exception ignored) {
            boolean partial = createdUri != null;
            String failure = partial
                ? "The new file may be incomplete. Inspect it in Termux before retrying."
                : "The file could not be created in the selected Termux folder. No retry was made.";
            completeFileActionTask(
                taskId,
                partial ? TaskRecord.FILE_OPERATION_PARTIAL : TaskRecord.FILE_OPERATION_FAILED,
                "",
                failure,
                summary,
                actualName,
                partial
            );
        }
    }

    private void startConfirmedProjectCreate(StarterProjectRequest request, TermuxDirectoryInfo destination, String summary) {
        synchronized (fileActionStateLock) {
            fileActionInFlight = true;
        }
        String taskId = UUID.randomUUID().toString();
        TaskRecord pending = TaskRecord.pending(taskId, STARTER_PROJECT_SCENARIO_ID, summary);
        taskRepository.save(pending);
        setLatestFileActionState(fileActionStateJson("PENDING", summary, taskId, "", ""));
        notifyDashboardStateChanged();
        try {
            stateChangeExecutor.execute(() -> performProjectCreate(taskId, request, destination, summary));
        } catch (RuntimeException ignored) {
            completeFileActionTask(taskId, TaskRecord.FILE_OPERATION_FAILED, "", "PROJECT_NOT_STARTED", summary, "", false);
        }
    }

    private void performProjectCreate(String taskId, StarterProjectRequest request, TermuxDirectoryInfo destination, String summary) {
        Uri projectUri = null;
        String actualProjectName = "";
        int filesWritten = 0;
        try {
            TermuxDirectoryInfo currentDestination = inspectTermuxTree(destination.treeUri);
            if (currentDestination == null || !destination.documentId.equals(currentDestination.documentId)) {
                completeFileActionTask(taskId, TaskRecord.FILE_OPERATION_FAILED, "", "DESTINATION_UNAVAILABLE", summary, "", false);
                return;
            }
            projectUri = DocumentsContract.createDocument(
                getContentResolver(), currentDestination.documentUri, Document.MIME_TYPE_DIR, request.projectName()
            );
            if (projectUri == null) throw new IOException("Document provider returned no new project directory.");
            actualProjectName = queryDocumentDisplayName(projectUri);
            String projectId = DocumentsContract.getDocumentId(projectUri);
            if (TermuxHomeDocument.validateHomeDocumentId(projectId) == null) {
                throw new IOException("New project directory is outside the validated Termux HOME root.");
            }
            Uri projectDocumentUri = DocumentsContract.buildDocumentUriUsingTree(destination.treeUri, projectId);
            for (FileWriteRequest file : request.files()) {
                Uri created = DocumentsContract.createDocument(
                    getContentResolver(), projectDocumentUri, mimeTypeForStarterFile(file.fileName()), file.fileName()
                );
                if (created == null) throw new IOException("Document provider returned no project file.");
                writeDocument(created, file.utf8Bytes());
                filesWritten++;
            }
            completeFileActionTask(taskId, TaskRecord.SUCCEEDED,
                "Created project " + actualProjectName + " with " + filesWritten + " files.", "", summary, actualProjectName, false);
        } catch (Exception ignored) {
            boolean partial = projectUri != null || filesWritten > 0;
            String failure = partial
                ? "Project creation stopped after a partial write. Inspect the folder in Termux before retrying."
                : "The project could not be created in the selected Termux folder. No retry was made.";
            completeFileActionTask(
                taskId,
                partial ? TaskRecord.FILE_OPERATION_PARTIAL : TaskRecord.FILE_OPERATION_FAILED,
                "",
                failure,
                summary,
                actualProjectName,
                partial
            );
        }
    }

    private void completeFileActionTask(
        String taskId,
        String resultStatus,
        String stdout,
        String stderr,
        String summary,
        String documentName,
        boolean partial
    ) {
        synchronized (fileActionStateLock) {
            fileActionInFlight = false;
        }
        TaskRecord pending = taskRepository.get(taskId);
        if (pending != null) {
            taskRepository.save(pending.complete(
                resultStatus,
                stdout,
                stderr,
                null,
                0,
                "",
                stdout == null ? 0 : stdout.length(),
                stderr == null ? 0 : stderr.length()
            ));
        }
        String status = TaskRecord.SUCCEEDED.equals(resultStatus) ? "SUCCEEDED" : partial ? "PARTIAL" : "FAILED";
        String errorKey = TaskRecord.SUCCEEDED.equals(resultStatus) ? "" : partial ? "PARTIAL_WRITE" : "WRITE_FAILED";
        setLatestFileActionState(fileActionStateJson(status, summary, taskId, documentName, errorKey));
        notifyDashboardStateChanged();
    }

    private static String safeTermuxDocumentId(Uri documentUri) {
        if (documentUri == null || !"content".equals(documentUri.getScheme())
            || !(TermuxPackageChecker.TERMUX_PACKAGE_NAME + ".documents").equals(documentUri.getAuthority())) return null;
        try {
            String id = DocumentsContract.getDocumentId(documentUri);
            String safe = TermuxHomeDocument.validateHomeDocumentId(id);
            return safe != null && !safe.equals(TermuxHomeDocument.HOME_PATH) ? safe : null;
        } catch (RuntimeException ignored) {
            return null;
        }
    }

    private void writeDocument(Uri documentUri, byte[] bytes) throws IOException {
        if (safeTermuxDocumentId(documentUri) == null) throw new IOException("Created document URI is outside Termux HOME.");
        OutputStream output = getContentResolver().openOutputStream(documentUri, "w");
        if (output == null) throw new IOException("Document provider returned no output stream.");
        try (OutputStream closeable = output) {
            closeable.write(bytes);
            closeable.flush();
        }
    }

    private String queryDocumentDisplayName(Uri documentUri) {
        Cursor cursor = null;
        try {
            cursor = getContentResolver().query(documentUri, new String[] { Document.COLUMN_DISPLAY_NAME }, null, null, null);
            if (cursor != null && cursor.moveToFirst()) {
                return sanitizeDisplayText(cursor.getString(cursor.getColumnIndexOrThrow(Document.COLUMN_DISPLAY_NAME)), 120);
            }
        } catch (RuntimeException ignored) {
            // Keep the requested label if a provider omits its display-name query.
        } finally {
            if (cursor != null) cursor.close();
        }
        return "new document";
    }

    private static String mimeTypeForStarterFile(String fileName) {
        if (fileName.endsWith(".py")) return "text/x-python";
        if (fileName.endsWith(".js")) return "text/javascript";
        if (fileName.endsWith(".cpp")) return "text/x-c++src";
        if (fileName.endsWith(".md")) return "text/markdown";
        return "text/plain";
    }

    private static String sha256(byte[] value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value);
            StringBuilder encoded = new StringBuilder(digest.length * 2);
            for (byte item : digest) encoded.append(String.format(java.util.Locale.ROOT, "%02x", item & 0xff));
            return encoded.toString();
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is required by Android.", exception);
        }
    }

    String pickTermuxScriptFromUi() {
        if (isNativeConfirmationActive()) return "BUSY";
        final int generation;
        synchronized (scriptSelectionLock) {
            if (scriptPickerInFlight) return "BUSY";
            scriptPickerInFlight = true;
            scriptSelectionStatus = "PICKER_REQUESTED";
            scriptSelectionErrorKey = "";
            generation = ++scriptSelectionGeneration;
        }
        runOnUiThread(() -> {
            if (isFinishing() || isDestroyed()) {
                synchronized (scriptSelectionLock) {
                    scriptPickerInFlight = false;
                    scriptSelectionStatus = selectedTermuxScript == null ? "UNAVAILABLE" : "READY";
                }
                notifyDashboardStateChanged();
                return;
            }
            Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            picker.addCategory(Intent.CATEGORY_OPENABLE);
            picker.setType("*/*");
            picker.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
            picker.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            try {
                startActivityForResult(picker, REQUEST_PICK_TERMUX_SCRIPT);
            } catch (ActivityNotFoundException | SecurityException ignored) {
                synchronized (scriptSelectionLock) {
                    scriptPickerInFlight = false;
                    scriptSelectionStatus = selectedTermuxScript == null ? "UNAVAILABLE" : "READY";
                    scriptSelectionErrorKey = "PICKER_UNAVAILABLE";
                }
                notifyDashboardStateChanged();
            }
        });
        notifyDashboardStateChanged();
        return "PICKER_REQUESTED";
    }

    private void acceptTermuxScriptResult(int resultCode, Intent data) {
        final int generation;
        synchronized (scriptSelectionLock) {
            scriptPickerInFlight = false;
            generation = scriptSelectionGeneration;
        }
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            synchronized (scriptSelectionLock) {
                scriptSelectionStatus = selectedTermuxScript == null ? "CANCELLED" : "READY";
                scriptSelectionErrorKey = "";
            }
            notifyDashboardStateChanged();
            return;
        }

        Uri uri = data.getData();
        if (!"content".equals(uri.getScheme())
            || !(TermuxPackageChecker.TERMUX_PACKAGE_NAME + ".documents").equals(uri.getAuthority())) {
            synchronized (scriptSelectionLock) {
                selectedTermuxScript = null;
                scriptSelectionStatus = "ERROR";
                scriptSelectionErrorKey = "UNSUPPORTED_PROVIDER";
            }
            notifyDashboardStateChanged();
            return;
        }

        synchronized (scriptSelectionLock) {
            selectedTermuxScript = null;
            scriptSelectionStatus = "PROCESSING";
            scriptSelectionErrorKey = "";
        }
        notifyDashboardStateChanged();
        try {
            payloadInspectionExecutor.execute(() -> {
                try {
                    SelectedTermuxScript selected = readSelectedTermuxScript(uri);
                    synchronized (scriptSelectionLock) {
                        if (generation != scriptSelectionGeneration) return;
                        selectedTermuxScript = selected;
                        scriptSelectionStatus = "READY";
                        scriptSelectionErrorKey = "";
                    }
                } catch (ScriptInspectionException exception) {
                    synchronized (scriptSelectionLock) {
                        if (generation != scriptSelectionGeneration) return;
                        selectedTermuxScript = null;
                        scriptSelectionStatus = "ERROR";
                        scriptSelectionErrorKey = exception.errorKey;
                    }
                } catch (Exception ignored) {
                    synchronized (scriptSelectionLock) {
                        if (generation != scriptSelectionGeneration) return;
                        selectedTermuxScript = null;
                        scriptSelectionStatus = "ERROR";
                        scriptSelectionErrorKey = "SCRIPT_READ_FAILED";
                    }
                }
                notifyDashboardStateChanged();
            });
        } catch (RuntimeException ignored) {
            synchronized (scriptSelectionLock) {
                selectedTermuxScript = null;
                scriptSelectionStatus = "ERROR";
                scriptSelectionErrorKey = "SCRIPT_READ_FAILED";
            }
            notifyDashboardStateChanged();
        }
    }

    private SelectedTermuxScript readSelectedTermuxScript(Uri uri) throws Exception {
        if (uri == null || !"content".equals(uri.getScheme())
            || !(TermuxPackageChecker.TERMUX_PACKAGE_NAME + ".documents").equals(uri.getAuthority())) {
            throw new ScriptInspectionException("UNSUPPORTED_PROVIDER");
        }
        if (checkUriPermission(uri, android.os.Process.myPid(), android.os.Process.myUid(), Intent.FLAG_GRANT_READ_URI_PERMISSION)
            != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            throw new ScriptInspectionException("SCRIPT_ACCESS_REVOKED");
        }

        Cursor cursor = null;
        String documentId;
        String displayName;
        String mimeType;
        long reportedSize;
        try {
            cursor = getContentResolver().query(uri, new String[] {
                Document.COLUMN_DOCUMENT_ID,
                Document.COLUMN_DISPLAY_NAME,
                Document.COLUMN_MIME_TYPE,
                Document.COLUMN_SIZE
            }, null, null, null);
            if (cursor == null || !cursor.moveToFirst()) throw new ScriptInspectionException("SCRIPT_NOT_FOUND");
            documentId = cursor.getString(cursor.getColumnIndexOrThrow(Document.COLUMN_DOCUMENT_ID));
            displayName = cursor.getString(cursor.getColumnIndexOrThrow(Document.COLUMN_DISPLAY_NAME));
            mimeType = cursor.getString(cursor.getColumnIndexOrThrow(Document.COLUMN_MIME_TYPE));
            reportedSize = cursor.getLong(cursor.getColumnIndexOrThrow(Document.COLUMN_SIZE));
        } catch (ScriptInspectionException exception) {
            throw exception;
        } catch (RuntimeException exception) {
            throw new ScriptInspectionException("SCRIPT_READ_FAILED");
        } finally {
            if (cursor != null) cursor.close();
        }

        if (Document.MIME_TYPE_DIR.equals(mimeType)) throw new ScriptInspectionException("SCRIPT_NOT_A_FILE");
        String safePath = TermuxHomeDocument.validateScriptPath(documentId, displayName);
        TermuxHomeDocument.Interpreter interpreter = TermuxHomeDocument.interpreterForFileName(displayName);
        if (safePath == null || interpreter == null) throw new ScriptInspectionException("UNSUPPORTED_SCRIPT_TYPE");
        if (reportedSize > TermuxScriptRequest.MAX_SCRIPT_BYTES) throw new ScriptInspectionException("SCRIPT_TOO_LARGE");

        byte[] bytes = readBoundedScriptBytes(uri);
        String source;
        try {
            source = StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(bytes))
                .toString();
        } catch (CharacterCodingException exception) {
            throw new ScriptInspectionException("INVALID_SCRIPT_ENCODING");
        }
        if (!hasSafeScriptText(source)) throw new ScriptInspectionException("UNSAFE_SCRIPT_TEXT");

        int previewLength = Math.min(source.length(), MAX_SCRIPT_PREVIEW_CHARS);
        if (previewLength > 0 && previewLength < source.length() && Character.isHighSurrogate(source.charAt(previewLength - 1))) {
            previewLength--;
        }
        return new SelectedTermuxScript(
            uri,
            safePath,
            displayName,
            interpreter,
            sha256(bytes),
            bytes.length,
            source.substring(0, previewLength),
            source.length() > previewLength
        );
    }

    private byte[] readBoundedScriptBytes(Uri uri) throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        InputStream input = getContentResolver().openInputStream(uri);
        if (input == null) throw new ScriptInspectionException("SCRIPT_READ_FAILED");
        try (InputStream closeable = input) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = closeable.read(buffer)) != -1) {
                if (bytes.size() + count > TermuxScriptRequest.MAX_SCRIPT_BYTES) {
                    throw new ScriptInspectionException("SCRIPT_TOO_LARGE");
                }
                bytes.write(buffer, 0, count);
            }
        }
        return bytes.toByteArray();
    }

    private static boolean hasSafeScriptText(String source) {
        for (int index = 0; index < source.length(); index++) {
            char character = source.charAt(index);
            if (Character.isHighSurrogate(character)) {
                if (index + 1 >= source.length() || !Character.isLowSurrogate(source.charAt(index + 1))) return false;
                index++;
                continue;
            }
            if (Character.isLowSurrogate(character)) return false;
            if ((character < 0x20 && character != '\n' && character != '\r' && character != '\t')
                || (character >= 0x7f && character <= 0x9f)
                || (character >= 0x202a && character <= 0x202e)
                || (character >= 0x2066 && character <= 0x2069)) return false;
        }
        return true;
    }

    private static final class ScriptInspectionException extends Exception {
        final String errorKey;

        ScriptInspectionException(String errorKey) {
            this.errorKey = errorKey;
        }
    }

    private static final class SelectedTermuxScript {
        final Uri uri;
        final String documentPath;
        final String displayName;
        final TermuxHomeDocument.Interpreter interpreter;
        final String sha256;
        final int byteLength;
        final String preview;
        final boolean previewTruncated;

        SelectedTermuxScript(
            Uri uri,
            String documentPath,
            String displayName,
            TermuxHomeDocument.Interpreter interpreter,
            String sha256,
            int byteLength,
            String preview,
            boolean previewTruncated
        ) {
            this.uri = uri;
            this.documentPath = documentPath;
            this.displayName = displayName;
            this.interpreter = interpreter;
            this.sha256 = sha256;
            this.byteLength = byteLength;
            this.preview = preview;
            this.previewTruncated = previewTruncated;
        }
    }

    String getSelectedTermuxScriptJson() {
        synchronized (scriptSelectionLock) {
            JSONObject json = new JSONObject();
            try {
                json.put("status", scriptPickerInFlight ? "PICKER_REQUESTED" : scriptSelectionStatus);
                json.put("errorKey", scriptSelectionErrorKey);
                if (selectedTermuxScript != null) {
                    json.put("displayName", selectedTermuxScript.displayName);
                    json.put("interpreter", selectedTermuxScript.interpreter.id);
                    json.put("byteLength", selectedTermuxScript.byteLength);
                    json.put("sha256", selectedTermuxScript.sha256);
                    json.put("preview", selectedTermuxScript.preview);
                    json.put("previewTruncated", selectedTermuxScript.previewTruncated);
                }
            } catch (JSONException ignored) {
                return "{\"status\":\"INVALID_STATE\"}";
            }
            return json.toString();
        }
    }

    String requestRunSelectedTermuxScriptFromUi() {
        if (hasRecentPendingStateChangingTask()) return "BUSY";
        final SelectedTermuxScript selected;
        synchronized (scriptSelectionLock) {
            if (scriptPickerInFlight || !"READY".equals(scriptSelectionStatus) || selectedTermuxScript == null) return "SCRIPT_REQUIRED";
            if (scriptRunSubmissionInFlight) return "BUSY";
            selected = selectedTermuxScript;
            scriptRunSubmissionInFlight = true;
        }
        if (!beginNativeConfirmation()) {
            finishScriptRunSubmission();
            return "BUSY";
        }

        TermuxScriptRequest request = TermuxScriptRequest.create(
            selected.documentPath, selected.displayName, selected.sha256, selected.byteLength
        );
        if (request == null) {
            finishNativeConfirmation();
            finishScriptRunSubmission();
            return "INVALID_SCRIPT";
        }
        String summary = request.summary();
        String message = getString(
            R.string.script_run_confirmation_message,
            selected.displayName,
            selected.interpreter.label,
            selected.byteLength,
            selected.sha256,
            "Termux HOME"
        );
        setLatestScriptRunState(scriptRunStateJson("CONFIRMATION_PENDING", summary, null, "", ""));
        showNativeConfirmationDialog(
            R.string.script_run_confirm_title,
            R.string.script_run_confirm_button,
            message,
            () -> startSelectedScriptRun(selected, summary),
            () -> {
                finishScriptRunSubmission();
                setLatestScriptRunState(scriptRunStateJson("CANCELLED", summary, null, "", ""));
                notifyDashboardStateChanged();
            }
        );
        notifyDashboardStateChanged();
        return "CONFIRMATION_PENDING";
    }

    private void startSelectedScriptRun(SelectedTermuxScript selected, String summary) {
        setLatestScriptRunState(scriptRunStateJson("PENDING", summary, null, "", ""));
        notifyDashboardStateChanged();
        try {
            stateChangeExecutor.execute(() -> {
                try {
                    SelectedTermuxScript current = readSelectedTermuxScript(selected.uri);
                    if (!selected.documentPath.equals(current.documentPath)
                        || !selected.displayName.equals(current.displayName)
                        || !selected.sha256.equals(current.sha256)
                        || selected.byteLength != current.byteLength) {
                        setLatestScriptRunState(scriptRunStateJson("FILE_CHANGED", summary, null, "", ""));
                        finishScriptRunSubmission();
                        notifyDashboardStateChanged();
                        return;
                    }
                    TermuxScriptRequest request = TermuxScriptRequest.create(
                        current.documentPath, current.displayName, current.sha256, current.byteLength
                    );
                    TermuxRunCommandClient.SubmissionResult result = commandClient.submitSelectedScript(request);
                    setLatestScriptRunState(scriptRunStateJson(
                        result.status.name(), summary, result.taskId, result.status.name(), result.message
                    ));
                    finishScriptRunSubmission();
                    notifyDashboardStateChanged();
                } catch (ScriptInspectionException exception) {
                    setLatestScriptRunState(scriptRunStateJson(exception.errorKey, summary, null, "", ""));
                    finishScriptRunSubmission();
                    notifyDashboardStateChanged();
                } catch (Exception ignored) {
                    setLatestScriptRunState(scriptRunStateJson("DISPATCH_FAILED", summary, null, "", ""));
                    finishScriptRunSubmission();
                    notifyDashboardStateChanged();
                }
            });
        } catch (RuntimeException ignored) {
            setLatestScriptRunState(scriptRunStateJson("DISPATCH_FAILED", summary, null, "", ""));
            finishScriptRunSubmission();
            notifyDashboardStateChanged();
        }
    }

    private void finishScriptRunSubmission() {
        synchronized (scriptSelectionLock) {
            scriptRunSubmissionInFlight = false;
        }
    }

    private boolean hasRecentPendingStateChangingTask() {
        if (isNativeConfirmationActive()) return true;
        synchronized (packageActionLock) {
            if (packageActionConfirmationActive) return true;
        }
        synchronized (fileActionStateLock) {
            if (fileActionInFlight || termuxDirectoryPickerInFlight) return true;
        }
        synchronized (scriptSelectionLock) {
            if (scriptRunSubmissionInFlight) return true;
        }

        long now = System.currentTimeMillis();
        for (TaskRecord record : taskRepository.listRecent(12)) {
            if (!TaskRecord.PENDING.equals(record.status) || !isStateChangingScenario(record.scenarioId)) continue;
            if (record.updatedAtMillis <= 0) continue;
            long age = now - record.updatedAtMillis;
            if (age < 0 || age < UNKNOWN_TASK_GRACE_WINDOW_MS) return true;
        }
        return false;
    }

    private static boolean isStateChangingScenario(String scenarioId) {
        return FixedScenarioRegistry.PACKAGE_INDEX_REFRESH_ID.equals(scenarioId)
            || FixedScenarioRegistry.PACKAGE_INSTALL_ID.equals(scenarioId)
            || FixedScenarioRegistry.PACKAGE_UPGRADE_ID.equals(scenarioId)
            || FixedScenarioRegistry.PACKAGE_REMOVE_ID.equals(scenarioId)
            || FixedScenarioRegistry.SCRIPT_RUN_PYTHON_ID.equals(scenarioId)
            || FixedScenarioRegistry.SCRIPT_RUN_NODE_ID.equals(scenarioId)
            || FILE_WRITE_SCENARIO_ID.equals(scenarioId)
            || STARTER_PROJECT_SCENARIO_ID.equals(scenarioId);
    }

    String getLatestScriptRunStateJson() {
        synchronized (scriptSelectionLock) {
            return latestScriptRunStateJson;
        }
    }

    private void setLatestScriptRunState(String stateJson) {
        synchronized (scriptSelectionLock) {
            latestScriptRunStateJson = stateJson == null ? "{\"status\":\"INVALID_STATE\"}" : stateJson;
        }
    }

    private static String scriptRunStateJson(
        String status,
        String summary,
        String taskId,
        String submissionStatus,
        String message
    ) {
        JSONObject json = new JSONObject();
        try {
            json.put("status", status == null ? "UNKNOWN" : status);
            json.put("summary", summary == null ? "" : summary);
            json.put("taskId", taskId == null ? JSONObject.NULL : taskId);
            json.put("submissionStatus", submissionStatus == null ? "" : submissionStatus);
            json.put("message", sanitizeDisplayText(message, 160));
        } catch (JSONException ignored) {
            return "{\"status\":\"INVALID_STATE\"}";
        }
        return json.toString();
    }

    private boolean isNativeConfirmationActive() {
        synchronized (nativeConfirmationLock) {
            return nativeConfirmationActive;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_PICK_TERMUX_DIRECTORY) {
            acceptTermuxDirectoryResult(resultCode, data);
            return;
        }
        if (requestCode == REQUEST_PICK_TERMUX_SCRIPT) {
            acceptTermuxScriptResult(resultCode, data);
            return;
        }
        if (requestCode != REQUEST_PICK_PAYLOAD_FILE) return;

        final int requestGeneration;
        synchronized (payloadInspectionLock) {
            requestGeneration = payloadRequestGeneration;
        }
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            updatePayloadInspection(requestGeneration, "CANCELLED", "", null);
            return;
        }

        final Uri selectedUri = data.getData();
        if (!"content".equals(selectedUri.getScheme())) {
            updatePayloadInspection(requestGeneration, "ERROR", "UNSUPPORTED_URI", null);
            return;
        }
        updatePayloadInspection(requestGeneration, "PROCESSING", "", null);
        try {
            payloadInspectionExecutor.execute(() -> {
                try {
                    PayloadFileAnalyzer.Analysis analysis = analyzeSelectedDocument(selectedUri);
                    updatePayloadInspection(requestGeneration, "READY", "", analysis);
                } catch (Exception ignored) {
                    // Provider errors are reported by a stable code; raw paths/content are not logged.
                    updatePayloadInspection(requestGeneration, "ERROR", "FILE_READ_FAILED", null);
                }
            });
        } catch (RuntimeException ignored) {
            updatePayloadInspection(requestGeneration, "ERROR", "FILE_READ_FAILED", null);
        }
    }

    private PayloadFileAnalyzer.Analysis analyzeSelectedDocument(Uri uri) throws IOException {
        ContentResolver resolver = getApplicationContext().getContentResolver();
        String displayName = "selected-file";
        long reportedSize = -1;
        try (Cursor cursor = resolver.query(
            uri,
            new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE },
            null,
            null,
            null
        )) {
            if (cursor != null && cursor.moveToFirst()) {
                int nameColumn = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                int sizeColumn = cursor.getColumnIndex(OpenableColumns.SIZE);
                if (nameColumn >= 0 && !cursor.isNull(nameColumn)) displayName = cursor.getString(nameColumn);
                if (sizeColumn >= 0 && !cursor.isNull(sizeColumn)) reportedSize = Math.max(-1, cursor.getLong(sizeColumn));
            }
        }

        String declaredMimeType = resolver.getType(uri);
        try (InputStream input = resolver.openInputStream(uri)) {
            if (input == null) throw new IOException("Document provider did not return a readable stream.");
            return PayloadFileAnalyzer.analyze(input, displayName, declaredMimeType, reportedSize);
        }
    }

    private void updatePayloadInspection(
        int requestGeneration,
        String status,
        String errorKey,
        PayloadFileAnalyzer.Analysis analysis
    ) {
        synchronized (payloadInspectionLock) {
            if (requestGeneration != payloadRequestGeneration) return;
            payloadInspectionStatus = status;
            payloadInspectionErrorKey = errorKey == null ? "" : errorKey;
            latestPayloadInspection = analysis;
        }
        notifyDashboardStateChanged();
    }

    /** Copies only the documented Termux preference line; Cyber Studio never edits the Termux file. */
    void copyExternalAppsSettingFromUi() {
        runOnUiThread(() -> {
            ClipboardManager clipboard = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
            if (clipboard == null) {
                Toast.makeText(this, R.string.copy_setting_failed_notice, Toast.LENGTH_SHORT).show();
                return;
            }
            clipboard.setPrimaryClip(ClipData.newPlainText(
                getString(R.string.copy_setting_clipboard_label),
                "allow-external-apps=true"
            ));
        });
    }

    /** Copies only a built-in starter source selected by ID; no caller-supplied code is accepted. */
    String copyStarterTemplateFromUi(String templateId) {
        StarterTemplateCatalog.Template template = StarterTemplateCatalog.find(templateId);
        if (template == null) return "UNKNOWN_TEMPLATE";
        ClipboardManager clipboard = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
        if (clipboard == null) return "COPY_UNAVAILABLE";
        runOnUiThread(() -> {
            try {
                clipboard.setPrimaryClip(ClipData.newPlainText(
                    getString(R.string.copy_starter_template_label),
                    template.content
                ));
            } catch (RuntimeException ignored) {
                Toast.makeText(this, R.string.copy_setting_failed_notice, Toast.LENGTH_SHORT).show();
            }
        });
        return "COPY_REQUESTED";
    }

    /** Shares a saved fixed-probe result only after an explicit user tap in the dashboard. */
    void shareTaskResult(TaskRecord record) {
        if (record == null || TaskRecord.PENDING.equals(record.status)) return;
        runOnUiThread(() -> {
            Intent share = new Intent(Intent.ACTION_SEND);
            share.setType("text/plain");
            share.putExtra(Intent.EXTRA_SUBJECT, getString(R.string.share_report_subject));
            share.putExtra(Intent.EXTRA_TEXT, formatShareReport(record));
            try {
                startActivity(Intent.createChooser(share, getString(R.string.share_report_chooser)));
            } catch (RuntimeException ignored) {
                Toast.makeText(this, R.string.share_result_unavailable_notice, Toast.LENGTH_SHORT).show();
            }
        });
    }

    private String formatShareReport(TaskRecord record) {
        StringBuilder report = new StringBuilder();
        report.append(getString(R.string.share_report_heading)).append('\n');
        report.append(getString(R.string.share_report_status)).append(' ').append(record.status).append('\n');
        if (record.createdAtMillis > 0) {
            report.append(getString(R.string.share_report_time)).append(' ')
                .append(DateFormat.getDateTimeInstance().format(new Date(record.createdAtMillis))).append('\n');
        }
        if (record.exitCode != null) {
            report.append(getString(R.string.share_report_exit_code)).append(' ').append(record.exitCode).append('\n');
        }
        if (TaskRecord.TERMUX_ERROR.equals(record.status)) {
            report.append(getString(R.string.share_report_termux_error)).append(' ').append(record.termuxErrorCode).append('\n');
        }
        if (!record.termuxErrorMessage.isEmpty()) {
            report.append(getString(R.string.share_report_message)).append('\n').append(record.termuxErrorMessage).append('\n');
        }
        if (!record.stdout.isEmpty()) {
            report.append(getString(R.string.share_report_stdout)).append('\n').append(record.stdout).append('\n');
        }
        if (!record.stderr.isEmpty()) {
            report.append(getString(R.string.share_report_stderr)).append('\n').append(record.stderr).append('\n');
        }
        if (record.isTruncated()) report.append(getString(R.string.share_report_truncated)).append('\n');
        report.append('\n').append(getString(R.string.share_report_local_only));
        return report.toString();
    }

    /** Shows a native confirmation; deletion is limited to Cyber Studio's private task records. */
    void confirmClearTaskHistoryFromUi() {
        runOnUiThread(() -> {
            if (hasPendingTaskRecords()) {
                showPendingHistoryAlert();
                return;
            }
            new AlertDialog.Builder(this)
                .setTitle(R.string.clear_history_title)
                .setMessage(R.string.clear_history_message)
                .setNegativeButton(android.R.string.cancel, null)
                .setPositiveButton(R.string.clear_history_button, (dialog, which) -> {
                    if (hasPendingTaskRecords()) {
                        showPendingHistoryAlert();
                    } else if (!taskRepository.clearAll()) {
                        Toast.makeText(this, R.string.clear_history_failed_notice, Toast.LENGTH_LONG).show();
                    }
                })
                .setOnDismissListener(dialog -> notifyDashboardStateChanged())
                .show();
        });
    }

    private void showPendingHistoryAlert() {
        new AlertDialog.Builder(this)
            .setTitle(R.string.clear_history_pending_title)
            .setMessage(R.string.clear_history_pending_message)
            .setPositiveButton(android.R.string.ok, null)
            .setOnDismissListener(dialog -> notifyDashboardStateChanged())
            .show();
    }

    private boolean hasPendingTaskRecords() {
        long now = System.currentTimeMillis();
        for (TaskRecord record : taskRepository.listRecent(12)) {
            if (!TaskRecord.PENDING.equals(record.status)) continue;
            if (record.updatedAtMillis <= 0) return true;
            long age = now - record.updatedAtMillis;
            if (age < 0 || age < UNKNOWN_TASK_GRACE_WINDOW_MS) return true;
        }
        return false;
    }

    void requestRunCommandPermissionFromUi() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || permissionRequestInFlight) return;

        TermuxPackageChecker.Snapshot snapshot = packageChecker.inspect();
        if (!snapshot.termuxInstalled || !snapshot.runCommandPermissionDeclared || snapshot.runCommandPermissionGranted) {
            notifyDashboardStateChanged();
            return;
        }

        permissionRequestInFlight = true;
        requestPermissions(
            new String[] { TermuxPackageChecker.RUN_COMMAND_PERMISSION },
            REQUEST_RUN_COMMAND_PERMISSION
        );
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQUEST_RUN_COMMAND_PERMISSION) return;
        permissionRequestInFlight = false;
        notifyDashboardStateChanged();
    }

    @Override
    protected void onResume() {
        super.onResume();
        notifyDashboardStateChanged();
    }

    private void notifyDashboardStateChanged() {
        if (webView == null) return;
        webView.post(() -> webView.evaluateJavascript(
            "window.dispatchEvent(new Event('cyberstudio:state-changed'))",
            null
        ));
    }

    @Override
    protected void onDestroy() {
        synchronized (payloadInspectionLock) {
            payloadRequestGeneration++;
        }
        synchronized (scriptSelectionLock) {
            scriptSelectionGeneration++;
        }
        payloadInspectionExecutor.shutdownNow();
        stateChangeExecutor.shutdown();
        if (webView != null) {
            webView.removeJavascriptInterface("CyberStudioHost");
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
