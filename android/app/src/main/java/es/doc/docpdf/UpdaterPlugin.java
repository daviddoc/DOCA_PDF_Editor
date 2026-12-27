package es.doc.docpdf;

import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * Actualizaciones de la app. La lógica (qué versión es nueva y si es válida) está en
 * src/docupdate.js; aquí solo lo que el WebView no puede hacer: leer de GitHub sin
 * CORS, descargar el APK, comprobar tamaño y SHA-256 y abrir el instalador de Android.
 * El APK va firmado siempre con la misma clave (android/app/docpdf.keystore), así que
 * Android solo lo instala encima si viene de nuestra compilación.
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    static final String API = "https://api.github.com/repos/daviddoc/DOCPDF/";
    static final String DESCARGAS = "https://github.com/daviddoc/DOCPDF/releases/download/";
    static final String PAGINAS = "https://github.com/daviddoc/DOCPDF/releases";

    @PluginMethod
    public void info(PluginCall call) {
        try {
            Context c = getContext();
            android.content.pm.PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            JSObject r = new JSObject();
            r.put("versionName", p.versionName == null ? "" : p.versionName);
            r.put("versionCode", p.getLongVersionCode());
            call.resolve(r);
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    /** GET de texto a la API de GitHub o a una descarga de las releases (nada más). */
    @PluginMethod
    public void httpGet(final PluginCall call) {
        final String url = call.getString("url", "");
        final int limite = call.getInt("limit", 1 << 20);
        if (!(url.startsWith(API) || url.startsWith(DESCARGAS))) {
            call.reject("Dirección no permitida");
            return;
        }
        new Thread(new Runnable() {
            public void run() {
                try {
                    JSObject r = new JSObject();
                    r.put("texto", new String(leer(url, limite), "UTF-8"));
                    call.resolve(r);
                } catch (Exception e) {
                    call.reject(String.valueOf(e.getMessage()));
                }
            }
        }).start();
    }

    private static byte[] leer(String url, int limite) throws Exception {
        HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
        con.setConnectTimeout(15000);
        con.setReadTimeout(15000);
        con.setInstanceFollowRedirects(true);
        con.setRequestProperty("Accept", "application/vnd.github+json");
        con.setRequestProperty("User-Agent", "DOCPDF-Android");
        try {
            int code = con.getResponseCode();
            if (code != 200) throw new Exception("GitHub respondió " + code);
            try (InputStream in = con.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    if (out.size() > limite) throw new Exception("respuesta demasiado grande");
                }
                return out.toByteArray();
            }
        } finally {
            con.disconnect();
        }
    }

    /** Abre en el navegador una página de las versiones de DOCPDF en GitHub. */
    @PluginMethod
    public void abrir(PluginCall call) {
        String url = call.getString("url", "");
        if (!url.startsWith(PAGINAS)) {
            call.reject("Dirección no permitida");
            return;
        }
        getActivity().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        call.resolve();
    }

    /**
     * Descarga el APK, comprueba tamaño y SHA-256 y abre el instalador. La primera vez
     * Android pide permitir que DOCPDF instale apps: se abre esa pantalla y, al volver,
     * hay que pulsar otra vez «Descargar».
     */
    @PluginMethod
    public void install(PluginCall call) {
        final String url = call.getString("url", "");
        final String archivo = call.getString("archivo", "");
        final long tamano = call.getLong("tamano", 0L);
        final String sha = call.getString("sha256", "");
        final String version = call.getString("version", "");
        if (!url.startsWith(DESCARGAS) || !archivo.matches("DOCPDF-[0-9A-Za-z.\\-]+-android-arm64\\.apk")
                || !url.endsWith("/" + archivo) || !sha.matches("[0-9a-f]{64}") || tamano <= 0) {
            call.reject("Datos de la actualización no válidos");
            return;
        }
        final android.app.Activity a = getActivity();
        if (!a.getPackageManager().canRequestPackageInstalls()) {
            progreso("Permite que DOCPDF instale apps y vuelve a pulsar «Descargar».", false);
            a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName())));
            call.resolve(new JSObject().put("permiso", true));
            return;
        }
        final DownloadManager dm = (DownloadManager) a.getSystemService(Context.DOWNLOAD_SERVICE);
        // Carpeta propia de la app: no hace falta permiso de almacenamiento. Se borran los APK de antes.
        final File dir = a.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) {
            call.reject("No hay carpeta de descargas");
            return;
        }
        File[] viejos = dir.listFiles((d, nombre) -> nombre.startsWith("DOCPDF-") && nombre.endsWith(".apk"));
        if (viejos != null) for (File f : viejos) f.delete();
        DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url))
                .setTitle("DOCPDF " + version)
                .setMimeType("application/vnd.android.package-archive")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
                .setDestinationInExternalFilesDir(a, Environment.DIRECTORY_DOWNLOADS, archivo);
        final long id = dm.enqueue(r);
        call.resolve(new JSObject().put("permiso", false));
        final File destino = new File(dir, archivo);
        new Thread(new Runnable() {
            public void run() { seguir(a, dm, id, destino, tamano, sha); }
        }).start();
    }

    /** Sigue la descarga, enseña el progreso, comprueba el APK y abre el instalador. */
    private void seguir(final android.app.Activity a, DownloadManager dm, long id, File destino, long tamano, String sha) {
        int ultimo = -1;
        while (true) {
            try {
                Thread.sleep(400);
            } catch (InterruptedException e) {
                return;
            }
            int estado, pct;
            try (Cursor c = dm.query(new DownloadManager.Query().setFilterById(id))) {
                if (c == null || !c.moveToFirst()) {
                    progreso("La descarga se ha cancelado.", true);
                    return;
                }
                estado = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                long hecho = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                long total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                pct = total > 0 ? (int) (hecho * 100 / total) : 0;
            }
            if (estado == DownloadManager.STATUS_SUCCESSFUL) {
                progreso("Comprobando…", false);
                String error = verificar(destino, tamano, sha);
                if (error != null) {
                    dm.remove(id);
                    destino.delete();
                    progreso(error, true);
                    return;
                }
                progreso("Descargada y comprobada. Instalando…", false);
                final Uri uri = FileProvider.getUriForFile(a, a.getPackageName() + ".fileprovider", destino);
                final Intent i = new Intent(Intent.ACTION_VIEW)
                        .setDataAndType(uri, "application/vnd.android.package-archive")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                a.runOnUiThread(new Runnable() {
                    public void run() {
                        try {
                            a.startActivity(i);
                        } catch (Exception e) {
                            progreso("No se pudo abrir el instalador: " + e.getMessage(), true);
                        }
                    }
                });
                return;
            }
            if (estado == DownloadManager.STATUS_FAILED) {
                progreso("No se pudo descargar.", true);
                return;
            }
            if (pct != ultimo) {
                ultimo = pct;
                progreso("Descargando… " + pct + " %", false);
            }
        }
    }

    /** null si el APK es exactamente el publicado; si no, el motivo. */
    static String verificar(File f, long tamano, String sha) {
        if (f == null || !f.isFile()) return "No se encuentra el APK descargado.";
        if (f.length() != tamano) return "La descarga está incompleta (" + f.length() + " de " + tamano + " bytes).";
        try (InputStream in = new FileInputStream(f)) {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[1 << 16];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
            StringBuilder hex = new StringBuilder();
            for (byte b : md.digest()) hex.append(String.format("%02x", b));
            return hex.toString().equals(sha) ? null : "El APK no coincide con el publicado (SHA-256 distinto).";
        } catch (Exception e) {
            return "No se pudo comprobar el APK: " + e.getMessage();
        }
    }

    private void progreso(String texto, boolean fallo) {
        JSObject o = new JSObject();
        o.put("texto", texto);
        o.put("fallo", fallo);
        notifyListeners("progreso", o);
    }
}
