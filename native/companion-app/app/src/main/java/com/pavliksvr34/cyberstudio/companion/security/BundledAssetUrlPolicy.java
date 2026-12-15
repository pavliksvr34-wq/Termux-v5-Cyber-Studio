package com.pavliksvr34.cyberstudio.companion.security;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.regex.Pattern;

/** Strict allow-list for the single-file React bundle served by WebViewAssetLoader. */
public final class BundledAssetUrlPolicy {

    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String ASSET_PATH_PREFIX = "/assets/cyberstudio/";
    private static final Pattern SAFE_PATH_SEGMENT = Pattern.compile("[A-Za-z0-9_-][A-Za-z0-9._-]*");

    private BundledAssetUrlPolicy() {
    }

    /**
     * Accept only canonical, unencoded HTTPS URLs on WebViewAssetLoader's local origin and under
     * this app's bundled asset directory. The origin is intercepted locally; the manifest omits
     * INTERNET and the WebView client blocks every URL outside this allow-list.
     */
    public static boolean isAllowed(String rawUrl) {
        if (rawUrl == null || rawUrl.isEmpty() || !rawUrl.startsWith(ORIGIN + ASSET_PATH_PREFIX)) {
            return false;
        }

        final URI uri;
        try {
            uri = new URI(rawUrl);
        } catch (URISyntaxException | IllegalArgumentException exception) {
            return false;
        }

        if (!"https".equals(uri.getScheme()) || uri.isOpaque()) return false;
        if (!"appassets.androidplatform.net".equals(uri.getHost())) return false;
        if (uri.getPort() != -1 || uri.getRawAuthority() == null) return false;
        if (!uri.getRawAuthority().equals("appassets.androidplatform.net")) return false;

        String rawPath = uri.getRawPath();
        if (rawPath == null || !rawPath.startsWith(ASSET_PATH_PREFIX)) return false;
        if (!rawPath.equals(uri.getPath()) || rawPath.indexOf('%') >= 0 || rawPath.indexOf('\\') >= 0) {
            return false;
        }

        String relativePath = rawPath.substring(ASSET_PATH_PREFIX.length());
        if (relativePath.isEmpty()) return false;

        for (String segment : relativePath.split("/", -1)) {
            if (segment.isEmpty() || ".".equals(segment) || "..".equals(segment)) return false;
            if (!SAFE_PATH_SEGMENT.matcher(segment).matches()) return false;
        }

        return true;
    }
}
