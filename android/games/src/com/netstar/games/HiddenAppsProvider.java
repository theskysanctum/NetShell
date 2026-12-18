package com.netstar.games;

import android.content.ComponentName;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;

import com.netstar.extension.ExtensionContract;

import java.util.ArrayList;

/**
 * Reports the Android game apps added inside NetStar Games. NetStar Launcher calls this provider
 * and removes those apps from its home list and Add apps picker.
 */
public final class HiddenAppsProvider extends ContentProvider {

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public Bundle call(String method, String arg, Bundle extras) {
        if (!ExtensionContract.METHOD_LIST_HIDDEN_APPS.equals(method)) {
            return null;
        }
        ArrayList<String> keys = new ArrayList<>();
        Context context = getContext();
        if (context != null) {
            SharedPreferences prefs = context.getSharedPreferences(GameCatalog.PREFS,
                    Context.MODE_PRIVATE);
            String raw = prefs.getString(GameCatalog.KEY_GAME_APPS, "");
            if (raw != null) {
                for (String line : raw.split("\n")) {
                    String key = line.trim();
                    if (!key.isEmpty() && !keys.contains(key)
                            && ComponentName.unflattenFromString(key) != null) {
                        keys.add(key);
                    }
                }
            }
        }
        Bundle result = new Bundle();
        result.putStringArrayList(ExtensionContract.RESULT_HIDDEN_APPS, keys);
        return result;
    }

    @Override
    public String getType(Uri uri) {
        return null;
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs,
                        String sortOrder) {
        return null;
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        return null;
    }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) {
        return 0;
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        return 0;
    }
}
