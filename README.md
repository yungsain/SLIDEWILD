# SLIDEWILD

A browser based, physics driven alpine sledding game built with React, Three.js, TypeScript, and Vite. The prototype includes a downhill race, a Snowdown arena mode, ride upgrades and loadouts, unlockable outfits, and a Unity 6 production kit reference.

## Getting started

Requirements: [Bun](https://bun.sh/) and a browser with WebGL 2 support.

```sh
bun install
bun run dev
```

Open the local URL printed by Vite (normally http://localhost:3000). No API key or environment file is required for the current prototype.

## Commands

```sh
bun run dev      # Start the development server
bun run build    # Create a production build in dist/
bun run preview  # Preview the production build
bun run lint     # Run the TypeScript compiler checks
bun test         # Run the physics and Snowdown tests
```

## Controls

### Downhill race

- **A / D** or **← / →**: steer
- **W / ↑**: tuck
- **S / ↓**: brake
- **Shift** or **E**: boost
- **Space**: jump and perform tricks
- **R**: recover after a wipeout
- **P** or **Esc**: pause
- **M**: mute or unmute

### Snowdown

- **A / D** or **← / →**: steer
- **W / ↑** and **S / ↓**: drive and reverse
- **F**: fire
- **Q**: Shockwave Nova
- **Shift**: Nitro Ram
- **Space**: jump
- **P** or **Esc**: pause

Touch controls are available on small screens and can be toggled in the HUD.

## Project layout

- `src/App.tsx`: application state, menus, and progression
- `src/game/SlidewildScene.tsx`: Three.js scene, rendering, and game loop
- `src/game/physics.ts`, `ai.ts`, `snowdown.ts`, `terrain.ts`: simulation systems
- `src/components/`: HUD, garage, lobby, and Unity kit
- `src/game/*.test.ts`: simulation and progression tests
- `src/unity/unityBlueprintData.ts`: Unity production kit reference data

Player progress is saved in browser local storage.
