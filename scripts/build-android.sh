#!/usr/bin/env bash
# Builds NetStar Launcher and NetStar Games with the Android SDK's own tools, no Gradle: aapt2 for
# resources and the manifest, javac for the sources, d8 for the dex, zipalign and apksigner for the
# finished APKs.
#
# The APKs land in android/NetStarLauncher.apk and android/NetStarGames.apk. The SDK is looked for
# in ANDROID_HOME, ANDROID_SDK_ROOT, then the usual per-user location that Android Studio and
# sdkmanager install into.

set -euo pipefail
cd "$(dirname "$0")/.."

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-${LOCALAPPDATA:-$HOME/Android/Sdk}}}"
PLATFORM="$SDK/platforms/android-34/android.jar"
BUILD_ROOT="android/build"
LAUNCHER_APK="android/NetStarLauncher.apk"
GAMES_APK="android/NetStarGames.apk"

# The newest installed build-tools. Build-tools 34 is the minimum this project names; newer ones are
# used when present because older d8 builds cannot read the newest class files.
BT=""
for version in 37.0.0 36.1.0 36.0.0 35.0.1 35.0.0 34.0.0; do
  if [ -d "$SDK/build-tools/$version" ]; then
    BT="$SDK/build-tools/$version"
    break
  fi
done
if [ -z "$BT" ]; then
  echo "no build-tools installed under $SDK/build-tools" >&2
  exit 1
fi
echo "build-tools $(basename "$BT")"

# Windows' tools carry .exe; Linux and macOS runners' do not.
EXE=""
if [ -e "$BT/aapt2.exe" ]; then EXE=".exe"; fi

for tool in "$BT/aapt2$EXE" "$BT/zipalign$EXE" "$BT/lib/d8.jar" "$BT/lib/apksigner.jar" "$PLATFORM"; do
  if [ ! -e "$tool" ]; then
    echo "missing $tool" >&2
    echo "install it with: sdkmanager \"build-tools;34.0.0\" \"platforms;android-34\"" >&2
    exit 1
  fi
done

# Use the JDK at JAVA_HOME when there is one, otherwise whatever is on PATH.
if [ -n "${JAVA_HOME:-}" ] && [ -x "$JAVA_HOME/bin/javac" ]; then
  JAVAC="$JAVA_HOME/bin/javac"
  JAVA="$JAVA_HOME/bin/java"
  JAR="$JAVA_HOME/bin/jar"
  KEYTOOL="$JAVA_HOME/bin/keytool"
else
  JAVAC=javac
  JAVA=java
  JAR=jar
  KEYTOOL=keytool
fi

rm -rf "$BUILD_ROOT"
mkdir -p "$BUILD_ROOT"

# One fixed test key, committed in the repository like NetStar Remote's, so local builds and CI
# builds share it and a new APK installs over the previous one. It also lets the launcher and the
# Games extension share the signature-level extension permission. It is the throwaway debug key
# (store and key password "android"), not a secret and not a publisher identity.
KEYSTORE="android/debug.keystore"
if [ ! -f "$KEYSTORE" ]; then
  "$KEYTOOL" -genkeypair -noprompt \
    -keystore "$KEYSTORE" -storepass android -keypass android \
    -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=NetStar Launcher, O=NetStar" > /dev/null 2>&1
  echo "made $KEYSTORE"
fi

build_app() {
  local name="$1" manifest="$2" res="$3" assets="$4" srcs="$5" out="$6" apk="$7"
  mkdir -p "$out/gen" "$out/classes" "$out/dex"

  echo "[$name] resources"
  "$BT/aapt2$EXE" compile --dir "$res" -o "$out/res.zip"
  "$BT/aapt2$EXE" link \
    -o "$out/base.apk" \
    -I "$PLATFORM" \
    --manifest "$manifest" \
    --java "$out/gen" \
    -A "$assets" \
    --min-sdk-version 26 \
    --target-sdk-version 34 \
    "$out/res.zip"

  echo "[$name] java"
  # shellcheck disable=SC2046
  "$JAVAC" -nowarn -Xlint:-options -source 11 -target 11 -classpath "$PLATFORM" -d "$out/classes" \
    $(find $srcs "$out/gen" -name '*.java')

  echo "[$name] dex"
  # shellcheck disable=SC2046
  "$JAVA" -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --lib "$PLATFORM" --min-api 26 --output "$out/dex" \
    $(find "$out/classes" -name '*.class')

  echo "[$name] package"
  cp "$out/base.apk" "$out/unsigned.apk"
  (cd "$out/dex" && "$JAR" uf ../unsigned.apk .)
  "$BT/zipalign$EXE" -f -p 4 "$out/unsigned.apk" "$out/aligned.apk"

  "$JAVA" -jar "$BT/lib/apksigner.jar" sign \
    --ks "$KEYSTORE" --ks-pass pass:android --key-pass pass:android \
    --out "$apk" "$out/aligned.apk"

  "$JAVA" -jar "$BT/lib/apksigner.jar" verify "$apk" > /dev/null
  echo "[$name] signed and verified"
}

build_app "NetStar Launcher" \
  "android/AndroidManifest.xml" \
  "android/res" \
  "android/assets" \
  "android/src android/shared" \
  "$BUILD_ROOT/launcher" \
  "$LAUNCHER_APK"

build_app "NetStar Games" \
  "android/games/AndroidManifest.xml" \
  "android/games/res" \
  "android/games/assets" \
  "android/games/src android/shared" \
  "$BUILD_ROOT/games" \
  "$GAMES_APK"

ls -lh "$LAUNCHER_APK" "$GAMES_APK" | awk '{print $5, $9}'
