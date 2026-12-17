package com.netstar.launcher;

import android.app.Notification;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Forwards this phone's notifications to the paired computer on its own, one small HTTP request each,
 * so they still arrive while the launcher is in the background or closed. Android binds this service
 * whenever a notification is posted, but only after the user grants notification access in Settings.
 * It is the same relay NetStar Remote uses, posting to the same /notify endpoint with the token the
 * automatic pairing gave this phone.
 */
public class NotificationRelay extends NotificationListenerService {
    // One request at a time, off the main thread: a burst of notifications keeps its order.
    private static final ExecutorService SENDER = Executors.newSingleThreadExecutor();

    @Override
    public void onNotificationPosted(StatusBarNotification posted) {
        if (posted == null) return;

        String pkg = posted.getPackageName();
        // The launcher's own notifications and anything still on screen (music, calls) would loop or chatter.
        if (pkg == null || pkg.equals(getPackageName()) || posted.isOngoing()) return;

        Notification notification = posted.getNotification();
        if (notification == null || (notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;

        Bundle extras = notification.extras;
        if (extras == null) return;

        String title = clip(text(extras.getCharSequence(Notification.EXTRA_TITLE)), 80);
        String body = clip(text(extras.getCharSequence(Notification.EXTRA_BIG_TEXT)), 200);
        if (body.isEmpty()) body = clip(text(extras.getCharSequence(Notification.EXTRA_TEXT)), 200);
        if (title.isEmpty() && body.isEmpty()) return;

        send(label(pkg), title, body);
    }

    private void send(String app, String title, String text) {
        final String target = RemoteLink.notifyTarget(this);
        final String token = RemoteLink.relayToken(this);
        if (target.isEmpty() || token.isEmpty()) return;

        String line = app.isEmpty() ? title : app + ": " + (title.isEmpty() ? "Notification" : title);
        final String payload;
        try {
            JSONObject message = new JSONObject();
            message.put("token", token);
            message.put("title", clip(line, 64));
            message.put("text", text);
            payload = message.toString();
        } catch (Exception error) {
            return;
        }

        SENDER.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    RemoteLink.post(target, payload);
                } catch (Exception error) {
                    // The computer being away is normal: the notification is simply not relayed.
                }
            }
        });
    }

    private static String text(CharSequence value) {
        return value == null ? "" : value.toString().trim();
    }

    private static String clip(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max - 1) + "…";
    }

    private String label(String pkg) {
        try {
            PackageManager manager = getPackageManager();
            ApplicationInfo info = manager.getApplicationInfo(pkg, 0);
            return manager.getApplicationLabel(info).toString();
        } catch (Exception error) {
            return pkg;
        }
    }
}
