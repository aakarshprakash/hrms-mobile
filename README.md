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
| **Team** (managers, branch admins, HR, admins) | Today's strength (present / scheduled), late, not in, on leave, off; past days; branch filter; search; each person's punches with time, source, nearest work site, distance, *outside geo-fence* flag and a map link; call button |
| **Me** | Profile and role, notifications, announcements, holidays, approvals (approvers), payslips (managers / admins), change password, sign out |
| **Approvals** | Leave (with balance after), attendance corrections and overtime waiting for me: approve, or reject with an optional note |

**Minimum staffing (coverage)** — on the Team tab (today) and Home: each team with a minimum (coverage rules, set on the web
under Attendance → Team coverage) as present / required with *Covered / At risk / Short*, who is not in or on leave, and the next
14 days with approved and pending leave counted. Approvals warn when approving a leave takes a team below its minimum, and the
server's short-staffing alert (`attendance:check-coverage`) opens the Team tab. API: `/coverage/today`, `/coverage/forecast`,
`/leaves/{id}/coverage`.

Who sees what: the **Team** tab needs `attendance.view` or `attendance.manage` (it replaces the Pay tab; payslips move under Me / Home).
A login with no employee record (e.g. the organisation owner) gets Home, Team and Me only. Data comes from `GET /api/team/today`
(`?date=`, `?branch_id=`, `?summary=1` for the home card), limited to the viewer's data scope (team / branch / company).

Punching tries a recent fix, then network location, then GPS, then a fix from the last few minutes, and refuses
fake-GPS (mock location) apps.

**Offline punch** — with no connection the punch is saved on the phone with its time and location
(`lib/offlinePunches.ts`) and sent when the app is back online, reopened, or every minute; the server accepts it
for 24 hours, still checks the geo-fence, and marks it "sent later".

**Shop punch device** — sign-in screen → "Use as shop punch device", enter the 8-letter code from the web
(Shifts & Rules → Shop Punch Devices). Staff punch with employee code + PIN (Me → Punch PIN; 5 wrong tries lock it
for 15 min). The device token lives in the keystore and can only punch for its branch. Long-press the clock to stop.

**Salary advance** — Me / Home → Advance: ask for an amount and months to repay; owners approve in Approvals →
Advance; payroll deducts it automatically.

**Push notifications** — `lib/push.ts` registers the phone after sign-in and opens the right screen on tap. It needs
`expo.extra.eas.projectId` (run `npx eas-cli init`) and the Firebase (FCM) key uploaded to EAS
(`npx eas-cli credentials`); until then push stays off and nothing breaks. A build without the native module
(an old dev client) simply has no push.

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
