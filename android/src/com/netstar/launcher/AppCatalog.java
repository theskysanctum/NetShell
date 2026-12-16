package com.netstar.launcher;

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
 * Keeps the phone's launchable apps and their icons in memory. The JSON is built once and reused
 * on every Home return; it is rebuilt only when the launcher reports a package change.
 */
final class AppCatalog {

    private static final int ICON_PX = 72;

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
        String json = loadAppsJson();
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
            version++;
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
            final String icon;
            final boolean system;

            Row(String key, String packageName, String activityName, String label,
                String icon, boolean system) {
                this.key = key;
                this.packageName = packageName;
                this.activityName = activityName;
                this.label = label;
                this.icon = icon;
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

            String icon = iconCache.get(key);
            if (icon == null) {
                try {
                    icon = drawableToDataUrl(info.loadIcon(packageManager));
                } catch (Exception error) {
                    icon = "";
                }
                iconCache.put(key, icon);
            }

            boolean system = activity.applicationInfo != null
                    && (activity.applicationInfo.flags & ApplicationInfo.FLAG_SYSTEM) != 0;

            rows.add(new Row(key, activity.packageName, activity.name, label, icon, system));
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
                object.put("icon", row.icon);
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
