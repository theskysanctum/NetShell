package com.netstar.games;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.os.ParcelFileDescriptor;

import java.io.File;
import java.io.FileNotFoundException;
import java.util.List;

/**
 * Read-only content links for ROM files in internal storage, so an emulator or Android's Open with
 * chooser receives a content URI with a temporary read grant instead of a file:// link.
 */
public final class RomFileProvider extends ContentProvider {

    public static Uri uriFor(Context context, String absolutePath) throws Exception {
        File root = Environment.getExternalStorageDirectory().getCanonicalFile();
        File file = new File(absolutePath).getCanonicalFile();
        String rootPath = root.getPath();
        String filePath = file.getPath();
        if (!filePath.startsWith(rootPath + File.separator)) {
            throw new FileNotFoundException("ROM is outside internal storage");
        }
        String relative = filePath.substring(rootPath.length() + 1);
        Uri.Builder builder = new Uri.Builder()
                .scheme("content")
                .authority(context.getPackageName() + ".roms");
        for (String segment : relative.split("/")) {
            if (!segment.isEmpty()) {
                builder.appendPath(segment);
            }
        }
        return builder.build();
    }

    private File fileFor(Uri uri) throws FileNotFoundException {
        List<String> segments = uri == null ? null : uri.getPathSegments();
        if (segments == null || segments.isEmpty()) {
            throw new FileNotFoundException("No ROM path");
        }
        try {
            File root = Environment.getExternalStorageDirectory().getCanonicalFile();
            StringBuilder relative = new StringBuilder();
            for (String segment : segments) {
                if (segment == null || segment.isEmpty() || segment.equals(".")
                        || segment.equals("..") || segment.contains("/")
                        || segment.contains("\\")) {
                    throw new FileNotFoundException("Bad ROM path");
                }
                if (relative.length() > 0) {
                    relative.append(File.separator);
                }
                relative.append(segment);
            }
            File file = new File(root, relative.toString()).getCanonicalFile();
            String rootPath = root.getPath();
            if (!file.getPath().startsWith(rootPath + File.separator)) {
                throw new FileNotFoundException("ROM is outside internal storage");
            }
            if (!file.isFile()) {
                throw new FileNotFoundException("ROM not found");
            }
            return file;
        } catch (FileNotFoundException error) {
            throw error;
        } catch (Exception error) {
            throw new FileNotFoundException("Bad ROM path");
        }
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public String getType(Uri uri) {
        return "application/octet-stream";
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(fileFor(uri), ParcelFileDescriptor.MODE_READ_ONLY);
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
