package com.netstar.games;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Optional IGDB box art lookup. With no keys every method is a quiet no-op. With keys, one worker
 * looks up games missing covers one at a time, caches cover bytes and small metadata in filesDir,
 * and tells GameCatalog when a row gains its art.
 */
final class GameMetadata {

    static final String KEY_CLIENT_ID = "igdb_client_id";
    static final String KEY_CLIENT_SECRET = "igdb_client_secret";
    private static final String META_FILE = "igdb_cache.json";
    private static final String COVERS_DIR = "covers";
    private static final String DEFAULT_API_BASE = "https://api.igdb.com/v4";
    private static final String DEFAULT_TOKEN_URL = "https://id.twitch.tv/oauth2/token";
    private static final String DEFAULT_IMAGE_BASE = "https://images.igdb.com/igdb/image/upload";

    private static final Map<String, String> PLATFORM_NAMES = new HashMap<>();

    static {
        PLATFORM_NAMES.put("android", "Android");
        PLATFORM_NAMES.put("nes", "Nintendo Entertainment System");
        PLATFORM_NAMES.put("snes", "Super Nintendo Entertainment System");
        PLATFORM_NAMES.put("gb", "Game Boy");
        PLATFORM_NAMES.put("gbc", "Game Boy Color");
        PLATFORM_NAMES.put("gba", "Game Boy Advance");
        PLATFORM_NAMES.put("megadrive", "Sega Mega Drive/Genesis");
        PLATFORM_NAMES.put("n64", "Nintendo 64");
        PLATFORM_NAMES.put("nds", "Nintendo DS");
        PLATFORM_NAMES.put("psx", "PlayStation");
        PLATFORM_NAMES.put("psp", "PlayStation Portable");
        PLATFORM_NAMES.put("ps2", "PlayStation 2");
        PLATFORM_NAMES.put("gamecube", "Nintendo GameCube");
        PLATFORM_NAMES.put("wii", "Wii");
        PLATFORM_NAMES.put("mame", "Arcade");
        PLATFORM_NAMES.put("saturn", "Sega Saturn");
        PLATFORM_NAMES.put("dreamcast", "Dreamcast");
        PLATFORM_NAMES.put("virtualboy", "Virtual Boy");
        PLATFORM_NAMES.put("atari2600", "Atari 2600");
        PLATFORM_NAMES.put("atari7800", "Atari 7800");
        PLATFORM_NAMES.put("pcengine", "TurboGrafx-16");
        PLATFORM_NAMES.put("ngp", "Neo Geo Pocket");
        PLATFORM_NAMES.put("ngpc", "Neo Geo Pocket Color");
        PLATFORM_NAMES.put("switch", "Nintendo Switch");
        PLATFORM_NAMES.put("sega32x", "Sega 32X");
        PLATFORM_NAMES.put("segacd", "Sega CD");
    }

    private static final class AuthException extends Exception {
        AuthException(String message) {
            super(message);
        }
    }

    private static final class HttpStatusException extends Exception {
        final int status;

        HttpStatusException(int status, String message) {
            super(message);
            this.status = status;
        }
    }

    private final Context context;
    private final SharedPreferences prefs;
    private final Object lock = new Object();
    private final Map<String, String> dataUrlCache = new HashMap<>();
    private final Map<String, Integer> platformIds = new HashMap<>();

    private JSONObject metadataCache;
    private String token = "";
    private long tokenExpiry = 0L;
    private volatile boolean running = false;
    private volatile String error = "";

    GameMetadata(Context context) {
        this.context = context.getApplicationContext();
        this.prefs = this.context.getSharedPreferences(GameCatalog.PREFS, Context.MODE_PRIVATE);
    }

    String clientId() {
        return prefs.getString(KEY_CLIENT_ID, "").trim();
    }

    String clientSecret() {
        return prefs.getString(KEY_CLIENT_SECRET, "").trim();
    }

    boolean hasKeys() {
        return !clientId().isEmpty() && !clientSecret().isEmpty();
    }

    void setKeys(String clientId, String clientSecret) {
        prefs.edit()
                .putString(KEY_CLIENT_ID, clientId == null ? "" : clientId.trim())
                .putString(KEY_CLIENT_SECRET, clientSecret == null ? "" : clientSecret.trim())
                .apply();
        synchronized (lock) {
            token = "";
            tokenExpiry = 0L;
            platformIds.clear();
            error = "";
        }
    }

    String statusJson(GameCatalog catalog) {
        JSONObject object = new JSONObject();
        try {
            object.put("hasKeys", hasKeys());
            object.put("running", running);
            object.put("error", error == null ? "" : error);
            object.put("missing", catalog == null ? 0 : catalog.countMissingArt());
        } catch (Exception ignored) {
            // Not reachable for these value types.
        }
        return object.toString();
    }

    void clearError() {
        error = "";
    }

    /** Starts the single background worker when keys exist and it is not already running. */
    void startLookup(final GameCatalog catalog) {
        if (!hasKeys() || running) {
            return;
        }
        running = true;
        error = "";
        Thread thread = new Thread(new Runnable() {
            @Override
            public void run() {
                runLookup(catalog);
            }
        }, "NetStarArtLookup");
        thread.setDaemon(true);
        thread.start();
    }

    private void runLookup(GameCatalog catalog) {
        try {
            ensureToken();
            List<GameCatalog.Game> missing = catalog.gamesMissingArt();
            for (GameCatalog.Game game : missing) {
                String art;
                try {
                    art = lookupOne(game.platformSlug, game.lookupTitle);
                } catch (AuthException auth) {
                    error = auth.getMessage();
                    break;
                } catch (Exception network) {
                    error = network.getMessage() == null
                            ? "Could not reach IGDB. Check your connection."
                            : network.getMessage();
                    break;
                }
                if (art != null && !art.isEmpty()) {
                    catalog.setArt(game.id, art);
                }
                try {
                    Thread.sleep(300);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    break;
                }
            }
        } catch (AuthException auth) {
            error = auth.getMessage();
        } catch (Exception other) {
            error = other.getMessage() == null
                    ? "Could not reach IGDB. Check your connection." : other.getMessage();
        } finally {
            running = false;
        }
    }

    private String apiBase() {
        String saved = prefs.getString("igdb_base_url", "");
        if (saved != null && !saved.trim().isEmpty()) {
            return saved.trim().replaceAll("/+$", "");
        }
        return DEFAULT_API_BASE;
    }

    private String tokenUrl() {
        String saved = prefs.getString("igdb_token_url", "");
        if (saved != null && !saved.trim().isEmpty()) {
            return saved.trim();
        }
        return DEFAULT_TOKEN_URL;
    }

    private String imageBase() {
        String saved = prefs.getString("igdb_image_base", "");
        if (saved != null && !saved.trim().isEmpty()) {
            return saved.trim().replaceAll("/+$", "");
        }
        return DEFAULT_IMAGE_BASE;
    }

    private void ensureToken() throws Exception {
        synchronized (lock) {
            if (!token.isEmpty() && System.currentTimeMillis() < tokenExpiry) {
                return;
            }
        }
        String body = "client_id=" + URLEncoder.encode(clientId(), "UTF-8")
                + "&client_secret=" + URLEncoder.encode(clientSecret(), "UTF-8")
                + "&grant_type=client_credentials";
        String response;
        try {
            response = httpPost(tokenUrl(), body, null, "application/x-www-form-urlencoded", false);
        } catch (HttpStatusException status) {
            if (status.status == 400 || status.status == 401 || status.status == 403) {
                throw new AuthException("Could not sign in to IGDB. Check the Client ID and Secret.");
            }
            throw new Exception("Could not reach IGDB. Check your connection.");
        }
        try {
            JSONObject json = new JSONObject(response);
            String access = json.optString("access_token", "");
            if (access.isEmpty()) {
                throw new AuthException("Could not sign in to IGDB. Check the Client ID and Secret.");
            }
            long expires = json.optLong("expires_in", 3600L);
            synchronized (lock) {
                token = access;
                tokenExpiry = System.currentTimeMillis() + Math.max(60L, expires - 60L) * 1000L;
            }
        } catch (AuthException auth) {
            throw auth;
        } catch (Exception error) {
            throw new Exception("Could not reach IGDB. Check your connection.");
        }
    }

    private String igdbPost(String endpoint, String body) throws Exception {
        String currentToken;
        synchronized (lock) {
            currentToken = token;
        }
        try {
            return httpPost(apiBase() + "/" + endpoint, body,
                    new String[]{"Client-ID", clientId(), "Authorization", "Bearer " + currentToken},
                    "text/plain", true);
        } catch (HttpStatusException status) {
            if (status.status == 401 || status.status == 403) {
                synchronized (lock) {
                    token = "";
                    tokenExpiry = 0L;
                }
                ensureToken();
                synchronized (lock) {
                    currentToken = token;
                }
                try {
                    return httpPost(apiBase() + "/" + endpoint, body,
                            new String[]{"Client-ID", clientId(), "Authorization",
                                    "Bearer " + currentToken},
                            "text/plain", true);
                } catch (HttpStatusException retry) {
                    if (retry.status == 401 || retry.status == 403) {
                        throw new AuthException(
                                "IGDB rejected the keys. Check the Client ID and Secret.");
                    }
                    if (retry.status == 429) {
                        throw new Exception("IGDB rate limit. Try again later.");
                    }
                    throw new Exception("IGDB returned HTTP " + retry.status + ".");
                }
            }
            if (status.status == 429) {
                throw new Exception("IGDB rate limit. Try again later.");
            }
            throw new Exception("IGDB returned HTTP " + status.status + ".");
        }
    }

    private static String httpPost(String urlText, String body, String[] headers, String contentType,
                                   boolean addAuth) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(urlText).openConnection();
        connection.setRequestMethod("POST");
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(20000);
        connection.setDoOutput(true);
        connection.setRequestProperty("Content-Type", contentType);
        connection.setRequestProperty("User-Agent", "NetStar-Games");
        if (headers != null) {
            for (int i = 0; i + 1 < headers.length; i += 2) {
                connection.setRequestProperty(headers[i], headers[i + 1]);
            }
        }
        OutputStream out = connection.getOutputStream();
        try {
            out.write(body.getBytes(StandardCharsets.UTF_8));
        } finally {
            try {
                out.close();
            } catch (Exception ignored) {
                // Already closed.
            }
        }
        int code = connection.getResponseCode();
        InputStream stream = code >= 400 ? connection.getErrorStream() : connection.getInputStream();
        String text = stream == null ? "" : readText(stream);
        connection.disconnect();
        if (code != 200) {
            throw new HttpStatusException(code, "HTTP " + code);
        }
        return text;
    }

    private static String readText(InputStream input) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int count;
        while ((count = input.read(buffer)) != -1) {
            out.write(buffer, 0, count);
        }
        input.close();
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }

    private String normalized(String value) {
        return value == null ? "" : value.toLowerCase(Locale.US).replaceAll("[^a-z0-9]", "");
    }

    private int resolvePlatformId(String igdbName) throws Exception {
        if (igdbName == null || igdbName.isEmpty()) {
            return -1;
        }
        synchronized (lock) {
            Integer saved = platformIds.get(igdbName);
            if (saved != null) {
                return saved;
            }
        }
        String response = igdbPost("platforms",
                "fields id,name,alternative_name; limit 500;");
        JSONArray array = new JSONArray(response);
        String target = normalized(igdbName);
        int exact = -1;
        int partial = -1;
        for (int i = 0; i < array.length(); i++) {
            JSONObject item = array.optJSONObject(i);
            if (item == null) {
                continue;
            }
            int id = item.optInt("id", -1);
            if (id < 0) {
                continue;
            }
            String name = normalized(item.optString("name", ""));
            String alt = normalized(item.optString("alternative_name", ""));
            if (name.equals(target) || alt.equals(target)) {
                exact = id;
                break;
            }
            if (partial < 0 && !target.isEmpty()
                    && (name.contains(target) || target.contains(name))
                    && !name.isEmpty()) {
                partial = id;
            }
        }
        int result = exact >= 0 ? exact : partial;
        synchronized (lock) {
            platformIds.put(igdbName, result);
        }
        return result;
    }

    private String lookupOne(String platformSlug, String lookupTitle) throws Exception {
        String igdbName = PLATFORM_NAMES.get(platformSlug == null
                ? "" : platformSlug.toLowerCase(Locale.US));
        if (igdbName == null || lookupTitle == null || lookupTitle.trim().isEmpty()) {
            return "";
        }
        int platformId = resolvePlatformId(igdbName);
        if (platformId < 0) {
            return "";
        }
        String query = "search \"" + lookupTitle.replace("\\", "\\\\").replace("\"", "\\\"")
                + "\"; fields name,first_release_date,total_rating,aggregated_rating,"
                + "cover.image_id,genres.name; where platforms = (" + platformId
                + ") & cover != null; limit 10;";
        JSONArray games = new JSONArray(igdbPost("games", query));
        JSONObject best = null;
        double bestScore = -1;
        for (int i = 0; i < games.length(); i++) {
            JSONObject candidate = games.optJSONObject(i);
            if (candidate == null) {
                continue;
            }
            JSONObject cover = candidate.optJSONObject("cover");
            if (cover == null || cover.optString("image_id", "").isEmpty()) {
                continue;
            }
            double score = candidate.optDouble("total_rating", Double.NaN);
            if (Double.isNaN(score)) {
                score = candidate.optDouble("aggregated_rating", 0);
            }
            if (Double.isNaN(score)) {
                score = 0;
            }
            if (best == null || score > bestScore) {
                best = candidate;
                bestScore = score;
            }
        }
        if (best == null) {
            return "";
        }
        String coverId = best.optJSONObject("cover").optString("image_id", "");
        if (coverId.isEmpty()) {
            return "";
        }
        byte[] coverBytes = httpGetBytes(imageBase() + "/t_cover_big/" + coverId + ".jpg");
        if (coverBytes == null || coverBytes.length == 0) {
            return "";
        }
        String cacheKey = cacheKey(platformSlug, lookupTitle);
        File covers = new File(context.getFilesDir(), COVERS_DIR);
        if (!covers.isDirectory()) {
            covers.mkdirs();
        }
        String coverFile = cacheKey + ".jpg";
        FileOutputStream out = new FileOutputStream(new File(covers, coverFile));
        try {
            out.write(coverBytes);
        } finally {
            try {
                out.close();
            } catch (Exception ignored) {
                // Already closed.
            }
        }

        JSONArray genres = new JSONArray();
        JSONArray genreList = best.optJSONArray("genres");
        for (int i = 0; genreList != null && i < genreList.length(); i++) {
            JSONObject genre = genreList.optJSONObject(i);
            if (genre != null && !genre.optString("name", "").isEmpty()) {
                genres.put(genre.optString("name"));
            }
        }
        long release = best.optLong("first_release_date", 0L);
        int year = 0;
        if (release > 0) {
            java.util.Calendar calendar = java.util.Calendar.getInstance(
                    java.util.TimeZone.getTimeZone("UTC"));
            calendar.setTimeInMillis(release * 1000L);
            year = calendar.get(java.util.Calendar.YEAR);
        }
        JSONObject entry = new JSONObject();
        entry.put("name", best.optString("name", ""));
        entry.put("year", year);
        entry.put("genres", genres);
        entry.put("coverId", coverId);
        entry.put("coverFile", coverFile);
        synchronized (lock) {
            JSONObject cache = loadMetadata();
            cache.put(cacheKey, entry);
            saveMetadata(cache);
            String dataUrl = "data:image/jpeg;base64,"
                    + Base64.encodeToString(coverBytes, Base64.NO_WRAP);
            dataUrlCache.put(cacheKey, dataUrl);
            return dataUrl;
        }
    }

    private static byte[] httpGetBytes(String urlText) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(urlText).openConnection();
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(30000);
        connection.setRequestProperty("User-Agent", "NetStar-Games");
        int code = connection.getResponseCode();
        if (code != 200) {
            connection.disconnect();
            throw new Exception("Cover download failed (HTTP " + code + ").");
        }
        InputStream input = connection.getInputStream();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int count;
        try {
            while ((count = input.read(buffer)) != -1) {
                out.write(buffer, 0, count);
            }
        } finally {
            try {
                input.close();
            } catch (Exception ignored) {
                // Already closed.
            }
            connection.disconnect();
        }
        return out.toByteArray();
    }

    private static String cacheKey(String platformSlug, String lookupTitle) {
        String raw = (platformSlug == null ? "" : platformSlug.toLowerCase(Locale.US)) + "|"
                + (lookupTitle == null ? "" : lookupTitle.toLowerCase(Locale.US));
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(raw.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(hash.length * 2);
            for (byte value : hash) {
                hex.append(String.format(Locale.US, "%02x", value & 0xff));
            }
            return hex.toString();
        } catch (Exception error) {
            return Integer.toHexString(raw.hashCode());
        }
    }

    private JSONObject loadMetadata() {
        if (metadataCache != null) {
            return metadataCache;
        }
        File file = new File(context.getFilesDir(), META_FILE);
        if (file.isFile()) {
            InputStream in = null;
            try {
                in = new FileInputStream(file);
                metadataCache = new JSONObject(readText(in));
                return metadataCache;
            } catch (Exception ignored) {
                // Start with an empty cache below.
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
        metadataCache = new JSONObject();
        return metadataCache;
    }

    private void saveMetadata(JSONObject cache) {
        FileOutputStream out = null;
        try {
            out = new FileOutputStream(new File(context.getFilesDir(), META_FILE));
            out.write(cache.toString().getBytes(StandardCharsets.UTF_8));
        } catch (Exception ignored) {
            // A failed cache write only means the cover is looked up again later.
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

    /** Returns the cached cover data URL for a game, or an empty string. */
    String cachedArt(String platformSlug, String lookupTitle) {
        String key = cacheKey(platformSlug, lookupTitle);
        synchronized (lock) {
            String saved = dataUrlCache.get(key);
            if (saved != null) {
                return saved;
            }
            JSONObject cache = loadMetadata();
            JSONObject entry = cache.optJSONObject(key);
            if (entry == null) {
                return "";
            }
            String coverFile = entry.optString("coverFile", "");
            if (coverFile.isEmpty() || coverFile.contains("/") || coverFile.contains("\\")) {
                return "";
            }
            File file = new File(new File(context.getFilesDir(), COVERS_DIR), coverFile);
            if (!file.isFile()) {
                return "";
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
                String dataUrl = "data:image/jpeg;base64,"
                        + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
                dataUrlCache.put(key, dataUrl);
                return dataUrl;
            } catch (Exception error) {
                return "";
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
    }
}
