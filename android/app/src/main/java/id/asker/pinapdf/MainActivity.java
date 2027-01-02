package id.asker.pinapdf;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.database.Cursor;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.core.content.FileProvider;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONArray;
import org.json.JSONObject;

/** Menampilkan PinaPDF yang tersimpan di dalam APK (assets/www), dan menyediakan simpan, bagikan, cetak, serta buka file untuknya. */
public class MainActivity extends Activity {
    /** Domain cadangan milik Android untuk isi lokal; permintaan ke sini tidak pernah keluar ke internet. */
    static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/", SERVER = "https://pinapdf-donasi.reksayp.workers.dev";
    static final int PILIH = 1, SIMPAN = 2, WEBVIEW_MINIMAL = 108;
    WebView web;
    ValueCallback<Uri[]> pemilih;
    Uri foto;
    String disimpan;
    final Map<String, File> keluar = new ConcurrentHashMap<>();
    final Map<String, Uri> masuk = new ConcurrentHashMap<>();
    final List<JSONObject> antre = new ArrayList<>();
    final AtomicInteger nomor = new AtomicInteger();

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout akar = new FrameLayout(this);
        akar.setBackgroundColor(getColor(R.color.biru));
        setContentView(akar);
        if (webviewLama()) return;
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.biru));
        akar.addView(web, new FrameLayout.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 30) { // isi tidak boleh tertutup bilah sistem atau papan ketik
            getWindow().setDecorFitsSystemWindows(false);
            akar.setOnApplyWindowInsetsListener((v, w) -> {
                Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Jembatan(), "PinaNative");
        web.setWebViewClient(new Halaman());
        web.setWebChromeClient(new Pemilih());
        if (state == null) { bersihkan(); terima(getIntent()); }
        web.loadUrl(HOME);
    }

    boolean webviewLama() {
        PackageInfo p = WebView.getCurrentWebViewPackage();
        int v = 999;
        try { v = Integer.parseInt(p.versionName.split("\\.")[0]); } catch (Exception e) { }
        if (v >= WEBVIEW_MINIMAL) return false;
        String nama = p == null ? "com.google.android.webview" : p.packageName;
        new AlertDialog.Builder(this).setMessage(R.string.webview_lama).setCancelable(false)
            .setPositiveButton(R.string.perbarui, (d, w) -> { buka("https://play.google.com/store/apps/details?id=" + nama); finish(); }).show();
        return true;
    }

    /** File sementara dari pemakaian sebelumnya dihapus. */
    void bersihkan() {
        for (String d : new String[] {"keluar", "foto"}) { File[] l = new File(getCacheDir(), d).listFiles(); if (l != null) for (File f : l) hapus(f); }
    }
    static void hapus(File f) { File[] l = f.listFiles(); if (l != null) for (File x : l) hapus(x); f.delete(); }

    // ---------- File dari aplikasi lain ----------
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); if (web != null && terima(i)) kabari("masuk", new JSONObject()); }

    @SuppressWarnings("deprecation")
    boolean terima(Intent i) {
        Set<Uri> l = new LinkedHashSet<>();
        String a = i == null ? null : i.getAction();
        if (Intent.ACTION_VIEW.equals(a) && i.getData() != null) l.add(i.getData());
        else if (Intent.ACTION_SEND.equals(a)) { Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM); if (u != null) l.add(u); }
        else if (Intent.ACTION_SEND_MULTIPLE.equals(a)) { ArrayList<Uri> m = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (m != null) for (Uri u : m) if (u != null) l.add(u); }
        int n = 0;
        for (Uri u : l) {
            if (!"content".equals(u.getScheme()) || (getPackageName() + ".berkas").equals(u.getAuthority())) continue; // hanya file yang dibagikan dengan izin
            String id = String.valueOf(nomor.incrementAndGet()), jenis = getContentResolver().getType(u);
            masuk.put(id, u);
            try {
                JSONObject o = new JSONObject().put("url", HOME + "_masuk/" + id).put("nama", nama(u, jenis)).put("jenis", jenis == null ? "application/pdf" : jenis);
                synchronized (antre) { antre.add(o); }
                n++;
            } catch (Exception e) { }
        }
        return n > 0;
    }

    String nama(Uri u, String jenis) {
        String n = null;
        try (Cursor c = getContentResolver().query(u, new String[] {OpenableColumns.DISPLAY_NAME}, null, null, null)) { if (c != null && c.moveToFirst()) n = c.getString(0); } catch (Exception e) { }
        if (n == null || n.isEmpty()) n = "Dokumen";
        if (n.indexOf('.') < 0) { String x = jenis == null ? "pdf" : MimeTypeMap.getSingleton().getExtensionFromMimeType(jenis); if (x != null) n += "." + x; }
        return n;
    }

    // ---------- Jembatan yang dipanggil mobile/pc.js ----------
    class Jembatan {
        @JavascriptInterface public String info() {
            try { return new JSONObject().put("versi", BuildConfig.VERSION_NAME).put("play", BuildConfig.PLAY).toString(); } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public String masuk() { synchronized (antre) { String s = new JSONArray(antre).toString(); antre.clear(); return s; } }
        @JavascriptInterface public String mulai(String nama, String jenis) {
            String id = String.valueOf(nomor.incrementAndGet());
            File d = new File(getCacheDir(), "keluar/" + id);
            d.mkdirs();
            keluar.put(id, new File(d, nama.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "-")));
            return id;
        }
        @JavascriptInterface public boolean potong(String id, String isi) {
            try (OutputStream o = new FileOutputStream(keluar.get(id), true)) { o.write(Base64.decode(isi, Base64.DEFAULT)); return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void selesai(final String id, final String aksi, final int lebar, final int tinggi) {
            runOnUiThread(() -> {
                File f = keluar.get(id);
                try {
                    if (f == null) throw new IOException();
                    if ("bagi".equals(aksi)) bagikan(f); else if ("cetak".equals(aksi)) cetak(f, lebar, tinggi); else { simpan(id, f); return; }
                    hasil(id, true);
                } catch (Exception e) { hasil(id, false); }
            });
        }
        @JavascriptInterface public void salin(final String teks) { runOnUiThread(() -> ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("PinaPDF", teks))); }
        @JavascriptInterface public void buka(final String url) { runOnUiThread(() -> MainActivity.this.buka(url)); }
        /** Kode donasi HP ini. Dibuat dari ID Android yang di-hash, jadi tetap sama setelah pasang ulang; ID aslinya tidak pernah dikirim. */
        @JavascriptInterface public String kode() {
            try {
                String id = Settings.Secure.getString(getContentResolver(), Settings.Secure.ANDROID_ID);
                byte[] h = MessageDigest.getInstance("SHA-256").digest(("PinaPDF donasi " + id).getBytes("UTF-8"));
                String abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
                StringBuilder s = new StringBuilder("PINA");
                for (int i = 0; i < 8; i++) { if (i % 4 == 0) s.append('-'); s.append(abc.charAt(h[i] & 31)); }
                return s.toString();
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void saran(final String isi) {
            new Thread(() -> {
                boolean ok = false;
                try {
                    HttpURLConnection c = (HttpURLConnection) new URL(SERVER + "/saran").openConnection();
                    c.setConnectTimeout(10000); c.setReadTimeout(10000); c.setRequestMethod("POST"); c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json");
                    try (OutputStream o = c.getOutputStream()) { o.write(isi.getBytes("UTF-8")); }
                    ok = c.getResponseCode() == 200;
                    c.disconnect();
                } catch (Exception e) { }
                final boolean r = ok;
                runOnUiThread(() -> { try { kabari("saran", new JSONObject().put("ok", r)); } catch (Exception e) { } });
            }).start();
        }
        @JavascriptInterface public void penuh(final boolean ya) { runOnUiThread(() -> layarPenuh(ya)); }
    }

    void kabari(String jenis, JSONObject isi) { if (web != null) web.evaluateJavascript("window.dariAndroid&&dariAndroid(" + JSONObject.quote(jenis) + "," + isi + ")", null); }
    void hasil(String id, boolean ok) { try { kabari("selesai", new JSONObject().put("id", id).put("ok", ok)); } catch (Exception e) { } }
    static String jenisFile(String n) { String j = MimeTypeMap.getSingleton().getMimeTypeFromExtension(n.substring(n.lastIndexOf('.') + 1).toLowerCase()); return j == null ? "application/octet-stream" : j; }

    void buka(String url) {
        Uri u = Uri.parse(url);
        if ("https".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (Exception e) { }
    }

    void simpan(String id, File f) {
        disimpan = id;
        startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(jenisFile(f.getName())).putExtra(Intent.EXTRA_TITLE, f.getName()), SIMPAN);
    }

    void bagikan(File f) {
        Uri u = FileProvider.getUriForFile(this, getPackageName() + ".berkas", f);
        Intent i = new Intent(Intent.ACTION_SEND).setType(jenisFile(f.getName())).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri(f.getName(), u));
        startActivity(Intent.createChooser(i, getString(R.string.bagikan)));
    }

    /** lebar dan tinggi kertas dalam titik (1/72 inci), posisi lembar pertama. */
    void cetak(final File f, int lebar, int tinggi) {
        boolean datar = lebar > tinggi;
        int w = Math.round(Math.min(lebar, tinggi) * 1000f / 72), h = Math.round(Math.max(lebar, tinggi) * 1000f / 72);
        PrintAttributes.MediaSize k = null;
        for (PrintAttributes.MediaSize m : new PrintAttributes.MediaSize[] {PrintAttributes.MediaSize.ISO_A4, PrintAttributes.MediaSize.ISO_A3, PrintAttributes.MediaSize.ISO_A5, PrintAttributes.MediaSize.NA_LETTER, PrintAttributes.MediaSize.NA_LEGAL}) if (Math.abs(m.getWidthMils() - w) < 60 && Math.abs(m.getHeightMils() - h) < 60) k = m;
        if (k == null) k = new PrintAttributes.MediaSize("pinapdf_" + w + "x" + h, Math.round(w * .0254f) + " x " + Math.round(h * .0254f) + " mm", Math.max(1, w), Math.max(1, h));
        ((PrintManager) getSystemService(Context.PRINT_SERVICE)).print(f.getName(), new PrintDocumentAdapter() {
            @Override public void onLayout(PrintAttributes a, PrintAttributes b, CancellationSignal s, LayoutResultCallback cb, Bundle x) {
                if (s.isCanceled()) cb.onLayoutCancelled(); else cb.onLayoutFinished(new PrintDocumentInfo.Builder(f.getName()).setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).build(), false);
            }
            @Override public void onWrite(PageRange[] p, ParcelFileDescriptor tujuan, CancellationSignal s, WriteResultCallback cb) {
                try (InputStream i = new FileInputStream(f); OutputStream o = new ParcelFileDescriptor.AutoCloseOutputStream(tujuan)) { salinIsi(i, o); cb.onWriteFinished(new PageRange[] {PageRange.ALL_PAGES}); } catch (IOException e) { cb.onWriteFailed(null); }
            }
        }, new PrintAttributes.Builder().setMediaSize(datar ? k.asLandscape() : k.asPortrait()).build());
    }

    static void salinIsi(InputStream i, OutputStream o) throws IOException { byte[] b = new byte[65536]; for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n); }

    void layarPenuh(boolean ya) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (ya) c.hide(WindowInsets.Type.systemBars()); else c.show(WindowInsets.Type.systemBars());
        } else getWindow().getDecorView().setSystemUiVisibility(ya ? View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : 0);
    }

    // ---------- Memilih file dan kamera ----------
    class Pemilih extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (pemilih != null) pemilih.onReceiveValue(null);
            pemilih = cb;
            foto = null;
            Set<String> jenis = new LinkedHashSet<>();
            boolean gambarSaja = true;
            for (String a : p.getAcceptTypes()) for (String x : a.split(",")) {
                x = x.trim(); if (x.isEmpty()) continue;
                String j = x.startsWith(".") ? jenisFile(x) : x;
                jenis.add(j); if (!j.startsWith("image/")) gambarSaja = false;
            }
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(jenis.size() == 1 ? jenis.iterator().next() : "*/*");
            if (jenis.size() > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, jenis.toArray(new String[0]));
            if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            if (gambarSaja && !jenis.isEmpty()) {
                File f = new File(getCacheDir(), "foto/Foto " + System.currentTimeMillis() + ".jpg");
                f.getParentFile().mkdirs();
                foto = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".berkas", f);
                Intent k = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, foto).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                k.setClipData(ClipData.newRawUri("", foto));
                i = Intent.createChooser(i, getString(R.string.kamera)).putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] {k});
            }
            try { startActivityForResult(i, PILIH); } catch (Exception e) { pemilih = null; return false; }
            return true;
        }
    }

    @Override protected void onActivityResult(int kode, int hasil, Intent data) {
        super.onActivityResult(kode, hasil, data);
        if (kode == PILIH && pemilih != null) {
            List<Uri> l = new ArrayList<>();
            if (hasil == RESULT_OK) {
                if (data != null && data.getClipData() != null) for (int n = 0; n < data.getClipData().getItemCount(); n++) l.add(data.getClipData().getItemAt(n).getUri());
                else if (data != null && data.getData() != null) l.add(data.getData());
                else if (foto != null) l.add(foto);
            }
            pemilih.onReceiveValue(l.isEmpty() ? null : l.toArray(new Uri[0]));
            pemilih = null;
        } else if (kode == SIMPAN && disimpan != null) {
            final String id = disimpan;
            final Uri u = hasil == RESULT_OK && data != null ? data.getData() : null;
            disimpan = null;
            new Thread(() -> {
                boolean ok = false;
                if (u != null) try (InputStream i = new FileInputStream(keluar.get(id)); OutputStream o = getContentResolver().openOutputStream(u, "wt")) { salinIsi(i, o); ok = true; } catch (Exception e) { }
                final boolean r = ok;
                runOnUiThread(() -> hasil(id, r));
            }).start();
        }
    }

    // ---------- Isi aplikasi ----------
    static String jenis(String p) {
        String x = p.substring(p.lastIndexOf('.') + 1);
        switch (x) {
            case "html": return "text/html"; case "js": return "text/javascript"; case "css": return "text/css"; case "json": return "application/json";
            case "woff2": return "font/woff2"; case "ttf": return "font/ttf"; case "png": return "image/png"; case "jpg": return "image/jpeg"; case "svg": return "image/svg+xml"; case "wasm": return "application/wasm";
            default: return "application/octet-stream";
        }
    }

    class Halaman extends WebViewClient {
        WebResourceResponse jawab(int kode, String jenis, InputStream isi) {
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-store");
            return new WebResourceResponse(jenis, jenis.startsWith("text/") || jenis.endsWith("json") ? "utf-8" : null, kode, kode == 200 ? "OK" : "Not Found", h, isi);
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String p = u.getPath() == null || u.getPath().equals("/") ? "/index.html" : u.getPath();
            try {
                if (p.startsWith("/_masuk/")) { Uri f = masuk.get(p.substring(8)); return jawab(200, "application/octet-stream", getContentResolver().openInputStream(f)); }
                return jawab(200, jenis(p), getAssets().open("www" + p));
            } catch (Exception e) { return jawab(404, "text/plain", new ByteArrayInputStream(new byte[0])); }
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            buka(r.getUrl().toString());
            return true;
        }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { web = null; recreate(); return true; } // kehabisan memori: muat ulang, daftar file tetap ada
    }

    /** Tombol kembali menutup yang paling atas dulu; urutannya diatur kembali() di mobile/app.js. */
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("window.kembali?kembali():false", v -> { if (!"true".equals(v)) finish(); });
    }
    @Override protected void onDestroy() { if (web != null) web.destroy(); super.onDestroy(); }
}
