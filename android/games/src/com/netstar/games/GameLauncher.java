package com.netstar.games;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicReference;

/** Detects installed emulators, stores the per-platform choice, and launches games. */
final class GameLauncher {

    static final class Emulator {
        final String packageName;
        final String label;
        final boolean retroarch;

        Emulator(String packageName, String label, boolean retroarch) {
            this.packageName = packageName;
            this.label = label;
            this.retroarch = retroarch;
        }
    }

    private static final Emulator[] KNOWN_EMULATORS = new Emulator[]{
            new Emulator("com.retroarch", "RetroArch", true),
            new Emulator("com.retroarch.aarch64", "RetroArch (AArch64)", true),
            new Emulator("com.retroarch.ra32", "RetroArch (32-bit)", true),
            new Emulator("org.ppsspp.ppsspp", "PPSSPP", false),
            new Emulator("org.ppsspp.ppssppgold", "PPSSPP Gold", false),
            new Emulator("org.ppsspp.ppsspplegacy", "PPSSPP Legacy", false),
            new Emulator("org.dolphinemu.dolphinemu", "Dolphin", false),
            new Emulator("com.github.stenzek.duckstation", "DuckStation", false)
    };

    private static final String RETROARCH_ACTIVITY =
            "com.retroarch.browser.retroactivity.RetroActivityFuture";

    private GameLauncher() {}

    static List<Emulator> installedEmulators(Context context) {
        List<Emulator> result = new ArrayList<>();
        PackageManager pm = context.getPackageManager();
        for (Emulator emulator : KNOWN_EMULATORS) {
            try {
                pm.getPackageInfo(emulator.packageName, 0);
                result.add(emulator);
            } catch (Exception ignored) {
                // Not installed.
            }
        }
        return result;
    }

    static String settingsJson(Context context, GameCatalog catalog) {
        JSONObject root = new JSONObject();
        try {
            SharedPreferences prefs = context.getSharedPreferences(GameCatalog.PREFS,
                    Context.MODE_PRIVATE);
            JSONArray platforms = new JSONArray();
            JSONArray foundPlatforms = new JSONArray(catalog.getPlatformsJson());
            for (int i = 0; i < foundPlatforms.length(); i++) {
                JSONObject item = foundPlatforms.optJSONObject(i);
                if (item == null || item.optBoolean("isAndroid", false)
                        || item.optInt("count", 0) <= 0) {
                    continue;
                }
                String slug = item.optString("id", "");
                if (slug.isEmpty()) {
                    continue;
                }
                JSONObject platform = new JSONObject();
                platform.put("id", slug);
                platform.put("name", item.optString("name", slug));
                platform.put("selected", prefs.getString("emulator_" + slug, ""));
                platforms.put(platform);
            }
            JSONArray emulators = new JSONArray();
            for (Emulator emulator : installedEmulators(context)) {
                JSONObject item = new JSONObject();
                item.put("id", emulator.packageName);
                item.put("label", emulator.label);
                emulators.put(item);
            }
            root.put("platforms", platforms);
            root.put("emulators", emulators);
        } catch (Exception ignored) {
            // Return what was built so far.
        }
        return root.toString();
    }

    static void setPlatformEmulator(Context context, String slug, String packageName) {
        if (slug == null || slug.trim().isEmpty()) {
            return;
        }
        SharedPreferences prefs = context.getSharedPreferences(GameCatalog.PREFS,
                Context.MODE_PRIVATE);
        String value = packageName == null ? "" : packageName.trim();
        if (value.isEmpty()) {
            prefs.edit().remove("emulator_" + slug.trim()).apply();
        } else {
            prefs.edit().putString("emulator_" + slug.trim(), value).apply();
        }
    }

    private static String errorText(Throwable error) {
        if (error == null) {
            return "";
        }
        String message = error.getMessage();
        return message == null ? error.getClass().getSimpleName() : message;
    }

    private static String startOnMain(final Activity activity, final Intent intent) {
        final AtomicReference<String> error = new AtomicReference<>();
        Runnable action = new Runnable() {
            @Override
            public void run() {
                try {
                    activity.startActivity(intent);
                } catch (Exception exception) {
                    error.set(errorText(exception));
                }
            }
        };
        if (Looper.myLooper() == Looper.getMainLooper()) {
            action.run();
            return error.get();
        }
        Handler handler = new Handler(Looper.getMainLooper());
        final CountDownLatch latch = new CountDownLatch(1);
        handler.post(new Runnable() {
            @Override
            public void run() {
                try {
                    action.run();
                } finally {
                    latch.countDown();
                }
            }
        });
        try {
            latch.await();
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return "Interrupted";
        }
        return error.get();
    }

    private static JSONObject result(boolean ok, String error, boolean canOpenWith,
                                     boolean missingEmulator) {
        JSONObject object = new JSONObject();
        try {
            object.put("ok", ok);
            if (error != null && !error.isEmpty()) {
                object.put("error", error);
            }
            object.put("canOpenWith", canOpenWith);
            object.put("missingEmulator", missingEmulator);
        } catch (Exception ignored) {
            // Not reachable for these value types.
        }
        return object;
    }

    static JSONObject launch(Activity activity, GameCatalog catalog, String gameId,
                             boolean openWith) {
        GameCatalog.Game game = catalog.getGame(gameId);
        if (game == null) {
            return result(false, "That game is no longer in the list.", false, false);
        }
        if ("android".equals(game.kind)) {
            Intent intent;
            ComponentName component = ComponentName.unflattenFromString(
                    game.key == null ? "" : game.key);
            if (component != null) {
                intent = new Intent(Intent.ACTION_MAIN);
                intent.addCategory(Intent.CATEGORY_LAUNCHER);
                intent.setComponent(component);
            } else {
                intent = activity.getPackageManager().getLaunchIntentForPackage(game.packageName);
            }
            if (intent == null) {
                return result(false, "This game app is no longer installed.", false, false);
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
            String error = startOnMain(activity, intent);
            if (error != null) {
                return result(false, "Could not open " + game.title + ".", false, false);
            }
            return result(true, null, false, false);
        }

        Uri uri;
        try {
            if (game.path != null && !game.path.isEmpty()) {
                uri = RomFileProvider.uriFor(activity, game.path);
            } else if (game.uriString != null && !game.uriString.isEmpty()) {
                uri = Uri.parse(game.uriString);
            } else {
                return result(false, "This ROM file link is missing. Refresh the folder.", false,
                        false);
            }
        } catch (Exception error) {
            return result(false, "This ROM file link is missing. Refresh the folder.", false,
                    false);
        }

        String mime = activity.getContentResolver().getType(uri);
        if (mime == null || mime.isEmpty()) {
            mime = "application/octet-stream";
        }

        if (openWith) {
            return openWithChooser(activity, uri, mime);
        }

        SharedPreferences prefs = activity.getSharedPreferences(GameCatalog.PREFS,
                Context.MODE_PRIVATE);
        String chosen = prefs.getString("emulator_" + game.platformSlug, "").trim();
        if (chosen.isEmpty()) {
            return openWithChooser(activity, uri, mime);
        }

        boolean installed = false;
        try {
            activity.getPackageManager().getPackageInfo(chosen, 0);
            installed = true;
        } catch (Exception ignored) {
            installed = false;
        }
        if (!installed) {
            return result(false, "The chosen emulator is not installed.", true, true);
        }

        if (chosen.startsWith("com.retroarch")) {
            Intent intent = new Intent(Intent.ACTION_MAIN);
            intent.setComponent(new ComponentName(chosen, RETROARCH_ACTIVITY));
            intent.putExtra("ROM", game.path != null && !game.path.isEmpty()
                    ? game.path : uri.toString());
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            String error = startOnMain(activity, intent);
            if (error != null) {
                return result(false, "RetroArch could not open this game. Pick another emulator "
                        + "or use Open with.", true, false);
            }
            return result(true, null, false, false);
        }

        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, mime);
        intent.setPackage(chosen);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        String error = startOnMain(activity, intent);
        if (error != null) {
            return result(false, "The chosen emulator could not open this game. Pick another "
                    + "emulator or use Open with.", true, false);
        }
        return result(true, null, false, false);
    }

    private static JSONObject openWithChooser(Activity activity, Uri uri, String mime) {
        Intent view = new Intent(Intent.ACTION_VIEW);
        view.setDataAndType(uri, mime);
        view.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        Intent chooser = Intent.createChooser(view, "Open with");
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        String error = startOnMain(activity, chooser);
        if (error != null) {
            return result(false, "No app could open this ROM. Pick an emulator in Settings.", false,
                    false);
        }
        return result(true, null, false, false);
    }
}
