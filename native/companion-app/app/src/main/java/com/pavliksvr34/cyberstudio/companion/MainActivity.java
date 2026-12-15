package com.pavliksvr34.cyberstudio.companion;

import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;

import androidx.webkit.WebViewAssetLoader;

/** Independent dashboard host. It never launches Termux and never dispatches a command. */
public final class MainActivity extends Activity {

    private static final int REQUEST_RUN_COMMAND_PERMISSION = 706;
    private static final String DASHBOARD_URL =
        "https://appassets.androidplatform.net/assets/cyberstudio/index.html";

    private AndroidTermuxPackageChecker packageChecker;
    private WebView webView;
    private boolean permissionRequestInFlight;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(7, 11, 17));
        getWindow().setNavigationBarColor(Color.rgb(7, 11, 17));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().setNavigationBarContrastEnforced(false);
        }

        packageChecker = new AndroidTermuxPackageChecker(getApplicationContext());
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
        view.addJavascriptInterface(new CompanionHostBridge(this, packageChecker), "CyberStudioHost");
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

    void requestRunCommandPermissionFromUi() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || permissionRequestInFlight) return;

        TermuxPackageChecker.Snapshot snapshot = packageChecker.inspect();
        if (!snapshot.termuxInstalled || snapshot.runCommandPermissionGranted) {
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
        if (webView != null) {
            webView.removeJavascriptInterface("CyberStudioHost");
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
