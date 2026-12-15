package com.pavliksvr34.cyberstudio.companion.security;

import android.net.Uri;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;
import android.net.http.SslError;

import java.io.ByteArrayInputStream;
import java.util.Collections;

/** Serves the bundled UI locally and returns a 403 response for every other resource URL. */
public final class LocalOnlyWebViewClient extends WebViewClient {

    private final WebViewAssetLoader assetLoader;

    public LocalOnlyWebViewClient(WebViewAssetLoader assetLoader) {
        this.assetLoader = assetLoader;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        return intercept(request.getUrl());
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
        return intercept(Uri.parse(url));
    }

    private WebResourceResponse intercept(Uri uri) {
        if (!BundledAssetUrlPolicy.isAllowed(uri.toString())) return blockedResponse();
        WebResourceResponse response = assetLoader.shouldInterceptRequest(uri);
        return response == null ? blockedResponse() : response;
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        return !BundledAssetUrlPolicy.isAllowed(request.getUrl().toString());
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, String url) {
        return !BundledAssetUrlPolicy.isAllowed(url);
    }

    @Override
    public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
        handler.cancel();
    }

    private static WebResourceResponse blockedResponse() {
        return new WebResourceResponse(
            "text/plain",
            "UTF-8",
            403,
            "Blocked by local-only policy",
            Collections.emptyMap(),
            new ByteArrayInputStream(new byte[0])
        );
    }
}
