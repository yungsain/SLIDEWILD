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

## Monetization status

The browser project has no Android wrapper, Google Play Billing client, configured Play Console products, ad SDK, or provider accounts. The career hub explains that purchases and rewarded ads are unavailable in this build. The adapter boundary rejects unverified purchase and ad results; it does not grant fake purchases or ad rewards.

A real Android integration still needs an app wrapper, configured products/ad units, backend purchase verification, provider callbacks, and device testing. Paid content is scoped to optional cosmetics; race progression and performance upgrades remain earnable through gameplay.
