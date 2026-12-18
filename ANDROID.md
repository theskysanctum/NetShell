# NetStar Launcher for Android

This Android app is part of the NetStar Launcher repository. The Windows version is described in
[README.md](README.md).

A simple Android home screen for the NetStar family. The whole screen is one local WebView page
(HTML, CSS and JavaScript packed in the APK); Java only hosts the WebView and provides a small
bridge to Android. Layout, colours and dialogs live in `android/assets`, so changes to the look
need no native Android XML.

It keeps NetStar Adapt and NetStar Remote as separate apps. A NetStar banner sits at the top; tap it to
open a short menu with Adapter (NetStar Adapt), Escapes and Remote (NetStar Remote). Below the banner are
only the apps you add yourself. There is no app drawer.

## What it does

- **Works as the home screen.** It declares the `HOME` role, so Android can use it in place of the
  stock launcher.
- **NetStar menu.** Tap the NetStar banner at the top to open a menu in alphabetical order:
  Adapter, Escapes, Remote. Adapter opens NetStar Adapt, Escapes opens the NetStar Escapes Android
  app (`com.netstar.escapes`), and Remote opens NetStar Remote. If an app is not installed, its menu
  item opens that app's release page. The launcher does not copy their screens, status checks or
  pairing logic; each app stays separate and handles its own work.
  - NetStar Adapt: <https://github.com/theskysanctum/netstar-adapt>
  - NetStar Remote (repository `netstar-connect`): <https://github.com/theskysanctum/netstar-remote>
  - Escapes (Android app `netstar-escapes-android`): <https://github.com/theskysanctum/netstar-escapes-android/releases/latest>
- **Escapes wallpaper behind home.** While the NetStar Escapes live wallpaper is set as the phone
  wallpaper, the home window turns transparent and the banner, app rows and dialogs sit on it as
  dark glass panels. With any other wallpaper the launcher stays dark and opaque.
- **Home apps.** Tap **Add apps** to open a checklist of the phone's launchable apps. Tick the apps
  you want and tap **Done**. They appear in a list below the banner, with the app icon on the right.
  - Tap an app to open it.
  - Long-press an app (hold about half a second) for **Remove from home**, **App info**, and
    **Uninstall** (user-installed apps only; Android asks you to confirm the uninstall).
  - Pinned apps are saved on the phone. If an app is removed from the phone, its row disappears
    from the home screen on the next refresh.
- **Theme colour.** Tap the round mark in the header to pick one of NetStar's 128 theme colours
  (16 colour families, each in 8 tones). One colour sets the accent and a deeper secondary; the
  shades, glows and gradients come from that colour, and the backdrop stays black. The choice is
  saved on the phone.
- **Settings.** Tap the gear in the top right to open Settings. Turn on **Allow notifications** to let
  NetStar show notifications pushed to it, and tap **Send test notification** to check. Android 13
  and newer asks for notification permission the first time.
- **Send phone notifications to Windows.** Settings has a **Send to Windows** section. Turn on
  **Allow notification access** so Android lets NetStar read this phone's notifications. Then tap
  **Search for computers**, choose the NetStar Launcher computer on the same Wi-Fi, and the phone
  joins it by itself with no code to type, the same automatic pairing NetStar Remote uses. If the
  search finds no computer, type the address shown on Windows in **Settings → Devices** (for
  example `192.168.4.24`) and tap **Connect to this address**. Tap
  **Send test notification to Windows** to check the link. **Forget this computer** removes the
  pairing. While the phone is paired and access is on, each phone notification goes to NetStar
  Launcher on Windows as a notification card, even when this app is in the background or closed.
  NetStar does not forward its own notifications or ongoing ones (music, calls). The phone also
  keeps a live link open to the paired computer in a quiet foreground service, so Settings →
  Devices on Windows shows the phone as **Connected**. A reply typed to a phone notification on
  Windows then arrives on the phone as a notification.
- **Cached app list.** The app list is built once, saved on the phone and kept in memory. The
  saved list carries a fingerprint of the phone's launchable apps and is used only when it still
  matches, so an app installed while the launcher was closed appears at the next start. Returning
  Home reuses the list without rebuilding rows; the list refreshes after an app is installed,
  removed or replaced. Icons are made only for the apps on the home screen, so the home apps
  appear quickly.
- **Clock and date** at the top. Back closes the keyboard first, then an open dialog. On the home
  screen Back stays put; when the launcher was opened as a normal app, Back returns to the screen
  before it.

## Install

Build the APK and install it on an Android 8 (API 26) or newer phone:

```sh
adb install -r android/NetStarLauncher.apk
```

Then press Home and choose **NetStar Launcher** as the default home app (Settings → Apps → Default
apps → Home app on most phones). NetStar Remote, NetStar Adapt and NetStar Escapes are optional installs.
Each NetStar menu item opens the app when it is installed, or the release page when it is not.

## Run on Windows (one step)

Open PowerShell in the project folder and run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup-windows.ps1
```

The script downloads JDK 17 and the Android SDK into `%LOCALAPPDATA%\NetStarLauncher`, installs
`platform-tools`, `platforms;android-34`, `build-tools;34.0.0`, the emulator and an Android 14
x86_64 system image, builds the APK, creates an Android virtual device, opens a normal emulator
window, installs the launcher, unlocks it, sets NetStar Launcher as the emulator's home app and
opens it. Run it again to rebuild and reopen the emulator. The first run needs an internet
connection and about 1.8 GB of disk space. The emulator needs CPU virtualization; if no hypervisor
is found, the script tries to install Google's AEHD driver and Windows asks for administrator
permission.

## Releases

The current release candidate is `android-1.0.0-rc9` (version name `1.0.0-rc9`). Pushing a tag that
starts with `android-` runs the Android APK workflow and publishes a GitHub prerelease with
`NetStarLauncher.apk` attached. The download page at
<https://theskysanctum.com/netstar-launcher/download/> links to that APK directly.

## Build

The project has no Gradle and no third-party libraries. It needs JDK 17 and the Android SDK with
`platforms;android-34` and `build-tools;34.0.0`:

```sh
export JAVA_HOME=/path/to/jdk-17
export ANDROID_HOME=/path/to/android-sdk
bash scripts/build-android.sh
```

The script uses `aapt2`, `javac`, `d8`, `zipalign` and `apksigner`, and writes
`android/NetStarLauncher.apk`. `aapt2 link -A android/assets` packs the WebView page into the
APK. `android/debug.keystore` is committed on purpose: local builds and CI builds use this one
throwaway debug key (store and key pass `android`), so a new APK installs over the previous one and
keeps the saved home apps. The key is not a secret and not a publisher identity. If the file is
missing, the script creates a new throwaway key.

The GitHub Actions workflow (`.github/workflows/android-apk.yml`) runs the same build on every push and pull
request and uploads the APK as the `netstar-launcher` artifact.

## Project layout

- `android/assets/index.html` — the WebView page: NetStar banner, header, home apps list, modal root.
- `android/assets/netstar.png` — the NetStar banner picture.
- `android/assets/style.css` — all layout and styling. Colours use CSS variables set by the theme.
- `android/assets/theme.js` — the 128 palette colours and colour maths.
- `android/assets/ui.js` — rendering, NetStar menu, Add apps picker, theme picker, Settings, long-press menu.
- `android/assets/data.js` — Android bridge calls, cached data, clock and startup.
- `android/src/com/netstar/launcher/MainActivity.java` — WebView host and JavaScript bridge:
  cached app list with icons, pinned list storage, palette storage, tile launches, app info,
  uninstall, notification permission and test notification.
- `android/src/com/netstar/launcher/Notifications.java` — notification channel and posting.
- `android/src/com/netstar/launcher/NotificationReceiver.java` — accepts pushed notifications.
- `android/src/com/netstar/launcher/Discovery.java` — the UDP probe on port 8786 that finds NetStar
  Launcher computers on the same Wi-Fi, the same probe NetStar Remote sends.
- `android/src/com/netstar/launcher/LinkSocket.java` — the small WebSocket client used by the
  one-shot pairing check and by the live link: upgrade, masked text frames, ping and pong, JSON
  messages.
- `android/src/com/netstar/launcher/PairingClient.java` — joins a computer over its WebSocket at
  `/ws`: `hello` with the saved token, or the server's automatic join when there is no token yet.
- `android/src/com/netstar/launcher/LinkService.java` — the quiet foreground service that keeps the
  WebSocket open while paired. It sends `hello` (or `auto` when there is no token), answers
  `expired` by joining again, heartbeats with a ping, reconnects on a drop or a network change, and
  posts a reply from Windows as a local notification.
- `android/src/com/netstar/launcher/RemoteLink.java` — stores the computer address, pairing token
  and name in the `relay` preferences; posts notifications and the Settings test to `/notify`.
- `android/src/com/netstar/launcher/NotificationRelay.java` — the notification listener service
  that forwards each phone notification to the paired computer in the background.
- `android/AndroidManifest.xml` — `HOME` role, launcher entry, package visibility for the
  NetStar apps, local notification permission, internet permission for the local link to Windows,
  the notification listener service, the foreground link service (`connectedDevice`) and the
  permission that opens the system uninstall screen.
- `android/res/xml/network_security_config.xml` — allows plain HTTP to the paired LAN computer.
- `android/res/` — app icon, dark window style and colours. No native screen layouts.
- `scripts/build-android.sh` — SDK-only build script.
- `scripts/shots-android.js` — renders `android/assets/index.html` in Electron with sample apps and
  saves the download page snapshots in `docs/img`.
- `scripts/setup-windows.ps1` — one-step Windows setup: installs JDK, Android SDK and emulator,
  builds the APK and opens the launcher in an emulator window.

## Integration notes

- The launcher uses package `com.netstar.launcher`.
- NetStar Remote is queried as `com.netstar.remote`; NetStar Adapt is queried as
  `com.netstar.adapt` and also `com.example.usbnetworkadapter`, the package name its published
  Phone2Net APK still uses; NetStar Escapes is queried as `com.netstar.escapes`.
- When the current live wallpaper belongs to `com.netstar.escapes`, the launcher makes its
  window transparent so the wallpaper shows behind the glass panels (`show-wallpaper` class on
  the page). It checks again every time Home is shown.
- The launcher opens each app through its normal launcher intent. It does not read another app's
  storage. The WebView loads only files from the APK's assets; web links open in the phone's
  browser. The internet permission is used only on the local Wi-Fi, to search for NetStar Launcher
  on Windows (UDP 8786), pair with it (WebSocket `/ws`) and post notifications (`/notify`). Plain
  HTTP is allowed only for that local link, through `network_security_config.xml`. The pairing
  token stays in the app's `relay` preferences and is sent only to that computer.
- Pinned home apps and the theme colour are stored in the launcher's own preferences (`home`).
- Phone notification forwarding is off until the user allows notification access and pairs with a
  computer in Settings. `NotificationRelay` then posts each notification to the computer's
  `http://<computer>:8787/notify` with the token. The computer's phone server is the same one NetStar
  Remote uses, so Settings → Devices on Windows lists this phone and shows its last notification.
  While paired, `LinkService` keeps a WebSocket at `http://<computer>:8787/ws` open, so the same
  Devices list shows the phone as connected (`reachable: true`). A reply from Windows arrives on
  that socket as `{t:'reply', title, text}` and `LinkService` posts it as a local notification.
- The WebView bridge is exposed as `window.NetStar`. Methods: `getApps`, `getAppsVersion`,
  `getPinned`, `setPinned`, `getPalette`, `setPalette`, `isInstalled`, `isEscapesWallpaperActive`,
  `is24Hour`, `openTile`, `launchApp`, `appInfo`, `uninstall`, `toast`, `notificationsEnabled`,
  `requestNotificationPermission`, `openNotificationSettings`, `sendTestNotification`,
  `relayStatus`, `findComputers`, `connectComputer`, `forgetComputer`,
  `relayNotificationsEnabled`, `openRelayNotificationSettings`, `sendTestRelay`, `getAppIcon`.
- Push a notification from adb or another NetStar app (the notification appears only after the
  user allows notifications in Settings):

  ```sh
  adb shell am broadcast -n com.netstar.launcher/.NotificationReceiver \
    -a com.netstar.launcher.PUSH_NOTIFICATION --es title NetStar Remote --es text "Connected to your computer"
  ```

  From another app, send the `com.netstar.launcher.PUSH_NOTIFICATION` intent with
  `setPackage("com.netstar.launcher")` and the string extras `title` and `text` (or `message`).
