# Shipping LAWI R&D to iOS / Apple App Store

LAWI R&D is built on Expo, so the path to App Store is **EAS Build → EAS Submit**. No Xcode required for the build itself; Apple Developer Program account is required for distribution.

## Prerequisites

| Item | Action | Cost |
|------|--------|------|
| Apple Developer Program | Sign up at <https://developer.apple.com/programs/> | **US$99 / year** |
| Apple Team ID | After enrolment, find at App Store Connect → Membership | — |
| App Store Connect listing | Create new app at <https://appstoreconnect.apple.com> with bundle ID `org.lawi.rd` | — |
| Expo account | `npx expo login` (free) | — |
| EAS project | `eas init` (links the local project to EAS cloud) | Free tier supports limited builds; Production tier $19/mo |

## One-time setup

```bash
cd app

# 1. Install EAS CLI globally if you haven't
npm install -g eas-cli

# 2. Sign in with your Expo account
eas login

# 3. Initialise EAS for this project (writes projectId into app.json)
eas init

# 4. Tell EAS to manage Apple credentials for you
eas credentials
# Choose: iOS → production → Set up a new build credential
# Sign in with Apple ID; pick the team; EAS generates the
# Distribution Certificate, Provisioning Profile, and Push Key.
```

## Build the iOS binary

```bash
# Internal preview (TestFlight + .ipa download)
eas build --profile preview --platform ios

# Production build (App Store distribution)
eas build --profile production --platform ios
```

EAS runs the build on its cloud servers (Mac M1, ~10 min). When it finishes you get a download URL for the .ipa.

## Submit to App Store Connect

Fill in the App Store Connect details first (app name, screenshots 6.7"/6.5"/5.5", privacy policy URL, support URL, age rating, primary category = "Productivity" or "Education").

Then in `app/eas.json`, replace the `submit.production.ios` placeholders:

```jsonc
"submit": {
  "production": {
    "ios": {
      "appleId": "your-apple-id@email.com",
      "ascAppId": "1234567890",          // numeric App Store Connect app ID
      "appleTeamId": "ABCDE12345"        // 10-char Apple team ID
    }
  }
}
```

Then upload:

```bash
eas submit --profile production --platform ios --latest
```

EAS pushes the build to App Store Connect; review by Apple typically 24–48h.

## TestFlight (recommended before App Store review)

After your first successful production build it appears in App Store Connect → TestFlight. Add internal testers (up to 100 from your team) or external testers (up to 10,000) by email.

```bash
# Push a new build to existing TestFlight users
eas build --profile production --platform ios --auto-submit
```

## App Store metadata checklist

- App name: **LAWI R&D**
- Subtitle: **Research collaboration for university teams**
- Keywords: `research,paper,university,WtE,biomass,academic,collaboration`
- Description: see `docs/store_listing.md` (TBD)
- Primary category: Productivity
- Secondary category: Education
- Age rating: 4+
- Screenshots required:
  - iPhone 6.7" (1290×2796)
  - iPhone 6.5" (1242×2688)
  - iPhone 5.5" (1242×2208)
  - iPad 12.9" (2048×2732)
- Privacy policy URL (required since the app touches Zotero/Mendeley/GitHub OAuth)
- Support URL

## Continuous delivery

GitHub Actions can call `eas build` on every push to `main`:

```yaml
# .github/workflows/eas-build.yml
- uses: expo/expo-github-action@v8
  with: { eas-version: latest, token: ${{ secrets.EXPO_TOKEN }} }
- run: eas build --platform ios --profile production --non-interactive --no-wait
```

Add `EXPO_TOKEN` to GitHub repo secrets (Settings → Secrets → Actions). Generate the token at <https://expo.dev/accounts/[username]/settings/access-tokens>.

## Cost summary (annual)

| Item | Cost |
|------|------|
| Apple Developer Program | $99 |
| EAS Production tier | $228 ($19 × 12) |
| Optional: paid Expo Pro for unlimited builds | included above |
| **Annual total (year 1)** | **~$327** |

## What ships in the iOS build

The current Expo project is React Native + expo-router; everything you see in the web preview (Dashboard, Papers, Books, Schedule, Org Chart, Profile, persona switcher, persistent localStorage data) compiles to native iOS without changes.

### Native-only adjustments needed before submission

- Replace `localStorage` persistence with `expo-secure-store` or `AsyncStorage` (web fallback already in `src/lib/store.ts`).
- Add real app icon (1024×1024) at `assets/icon.png`.
- Add splash screen at `assets/splash.png` and re-enable in `app.json`.
- Wire universal links — bundle id `org.lawi.rd` + applinks for `lawi-rd.vercel.app`.
- Camera/photo permissions strings already set in `app.json` (`infoPlist`).

## Android (parallel path)

```bash
eas build --platform android --profile production
eas submit --platform android --profile production
```

Requires Google Play Console account ($25 one-time) and a service-account JSON key for `submit`.
