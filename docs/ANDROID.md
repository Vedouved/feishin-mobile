# Android (Capacitor)

Feishin can be built as an Android APK by wrapping the existing **web** build
(`out/web`) with [Capacitor](https://capacitorjs.com/). The Android app runs the
same renderer UI; everything gated behind `isElectron()` (MPV, MPRIS, custom
themes, Discord RPC, native lyric fetching, ...) is simply unavailable.

The phone layout is the existing `MobileLayout` / `MobilePlayerbar` that the web
build already uses at widths `<= 768px`.

## Requirements

- Node 20+ and pnpm
- JDK 21
- Android SDK platform + build-tools **35** (`compileSdk`/`targetSdk` 35, `minSdk` 23)

## Build

```sh
pnpm install
pnpm build:android           # builds out/web, writes settings.js, runs cap sync
cd android
./gradlew assembleDebug      # Windows: .\gradlew.bat assembleDebug
```

The debug APK is written to:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

Install it on a connected device with:

```sh
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Or copy the APK to the phone and open it (allow install from unknown sources).

`pnpm open:android` launches the project in Android Studio if you prefer that.

## What was added

| File | Purpose |
|------|---------|
| `capacitor.config.ts` | App id/name, `webDir: out/web`, mixed content for LAN servers |
| `scripts/prepare-android.mjs` | Writes the runtime `out/web/settings.js` (Docker renders this via envsubst; there is no server here) |
| `scripts/generate-android-icons.ps1` | Regenerates launcher icons from `assets/icons/512x512.png` |
| `android/` | Generated native project (safe to customize and commit) |

Cleartext HTTP is enabled in `android/app/src/main/AndroidManifest.xml`
(`android:usesCleartextTraffic="true"`) and `allowMixedContent` so the WebView can
stream from a plain-`http://` server on your LAN.

## Caveats

- **CORS**: the WebView origin is `https://localhost`. Your server must send CORS
  headers for that origin, exactly like the web/Docker build. Navidrome works out
  of the box; Jellyfin may need `hosts`/CORS configuration.
- **Background playback**: there is no native Android audio service yet, so
  playback can pause when the app is backgrounded or the screen is off.
- **Web player only**: the MPV backend and other Electron-only features are not
  available.
- **PWA/service worker**: the web build registers a service worker. It is
  harmless in the WebView, but app updates are cached by it. If you change the
  web assets and they do not appear, clear the app data or uninstall/reinstall.

## Signed release (optional)

A debug APK is fine for personal sideloading. To produce an installable signed
release build:

1. Create a keystore:
   ```sh
   keytool -genkey -v -keystore feishin-release.keystore -alias feishin \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Add a signing config to `android/app/build.gradle` (`signingConfigs.release`)
   and reference it from `buildTypes.release`.
3. Build with `./gradlew assembleRelease`.

Do **not** commit the keystore or its passwords.
