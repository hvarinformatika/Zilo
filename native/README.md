# Zilo Android preview

The main Zilo website remains the single source of truth. This Capacitor 7
development shell loads your own trusted HTTPS deployment, preserving the
server-relative feed API, import endpoints and Shortcut setup on the website.
The Android bridge is read-only and requires no wallpaper permissions. It reads
the system's five tonal resource families on Android 12 (API 31) or later; Zilo
refreshes them on launch, focus and every 20 seconds while visible. On older
devices or if any resource is unavailable, the saved custom palette is used.

## Build a debug APK

Requires Node.js 20+, npm, Android Studio with JDK 21, the Android SDK and
Capacitor 7's Android build prerequisites. First deploy Zilo v47 to your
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
appropriate. No iOS signing, IPA or App Store build is included.
