# Zilo native previews

The main Zilo website remains the single source of truth. This Capacitor 7
development shell loads your own trusted HTTPS deployment, preserving the
server-relative feed API, import endpoints and Shortcut setup on the website.
The Android bridge is read-only and requires no wallpaper permissions. It reads
the system's five tonal resource families on Android 12 (API 31) or later; Zilo
refreshes them on launch, focus and every 20 seconds while visible. On older
devices or if any resource is unavailable, the saved custom palette is used.

## Build a debug APK

Requires Node.js 20+, npm, Android Studio with JDK 21, the Android SDK and
Capacitor 7's Android build prerequisites. First deploy Zilo v48 to your
trusted HTTPS origin. From the repository:

```sh
cd native
npm install
ZILO_SERVER_URL=https://YOUR-ZILO-HOST npm run prepare:android
npm run open:android
# Or on macOS/Linux with Android SDK configured:
npm run build:android
```

Android Studio can run the app on a USB-connected device or emulator. The
Gradle debug APK is under android/app/build/outputs/apk/debug/. The prepare
script generates the platform project, registers ZiloMonetPlugin and syncs
Capacitor. Generated build files and local URL configuration are intentionally
not committed. No additional navigation hosts or insecure HTTP are enabled.

This is a **development preview**, not a signed store-ready build. Capacitor's
remote server URL is a development configuration; for a production app, bundle
the web frontend locally and implement an explicit first-party API origin,
OAuth/deep-link flow, safe external browser navigation, native download/share,
offline strategy and backup-origin migration. Test actual Monet colors on an
Android 12+ phone (including user-selected palettes and wallpaper changes),
older Android fallback, reader/media and account imports before distributing.
Do not connect a preview to an untrusted website.

The web/iPhone Home Screen app retains its existing origin and Shortcut setup.
A separate WebView storage profile does not automatically share Safari/Chrome
local data: use Zilo's encrypted backup on the same origin or OPML where
appropriate. No signed IPA or App Store build is included.

## Separate iPhone/iPad preview (v48)

The same web core and trusted origin are used for independent Capacitor iOS and
Android native projects. iOS retains the existing wallpaper Shortcut connection;
the Android-only Monet bridge is not compiled into iOS. Use a Mac with Node 20+,
Xcode 16+ and the iOS SDK compatible with Capacitor 7.

```sh
cd native
npm install
ZILO_SERVER_URL=https://YOUR-ZILO-HOST npm run prepare:ios
npm run open:ios
```

Select a simulator or physical device in Xcode. For a physical device select your
Apple development team and enable signing in the app target; for distribution
configure provisioning and archive in Xcode. Neither an archive nor an IPA is
provided here. Both generated platform directories are ignored. This is the
same remote-origin development-preview architecture, not a production bundle.
Data in Safari, WKWebView and Android WebView is separate; export/import an
encrypted Zilo backup or OPML to transfer data. Shortcut sync still targets the
deployed HTTPS origin and uses its existing credentials.
