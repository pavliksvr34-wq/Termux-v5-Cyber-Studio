package com.pavliksvr34.cyberstudio.companion.security;

/** JDK-only smoke test for the local asset URL allow-list; no Android SDK or emulator required. */
public final class BundledAssetUrlPolicySmokeTest {

    private static int assertions;

    public static void main(String[] args) {
        assertAllowed("https://appassets.androidplatform.net/assets/cyberstudio/index.html");
        assertAllowed("https://appassets.androidplatform.net/assets/cyberstudio/index.html?tab=dashboard");
        assertAllowed("https://appassets.androidplatform.net/assets/cyberstudio/index.html#/setup");
        assertAllowed("https://appassets.androidplatform.net/assets/cyberstudio/assets/app.js");

        assertBlocked(null);
        assertBlocked("");
        assertBlocked("https://appassets.androidplatform.net/assets/cyberstudio/");
        assertBlocked("https://appassets.androidplatform.net/assets/other/index.html");
        assertBlocked("https://example.org/assets/cyberstudio/index.html");
        assertBlocked("http://appassets.androidplatform.net/assets/cyberstudio/index.html");
        assertBlocked("file:///android_asset/cyberstudio/index.html");
        assertBlocked("https://appassets.androidplatform.net.evil.example/assets/cyberstudio/index.html");
        assertBlocked("https://user@appassets.androidplatform.net/assets/cyberstudio/index.html");
        assertBlocked("https://appassets.androidplatform.net:443/assets/cyberstudio/index.html");
        assertBlocked("https://appassets.androidplatform.net/assets/cyberstudio/../private");
        assertBlocked("https://appassets.androidplatform.net/assets/cyberstudio/a/../../private");
        assertBlocked("https://appassets.androidplatform.net/assets/cyberstudio/%2e%2e/private");
        assertBlocked("https://appassets.androidplatform.net/assets/cyberstudio/%252e%252e/private");
        assertBlocked("https://appassets.androidplatform.net/assets/cyberstudio/a%2fb.js");
        assertBlocked("https://appassets.androidplatform.net/assets/cyberstudio/a//b.js");
        assertBlocked("https://appassets.androidplatform.net/assets/cyberstudio/./index.html");
        assertBlocked("https://appassets.androidplatform.net/assets/cyberstudio/a\\\\b.js");
        assertBlocked("https://appassets.androidplatform.net/assets/cyberstudio/a b.js");
        assertBlocked("javascript:alert(1)");
        assertBlocked("data:text/html,<script>alert(1)</script>");
        assertBlocked("content://com.example.provider/item");
        assertBlocked("intent://example.org/#Intent;scheme=https;end");
        assertBlocked("blob:https://example.org/id");

        System.out.println("PASS: " + assertions + " local asset URL policy assertions");
    }

    private static void assertAllowed(String url) {
        assertions++;
        if (!BundledAssetUrlPolicy.isAllowed(url)) {
            throw new AssertionError("Expected allowed local asset URL: " + url);
        }
    }

    private static void assertBlocked(String url) {
        assertions++;
        if (BundledAssetUrlPolicy.isAllowed(url)) {
            throw new AssertionError("Expected blocked URL: " + url);
        }
    }
}
