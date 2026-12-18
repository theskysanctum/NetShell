package com.netstar.launcher;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.text.Collator;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Keeps the phone's launchable apps in memory and on disk. The list is built once and reused on
 * every Home return; it is rebuilt only when the launcher reports a package change. App icons are
 * made only for the home apps that need them, so a cold start does not wait for every app icon.
 */
final class AppCatalog {

    private static final int ICON_PX = 72;
    private static final String CACHE_FILE = "apps.json";

    private final Context context;
    private final Map<String, String> iconCache = new HashMap<>();
    private final Object lock = new Object();
    private String cachedJson;
    private int version;

    AppCatalog(Context context) {
        this.context = context.getApplicationContext();
    }

    String getAppsJson() {
        synchronized (lock) {
            if (cachedJson != null) {
                return cachedJson;
            }
        }
        String saved = readCache();
        if (saved != null) {
            synchronized (lock) {
                cachedJson = saved;
                return cachedJson;
            }
        }
        String json = loadAppsJson();
        writeCache(json);
        synchronized (lock) {
            cachedJson = json;
            version++;
            return cachedJson;
        }
    }

    int getVersion() {
        synchronized (lock) {
            return version;
        }
    }

    /** Drops the cached list so the next read finds newly installed, removed or updated apps. */
    void invalidate() {
        synchronized (lock) {
            cachedJson = null;
            iconCache.clear();
            version++;
        }
        deleteCache();
    }

    /** One app icon as a data URL, made on demand and kept for this process. Blocking. */
    String getIcon(String key) {
        if (key == null || key.isEmpty()) {
            return "";
        }
        synchronized (lock) {
            String saved = iconCache.get(key);
            if (saved != null) {
                return saved;
            }
        }
        String icon = "";
        try {
            ComponentName component = ComponentName.unflattenFromString(key);
            if (component != null) {
                Drawable drawable = context.getPackageManager().getActivityIcon(component);
                icon = drawableToDataUrl(drawable);
            }
        } catch (Exception error) {
            icon = "";
        }
        synchronized (lock) {
            iconCache.put(key, icon);
        }
        return icon;
    }

    private File cacheFile() {
        return new File(context.getFilesDir(), CACHE_FILE);
    }

    private String readCache() {
        File file = cacheFile();
        if (!file.isFile()) {
            return null;
        }
        FileInputStream in = null;
        try {
            in = new FileInputStream(file);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int count;
            while ((count = in.read(buffer)) != -1) {
                out.write(buffer, 0, count);
            }
            String text = new String(out.toByteArray(), StandardCharsets.UTF_8);
            return text.startsWith("[") ? text : null;
        } catch (Exception error) {
            return null;
        } finally {
            if (in != null) {
                try {
                    in.close();
                } catch (Exception ignored) {
                    // Already closed.
                }
            }
        }
    }

    private void writeCache(String json) {
        FileOutputStream out = null;
        try {
            out = new FileOutputStream(cacheFile());
            out.write(json.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ignored) {
            // A failed cache write only means the next cold start builds the list again.
        } finally {
            if (out != null) {
                try {
                    out.close();
                } catch (Exception ignored) {
                    // Already closed.
                }
            }
        }
    }

    private void deleteCache() {
        try {
            File file = cacheFile();
            if (file.exists()) {
                file.delete();
            }
        } catch (Exception ignored) {
            // A leftover cache file is overwritten the next time the list is built.
        }
    }

    private String loadAppsJson() {
        PackageManager packageManager = context.getPackageManager();
        Intent launcher = new Intent(Intent.ACTION_MAIN);
        launcher.addCategory(Intent.CATEGORY_LAUNCHER);

        List<ResolveInfo> resolved;
        try {
            resolved = packageManager.queryIntentActivities(launcher, 0);
        } catch (Exception error) {
            resolved = Collections.emptyList();
        }

        final class Row {
            final String key;
            final String packageName;
            final String activityName;
            final String label;
            final boolean system;

            Row(String key, String packageName, String activityName, String label, boolean system) {
                this.key = key;
                this.packageName = packageName;
                this.activityName = activityName;
                this.label = label;
                this.system = system;
            }
        }

        List<Row> rows = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        String ownPackage = context.getPackageName();

        for (ResolveInfo info : resolved) {
            ActivityInfo activity = info.activityInfo;
            if (activity == null || activity.packageName == null || activity.name == null) {
                continue;
            }
            if (ownPackage.equals(activity.packageName)) {
                continue;
            }
            String key = activity.packageName + "/" + activity.name;
            if (!seen.add(key)) {
                continue;
            }

            String label = "";
            try {
                CharSequence rawLabel = info.loadLabel(packageManager);
                if (rawLabel != null) {
                    label = rawLabel.toString().trim();
                }
            } catch (Exception ignored) {
                // Fall back to the package name below.
            }
            if (label.isEmpty()) {
                label = activity.packageName;
            }

            boolean system = activity.applicationInfo != null
                    && (activity.applicationInfo.flags & ApplicationInfo.FLAG_SYSTEM) != 0;

            rows.add(new Row(key, activity.packageName, activity.name, label, system));
        }

        final Collator collator = Collator.getInstance();
        collator.setStrength(Collator.PRIMARY);
        Collections.sort(rows, new Comparator<Row>() {
            @Override
            public int compare(Row left, Row right) {
                int result = collator.compare(left.label, right.label);
                if (result != 0) {
                    return result;
                }
                return left.key.compareTo(right.key);
            }
        });

        try {
            JSONArray array = new JSONArray();
            for (Row row : rows) {
                JSONObject object = new JSONObject();
                object.put("key", row.key);
                object.put("package", row.packageName);
                object.put("activity", row.activityName);
                object.put("label", row.label);
                object.put("system", row.system);
                array.put(object);
            }
            return array.toString();
        } catch (Exception error) {
            return "[]";
        }
    }

    private static String drawableToDataUrl(Drawable drawable) {
        if (drawable == null) {
            return "";
        }
        Bitmap bitmap = Bitmap.createBitmap(ICON_PX, ICON_PX, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        drawable.setBounds(0, 0, ICON_PX, ICON_PX);
        drawable.draw(canvas);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, out);
        return "data:image/png;base64,"
                + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }
}
