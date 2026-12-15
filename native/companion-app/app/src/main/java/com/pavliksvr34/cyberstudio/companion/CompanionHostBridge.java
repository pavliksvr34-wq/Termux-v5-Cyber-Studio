package com.pavliksvr34.cyberstudio.companion;

import android.os.Build;
import android.os.LocaleList;
import android.webkit.JavascriptInterface;

import java.util.Locale;

import org.json.JSONException;
import org.json.JSONObject;

/** Tiny, read-only/status-only bridge. It exposes no command, process, shell, or APT method. */
public final class CompanionHostBridge {

    private final MainActivity activity;
    private final TermuxPackageChecker packageChecker;

    public CompanionHostBridge(MainActivity activity, TermuxPackageChecker packageChecker) {
        this.activity = activity;
        this.packageChecker = packageChecker;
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

    @JavascriptInterface
    public String getDashboardState() {
        TermuxPackageChecker.Snapshot snapshot = packageChecker.inspect();
        JSONObject json = new JSONObject();
        try {
            json.put("nativeHost", true);
            json.put("termuxInstalled", snapshot.termuxInstalled);
            json.put("termuxVersionName", snapshot.versionName == null ? JSONObject.NULL : snapshot.versionName);
            json.put("runCommandPermissionGranted", snapshot.runCommandPermissionGranted);
        } catch (JSONException ignored) {
            return "{}";
        }
        return json.toString();
    }

    /** Requests only the Android permission prompt, after an explicit user tap in the UI. */
    @JavascriptInterface
    public void requestRunCommandPermission() {
        activity.runOnUiThread(activity::requestRunCommandPermissionFromUi);
    }

    /** Fixed local placeholder. This method does not contact Termux or send an Intent. */
    @JavascriptInterface
    public String getConnectionCheckPlaceholderResult() {
        JSONObject json = new JSONObject();
        try {
            json.put("status", "NOT_IMPLEMENTED");
            json.put("message", activity.getString(R.string.connection_check_placeholder_result));
        } catch (JSONException ignored) {
            return "{}";
        }
        return json.toString();
    }
}
