# SLIDEWILD

A physics-driven alpine sledding game built with React, TypeScript, Three.js, and Vite. Existing downhill racing, vehicles, upgrades, boss races, and Snowdown gameplay remain the foundation.

## Phase 2 campaign

The career hub adds four ordered campaign regions: Frozen Valley, Icebreaker Canyon, Blizzard Peaks, and Wild Summit. Events reuse the current mountain course, boss roster, and Snowdown arena; this phase does not claim four new environments have been built.

Players earn event medals, one-time campaign rewards, XP, levels, reputation, achievements, and daily and weekly challenge rewards. Campaign progress is saved alongside existing player data, with defaults for older save files.

## Run locally

Requirements: Bun and a browser with WebGL 2.

```sh
bun install
bun run dev
```

## Checks

```sh
bun run lint
bun run test
bun run build
```

## Native mobile builds

The existing Vite game can be packaged for iOS and Android with Capacitor. The repository keeps the mobile wrapper in `mobile/`; platform projects are generated from that configuration so the web game remains the shared source. The default bundle identifier is `com.yungsain.slidewild`; verify it is available and change it before registering store listings if needed.

Requirements: Bun and Node.js 24+, Android Studio with the Android SDK for Android builds, and a Mac with Xcode 27 for iOS builds. Build and generate the platform projects:

```sh
bun install --frozen-lockfile
bun run build
cd mobile
npm install
npx cap add android
npx cap add ios
npx cap sync
```

Open `mobile/android` in Android Studio or `mobile/ios/App/App.xcworkspace` in Xcode to run on devices and configure signing. The `Native mobile builds` GitHub Actions workflow builds an Android debug APK and an unsigned iOS simulator app as smoke-test artifacts. These are not store-upload files. Store release still needs app icons, store metadata, developer-account signing, on-device review, and signed Play/App Store archives. Multiplayer needs the deployed WebSocket server URL entered in game settings.

## Monetization status

The project now has Capacitor wrapper configuration, but no Google Play Billing client, configured Play Console products, ad SDK, or provider accounts. The career hub explains that purchases and rewarded ads are unavailable in this build. The adapter boundary rejects unverified purchase and ad results; it does not grant fake purchases or ad rewards.

Real billing and ads still need configured products/ad units, backend purchase verification, provider callbacks, and device testing. Paid content is scoped to optional cosmetics; race progression and performance upgrades remain earnable through gameplay.
