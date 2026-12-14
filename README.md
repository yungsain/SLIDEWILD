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

## Self-hosting

The server hosts the production web build and the multiplayer WebSocket endpoint on the same port. Set `PORT` for your platform and `WS_ALLOWED_ORIGINS` to a comma-separated list of trusted browser origins when the game is served from a separate domain. Same-origin browser connections are allowed by default; clients without an `Origin` header (such as native clients) are allowed.

Build and run with Docker:

```sh
docker build -t slidewild .
docker run --rm -p 3000:3000 -e PORT=3000 slidewild
```

The container exposes `/api/health` for platform health checks. Use a platform that supports persistent WebSocket connections; multiplayer room state is held in memory and resets on process restart, so use one server instance per deployment.

The build separates Three.js and other vendor modules into cacheable assets to reduce the initial entry chunk. CI checks the production bundle and test suite; this project still needs hands-on device and production-network testing before public launch.
