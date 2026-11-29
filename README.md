# Sunnyloha

Weather for exactly where you are. In the US it uses the National Weather Service grid forecast for your 2.5 km square, live readings from the nearest weather station (only if reported in the last 90 minutes), and active NWS alerts. Elsewhere it uses Open-Meteo, which picks the best model for the region. No accounts or API keys.

The app is one web page (`www/index.html`) wrapped as a native iOS and Android app with [Capacitor](https://capacitorjs.com/). On a phone it uses the native GPS.

## Chores tab

In the web version and in its own Android app, **Chores** (`chores.apk`); the Sunnyloha Android and iOS app leave it out. A fifth tab for the kids' chores, laid out like a paper chore chart: jobs (columns on the chart), each a set of chores done every day, on one day of the week, or once that week. Every week each name moves one job to the right (monthly jobs move each month), plus a Copy chart / Paste chart code to move the setup between devices, and a shared list of yearly chores that aren't assigned to anyone, and a parent can pick who has a job right now or keep a job with one person so it never rotates. Also swaps for a day, week, month or year, a joke, riddle and fun fact of the day, and a "what to wear" view fed by the live forecast. It has four views, Today (one person or everyone, with a week strip), Chart (and the editor), Fun and Weather, in a bottom bar in the Chores app and a bar at the top of the tab on the website. The Chores Android app also has a home-screen widget (`ChoresWidget.java`): pick a person or Everyone when you add it, and it shows today's chores from data the page saves as `lw.choresWidget`. It's all in `www/chores.js` and is saved on the device only (`lw.chores`). Kids' names and chores are typed into the app, so none are in this public repo.

## Web version

https://scotterotty.github.io/local-weather/

Everything in the app works in a browser, on a phone or a computer, except the Android home-screen widget:

- **Install it:** Chrome/Edge show an **Install** option (also under Settings > App in Sunnyloha); on iPhone use Safari > Share > Add to Home Screen. It gets its own icon and window, and long-pressing the icon on Android offers Sky, Learn and Music shortcuts.
- **Offline:** a service worker (`www/sw.js`, browser only) keeps the page, scripts, fonts and icons, so it opens with no connection and shows the last forecast. Weather requests always go to the network.
- **Weather DJ:** signs in to Spotify with a redirect back to the page itself, stores its state in `localStorage`, and switches playlists by the same rules as the Android worker, but only while the page is open. The web redirect (`https://scotterotty.github.io/local-weather/`, plus `http://127.0.0.1:8080/` for local testing) must be added to the Spotify developer app's Redirect URIs next to `com.scotterotty.localweather://spotify`.

## How updates reach the phone

The Android app loads the app's screens from the web version (GitHub Pages), so any change to `www/` shows up on the phone a minute or two after it's pushed. No reinstall. The version and time at the bottom of the app show which update you're on. Only native changes (the home-screen widget, permissions, app icon) need a new APK. Without internet the app shows a "No connection" screen with a retry button.

## Install on Android

Every push to `main` builds an APK. On your phone, open this repo's **Releases** page, open **Latest Android build**, and tap `local-weather.apk`. Android will ask you to allow installs from your browser the first time.

The same page has `chores.apk`, a separate **Chores** app that opens straight to the Chores tab, with no other tabs. It's built from the same Android project as a second flavor (`android/app/src/chores`: its own app id `com.scotterotty.chores`, name and icon), so it installs next to Sunnyloha. It knows it's the Chores app because it adds `SunnylohaChores` to its user agent. Its chores are saved inside that app, separate from the web version's.

## Install on iPhone

Apple only allows installing apps you build yourself through Xcode on a Mac:

1. Install Xcode and Node.js 22 on the Mac.
2. `git clone` this repo, then `npm ci && npx cap sync ios && npx cap open ios`.
3. In Xcode, select the **App** target > Signing & Capabilities, choose your Apple ID as the team, plug in your iPhone and press Run.

A free Apple ID works, but the app has to be reinstalled every 7 days. A paid Apple Developer account ($99/yr) removes that limit and allows TestFlight.

Without a Mac, open the web version at https://scotterotty.github.io/local-weather/ in Safari and use Share > Add to Home Screen.

## Develop

- Edit `www/index.html`, then `npx cap sync` to copy it into both native projects.
- `npm run serve` runs it in a desktop browser at http://localhost:8080.
- `npx cap open android` / `npx cap open ios` opens Android Studio / Xcode.
