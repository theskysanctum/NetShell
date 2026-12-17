package com.netstar.launcher;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * Joins the phone server of NetStar Launcher on Windows the same way NetStar Remote does: a short
 * WebSocket visit to /ws. With a saved token it says hello; without one, or when the computer has
 * forgotten the phone, it uses the server's automatic join and gets a fresh token. No pairing code
 * is typed. The socket closes once the computer names the token; the background relay then posts
 * notifications over HTTP with that token.
 */
final class PairingClient {
    private static final int TIMEOUT_MS = 5000;
    private static final SecureRandom RANDOM = new SecureRandom();

    static final class Result {
        boolean ok;
        String token = "";
        String host = "";
        String error = "";
    }

    private PairingClient() {}

    static Result pair(String baseAddress, String token, String deviceName, boolean notificationAccess) {
        Result result = new Result();
        Socket socket = null;
        try {
            URI base = new URI(baseAddress);
            String scheme = base.getScheme() == null ? "http" : base.getScheme().toLowerCase();
            String host = base.getHost();
            if (host == null || host.isEmpty()) {
                result.error = "That address is not valid.";
                return result;
            }
            int port = base.getPort();
            if (port < 0) port = "https".equals(scheme) ? 443 : 80;

            socket = new Socket();
            socket.connect(new InetSocketAddress(host, port), TIMEOUT_MS);
            socket.setSoTimeout(TIMEOUT_MS);
            InputStream in = new BufferedInputStream(socket.getInputStream());
            OutputStream out = socket.getOutputStream();

            byte[] nonce = new byte[16];
            RANDOM.nextBytes(nonce);
            String hostHeader = host.contains(":") ? "[" + host + "]:" + port : host + ":" + port;
            String request = "GET /ws HTTP/1.1\r\n"
                    + "Host: " + hostHeader + "\r\n"
                    + "Upgrade: websocket\r\n"
                    + "Connection: Upgrade\r\n"
                    + "Sec-WebSocket-Key: " + Base64.getEncoder().encodeToString(nonce) + "\r\n"
                    + "Sec-WebSocket-Version: 13\r\n\r\n";
            out.write(request.getBytes(StandardCharsets.UTF_8));
            out.flush();

            String headers = readHeaders(in);
            if (!headers.startsWith("HTTP/1.1 101") && !headers.startsWith("HTTP/1.0 101")) {
                result.error = "That computer did not answer as NetStar Launcher.";
                return result;
            }

            boolean hasToken = token != null && !token.isEmpty();
            sendText(out, hasToken
                    ? hello(token, deviceName, notificationAccess)
                    : auto(deviceName, notificationAccess));

            // One reply settles it. An expired token is replaced by the automatic join.
            for (int tries = 0; tries < 4; tries++) {
                JSONObject reply = readReply(in);
                if (reply == null) break;
                String type = reply.optString("t");
                if ("paired".equals(type)) {
                    String fresh = reply.optString("token");
                    if (fresh.isEmpty()) break;
                    result.ok = true;
                    result.token = fresh;
                    result.host = reply.optString("host");
                    return result;
                }
                if ("welcome".equals(type)) {
                    result.ok = true;
                    result.token = token;
                    result.host = reply.optString("host");
                    return result;
                }
                if ("expired".equals(type)) {
                    sendText(out, auto(deviceName, notificationAccess));
                    continue;
                }
                if ("denied".equals(type)) {
                    result.error = reply.optString("reason", "The computer refused the phone.");
                    return result;
                }
            }
            result.error = "The computer did not answer.";
        } catch (Exception error) {
            result.error = "Could not reach that computer. Keep this phone on the same Wi-Fi as NetStar Launcher on Windows.";
        } finally {
            if (socket != null) {
                try {
                    socket.close();
                } catch (Exception ignored) {
                    // Already closed.
                }
            }
        }
        return result;
    }

    private static String auto(String deviceName, boolean notificationAccess) {
        try {
            JSONObject message = new JSONObject();
            message.put("t", "auto");
            message.put("name", deviceName);
            message.put("native", true);
            message.put("notifications", notificationAccess);
            return message.toString();
        } catch (Exception error) {
            return "{\"t\":\"auto\",\"name\":\"Android phone\",\"native\":true}";
        }
    }

    private static String hello(String token, String deviceName, boolean notificationAccess) {
        try {
            JSONObject message = new JSONObject();
            message.put("t", "hello");
            message.put("token", token);
            message.put("name", deviceName);
            message.put("native", true);
            message.put("notifications", notificationAccess);
            return message.toString();
        } catch (Exception error) {
            return "{\"t\":\"hello\",\"token\":\"" + token + "\"}";
        }
    }

    // Read the HTTP upgrade answer up to the blank line, one byte at a time so no frame bytes after it
    // are consumed from the stream.
    private static String readHeaders(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        int matched = 0;
        while (out.size() < 16384) {
            int value = in.read();
            if (value < 0) break;
            out.write(value);
            if ((matched == 0 || matched == 2) && value == '\r') matched += 1;
            else if ((matched == 1 || matched == 3) && value == '\n') matched += 1;
            else matched = value == '\r' ? 1 : 0;
            if (matched == 4) break;
        }
        return new String(out.toByteArray(), StandardCharsets.ISO_8859_1);
    }

    // Server frames are not masked and small messages arrive in one text frame. Ping and other
    // control frames are skipped until a text message or the close frame arrives.
    private static JSONObject readReply(InputStream in) throws Exception {
        for (int frames = 0; frames < 8; frames++) {
            int first = in.read();
            if (first < 0) return null;
            int second = readByte(in);
            int opcode = first & 0x0f;
            boolean masked = (second & 0x80) != 0;
            long length = second & 0x7f;
            if (length == 126) {
                length = ((long) readByte(in) << 8) | readByte(in);
            } else if (length == 127) {
                length = 0;
                for (int index = 0; index < 8; index++) length = (length << 8) | readByte(in);
            }
            if (length < 0 || length > 1024 * 1024) return null;
            byte[] mask = new byte[4];
            if (masked) readFully(in, mask, 4);
            byte[] payload = new byte[(int) length];
            readFully(in, payload, payload.length);
            if (masked) {
                for (int index = 0; index < payload.length; index++) {
                    payload[index] ^= mask[index % 4];
                }
            }
            if (opcode == 0x8) return null;
            if (opcode != 0x1) continue;
            try {
                return new JSONObject(new String(payload, StandardCharsets.UTF_8));
            } catch (Exception notJson) {
                continue;
            }
        }
        return null;
    }

    private static void sendText(OutputStream out, String text) throws Exception {
        byte[] payload = text.getBytes(StandardCharsets.UTF_8);
        ByteArrayOutputStream frame = new ByteArrayOutputStream();
        frame.write(0x81);
        if (payload.length <= 125) {
            frame.write(0x80 | payload.length);
        } else if (payload.length <= 65535) {
            frame.write(0x80 | 126);
            frame.write((payload.length >>> 8) & 0xff);
            frame.write(payload.length & 0xff);
        } else {
            frame.write(0x80 | 127);
            long length = payload.length;
            for (int shift = 56; shift >= 0; shift -= 8) frame.write((int) ((length >>> shift) & 0xff));
        }
        byte[] mask = new byte[4];
        RANDOM.nextBytes(mask);
        frame.write(mask, 0, 4);
        for (int index = 0; index < payload.length; index++) {
            frame.write(payload[index] ^ mask[index % 4]);
        }
        out.write(frame.toByteArray());
        out.flush();
    }

    private static int readByte(InputStream in) throws Exception {
        int value = in.read();
        if (value < 0) throw new java.io.EOFException();
        return value;
    }

    private static void readFully(InputStream in, byte[] buffer, int length) throws Exception {
        int offset = 0;
        while (offset < length) {
            int count = in.read(buffer, offset, length - offset);
            if (count < 0) throw new java.io.EOFException();
            offset += count;
        }
    }
}
