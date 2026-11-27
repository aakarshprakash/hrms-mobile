# PeopleNex mobile

The PeopleNex HRMS app for employees and managers. Android first; iOS later from the same code.

Built with Expo (SDK 58), React Native 0.88 (New Architecture, Hermes), TypeScript, Expo Router, TanStack Query and Zustand.

## What it does

| Tab / screen | |
|---|---|
| **Home** | Greeting, live punch card (geo-fenced punch in/out), leave balance, approvals waiting, quick actions, announcements |
| **Attendance** | Month view with present / late / absent / leave counts and every day's in, out and worked time; request a correction |
| **Leave** | Balances per type, my requests (cancel while pending), apply with the server's live quote (days counted, balance after, policy warnings) |
| **Pay** | Published payslips, latest highlighted; payslip detail with LOP shown as a deduction; PDF download and share |
| **Me** | Profile, notifications, announcements, holidays, approvals (approvers), change password, sign out |
| **Approvals** | Leave, attendance corrections and overtime waiting for me: approve or reject |

## Architecture

```
src/
  app/              Expo Router routes (screens only)
    _layout.tsx     providers + guarded stacks: blocked / login / signed-in
    (tabs)/         Home, Attendance, Leave, Pay, Me
  api/
    client.ts       axios instance: auth header, X-Client / X-App-Version, 401 + blocking-403 handling
    endpoints.ts    typed calls + query keys
    types.ts        API shapes
  store/auth.ts     session (token in SecureStore / Android keystore), permission + feature hooks
  lib/              query client (refetch on focus / reconnect), formatting
  components/       UI kit, PunchCard, date/time fields
  theme/            colours, spacing, type scale (same palette as the web app)
```

- **Server state** is TanStack Query: cached per screen, refreshed on app focus and when the connection returns; 4xx errors are not retried.
- **Only the token is stored** (SecureStore). Profile, permissions and plan modules are re-read from `/auth/me` at launch, so role or plan changes apply on the next start.
- **Punching is online only.** The server stamps the time and checks the geo-fence, so changing the phone's clock or punching offline is not possible.
- **Mobile access is controlled by the platform.** The app sends `X-Client: mobile-android` and `X-App-Version`. The super admin can switch the app off for everyone, per plan (the *Mobile app* module) or per organisation, and set a minimum version (Platform → Platform settings → Mobile app). The app then shows the right screen (unavailable / not in plan / update required).

## API

`app.json → expo.extra.apiUrl` (default `https://api.peoplenex.online/api`). Rebuild after changing it.

## Develop

```bash
npm install
npx expo run:android        # build a dev client onto a connected phone / emulator
npx expo start              # then start Metro
npm run typecheck
npx expo-doctor
```

## Build the APK (local)

Needs JDK 17 and the Android SDK (`ANDROID_HOME`).

```bash
npx expo prebuild --platform android      # generates ./android (not committed)
cd android && ./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
```

**Windows notes.** Native object paths can pass Windows' 260-character limit. `plugins/withShortNativePaths.js` sets
`CMAKE_OBJECT_PATH_MAX=240` so CMake hashes them, and `react-native.config.js` leaves out gesture-handler and the drawer (unused).
If a build still fails on a path, build from a short directory (e.g. a copy at `D:\pnx`).

The release APK is currently signed with the debug key: fine for sideloading and UAT. For the Play Store, create an upload keystore and wire it in through a config plugin (don't edit `android/` by hand: it is regenerated).

Bump `expo.version` and `expo.android.versionCode` in `app.json` for every release.
