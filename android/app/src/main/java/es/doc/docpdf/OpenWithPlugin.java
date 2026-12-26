package es.doc.docpdf;

import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/** Recibe los PDF que Android entrega a la app («Abrir con» y «Compartir»): los copia a la caché y avisa a la web. */
@CapacitorPlugin(name = "OpenWith")
public class OpenWithPlugin extends Plugin {
    private static final List<JSObject> PENDING = new ArrayList<>();
    private static OpenWithPlugin inst;

    @Override
    public void load() { inst = this; }

    @PluginMethod
    public void getPending(PluginCall call) {
        JSArray arr = new JSArray();
        synchronized (PENDING) {
            for (JSObject o : PENDING) arr.put(o);
            PENDING.clear();
        }
        JSObject r = new JSObject();
        r.put("files", arr);
        call.resolve(r);
    }

    @SuppressWarnings("deprecation")
    static void handleIntent(final Context ctx, Intent it) {
        if (it == null) return;
        String action = it.getAction();
        Uri u = null;
        if (Intent.ACTION_VIEW.equals(action)) u = it.getData();
        else if (Intent.ACTION_SEND.equals(action)) u = (Uri) it.getParcelableExtra(Intent.EXTRA_STREAM);
        if (u == null) return;
        final Uri uri = u;
        it.setAction(null);
        it.setData(null);
        new Thread(new Runnable() {
            public void run() {
                JSObject o = new JSObject();
                try {
                    String name = displayName(ctx, uri);
                    File dir = new File(ctx.getCacheDir(), "open");
                    dir.mkdirs();
                    long now = System.currentTimeMillis();
                    File[] old = dir.listFiles();
                    if (old != null) for (File f : old) if (now - f.lastModified() > 24L * 3600 * 1000) f.delete();
                    File out = new File(dir, now + "_" + name.replaceAll("[^A-Za-z0-9._-]", "_"));
                    InputStream in = ctx.getContentResolver().openInputStream(uri);
                    if (in == null) throw new Exception("no se pudo abrir el archivo");
                    FileOutputStream os = new FileOutputStream(out);
                    byte[] buf = new byte[262144];
                    int n;
                    while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
                    os.close();
                    in.close();
                    o.put("path", out.getAbsolutePath());
                    o.put("name", name);
                    o.put("size", out.length());
                } catch (Exception e) {
                    o.put("error", String.valueOf(e.getMessage()));
                }
                synchronized (PENDING) { PENDING.add(o); }
                if (inst != null) inst.notifyListeners("fileOpened", new JSObject(), true);
            }
        }).start();
    }

    private static String displayName(Context ctx, Uri uri) {
        String name = null;
        if ("content".equals(uri.getScheme())) {
            Cursor c = null;
            try {
                c = ctx.getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null);
                if (c != null && c.moveToFirst()) name = c.getString(0);
            } catch (Exception ignored) {
            } finally { if (c != null) c.close(); }
        }
        if (name == null || name.isEmpty()) name = uri.getLastPathSegment();
        if (name == null || name.isEmpty()) name = "documento.pdf";
        return name;
    }
}
