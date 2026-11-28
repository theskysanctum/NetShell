package com.netshell.netconnect;

// NetConnect for Android: a WebView around the page NetShell serves on the local network. An app is
// allowed to talk cleartext to a LAN address, which is what makes this possible without a
// certificate; the page itself is the same one the phone's browser opens.
//
// The first run asks for the computer's address (the pairing screen lives in the page). If the
// computer cannot be reached — a new IP after a router restart, or NetShell not running — the
// address screen comes back with the old address filled in.

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.graphics.Color;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

public class MainActivity extends Activity {
  private static final String PREFS = "netconnect";
  private static final String ADDRESS = "address";
  private static final int BACKGROUND = 0xFF0F1012;
  private static final int INK = 0xFFF2F3F5;
  private static final int MUTED = 0xFF9AA2AD;
  private static final int PROBLEM = 0xFFF87171;

  private WebView web;
  private String current = "";

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    Window window = getWindow();
    window.setStatusBarColor(BACKGROUND);
    window.setNavigationBarColor(BACKGROUND);

    // A QR code from the computer opens this app directly with both the address and the code.
    if (openFromIntent(getIntent())) return;

    String saved = prefs().getString(ADDRESS, "");
    if (saved.isEmpty()) showSetup(getString(R.string.default_address), "");
    else open(saved);
  }

  // netconnect://pair?address=<encoded address>&code=<six digits>
  private boolean openFromIntent(Intent intent) {
    Uri data = intent == null ? null : intent.getData();
    if (data == null || !"netconnect".equals(data.getScheme())) return false;
    String address = tidy(data.getQueryParameter("address"));
    if (address.isEmpty()) return false;
    remember(address);
    String code = data.getQueryParameter("code");
    // The code goes in the query, not the fragment: a different query makes the WebView load the
    // page again, while a fragment alone would only change the address of the page already there.
    open(code != null && code.matches("\\d{6}") ? address + "?code=" + code : address);
    return true;
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    openFromIntent(intent);
  }

  private SharedPreferences prefs() {
    return getSharedPreferences(PREFS, MODE_PRIVATE);
  }

  private int dp(int value) {
    return Math.round(value * getResources().getDisplayMetrics().density);
  }

  private void remember(String address) {
    prefs().edit().putString(ADDRESS, address).apply();
  }

  private String tidy(String input) {
    String address = input.trim();
    if (address.isEmpty()) return "";
    if (!address.startsWith("http://") && !address.startsWith("https://")) address = "http://" + address;
    if (!address.endsWith("/")) address = address + "/";
    return address;
  }

  private void open(String address) {
    current = address;
    if (web == null) {
      web = new WebView(this);
      WebSettings settings = web.getSettings();
      settings.setJavaScriptEnabled(true);
      settings.setDomStorageEnabled(true);
      settings.setBuiltInZoomControls(false);
      settings.setDisplayZoomControls(false);
      settings.setSupportZoom(false);
      web.setBackgroundColor(BACKGROUND);
      // The page asks for notification access through this; the relay pushes what arrives back in.
      web.addJavascriptInterface(new Bridge(), "NetConnect");
      NotificationRelay.attach(web);
      web.setWebViewClient(
          new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
              // The NetShell page is the app; its links stay inside it.
              return false;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
              if (request.isForMainFrame()) showSetup(current, getString(R.string.unreachable));
            }
          });
    }
    if (web.getParent() instanceof ViewGroup) ((ViewGroup) web.getParent()).removeView(web);
    setContentView(web);
    web.loadUrl(address);
  }

  private void showSetup(String prefill, String message) {
    LinearLayout column = new LinearLayout(this);
    column.setOrientation(LinearLayout.VERTICAL);
    column.setBackgroundColor(BACKGROUND);
    column.setGravity(Gravity.CENTER_VERTICAL);
    column.setPadding(dp(24), dp(24), dp(24), dp(24));

    TextView title = new TextView(this);
    title.setText(R.string.setup_title);
    title.setTextColor(INK);
    title.setTextSize(24);
    column.addView(title);

    TextView hint = new TextView(this);
    hint.setText(R.string.setup_hint);
    hint.setTextColor(MUTED);
    hint.setTextSize(14);
    hint.setPadding(0, dp(12), 0, dp(4));
    column.addView(hint);

    final EditText field = new EditText(this);
    field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
    field.setText(prefill);
    field.setTextColor(INK);
    field.setSingleLine(true);
    column.addView(field);

    if (message != null && !message.isEmpty()) {
      TextView note = new TextView(this);
      note.setText(message);
      note.setTextColor(PROBLEM);
      note.setTextSize(13);
      note.setPadding(0, dp(8), 0, 0);
      column.addView(note);
    }

    Button connect = new Button(this);
    connect.setText(R.string.connect);
    LinearLayout.LayoutParams params =
        new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
    params.topMargin = dp(12);
    connect.setOnClickListener(
        new View.OnClickListener() {
          @Override
          public void onClick(View view) {
            String address = tidy(field.getText().toString());
            if (address.isEmpty()) return;
            remember(address);
            open(address);
          }
        });
    column.addView(connect, params);

    setContentView(column);
  }

  /** What the page may ask the app itself for. Runs off the UI thread, so UI work is posted. */
  public class Bridge {
    @JavascriptInterface
    public boolean notificationsEnabled() {
      String enabled = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
      return enabled != null && enabled.contains(getPackageName());
    }

    @JavascriptInterface
    public void enableNotifications() {
      runOnUiThread(
          new Runnable() {
            @Override
            public void run() {
              try {
                startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
              } catch (Exception error) {
                // An unusual build without that screen simply has nothing to open.
              }
            }
          });
    }
  }

  @Override
  public void onBackPressed() {
    // Back inside the app goes back in the page; at its start it leaves, as usual.
    if (web != null && web.getParent() != null && web.canGoBack()) {
      web.goBack();
      return;
    }
    super.onBackPressed();
  }

  @Override
  protected void onResume() {
    super.onResume();
    // Coming back from the notification-access screen, the page is asked to show the new state.
    if (web != null) {
      web.evaluateJavascript("window.netconnectRenderNotifications&&window.netconnectRenderNotifications()", null);
    }
  }

  @Override
  protected void onDestroy() {
    if (web != null) {
      NotificationRelay.detach(web);
      web.destroy();
    }
    web = null;
    super.onDestroy();
  }
}
