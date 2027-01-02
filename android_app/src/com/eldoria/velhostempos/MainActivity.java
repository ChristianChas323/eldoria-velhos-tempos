package com.eldoria.velhostempos;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

public class MainActivity extends Activity {

    private static final int BUNDLED_VERSION_CODE = 57;
    private static final String BUNDLED_VERSION_NAME = "5.25.0";

    private static final String GITHUB_PAGES_BASE =
            "https://christianchas323.github.io/eldoria-velhos-tempos/";
    private static final String GITHUB_RAW_BASE =
            "https://raw.githubusercontent.com/ChristianChas323/eldoria-velhos-tempos/main/";
    private static final String PUBLIC_APK_URL =
            "https://github.com/ChristianChas323/eldoria-velhos-tempos/releases/latest/download/Eldoria_Velhos_Tempos.apk";

    private static final String VIRTUAL_HOST = "appassets.androidplatform.net";
    private static final String ENTRY_URL = "https://" + VIRTUAL_HOST + "/assets/index.html";
    private static final String FALLBACK_URL = "file:///android_asset/index.html";
    private static final String PREFS_NAME = "eldoria_github_ota_prefs";

    private FrameLayout rootLayout;
    private WebView webView;
    private View customView;
    private WebChromeClient.CustomViewCallback customViewCallback;
    private long lastBackPressMs = 0L;
    private boolean usedFallback = false;
    private volatile String pendingInviteCode = "";
    private final ExecutorService otaExecutor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean otaChecking = new AtomicBoolean(false);
    private volatile boolean pageReady = false;
    private volatile String lastOtaStatusMsg = "";
    private volatile String lastOtaPhase = "";
    private volatile String pendingReadyVer = "";
    private volatile String pendingReadyNotes = "";
    private volatile boolean pendingAutoApply = false;
    private volatile long lastAutoCheckMs = 0L;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        purgeStaleOtaIfUpgraded();
        extractInviteFromIntent(getIntent());

        Window win = getWindow();
        win.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        rootLayout = new FrameLayout(this);
        rootLayout.setBackgroundColor(Color.parseColor("#0b0913"));
        rootLayout.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0b0913"));
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setHapticFeedbackEnabled(true);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.addJavascriptInterface(new EldoriaNativeBridge(), "EldoriaNative");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                pageReady = false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                try {
                    getWindow().getDecorView().setBackgroundColor(Color.parseColor("#0b0913"));
                } catch (Exception ignored) {}
                if (pendingInviteCode != null && !pendingInviteCode.isEmpty()) {
                    deliverPendingInviteToJs();
                }
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && VIRTUAL_HOST.equalsIgnoreCase(uri.getHost())) {
                    return serveVirtualAsset(uri);
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return true;
                if (VIRTUAL_HOST.equalsIgnoreCase(uri.getHost())) return false;
                if ("eldoria".equalsIgnoreCase(uri.getScheme())) {
                    extractInviteFromUri(uri);
                    deliverPendingInviteToJs();
                    return true;
                }
                if ("https".equalsIgnoreCase(uri.getScheme())
                        && "christianchas323.github.io".equalsIgnoreCase(uri.getHost())
                        && uri.getQueryParameter("sala") != null) {
                    pendingInviteCode = uri.getQueryParameter("sala").trim().toUpperCase(Locale.US);
                    deliverPendingInviteToJs();
                    return true;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {}
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame() && !usedFallback) {
                    usedFallback = true;
                    view.loadUrl(FALLBACK_URL);
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customView != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                customView = view;
                customViewCallback = callback;
                webView.setVisibility(View.GONE);
                rootLayout.addView(customView, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT));
                applyImmersiveMode();
            }

            @Override
            public void onHideCustomView() {
                if (customView == null) return;
                rootLayout.removeView(customView);
                customView = null;
                if (customViewCallback != null) {
                    customViewCallback.onCustomViewHidden();
                    customViewCallback = null;
                }
                webView.setVisibility(View.VISIBLE);
                applyImmersiveMode();
            }
        });

        rootLayout.addView(webView);
        setContentView(rootLayout);
        applyImmersiveMode();

        if (Build.VERSION.SDK_INT >= 33) {
            Api33BackHelper.register(this, new Runnable() {
                @Override
                public void run() {
                    handleBackNavigation();
                }
            });
        }

        webView.loadUrl(ENTRY_URL);

        // Automatic startup GitHub OTA delta check
        lastAutoCheckMs = SystemClock.uptimeMillis();
        checkForUpdatesAsync(false);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        extractInviteFromIntent(intent);
        deliverPendingInviteToJs();
    }

    private void extractInviteFromIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data != null) extractInviteFromUri(data);
    }

    private void extractInviteFromUri(Uri uri) {
        if (uri == null) return;
        String q = uri.getQueryParameter("sala");
        if (q == null || q.trim().isEmpty()) q = uri.getQueryParameter("join");
        if (q != null && q.trim().length() >= 6) {
            pendingInviteCode = q.trim().toUpperCase(Locale.US);
            return;
        }
        String last = uri.getLastPathSegment();
        if (last != null && last.trim().length() >= 6) {
            pendingInviteCode = last.trim().toUpperCase(Locale.US);
        } else {
            String raw = uri.toString();
            if (raw != null && raw.length() >= 6 && "eldoria".equalsIgnoreCase(uri.getScheme())) {
                pendingInviteCode = raw.trim().toUpperCase(Locale.US);
            }
        }
    }

    private void deliverPendingInviteToJs() {
        final String code = pendingInviteCode;
        if (code == null || code.isEmpty() || webView == null) return;
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (webView != null) {
                    String safe = JSONObject.quote(code);
                    webView.evaluateJavascript(
                            "window.__eldoriaHandleDeepLink && window.__eldoriaHandleDeepLink(" + safe + ");",
                            null);
                }
            }
        });
    }

    private File getOtaRootDir() {
        File dir = new File(getFilesDir(), "ota");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private File getOtaFilesDir() {
        File dir = new File(getOtaRootDir(), "files");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private File getOtaStagingDir() {
        File dir = new File(getOtaRootDir(), "staging");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private File getInstalledHashesFile() {
        return new File(getOtaRootDir(), "installed_hashes.json");
    }

    private void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) {
                for (File c : children) deleteRecursive(c);
            }
        }
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }

    private void purgeStaleOtaIfUpgraded() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        int otaCode = prefs.getInt("ota_version_code", 0);
        String otaName = prefs.getString("ota_version_name", "0.0.0");
        if (otaCode > 0 && BUNDLED_VERSION_CODE >= otaCode && compareSemver(BUNDLED_VERSION_NAME, otaName) >= 0) {
            clearOtaFilesAndPrefs();
        }
    }

    private void clearOtaFilesAndPrefs() {
        deleteRecursive(getOtaFilesDir());
        deleteRecursive(getOtaStagingDir());
        File hashes = getInstalledHashesFile();
        if (hashes.exists()) {
            //noinspection ResultOfMethodCallIgnored
            hashes.delete();
        }
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit()
                .remove("ota_version_code")
                .remove("ota_version_name")
                .remove("ota_notes")
                .remove("ota_fallback_mode")
                .remove("ota_native_update")
                .apply();
    }

    private boolean isSafeRelPath(String relPath) {
        if (relPath == null || relPath.isEmpty()) return false;
        if (relPath.startsWith("/") || relPath.startsWith("\\")) return false;
        if (relPath.contains("..") || relPath.contains("\\") || relPath.contains("\0")) return false;
        return true;
    }

    private String normalizeVirtualPath(Uri uri) {
        String path = uri.getPath();
        if (path == null || path.isEmpty() || "/".equals(path)) return "index.html";
        while (path.startsWith("/")) path = path.substring(1);
        if (path.startsWith("assets/")) path = path.substring("assets/".length());
        if (path.isEmpty()) return "index.html";
        if (!isSafeRelPath(path)) return "";
        return path;
    }

    private String guessMimeType(String relPath) {
        String p = relPath.toLowerCase(Locale.US);
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".webmanifest")) return "application/manifest+json";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".ogg")) return "audio/ogg";
        if (p.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    private String encodeUrlPath(String relPath) {
        String[] parts = relPath.split("/");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) sb.append("/");
            try {
                sb.append(URLEncoder.encode(parts[i], "UTF-8").replace("+", "%20"));
            } catch (Exception e) {
                sb.append(parts[i]);
            }
        }
        return sb.toString();
    }

    private boolean isMediaAssetPath(String relPath) {
        String p = relPath.toLowerCase(Locale.US);
        return p.startsWith("media/") || p.startsWith("assets/")
                || p.startsWith("icon-") || p.equals("apple-touch-icon.png");
    }

    private WebResourceResponse makeFileResponse(File file, String mime, boolean noStore) throws Exception {
        Map<String, String> headers = new HashMap<String, String>();
        headers.put("Cache-Control", noStore ? "no-store" : "public, max-age=86400");
        headers.put("Access-Control-Allow-Origin", "*");
        return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, new FileInputStream(file));
    }

    private WebResourceResponse makeStreamResponse(InputStream is, String mime, boolean noStore) {
        Map<String, String> headers = new HashMap<String, String>();
        headers.put("Cache-Control", noStore ? "no-store" : "public, max-age=86400");
        headers.put("Access-Control-Allow-Origin", "*");
        return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, is);
    }

    private File fetchRemoteFileAtomically(String relPath, String queryVer) {
        if (!isSafeRelPath(relPath)) return null;
        String suffix = encodeUrlPath(relPath) + ((queryVer != null && !queryVer.isEmpty()) ? "?v=" + Uri.encode(queryVer) : "");
        String[] bases = new String[]{GITHUB_PAGES_BASE, GITHUB_RAW_BASE};
        File dest = new File(getOtaFilesDir(), relPath);
        File parent = dest.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        File tmp = new File(dest.getAbsolutePath() + ".dl");
        for (String base : bases) {
            HttpURLConnection conn = null;
            try {
                conn = openFollowingRedirects(base + suffix, 5000, 12000);
                InputStream is = conn.getInputStream();
                FileOutputStream fos = new FileOutputStream(tmp);
                byte[] buf = new byte[16384];
                int n;
                long total = 0L;
                while ((n = is.read(buf)) != -1) {
                    fos.write(buf, 0, n);
                    total += n;
                }
                fos.flush();
                fos.close();
                is.close();
                if (total <= 0L) {
                    //noinspection ResultOfMethodCallIgnored
                    tmp.delete();
                    continue;
                }
                if (dest.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    dest.delete();
                }
                if (tmp.renameTo(dest)) {
                    return dest;
                }
                //noinspection ResultOfMethodCallIgnored
                tmp.delete();
            } catch (Exception ignored) {
                if (tmp.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tmp.delete();
                }
            } finally {
                if (conn != null) conn.disconnect();
            }
        }
        return null;
    }

    private WebResourceResponse serveVirtualAsset(Uri uri) {
        String relPath = normalizeVirtualPath(uri);
        if (relPath.isEmpty()) return null;

        String mime = guessMimeType(relPath);
        boolean isHtmlOrManifest = relPath.equals("index.html")
                || relPath.equals("manifest.webmanifest")
                || relPath.equals("app_update.json");

        // Tier 1: Committed GitHub OTA delta files
        File otaFile = new File(getOtaFilesDir(), relPath);
        if (otaFile.exists() && otaFile.isFile() && otaFile.length() > 0L) {
            try {
                return makeFileResponse(otaFile, mime, isHtmlOrManifest);
            } catch (Exception ignored) {}
        }

        // Fallback mode: when a newer manifest.webmanifest commit updated index.html without regenerating
        // app_update.json, fetch newer ?v= media lazily from GitHub once and cache locally.
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        boolean fallbackMode = prefs.getBoolean("ota_fallback_mode", false);
        String qv = uri.getQueryParameter("v");
        if (fallbackMode && isMediaAssetPath(relPath) && qv != null && compareSemver(qv, BUNDLED_VERSION_NAME) > 0) {
            File fetched = fetchRemoteFileAtomically(relPath, qv);
            if (fetched != null && fetched.exists()) {
                try {
                    return makeFileResponse(fetched, mime, false);
                } catch (Exception ignored) {}
            }
        }

        // Tier 2: Instant 0ms offline bundled asset inside APK
        try {
            InputStream is = getAssets().open(relPath);
            return makeStreamResponse(is, mime, isHtmlOrManifest);
        } catch (Exception ignored) {}

        // Tier 3: Brand-new file added in a future GitHub commit — fetch on demand and cache
        File fetched = fetchRemoteFileAtomically(relPath, qv);
        if (fetched != null && fetched.exists()) {
            try {
                return makeFileResponse(fetched, mime, isHtmlOrManifest);
            } catch (Exception ignored) {}
        }

        if (relPath.equals("favicon.ico")) {
            return makeStreamResponse(new ByteArrayInputStream(new byte[0]), "image/x-icon", true);
        }
        return null;
    }

    private static int compareSemver(String a, String b) {
        String[] pa = String.valueOf(a == null ? "0" : a).split("\\.");
        String[] pb = String.valueOf(b == null ? "0" : b).split("\\.");
        int len = Math.max(pa.length, pb.length);
        for (int i = 0; i < len; i++) {
            int na = 0;
            int nb = 0;
            if (i < pa.length) {
                try { na = Integer.parseInt(pa[i].replaceAll("[^0-9]", "")); } catch (Exception ignored) {}
            }
            if (i < pb.length) {
                try { nb = Integer.parseInt(pb[i].replaceAll("[^0-9]", "")); } catch (Exception ignored) {}
            }
            if (na != nb) return na > nb ? 1 : -1;
        }
        return 0;
    }

    private int getCurrentBundleVersionCode() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        int otaVer = prefs.getInt("ota_version_code", 0);
        File otaIdx = new File(getOtaFilesDir(), "index.html");
        if (otaVer > BUNDLED_VERSION_CODE && otaIdx.exists() && otaIdx.length() > 100000L) {
            return otaVer;
        }
        return BUNDLED_VERSION_CODE;
    }

    private String getCurrentBundleVersionName() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String otaName = prefs.getString("ota_version_name", BUNDLED_VERSION_NAME);
        File otaIdx = new File(getOtaFilesDir(), "index.html");
        if (otaIdx.exists() && otaIdx.length() > 100000L
                && compareSemver(otaName, BUNDLED_VERSION_NAME) > 0) {
            return otaName;
        }
        return BUNDLED_VERSION_NAME;
    }

    private HttpURLConnection openFollowingRedirects(String urlStr, int connectMs, int readMs) throws Exception {
        String current = urlStr;
        for (int hops = 0; hops < 6; hops++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(connectMs);
            conn.setReadTimeout(readMs);
            conn.setUseCaches(false);
            conn.setRequestProperty("Cache-Control", "no-cache");
            conn.setRequestProperty("User-Agent", "EldoriaAndroid/" + BUNDLED_VERSION_NAME);
            int code = conn.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.isEmpty()) throw new RuntimeException("Empty redirect");
                current = new URL(new URL(current), loc).toString();
                continue;
            }
            if (code >= 200 && code < 300) {
                return conn;
            }
            conn.disconnect();
            throw new RuntimeException("HTTP " + code);
        }
        throw new RuntimeException("Too many redirects");
    }

    private String fetchTextFromBases(String relPathWithQuery) throws Exception {
        Exception firstErr = null;
        String[] bases = new String[]{GITHUB_PAGES_BASE, GITHUB_RAW_BASE};
        for (String base : bases) {
            HttpURLConnection conn = null;
            try {
                conn = openFollowingRedirects(base + relPathWithQuery, 6000, 10000);
                InputStream is = conn.getInputStream();
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = is.read(buf)) != -1) bos.write(buf, 0, n);
                is.close();
                return bos.toString("UTF-8");
            } catch (Exception e) {
                if (firstErr == null) firstErr = e;
            } finally {
                if (conn != null) conn.disconnect();
            }
        }
        throw firstErr != null ? firstErr : new RuntimeException("GitHub fetch failed");
    }

    private String downloadAndHashFromBases(String relPath, File destTmp) throws Exception {
        File parent = destTmp.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        String encoded = encodeUrlPath(relPath) + "?_t=" + System.currentTimeMillis();
        Exception firstErr = null;
        String[] bases = new String[]{GITHUB_PAGES_BASE, GITHUB_RAW_BASE};
        for (String base : bases) {
            HttpURLConnection conn = null;
            try {
                conn = openFollowingRedirects(base + encoded, 7000, 25000);
                InputStream is = conn.getInputStream();
                FileOutputStream fos = new FileOutputStream(destTmp);
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                byte[] buf = new byte[16384];
                int n;
                while ((n = is.read(buf)) != -1) {
                    md.update(buf, 0, n);
                    fos.write(buf, 0, n);
                }
                fos.flush();
                fos.close();
                is.close();
                byte[] digest = md.digest();
                StringBuilder hex = new StringBuilder();
                for (byte b : digest) hex.append(String.format("%02x", b & 0xff));
                return hex.toString();
            } catch (Exception e) {
                if (firstErr == null) firstErr = e;
            } finally {
                if (conn != null) conn.disconnect();
            }
        }
        throw firstErr != null ? firstErr : new RuntimeException("GitHub download failed: " + relPath);
    }

    private boolean verifyHtmlIntegrity(File file) {
        try {
            long len = file.length();
            if (len < 100000L) return false;
            FileInputStream fis = new FileInputStream(file);
            byte[] head = new byte[256];
            int hn = fis.read(head);
            String headStr = new String(head, 0, Math.max(0, hn), "UTF-8");
            fis.close();
            if (!headStr.contains("<!DOCTYPE html>")) return false;
            long skip = Math.max(0, len - 4096);
            FileInputStream fis2 = new FileInputStream(file);
            long skipped = fis2.skip(skip);
            ByteArrayOutputStream tail = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int rn;
            while ((rn = fis2.read(buf)) != -1) tail.write(buf, 0, rn);
            fis2.close();
            String tailStr = tail.toString("UTF-8");
            return skipped >= 0 && tailStr.contains("ELDORIA_BUNDLE_END");
        } catch (Exception e) {
            return false;
        }
    }

    private String readFileUtf8(File f) throws Exception {
        FileInputStream fis = new FileInputStream(f);
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = fis.read(buf)) != -1) bos.write(buf, 0, n);
        fis.close();
        return bos.toString("UTF-8");
    }

    private void writeFileUtf8(File f, String content) throws Exception {
        File parent = f.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        FileOutputStream fos = new FileOutputStream(f);
        fos.write(content.getBytes("UTF-8"));
        fos.flush();
        fos.close();
    }

    private Map<String, String> parseHashMapFromManifestJson(JSONObject manifest) {
        Map<String, String> out = new HashMap<String, String>();
        if (manifest == null) return out;
        JSONObject files = manifest.optJSONObject("files");
        if (files == null) return out;
        Iterator<String> it = files.keys();
        while (it.hasNext()) {
            String k = it.next();
            if (!isSafeRelPath(k)) continue;
            Object v = files.opt(k);
            String sha = "";
            if (v instanceof JSONObject) {
                sha = ((JSONObject) v).optString("sha256", "");
            } else if (v instanceof String) {
                sha = (String) v;
            }
            sha = sha.trim().toLowerCase(Locale.US);
            if (sha.length() == 64) {
                out.put(k, sha);
            }
        }
        return out;
    }

    private Map<String, String> loadLocalHashMap() {
        File installed = getInstalledHashesFile();
        if (installed.exists() && installed.length() > 10L) {
            try {
                return parseHashMapFromManifestJson(new JSONObject(readFileUtf8(installed)));
            } catch (Exception ignored) {}
        }
        try {
            InputStream is = getAssets().open("app_update.json");
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) != -1) bos.write(buf, 0, n);
            is.close();
            return parseHashMapFromManifestJson(new JSONObject(bos.toString("UTF-8")));
        } catch (Exception ignored) {}
        return new HashMap<String, String>();
    }

    private boolean copyOrRenameFile(File src, File dst) {
        File parent = dst.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        if (dst.exists()) {
            //noinspection ResultOfMethodCallIgnored
            dst.delete();
        }
        if (src.renameTo(dst)) return true;
        try {
            FileInputStream in = new FileInputStream(src);
            FileOutputStream out = new FileOutputStream(dst);
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
            out.flush();
            out.close();
            in.close();
            //noinspection ResultOfMethodCallIgnored
            src.delete();
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private void checkForUpdatesAsync(final boolean userInitiated) {
        if (!otaChecking.compareAndSet(false, true)) return;
        lastAutoCheckMs = SystemClock.uptimeMillis();
        notifyOtaStatus("checking", "🔄 Verificando atualizações no GitHub...");
        otaExecutor.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    long ts = System.currentTimeMillis();
                    JSONObject appManifest = null;
                    JSONObject webManifest = null;
                    try {
                        String rawApp = fetchTextFromBases("app_update.json?_t=" + ts);
                        appManifest = new JSONObject(rawApp);
                    } catch (Exception ignored) {}
                    try {
                        String rawWeb = fetchTextFromBases("manifest.webmanifest?_t=" + ts);
                        webManifest = new JSONObject(rawWeb);
                    } catch (Exception ignored) {}

                    if (appManifest == null && webManifest == null) {
                        notifyOtaStatus("offline", userInitiated
                                ? "⚠ Sem conexão com o GitHub para verificar atualizações."
                                : "Modo offline (v" + getCurrentBundleVersionName() + ")");
                        return;
                    }

                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                    int currentCode = getCurrentBundleVersionCode();
                    String currentName = getCurrentBundleVersionName();

                    if (appManifest != null) {
                        int minNative = appManifest.optInt("minNativeVersionCode", 0);
                        prefs.edit().putBoolean("ota_native_update", minNative > BUNDLED_VERSION_CODE).apply();
                    }

                    int appRemoteCode = appManifest != null ? appManifest.optInt("versionCode", 0) : 0;
                    String appRemoteName = appManifest != null ? appManifest.optString("versionName", "0.0.0") : "0.0.0";
                    String webRemoteName = webManifest != null ? webManifest.optString("version", "0.0.0") : "0.0.0";

                    boolean appIsNewer = appManifest != null
                            && (appRemoteCode > currentCode || compareSemver(appRemoteName, currentName) > 0);
                    boolean webBeatsApp = webManifest != null
                            && compareSemver(webRemoteName, currentName) > 0
                            && compareSemver(webRemoteName, appRemoteName) > 0;

                    // Step C: Zero-config fallback if manifest.webmanifest has an even newer commit
                    if (webBeatsApp) {
                        notifyOtaStatus("downloading", "⬇ Baixando atualização v" + webRemoteName + " do GitHub...");
                        File staging = getOtaStagingDir();
                        deleteRecursive(staging);
                        staging.mkdirs();

                        File idxTmp = new File(staging, "index.html");
                        downloadAndHashFromBases("index.html", idxTmp);
                        if (!verifyHtmlIntegrity(idxTmp)) {
                            deleteRecursive(staging);
                            notifyOtaStatus("offline", userInitiated ? "⚠ Atualização incompleta. Tente novamente." : "Modo offline");
                            return;
                        }
                        File manTmp = new File(staging, "manifest.webmanifest");
                        try {
                            downloadAndHashFromBases("manifest.webmanifest", manTmp);
                        } catch (Exception ignored) {}

                        File filesDir = getOtaFilesDir();
                        if (!copyOrRenameFile(idxTmp, new File(filesDir, "index.html"))) {
                            deleteRecursive(staging);
                            notifyOtaStatus("offline", userInitiated ? "⚠ Falha ao gravar atualização." : "Modo offline");
                            return;
                        }
                        if (manTmp.exists()) {
                            copyOrRenameFile(manTmp, new File(filesDir, "manifest.webmanifest"));
                        }
                        deleteRecursive(staging);

                        int nextCode = Math.max(currentCode + 1, appRemoteCode);
                        prefs.edit()
                                .putInt("ota_version_code", nextCode)
                                .putString("ota_version_name", webRemoteName)
                                .putString("ota_notes", "Atualização automática do GitHub")
                                .putBoolean("ota_fallback_mode", true)
                                .apply();

                        pendingReadyVer = webRemoteName;
                        pendingReadyNotes = "Atualização automática do GitHub";
                        pendingAutoApply = true;
                        notifyOtaStatus("ready", "✨ v" + webRemoteName + " pronta! Aplicando...");
                        deliverPendingOtaReady();
                        return;
                    }

                    // Step B: Verified SHA-256 Delta Sync via app_update.json
                    if (appIsNewer) {
                        Map<String, String> remoteHashes = parseHashMapFromManifestJson(appManifest);
                        Map<String, String> localHashes = loadLocalHashMap();
                        List<String> toDownload = new ArrayList<String>();
                        for (Map.Entry<String, String> entry : remoteHashes.entrySet()) {
                            String rel = entry.getKey();
                            String expected = entry.getValue();
                            String cur = localHashes.get(rel);
                            File existing = new File(getOtaFilesDir(), rel);
                            boolean alreadyMatches = expected.equals(cur)
                                    && (cur != null || existing.exists());
                            if (!alreadyMatches) {
                                toDownload.add(rel);
                            }
                        }

                        if (!toDownload.isEmpty()) {
                            File staging = getOtaStagingDir();
                            deleteRecursive(staging);
                            staging.mkdirs();

                            int total = toDownload.size();
                            for (int i = 0; i < total; i++) {
                                String rel = toDownload.get(i);
                                String expected = remoteHashes.get(rel);
                                notifyOtaStatus("downloading",
                                        "⬇ Baixando do GitHub (" + (i + 1) + "/" + total + ")...");
                                File tmp = new File(staging, rel);
                                String gotSha = downloadAndHashFromBases(rel, tmp);
                                if (!expected.equals(gotSha) || (rel.equals("index.html") && !verifyHtmlIntegrity(tmp))) {
                                    deleteRecursive(staging);
                                    notifyOtaStatus("offline", userInitiated
                                            ? "⚠ Falha na verificação SHA-256 (" + rel + "). Tente novamente."
                                            : "Modo offline");
                                    return;
                                }
                            }

                            File filesDir = getOtaFilesDir();
                            for (String rel : toDownload) {
                                File src = new File(staging, rel);
                                File dst = new File(filesDir, rel);
                                if (!copyOrRenameFile(src, dst)) {
                                    deleteRecursive(staging);
                                    notifyOtaStatus("offline", userInitiated
                                            ? "⚠ Falha ao aplicar arquivo de atualização."
                                            : "Modo offline");
                                    return;
                                }
                            }
                            deleteRecursive(staging);
                        }

                        writeFileUtf8(getInstalledHashesFile(), appManifest.toString());
                        String notes = appManifest.optString("notes", "Atualização automática via GitHub");
                        prefs.edit()
                                .putInt("ota_version_code", Math.max(currentCode, appRemoteCode))
                                .putString("ota_version_name", appRemoteName)
                                .putString("ota_notes", notes)
                                .putBoolean("ota_fallback_mode", false)
                                .apply();

                        pendingReadyVer = appRemoteName;
                        pendingReadyNotes = notes;
                        pendingAutoApply = true;
                        notifyOtaStatus("ready", "✨ v" + appRemoteName + " do GitHub pronta! Aplicando...");
                        deliverPendingOtaReady();
                        return;
                    }

                    notifyOtaStatus("uptodate", "✔ Atualizado com o GitHub (v" + currentName + ")");
                } catch (Exception e) {
                    notifyOtaStatus("offline", userInitiated
                            ? "⚠ Sem internet para buscar atualizações no GitHub."
                            : "Modo offline (v" + getCurrentBundleVersionName() + ")");
                } finally {
                    otaChecking.set(false);
                }
            }
        });
    }

    private void deliverPendingOtaReady() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (pageReady && webView != null && pendingReadyVer != null && !pendingReadyVer.isEmpty()) {
                    String ver = pendingReadyVer;
                    String notes = pendingReadyNotes != null ? pendingReadyNotes : "";
                    boolean autoApply = pendingAutoApply;
                    pendingReadyVer = "";
                    pendingReadyNotes = "";
                    pendingAutoApply = false;
                    String js = "window.__eldoriaOtaReady && window.__eldoriaOtaReady("
                            + JSONObject.quote(ver) + "," + JSONObject.quote(notes) + "," + (autoApply ? "true" : "false") + ");";
                    webView.evaluateJavascript(js, null);
                }
            }
        });
    }

    private void notifyOtaStatus(final String phase, final String msg) {
        lastOtaPhase = phase != null ? phase : "info";
        lastOtaStatusMsg = msg != null ? msg : "";
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (pageReady && webView != null) {
                    webView.evaluateJavascript(
                            "window.__eldoriaOtaStatus && window.__eldoriaOtaStatus("
                                    + JSONObject.quote(lastOtaStatusMsg) + "," + JSONObject.quote(lastOtaPhase) + ");",
                            null);
                }
            }
        });
    }

    private final class EldoriaNativeBridge {
        @JavascriptInterface
        public String getAppInfo() {
            try {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                int otaVer = prefs.getInt("ota_version_code", 0);
                boolean otaActive = otaVer > BUNDLED_VERSION_CODE && new File(getOtaFilesDir(), "index.html").exists();
                JSONObject o = new JSONObject();
                o.put("isAndroidApp", true);
                o.put("appVersion", BUNDLED_VERSION_NAME);
                o.put("appVersionCode", BUNDLED_VERSION_CODE);
                o.put("bundleVersionCode", getCurrentBundleVersionCode());
                o.put("bundleVersionName", getCurrentBundleVersionName());
                o.put("otaActive", otaActive);
                o.put("otaSource", "github");
                o.put("nativeUpdateAvailable", prefs.getBoolean("ota_native_update", false));
                o.put("downloadUrl", PUBLIC_APK_URL);
                return o.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public void onJsReady() {
            pageReady = true;
            if (lastOtaStatusMsg != null && !lastOtaStatusMsg.isEmpty()) {
                notifyOtaStatus(lastOtaPhase, lastOtaStatusMsg);
            }
            if (pendingReadyVer != null && !pendingReadyVer.isEmpty()) {
                deliverPendingOtaReady();
            }
            if (!otaChecking.get() && (SystemClock.uptimeMillis() - lastAutoCheckMs > 120000L)) {
                checkForUpdatesAsync(false);
            }
        }

        @JavascriptInterface
        public void checkForUpdates() {
            checkForUpdatesAsync(true);
        }

        @JavascriptInterface
        public void applyPendingUpdate() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (webView != null) {
                        webView.loadUrl(ENTRY_URL);
                    }
                }
            });
        }

        @JavascriptInterface
        public void clearOtaCache() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    clearOtaFilesAndPrefs();
                    if (webView != null) {
                        webView.clearCache(true);
                        webView.loadUrl(ENTRY_URL);
                    }
                }
            });
        }

        @JavascriptInterface
        public void setPreferredOrientation(final String mode) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if ("landscape".equalsIgnoreCase(mode)) {
                        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                    } else {
                        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
                    }
                }
            });
        }

        @JavascriptInterface
        public void shareInvite(final String text, final String title) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Intent send = new Intent(Intent.ACTION_SEND);
                        send.setType("text/plain");
                        send.putExtra(Intent.EXTRA_SUBJECT, title != null ? title : "Convite Eldoria");
                        send.putExtra(Intent.EXTRA_TEXT, text != null ? text : "");
                        startActivity(Intent.createChooser(send, title != null ? title : "Enviar convite de Eldoria"));
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "Copie o código da sala para compartilhar.", Toast.LENGTH_SHORT).show();
                    }
                }
            });
        }

        @JavascriptInterface
        public String getPendingInviteCode() {
            String code = pendingInviteCode;
            pendingInviteCode = "";
            return code != null ? code : "";
        }
    }

    private void applyImmersiveMode() {
        if (Build.VERSION.SDK_INT >= 30) {
            Api30InsetsHelper.hideSystemBars(getWindow());
        } else {
            hideSystemBarsLegacy();
        }
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBarsLegacy() {
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN);
    }

    private void handleBackNavigation() {
        if (customView != null && customViewCallback != null) {
            customViewCallback.onCustomViewHidden();
            return;
        }
        if (webView != null) {
            webView.evaluateJavascript(
                    "(function(){var m=document.getElementById('modal-root');"
                            + "if(m && !m.classList.contains('hidden')){"
                            + "var b=m.querySelector('[data-ui-act=\"close\"]');"
                            + "if(b){b.click();return 'closed';}"
                            + "}"
                            + "var sh=document.getElementById('game-shell');"
                            + "if(sh && sh.classList.contains('eldoria-immersive')){"
                            + "var eb=document.querySelector('[data-fs=\"exit\"]');"
                            + "if(eb){eb.click();return 'closed';}"
                            + "}"
                            + "return 'none';})()",
                    new ValueCallback<String>() {
                        @Override
                        public void onReceiveValue(String value) {
                            if (value != null && value.contains("closed")) {
                                return;
                            }
                            confirmDoubleBackExit();
                        }
                    });
        } else {
            confirmDoubleBackExit();
        }
    }

    private void confirmDoubleBackExit() {
        long now = SystemClock.uptimeMillis();
        if (now - lastBackPressMs < 2000L) {
            finish();
        } else {
            lastBackPressMs = now;
            Toast.makeText(this, "Pressione voltar novamente para sair de Eldoria", Toast.LENGTH_SHORT).show();
        }
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        handleBackNavigation();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveMode();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.resumeTimers();
        }
        applyImmersiveMode();
        if (!otaChecking.get() && (SystemClock.uptimeMillis() - lastAutoCheckMs > 300000L)) {
            checkForUpdatesAsync(false);
        }
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.onPause();
            webView.pauseTimers();
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        otaExecutor.shutdownNow();
        if (webView != null) {
            rootLayout.removeView(webView);
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private static final class Api30InsetsHelper {
        static void hideSystemBars(Window window) {
            window.setDecorFitsSystemWindows(false);
            WindowInsetsController ctrl = window.getInsetsController();
            if (ctrl != null) {
                ctrl.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                ctrl.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        }
    }

    private static final class Api33BackHelper {
        static void register(Activity activity, final Runnable onBack) {
            activity.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                    new OnBackInvokedCallback() {
                        @Override
                        public void onBackInvoked() {
                            onBack.run();
                        }
                    });
        }
    }
}
