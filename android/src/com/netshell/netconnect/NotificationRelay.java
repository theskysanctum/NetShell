package com.netshell.netconnect;

// Forwards this phone's notifications into the page, which sends them over the pairing it already
// has, so the shell can raise them as its own toast. Android only calls this while the user has
// granted notification access in Settings; nothing is read otherwise.

import android.app.Notification;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.webkit.WebView;

public class NotificationRelay extends NotificationListenerService {
  private static volatile WebView web;

  static void attach(WebView view) {
    web = view;
  }

  static void detach(WebView view) {
    if (web == view) web = null;
  }

  @Override
  public void onNotificationPosted(StatusBarNotification posted) {
    final WebView view = web;
    if (view == null || posted == null) return;

    String pkg = posted.getPackageName();
    // NetConnect's own toasts and anything still on screen (music, calls) would loop or chatter.
    if (pkg == null || pkg.equals(getPackageName()) || posted.isOngoing()) return;

    Notification notification = posted.getNotification();
    if (notification == null || (notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;

    Bundle extras = notification.extras;
    if (extras == null) return;

    String title = clip(text(extras.getCharSequence(Notification.EXTRA_TITLE)), 80);
    String body = clip(text(extras.getCharSequence(Notification.EXTRA_BIG_TEXT)), 200);
    if (body.isEmpty()) body = clip(text(extras.getCharSequence(Notification.EXTRA_TEXT)), 200);
    if (title.isEmpty() && body.isEmpty()) return;

    String script =
        "window.netconnectNotification&&window.netconnectNotification({app:"
            + quote(label(pkg))
            + ",title:"
            + quote(title)
            + ",text:"
            + quote(body)
            + "})";
    view.post(
        new Runnable() {
          @Override
          public void run() {
            view.evaluateJavascript(script, null);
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

  // A JSON string literal, so a notification full of quotes and newlines cannot break the call.
  private static String quote(String value) {
    StringBuilder out = new StringBuilder("\"");
    for (int index = 0; index < value.length(); index += 1) {
      char letter = value.charAt(index);
      if (letter == '"') out.append("\\\"");
      else if (letter == '\\') out.append("\\\\");
      else if (letter == '\n') out.append("\\n");
      else if (letter == '\r') out.append("\\r");
      else if (letter == '\t') out.append("\\t");
      else if (letter < 0x20) out.append(String.format("\\u%04x", (int) letter));
      else out.append(letter);
    }
    return out.append('"').toString();
  }
}
