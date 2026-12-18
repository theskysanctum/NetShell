package com.netstar.launcher;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;

import com.netstar.extension.ExtensionContract;

/**
 * Read-only settings provider for NetStar extension apps.
 *
 * <p>Protected by the normal {@code READ_PALETTE} permission so every NetStar app can read the
 * theme colour selected in NetStar Launcher Settings, whatever key signs that app.
 */
public final class HomeSettingsProvider extends ContentProvider {

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public Bundle call(String method, String arg, Bundle extras) {
        Context context = getContext();
        if (context == null || !ExtensionContract.METHOD_GET_PALETTE.equals(method)) {
            return null;
        }
        if (context.checkCallingPermission(ExtensionContract.PERMISSION_READ_PALETTE)
                != PackageManager.PERMISSION_GRANTED) {
            throw new SecurityException(
                    "Missing " + ExtensionContract.PERMISSION_READ_PALETTE);
        }
        SharedPreferences prefs = context.getSharedPreferences(
                MainActivity.PREFS, Context.MODE_PRIVATE);
        Bundle result = new Bundle();
        result.putString(ExtensionContract.RESULT_PALETTE,
                prefs.getString(MainActivity.KEY_PALETTE, ""));
        return result;
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection,
                        String[] selectionArgs, String sortOrder) {
        return null;
    }

    @Override
    public String getType(Uri uri) {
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
