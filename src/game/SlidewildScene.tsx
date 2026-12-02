import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SlidewildAudio } from './audio';
import {
  computeBossGapMeters,
  computeStandings,
  createRaceRoster,
  getMountainBoss,
  resolveRacerCollisions,
  stepAiRacers,
} from './ai';
import {
  buildAlpineLodge,
  buildBoosterMesh,
  buildBossCrownAura,
  buildCampfire,
  buildFinishArch,
  buildIceArch,
  buildRampMesh,
  buildRideMesh,
  buildRiderRig,
  buildSkiLiftChair,
  buildSkiLiftPylon,
  buildSnowman,
  buildTimberBridge,
} from './models';
import {
  RIDES,
  SURFACE_MODIFIERS,
  createInitialPhysicsState,
  stepSledPhysics,
} from './physics';
import {
  RIDER_OUTFITS,
  computeRunCurrencyRewards,
  getDefaultSnowdownLobbySettings,
} from './progression';
import {
  SNOWDOWN_ARENA_RADIUS,
  SNOWDOWN_PILLARS,
  SNOWDOWN_RAMPS,
  arenaBaseHeightAt,
  arenaHeightAt,
  arenaSurfaceAt,
  computeSnowdownHud,
  computeSnowdownResult,
  createSnowdownState,
  stepSnowdownMatch,
} from './snowdown';
import {
  COURSE_BOOSTERS,
  COURSE_BRIDGES,
  COURSE_COINS,
  COURSE_FINISH_Z,
  COURSE_ICE_ARCH_ZS,
  COURSE_LENGTH,
  COURSE_OBSTACLES,
  COURSE_RAMPS,
  COURSE_SHORTCUTS,
  activeShortcutAt,
  activeZoneAt,
  baseTerrainHeightAt,
  groundHeightAt,
  shortcutBranchCenterX,
  surfaceAt,
  trailCenterX,
} from './terrain';
import {
  createContactShadowTexture,
  createFinishBannerTexture,
  createSnowBumpTexture,
  createSnowTrackTexture,
  createSnowflakeTexture,
  createWoodGrainTexture,
} from './textures';
import {
  AiRacerState,
  AtmosphereMode,
  BoosterType,
  BossId,
  GameSettings,
  GameState,
  HudSnapshot,
  InputState,
  RaceMode,
  RideId,
  RiderOutfitId,
  RunSummary,
  SnowdownHudSnapshot,
  SnowdownLobbySettings,
  SnowdownMatchResult,
  SnowdownState,
  VehicleUpgradeState,
} from './types';
import {
  computeEffectiveRideStats,
  createDefaultVehicleUpgradeState,
  getVisualSpecFromUpgrade,
} from './upgrades';

export interface TouchControlState {
  steer: number;
  tuck: boolean;
  brake: boolean;
  boost: boolean;
  jumpQueued: boolean;
  recoverQueued: boolean;
  fireQueued?: boolean;
  novaQueued?: boolean;
}

interface SlidewildSceneProps {
  gameState: GameState;
  rideId: RideId;
  vehicleUpgrade?: VehicleUpgradeState;
  outfitId: RiderOutfitId;
  raceMode?: RaceMode;
  activeBossId?: BossId | null;
  snowdownSettings?: SnowdownLobbySettings;
  settings: GameSettings;
  muted: boolean;
  runNonce: number;
  bestTime: number | null;
  touchControlsRef: React.MutableRefObject<TouchControlState>;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunFinish: (summary: RunSummary) => void;
  onSnowdownHudUpdate?: (snapshot: SnowdownHudSnapshot) => void;
  onSnowdownFinish?: (result: SnowdownMatchResult) => void;
}

// Pre-allocated scratch math objects (zero GC in animation loop)
const _camDesired = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export const SlidewildScene: React.FC<SlidewildSceneProps> = ({
  gameState,
  rideId,
  vehicleUpgrade,
  outfitId,
  raceMode = 'pack',
  activeBossId = 'boss_baron',
  snowdownSettings,
  settings,
  muted,
  runNonce,
  bestTime,
  touchControlsRef,
  onHudUpdate,
  onRunFinish,
  onSnowdownHudUpdate,
  onSnowdownFinish,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  const gameStateRef = useRef<GameState>(gameState);
  const rideIdRef = useRef<RideId>(rideId);
  const vehicleUpgradeRef = useRef<VehicleUpgradeState>(
    vehicleUpgrade ?? createDefaultVehicleUpgradeState(),
  );
  const outfitIdRef = useRef<RiderOutfitId>(outfitId);
  const raceModeRef = useRef<RaceMode>(raceMode);
  const activeBossIdRef = useRef<BossId | null>(activeBossId ?? 'boss_baron');
  const snowdownSettingsRef = useRef<SnowdownLobbySettings>(
    snowdownSettings ?? getDefaultSnowdownLobbySettings(),
  );
  const settingsRef = useRef<GameSettings>(settings);
  const mutedRef = useRef<boolean>(muted);
  const bestTimeRef = useRef<number | null>(bestTime);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onRunFinishRef = useRef(onRunFinish);
  const onSnowdownHudUpdateRef = useRef(onSnowdownHudUpdate);
  const onSnowdownFinishRef = useRef(onSnowdownFinish);

  const audioRef = useRef<SlidewildAudio | null>(null);
  const resetTriggerRef = useRef<(() => void) | null>(null);
  const swapRideMeshRef = useRef<((id: RideId) => void) | null>(null);
  const applyAtmosphereRef = useRef<((mode: AtmosphereMode) => void) | null>(null);
  const applyOutfitRef = useRef<((id: RiderOutfitId) => void) | null>(null);

  useEffect(() => {
    const prev = gameStateRef.current;
    gameStateRef.current = gameState;
    if (gameState === 'playing') {
      audioRef.current?.unlock();
      audioRef.current?.setPlayingActive(true);
      if (prev === 'title') {
        audioRef.current?.playStartWhoosh();
        if (raceModeRef.current === 'boss') {
          audioRef.current?.playBossHorn();
        }
      }
    } else {
      audioRef.current?.setPlayingActive(false);
      audioRef.current?.updateContinuous(false, 0, true, 'packed', 0);
    }
  }, [gameState]);

  useEffect(() => {
    rideIdRef.current = rideId;
    vehicleUpgradeRef.current = vehicleUpgrade ?? createDefaultVehicleUpgradeState();
    swapRideMeshRef.current?.(rideId);
  }, [rideId, vehicleUpgrade]);

  useEffect(() => {
    outfitIdRef.current = outfitId;
    applyOutfitRef.current?.(outfitId);
  }, [outfitId]);

  useEffect(() => {
    const changed =
      raceModeRef.current !== raceMode ||
      activeBossIdRef.current !== (activeBossId ?? 'boss_baron');
    raceModeRef.current = raceMode;
    activeBossIdRef.current = activeBossId ?? 'boss_baron';
    if (changed && gameStateRef.current === 'title') {
      resetTriggerRef.current?.();
    }
  }, [raceMode, activeBossId]);

  useEffect(() => {
    if (!snowdownSettings) return;
    snowdownSettingsRef.current = snowdownSettings;
    if (raceModeRef.current === 'snowdown' && gameStateRef.current === 'title') {
      resetTriggerRef.current?.();
    }
  }, [snowdownSettings]);

  useEffect(() => {
    const prevAtm = settingsRef.current.atmosphere;
    settingsRef.current = settings;
    audioRef.current?.setMusicEnabled(settings.musicEnabled);
    if (prevAtm !== settings.atmosphere) {
      applyAtmosphereRef.current?.(settings.atmosphere);
    }
  }, [settings]);

  useEffect(() => {
    mutedRef.current = muted;
    audioRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    bestTimeRef.current = bestTime;
  }, [bestTime]);

  useEffect(() => {
    onHudUpdateRef.current = onHudUpdate;
    onRunFinishRef.current = onRunFinish;
    onSnowdownHudUpdateRef.current = onSnowdownHudUpdate;
    onSnowdownFinishRef.current = onSnowdownFinish;
  }, [onHudUpdate, onRunFinish, onSnowdownHudUpdate, onSnowdownFinish]);

  useEffect(() => {
    if (runNonce > 0) {
      resetTriggerRef.current?.();
    }
  }, [runNonce]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    const fogColor = new THREE.Color(0xcce4fa);
    scene.background = fogColor;
    scene.fog = new THREE.FogExp2(0xcce4fa, 0.0024);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || 1280) / (container.clientHeight || 720),
      0.2,
      620,
    );

    // Warm alpine sun + cool sky/snow bounce fill
    const hemiLight = new THREE.HemisphereLight(0xa5d8ff, 0xe2e8f0, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sunLight.position.set(45, 75, 35);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 210;
    const d = 55;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Sky gradient dome
    const skyGeo = new THREE.SphereGeometry(480, 24, 16);
    const skyPos = skyGeo.attributes.position;
    const skyColors = new Float32Array(skyPos.count * 3);
    const colZenith = new THREE.Color(0x1d4ed8);
    const colMid = new THREE.Color(0x60a5fa);
    const colHorizon = new THREE.Color(0xdbeafe);
    const tmpCol = new THREE.Color();
    for (let i = 0; i < skyPos.count; i++) {
      const y = skyPos.getY(i);
      const h = THREE.MathUtils.clamp((y + 40) / 340, 0, 1);
      if (h < 0.35) {
        tmpCol.lerpColors(colHorizon, colMid, h / 0.35);
      } else {
        tmpCol.lerpColors(colMid, colZenith, (h - 0.35) / 0.65);
      }
      skyColors[i * 3] = tmpCol.r;
      skyColors[i * 3 + 1] = tmpCol.g;
      skyColors[i * 3 + 2] = tmpCol.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
    const skyMesh = new THREE.Mesh(
      skyGeo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.BackSide,
        fog: false,
      }),
    );
    scene.add(skyMesh);

    const applyAtmosphere = (atm: AtmosphereMode) => {
      if (atm === 'sunset') {
        fogColor.setHex(0xfed7aa);
        colZenith.setHex(0x4c1d95);
        colMid.setHex(0xfb7185);
        colHorizon.setHex(0xfed7aa);
        hemiLight.color.setHex(0xfecdd3);
        hemiLight.groundColor.setHex(0xcbd5e1);
        hemiLight.intensity = 0.82;
        sunLight.color.setHex(0xffb478);
        sunLight.intensity = 1.95;
        renderer.toneMappingExposure = 1.06;
      } else if (atm === 'twilight') {
        fogColor.setHex(0x334155);
        colZenith.setHex(0x020617);
        colMid.setHex(0x1e3a5f);
        colHorizon.setHex(0x475569);
        hemiLight.color.setHex(0x7dd3fc);
        hemiLight.groundColor.setHex(0xcbd5e1);
        hemiLight.intensity = 1.05;
        sunLight.color.setHex(0xbfdbfe);
        sunLight.intensity = 1.65;
        renderer.toneMappingExposure = 1.08;
      } else {
        fogColor.setHex(0xcce4fa);
        colZenith.setHex(0x1d4ed8);
        colMid.setHex(0x60a5fa);
        colHorizon.setHex(0xdbeafe);
        hemiLight.color.setHex(0xa5d8ff);
        hemiLight.groundColor.setHex(0xe2e8f0);
        hemiLight.intensity = 0.85;
        sunLight.color.setHex(0xfff1d6);
        sunLight.intensity = 1.85;
        renderer.toneMappingExposure = 1.08;
      }
      scene.background = fogColor;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(fogColor);
      }
      for (let i = 0; i < skyPos.count; i++) {
        const y = skyPos.getY(i);
        const h = THREE.MathUtils.clamp((y + 40) / 340, 0, 1);
        if (h < 0.35) {
          tmpCol.lerpColors(colHorizon, colMid, h / 0.35);
        } else {
          tmpCol.lerpColors(colMid, colZenith, (h - 0.35) / 0.65);
        }
        skyColors[i * 3] = tmpCol.r;
        skyColors[i * 3 + 1] = tmpCol.g;
        skyColors[i * 3 + 2] = tmpCol.b;
      }
      skyGeo.attributes.color.needsUpdate = true;
    };
    applyAtmosphereRef.current = (atm: AtmosphereMode) => {
      applyAtmosphere(atm);
      skyMesh.position.copy(camera.position);
      renderer.render(scene, camera);
    };
    applyAtmosphere(settingsRef.current.atmosphere);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const snowBumpTex = createSnowBumpTexture(maxAniso);
    const woodTex = createWoodGrainTexture(maxAniso);
    const bannerTex = createFinishBannerTexture(maxAniso);
    const contactShadowTex = createContactShadowTexture();
    const snowTrackTex = createSnowTrackTexture();
    const snowflakeTex = createSnowflakeTexture();

    // Build wide 2,200m (2.2 km) mountain terrain mesh covering main trail, 7 shortcuts, & free-roam valley
    const segX = 96;
    const segZ = 520;
    const widthX = 270;
    const minZ = COURSE_FINISH_Z - 95;
    const maxZ = 45;
    const spanZ = maxZ - minZ;

    const terrainGeo = new THREE.PlaneGeometry(widthX, spanZ, segX, segZ);
    terrainGeo.rotateX(-Math.PI * 0.5);

    const posAttr = terrainGeo.attributes.position;
    const vertColors = new Float32Array(posAttr.count * 3);

    const colPacked = new THREE.Color(0xffffff);
    const colShortcut = new THREE.Color(0xeefcf8);
    const colPowder = new THREE.Color(0xc7e0ff);
    const colIce = new THREE.Color(0x22d3ee);
    const colRock = new THREE.Color(0x94a3b8);
    const blendCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const localX = posAttr.getX(i);
      const localZ = posAttr.getZ(i);
      // Preserve +localZ direction so triangle winding remains strictly upward (+Y)
      const worldZ = minZ + (localZ + spanZ * 0.5);
      const cx = trailCenterX(worldZ);
      const worldX = cx + localX;
      const worldY = baseTerrainHeightAt(worldX, worldZ);

      posAttr.setXYZ(i, worldX, worldY, worldZ);

      const surf = surfaceAt(worldX, worldZ);
      const sc = activeShortcutAt(worldX, worldZ);
      if (surf === 'ice') {
        blendCol.copy(colIce);
      } else if (sc && sc.distFromBranchCenter <= sc.branch.halfWidth) {
        const t = THREE.MathUtils.smoothstep(
          sc.distFromBranchCenter,
          sc.branch.halfWidth * 0.55,
          sc.branch.halfWidth,
        );
        blendCol.lerpColors(colShortcut, colPowder, t);
      } else {
        const dist = Math.abs(localX);
        if (dist < 10.8) {
          blendCol.copy(colPacked);
        } else if (dist < 24.0) {
          const t = THREE.MathUtils.smoothstep(dist, 10.8, 22.0);
          blendCol.lerpColors(colPacked, colPowder, t);
        } else if (dist < 50.0) {
          blendCol.copy(colPowder);
        } else {
          const t = THREE.MathUtils.smoothstep(dist, 50.0, 78.0);
          blendCol.lerpColors(colPowder, colRock, t);
        }
      }

      vertColors[i * 3] = blendCol.r;
      vertColors[i * 3 + 1] = blendCol.g;
      vertColors[i * 3 + 2] = blendCol.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(vertColors, 3));
    terrainGeo.computeVertexNormals();

    const mountainWorldGroup = new THREE.Group();
    mountainWorldGroup.visible = raceModeRef.current !== 'snowdown';
    scene.add(mountainWorldGroup);

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.04,
      bumpMap: snowBumpTex,
      bumpScale: 0.11,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    mountainWorldGroup.add(terrainMesh);

    // Add terrain-conformed sculpted ramps (already built in world coordinates)
    for (const r of COURSE_RAMPS) {
      const rampGroup = buildRampMesh(r, woodTex);
      mountainWorldGroup.add(rampGroup);
    }

    // Add 20 distinct terrain-grounded Boosters (Turbo Pads, Nitro Gates, Air Geysers, Overdrive Rings)
    for (const booster of COURSE_BOOSTERS) {
      mountainWorldGroup.add(buildBoosterMesh(booster));
    }

    // Instanced Alpine Trail Guide Poles & Shortcut Gate Flags along the 2,200m mountain
    const mainPairCount = 74;
    const shortcutMarkers: { x: number; z: number; side: number; isShortcut: boolean }[] = [];
    for (const b of COURSE_SHORTCUTS) {
      const zSamples = [b.zStart - 8, b.zStart - (b.zStart - b.zEnd) * 0.35, b.zStart - (b.zStart - b.zEnd) * 0.65, b.zEnd + 8];
      for (const sz of zSamples) {
        const bx = shortcutBranchCenterX(b, sz);
        shortcutMarkers.push({ x: bx - b.halfWidth * 0.78, z: sz, side: -1, isShortcut: true });
        shortcutMarkers.push({ x: bx + b.halfWidth * 0.78, z: sz, side: 1, isShortcut: true });
      }
    }

    const totalPoleCount = mainPairCount * 2 + shortcutMarkers.length;
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.3, 6);
    poleGeo.translate(0, 1.15, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const flagGeo = new THREE.BoxGeometry(0.68, 0.4, 0.06);
    flagGeo.translate(0.34, 2.05, 0);
    const flagMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
    const trailPoles = new THREE.InstancedMesh(poleGeo, poleMat, totalPoleCount);
    const trailFlags = new THREE.InstancedMesh(flagGeo, flagMat, totalPoleCount);
    const flagCol = new THREE.Color();

    let poleIdx = 0;
    for (let i = 0; i < mainPairCount * 2; i++) {
      const z = -18 - Math.floor(i / 2) * 29.5;
      const side = i % 2 === 0 ? -1 : 1;
      const x = trailCenterX(z) + side * 14.2;
      const y = baseTerrainHeightAt(x, z) - 0.08;
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(0, side > 0 ? Math.PI : 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      trailPoles.setMatrixAt(poleIdx, _dummy.matrix);
      trailFlags.setMatrixAt(poleIdx, _dummy.matrix);
      flagCol.setHex(side < 0 ? 0xf97316 : 0x0284c7);
      trailFlags.setColorAt(poleIdx, flagCol);
      poleIdx++;
    }
    for (const sm of shortcutMarkers) {
      const y = baseTerrainHeightAt(sm.x, sm.z) - 0.08;
      _dummy.position.set(sm.x, y, sm.z);
      _dummy.rotation.set(0, sm.side > 0 ? Math.PI : 0, 0);
      _dummy.scale.setScalar(1.08);
      _dummy.updateMatrix();
      trailPoles.setMatrixAt(poleIdx, _dummy.matrix);
      trailFlags.setMatrixAt(poleIdx, _dummy.matrix);
      flagCol.setHex(0x10b981);
      trailFlags.setColorAt(poleIdx, flagCol);
      poleIdx++;
    }
    trailPoles.computeBoundingSphere();
    trailFlags.computeBoundingSphere();
    mountainWorldGroup.add(trailPoles, trailFlags);

    // Add Frostbite Summit Lodge, Campfire & Snowman on right-side overlook
    const summitLodge = buildAlpineLodge(woodTex);
    const lodgeZ = -10;
    const lodgeX = trailCenterX(lodgeZ) + 17.5;
    summitLodge.position.set(lodgeX, baseTerrainHeightAt(lodgeX, lodgeZ) - 0.35, lodgeZ);
    summitLodge.rotation.y = 0.52;
    mountainWorldGroup.add(summitLodge);

    const summitFire = buildCampfire(woodTex);
    const sfX = trailCenterX(-4) + 11.2;
    const sfZ = -5;
    summitFire.group.position.set(sfX, baseTerrainHeightAt(sfX, sfZ) - 0.05, sfZ);
    mountainWorldGroup.add(summitFire.group);

    const summitSnowman = buildSnowman();
    const smX = trailCenterX(-15) + 12.6;
    const smZ = -15;
    summitSnowman.position.set(smX, baseTerrainHeightAt(smX, smZ) - 0.06, smZ);
    summitSnowman.rotation.y = -0.6;
    mountainWorldGroup.add(summitSnowman);

    // Scenic Timber Bridges over glacial crossings & Crystalline Ice Archway
    for (const br of COURSE_BRIDGES) {
      const bridgeMesh = buildTimberBridge(br.z, br.width, br.length, woodTex);
      mountainWorldGroup.add(bridgeMesh);
    }

    for (const archZ of COURSE_ICE_ARCH_ZS) {
      const iceArchX = trailCenterX(archZ);
      const iceArch = buildIceArch();
      iceArch.position.set(
        iceArchX,
        baseTerrainHeightAt(iceArchX, archZ) - 0.15,
        archZ,
      );
      mountainWorldGroup.add(iceArch);
    }

    // Overhead Ski Lift Line running down the left flank of the 2.2 km mountain
    const liftCablePts: THREE.Vector3[] = [];
    for (let z = -35; z >= -2120; z -= 260) {
      const lx = trailCenterX(z) - 21.5;
      const ly = baseTerrainHeightAt(lx, z);
      const pylon = buildSkiLiftPylon();
      pylon.position.set(lx, ly - 0.2, z);
      mountainWorldGroup.add(pylon);
      liftCablePts.push(new THREE.Vector3(lx + 2.4, ly + 15.6, z));
    }
    const liftCurve = new THREE.CatmullRomCurve3(liftCablePts);
    const liftCable = new THREE.Mesh(
      new THREE.TubeGeometry(liftCurve, 120, 0.08, 6, false),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 }),
    );
    mountainWorldGroup.add(liftCable);

    const skiLiftChairs = [0.06, 0.2, 0.34, 0.48, 0.62, 0.76, 0.9].map((tOffset) => {
      const chair = buildSkiLiftChair();
      mountainWorldGroup.add(chair);
      return { chair, tOffset };
    });

    // Distant Alpine Mountain Peaks Ring surrounding the 2.2 km valley (continuous horizon)
    const peakCount = 44;
    const peakGeo = new THREE.ConeGeometry(48, 108, 6);
    peakGeo.translate(0, 50, 0);
    const peakPosAttr = peakGeo.attributes.position;
    const peakVertCols = new Float32Array(peakPosAttr.count * 3);
    const peakRockCol = new THREE.Color(0x64748b);
    const peakSnowCol = new THREE.Color(0xf1f5f9);
    for (let v = 0; v < peakPosAttr.count; v++) {
      const vy = peakPosAttr.getY(v);
      const t = THREE.MathUtils.clamp((vy - 36) / 48, 0, 1);
      blendCol.lerpColors(peakRockCol, peakSnowCol, t);
      peakVertCols[v * 3] = blendCol.r;
      peakVertCols[v * 3 + 1] = blendCol.g;
      peakVertCols[v * 3 + 2] = blendCol.b;
    }
    peakGeo.setAttribute('color', new THREE.BufferAttribute(peakVertCols, 3));
    const peakMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      flatShading: true,
    });
    const peakInst = new THREE.InstancedMesh(peakGeo, peakMat, peakCount);
    for (let i = 0; i < peakCount; i++) {
      const side = i < 38 ? (i % 2 === 0 ? -1 : 1) : 0;
      const pz =
        i < 38
          ? 25 - Math.floor(i / 2) * 122
          : COURSE_FINISH_Z - 165 - (i - 38) * 18;
      const px =
        side !== 0
          ? trailCenterX(pz) + side * (162 + (i % 3) * 28)
          : trailCenterX(COURSE_FINISH_Z) + ((i - 40.5) * 58);
      const py =
        baseTerrainHeightAt(
          trailCenterX(Math.max(COURSE_FINISH_Z, pz)),
          Math.max(COURSE_FINISH_Z, pz),
        ) - 24;
      _dummy.position.set(px, py, pz);
      _dummy.rotation.set(0, i * 0.9, 0);
      _dummy.scale.set(1 + (i % 3) * 0.28, 0.9 + (i % 4) * 0.24, 1 + (i % 3) * 0.28);
      _dummy.updateMatrix();
      peakInst.setMatrixAt(i, _dummy.matrix);
    }
    peakInst.computeBoundingSphere();
    mountainWorldGroup.add(peakInst);

    const finishX = trailCenterX(COURSE_FINISH_Z);
    const finishArch = buildFinishArch(woodTex, bannerTex);
    finishArch.position.set(
      finishX,
      baseTerrainHeightAt(finishX, COURSE_FINISH_Z) - 0.1,
      COURSE_FINISH_Z,
    );
    mountainWorldGroup.add(finishArch);

    const finishCabin = buildAlpineLodge(woodTex);
    const fcX = finishX + 19;
    const fcZ = COURSE_FINISH_Z - 14;
    finishCabin.position.set(fcX, baseTerrainHeightAt(fcX, fcZ) - 0.2, fcZ);
    finishCabin.rotation.y = 0.55;
    mountainWorldGroup.add(finishCabin);

    const finishFire = buildCampfire(woodTex);
    finishFire.group.position.set(
      finishX - 12,
      baseTerrainHeightAt(finishX - 12, COURSE_FINISH_Z - 8) - 0.05,
      COURSE_FINISH_Z - 8,
    );
    mountainWorldGroup.add(finishFire.group);

    // Instanced Alpine Pines (trunk + 2 snow-dusted foliage cones) & Boulders
    const pines = COURSE_OBSTACLES.filter((o) => o.kind === 'pine');
    const boulders = COURSE_OBSTACLES.filter((o) => o.kind === 'boulder');

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 2.2, 7);
    trunkGeo.translate(0, 1.1, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c3a21,
      roughness: 0.9,
    });
    const pineTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pines.length);
    pineTrunks.castShadow = !isSoftwareGl;

    const coneLowGeo = new THREE.ConeGeometry(1.9, 3.6, 8);
    coneLowGeo.translate(0, 3.3, 0);
    const coneTopGeo = new THREE.ConeGeometry(1.35, 3.1, 8);
    coneTopGeo.translate(0, 5.1, 0);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
    });
    const pineLow = new THREE.InstancedMesh(coneLowGeo, foliageMat, pines.length);
    const pineTop = new THREE.InstancedMesh(coneTopGeo, foliageMat, pines.length);
    pineLow.castShadow = !isSoftwareGl;
    pineTop.castShadow = !isSoftwareGl;

    const foliageColor = new THREE.Color();
    pines.forEach((p, idx) => {
      const y = baseTerrainHeightAt(p.x, p.z) - 0.15;
      _dummy.position.set(p.x, y, p.z);
      _dummy.rotation.set(0, (idx * 1.7) % (Math.PI * 2), 0);
      _dummy.scale.setScalar(p.scale);
      _dummy.updateMatrix();
      pineTrunks.setMatrixAt(idx, _dummy.matrix);
      pineLow.setMatrixAt(idx, _dummy.matrix);
      pineTop.setMatrixAt(idx, _dummy.matrix);

      // Deep alpine evergreen spruce contrast against bright snow
      foliageColor.setHSL(0.39 + (idx % 4) * 0.01, 0.54, 0.16 + (idx % 3) * 0.03);
      pineLow.setColorAt(idx, foliageColor);
      foliageColor.lerp(colPacked, 0.25);
      pineTop.setColorAt(idx, foliageColor);
    });
    pineTrunks.computeBoundingSphere();
    pineLow.computeBoundingSphere();
    pineTop.computeBoundingSphere();
    mountainWorldGroup.add(pineTrunks, pineLow, pineTop);

    const boulderGeo = new THREE.DodecahedronGeometry(1.15, 0);
    boulderGeo.translate(0, 0.75, 0);
    const boulderMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.06,
      flatShading: true,
    });
    const boulderInst = new THREE.InstancedMesh(boulderGeo, boulderMat, boulders.length);
    boulderInst.castShadow = !isSoftwareGl;
    boulderInst.receiveShadow = true;

    const rockTint = new THREE.Color();
    boulders.forEach((b, idx) => {
      const y = baseTerrainHeightAt(b.x, b.z) - 0.2;
      _dummy.position.set(b.x, y, b.z);
      _dummy.rotation.set(idx * 0.4, idx * 1.1, idx * 0.3);
      _dummy.scale.set(b.scale * 1.15, b.scale * 0.85, b.scale * 1.05);
      _dummy.updateMatrix();
      boulderInst.setMatrixAt(idx, _dummy.matrix);
      rockTint.setHSL(0.58, 0.1, 0.42 + (idx % 4) * 0.06);
      boulderInst.setColorAt(idx, rockTint);
    });
    boulderInst.computeBoundingSphere();
    mountainWorldGroup.add(boulderInst);

    // Alpine Coins (InstancedMesh updated only when spinning or collected)
    const coinGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.14, 14);
    coinGeo.rotateX(Math.PI * 0.5);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      roughness: 0.24,
      metalness: 0.85,
    });
    const coinInst = new THREE.InstancedMesh(coinGeo, coinMat, COURSE_COINS.length);
    mountainWorldGroup.add(coinInst);

    // Player Group + Contact Shadow + Rider + Active Ride
    const playerGroup = new THREE.Group();
    scene.add(playerGroup);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 2.8),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.5,
      }),
    );
    contactShadow.rotation.x = -Math.PI * 0.5;
    scene.add(contactShadow);

    const initOutfit = RIDER_OUTFITS[outfitIdRef.current] || RIDER_OUTFITS.crimson;
    const riderRig = buildRiderRig(initOutfit.jacketColor, initOutfit.beanieColor);
    riderRig.root.position.set(0, 0.18, 0.05);
    playerGroup.add(riderRig.root);

    applyOutfitRef.current = (id: RiderOutfitId) => {
      const o = RIDER_OUTFITS[id] || RIDER_OUTFITS.crimson;
      riderRig.setOutfitColors(o.jacketColor, o.beanieColor);
      skyMesh.position.copy(camera.position);
      renderer.render(scene, camera);
    };

    // Dynamic Sled Snow Carve Tracks (soft twin-runner ring-buffered InstancedMesh)
    const TRACK_COUNT = 160;
    const trackGeo = new THREE.PlaneGeometry(1.15, 2.2);
    trackGeo.rotateX(-Math.PI * 0.5);
    const trackMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: snowTrackTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const trackInst = new THREE.InstancedMesh(trackGeo, trackMat, TRACK_COUNT);
    trackInst.frustumCulled = false;
    for (let i = 0; i < TRACK_COUNT; i++) {
      _dummy.position.set(0, -999, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      trackInst.setMatrixAt(i, _dummy.matrix);
    }
    trackInst.instanceMatrix.needsUpdate = true;
    mountainWorldGroup.add(trackInst);
    let trackCursor = 0;
    let lastTrackX = 0;
    let lastTrackZ = 0;

    // =========================================================================
    // SNOWDOWN: LAST RIDER — Dedicated Independent 3D Glacier Crater Arena
    // =========================================================================
    const snowdownWorldGroup = new THREE.Group();
    snowdownWorldGroup.visible = raceModeRef.current === 'snowdown';
    scene.add(snowdownWorldGroup);

    const arenaGeo = new THREE.PlaneGeometry(248, 248, 92, 92);
    arenaGeo.rotateX(-Math.PI * 0.5);
    const arenaPos = arenaGeo.attributes.position;
    const arenaCols = new Float32Array(arenaPos.count * 3);
    for (let i = 0; i < arenaPos.count; i++) {
      const ax = arenaPos.getX(i);
      const az = arenaPos.getZ(i);
      const ay = arenaBaseHeightAt(ax, az);
      arenaPos.setXYZ(i, ax, ay, az);
      const surf = arenaSurfaceAt(ax, az);
      if (surf === 'ice') blendCol.copy(colIce);
      else if (surf === 'rock') blendCol.copy(colRock);
      else if (surf === 'powder') blendCol.copy(colPowder);
      else blendCol.copy(colPacked);
      arenaCols[i * 3] = blendCol.r;
      arenaCols[i * 3 + 1] = blendCol.g;
      arenaCols[i * 3 + 2] = blendCol.b;
    }
    arenaGeo.setAttribute('color', new THREE.BufferAttribute(arenaCols, 3));
    arenaGeo.computeVertexNormals();
    const arenaTerrainMesh = new THREE.Mesh(
      arenaGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.66,
        metalness: 0.05,
        bumpMap: snowBumpTex,
        bumpScale: 0.1,
      }),
    );
    arenaTerrainMesh.receiveShadow = true;
    snowdownWorldGroup.add(arenaTerrainMesh);

    // Arena Kicker Ramps (4 cardinal launch ramps)
    const arenaRampDeckMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodTex,
      roughness: 0.72,
    });
    const arenaRampRailMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.25,
      roughness: 0.22,
    });
    for (const ar of SNOWDOWN_RAMPS) {
      const rGrp = new THREE.Group();
      rGrp.position.set(ar.x, arenaBaseHeightAt(ar.x, ar.z), ar.z);
      rGrp.rotation.y = ar.yaw;
      const slopeAngle = Math.atan2(ar.height, ar.length);
      const plankLen = Math.hypot(ar.length, ar.height);
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(ar.width, 0.24, plankLen),
        arenaRampDeckMat,
      );
      deck.position.set(0, ar.height * 0.5 - 0.05, 0);
      deck.rotation.x = slopeAngle;
      deck.receiveShadow = true;
      deck.castShadow = true;
      rGrp.add(deck);
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.36, plankLen),
          arenaRampRailMat,
        );
        rail.position.set(side * (ar.width * 0.48), ar.height * 0.5 + 0.1, 0);
        rail.rotation.x = slopeAngle;
        rGrp.add(rail);
      }
      snowdownWorldGroup.add(rGrp);
    }

    // Arena Cover Pillars & Giant Pines
    const basaltMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.88,
      flatShading: true,
    });
    const snowCapMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.8,
    });
    for (const p of SNOWDOWN_PILLARS) {
      const py = arenaBaseHeightAt(p.x, p.z) - 0.15;
      if (p.kind === 'basalt') {
        const colMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(p.radius * 0.82, p.radius * 1.06, p.height, 7),
          basaltMat,
        );
        colMesh.position.set(p.x, py + p.height * 0.5, p.z);
        colMesh.castShadow = !isSoftwareGl;
        colMesh.receiveShadow = true;
        snowdownWorldGroup.add(colMesh);

        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(p.radius * 0.88, 0.9, 7),
          snowCapMat,
        );
        cap.position.set(p.x, py + p.height + 0.35, p.z);
        snowdownWorldGroup.add(cap);
      } else {
        const pGrp = new THREE.Group();
        pGrp.position.set(p.x, py, p.z);
        const tr = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.65, 2.5, 7),
          new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 }),
        );
        tr.position.y = 1.25;
        pGrp.add(tr);
        const c1 = new THREE.Mesh(
          new THREE.ConeGeometry(p.radius * 1.15, 3.8, 8),
          new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.82 }),
        );
        c1.position.y = 3.8;
        pGrp.add(c1);
        const c2 = new THREE.Mesh(
          new THREE.ConeGeometry(p.radius * 0.82, 3.2, 8),
          new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 }),
        );
        c2.position.y = 5.8;
        pGrp.add(c2);
        snowdownWorldGroup.add(pGrp);
      }
    }

    // Surrounding Glacier Crater Rim Mountains (24 perimeter peaks)
    const rimPeakCount = 24;
    const rimPeaks = new THREE.InstancedMesh(peakGeo, peakMat, rimPeakCount);
    for (let i = 0; i < rimPeakCount; i++) {
      const ang = (i / rimPeakCount) * Math.PI * 2;
      const rad = 136 + (i % 3) * 18;
      _dummy.position.set(Math.cos(ang) * rad, -8, Math.sin(ang) * rad);
      _dummy.rotation.set(0, ang + i * 0.4, 0);
      const sc = 0.85 + (i % 4) * 0.22;
      _dummy.scale.set(sc, sc * 0.95, sc);
      _dummy.updateMatrix();
      rimPeaks.setMatrixAt(i, _dummy.matrix);
    }
    rimPeaks.computeBoundingSphere();
    snowdownWorldGroup.add(rimPeaks);

    // Shrinking Blizzard Storm Wall + Ground Ring
    const stormWallMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const stormWallMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 28, 48, 1, true),
      stormWallMat,
    );
    stormWallMesh.position.y = 11;
    snowdownWorldGroup.add(stormWallMesh);

    const stormGroundRing = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.014, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0xfb7185 }),
    );
    stormGroundRing.rotation.x = Math.PI * 0.5;
    stormGroundRing.position.y = 1.6;
    snowdownWorldGroup.add(stormGroundRing);

    // Expanding Shockwave Nova Ring VFX
    const arenaNovaRing = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.16, 10, 36),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
      }),
    );
    arenaNovaRing.rotation.x = Math.PI * 0.5;
    arenaNovaRing.visible = false;
    snowdownWorldGroup.add(arenaNovaRing);

    // Pre-allocated Frost Bolt / Snowball Projectile Pool (28 spheres)
    const PROJ_POOL_SIZE = 28;
    const projGeo = new THREE.SphereGeometry(0.46, 10, 8);
    const projMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    });
    const arenaProjMeshes: THREE.Mesh[] = Array.from({ length: PROJ_POOL_SIZE }, () => {
      const m = new THREE.Mesh(projGeo, projMat);
      m.visible = false;
      snowdownWorldGroup.add(m);
      return m;
    });

    // Arena Booster Pickup Crystals
    interface ArenaPickupVisual {
      id: string;
      group: THREE.Group;
      crystal: THREE.Mesh;
    }
    let arenaPickupVisuals: ArenaPickupVisual[] = [];
    const pickupColors: Partial<Record<BoosterType, number>> = {
      invincible_shield: 0xfacc15,
      powder_shield: 0xf59e0b,
      hyper_boost: 0xf43f5e,
      shockwave_pulse: 0xa855f7,
      gravity_flip: 0xc084fc,
      turbo_pad: 0x38bdf8,
    };
    const rebuildArenaPickups = (sdState: SnowdownState) => {
      for (const old of arenaPickupVisuals) {
        snowdownWorldGroup.remove(old.group);
      }
      arenaPickupVisuals = sdState.pickups.map((p) => {
        const g = new THREE.Group();
        const colHex = pickupColors[p.type] ?? 0x38bdf8;
        const pad = new THREE.Mesh(
          new THREE.TorusGeometry(1.4, 0.12, 8, 22),
          new THREE.MeshStandardMaterial({
            color: colHex,
            emissive: colHex,
            emissiveIntensity: 1.1,
          }),
        );
        pad.rotation.x = Math.PI * 0.5;
        pad.position.y = 0.12;
        g.add(pad);
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.68, 0),
          new THREE.MeshStandardMaterial({
            color: colHex,
            emissive: colHex,
            emissiveIntensity: 1.45,
            roughness: 0.16,
          }),
        );
        crystal.position.y = 1.45;
        g.add(crystal);
        g.position.set(p.x, arenaBaseHeightAt(p.x, p.z) + 0.05, p.z);
        snowdownWorldGroup.add(g);
        return { id: p.id, group: g, crystal };
      });
    };

    // Player Invincible Shield Bubble (used in Snowdown when invincibleTimer > 0)
    const playerShieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.38, 18, 14),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      }),
    );
    playerShieldBubble.position.y = 0.65;
    playerShieldBubble.visible = false;
    playerGroup.add(playerShieldBubble);

    const disposeGroupMeshes = (grp: THREE.Object3D) => {
      grp.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
          else m.material.dispose();
        }
      });
    };

    const positionRiderForRide = (rigRoot: THREE.Group, rId: RideId) => {
      const stance = RIDES[rId]?.ridingStance;
      if (stance === 'standing' || rId === 'snowboard') {
        rigRoot.rotation.y = Math.PI * 0.38;
        rigRoot.position.set(0, 0.12, 0);
      } else if (stance === 'pod' || rId === 'anti_grav_pod') {
        rigRoot.rotation.y = 0;
        rigRoot.position.set(0, 0.25, 0.02);
      } else if (rId === 'snow_tube') {
        rigRoot.rotation.y = 0;
        rigRoot.position.set(0, 0.18, 0.06);
      } else {
        rigRoot.rotation.y = 0;
        rigRoot.position.set(0, 0.18, 0.05);
      }
    };

    positionRiderForRide(riderRig.root, rideIdRef.current);

    let activeRideMesh = buildRideMesh(
      rideIdRef.current,
      woodTex,
      getVisualSpecFromUpgrade(vehicleUpgradeRef.current),
    );
    playerGroup.add(activeRideMesh);

    interface AiVisualEntry {
      group: THREE.Group;
      rig: ReturnType<typeof buildRiderRig>;
      rideMesh: THREE.Group;
      shadow: THREE.Mesh;
      bossAura: THREE.Group | null;
    }

    let aiVisuals: AiVisualEntry[] = [];

    const rebuildAiVisuals = (racers: AiRacerState[]) => {
      for (const old of aiVisuals) {
        mountainWorldGroup.remove(old.group);
        disposeGroupMeshes(old.group);
        mountainWorldGroup.remove(old.shadow);
        old.shadow.geometry.dispose();
        (old.shadow.material as THREE.Material).dispose();
      }
      aiVisuals = racers.map((ai) => {
        const profile = ai.profile;
        const group = new THREE.Group();
        const rig = buildRiderRig(profile.jacketColor, profile.beanieColor);
        positionRiderForRide(rig.root, profile.rideId);
        group.add(rig.root);

        const aiUpgrade = {
          ...createDefaultVehicleUpgradeState(),
          evolutionLevel: profile.evolutionLevel ?? 1,
        };
        const rideMesh = buildRideMesh(
          profile.rideId,
          woodTex,
          getVisualSpecFromUpgrade(aiUpgrade),
        );
        group.add(rideMesh);

        let bossAura: THREE.Group | null = null;
        if (profile.isBoss && profile.bossId) {
          const bossMeta = getMountainBoss(profile.bossId);
          bossAura = buildBossCrownAura(bossMeta.accentHex);
          group.add(bossAura);
        }

        mountainWorldGroup.add(group);

        const shadow = new THREE.Mesh(
          new THREE.PlaneGeometry(2.3, 2.7),
          new THREE.MeshBasicMaterial({
            map: contactShadowTex,
            transparent: true,
            depthWrite: false,
            opacity: 0.45,
          }),
        );
        shadow.rotation.x = -Math.PI * 0.5;
        mountainWorldGroup.add(shadow);

        const ap = ai.physics;
        group.position.set(ap.x, ap.y, ap.z);
        group.rotation.set(ap.pitch, ap.yaw, ap.roll, 'YXZ');
        shadow.position.set(ap.x, groundHeightAt(ap.x, ap.z) + 0.03, ap.z);

        return { group, rig, rideMesh, shadow, bossAura };
      });
    };

    interface SnowdownVisualEntry {
      id: string;
      group: THREE.Group;
      rig: ReturnType<typeof buildRiderRig>;
      rideMesh: THREE.Group;
      shadow: THREE.Mesh;
      hpGroup: THREE.Group;
      hpFill: THREE.Mesh;
      shieldBubble: THREE.Mesh;
    }

    let snowdownVisuals: SnowdownVisualEntry[] = [];

    const rebuildSnowdownVisuals = (sdState: SnowdownState) => {
      for (const old of snowdownVisuals) {
        snowdownWorldGroup.remove(old.group);
        disposeGroupMeshes(old.group);
        snowdownWorldGroup.remove(old.shadow);
        old.shadow.geometry.dispose();
        (old.shadow.material as THREE.Material).dispose();
      }
      snowdownVisuals = sdState.combatants
        .filter((c) => !c.isPlayer)
        .map((c) => {
          const group = new THREE.Group();
          const rig = buildRiderRig(c.jacketColor, c.beanieColor);
          positionRiderForRide(rig.root, c.rideId);
          group.add(rig.root);

          const upg = {
            ...createDefaultVehicleUpgradeState(),
            evolutionLevel: c.evolutionLevel,
          };
          const rideMesh = buildRideMesh(
            c.rideId,
            woodTex,
            getVisualSpecFromUpgrade(upg),
          );
          group.add(rideMesh);

          const hpGroup = new THREE.Group();
          hpGroup.position.set(0, 2.25, 0);
          const hpBg = new THREE.Mesh(
            new THREE.PlaneGeometry(1.75, 0.22),
            new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
          );
          hpGroup.add(hpBg);
          const hpFill = new THREE.Mesh(
            new THREE.PlaneGeometry(1.65, 0.14),
            new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide }),
          );
          hpFill.position.z = 0.01;
          hpGroup.add(hpFill);
          group.add(hpGroup);

          const shieldBubble = new THREE.Mesh(
            new THREE.SphereGeometry(1.35, 16, 12),
            new THREE.MeshBasicMaterial({
              color: 0xfacc15,
              transparent: true,
              opacity: 0.2,
              depthWrite: false,
            }),
          );
          shieldBubble.position.y = 0.65;
          shieldBubble.visible = false;
          group.add(shieldBubble);

          snowdownWorldGroup.add(group);

          const shadow = new THREE.Mesh(
            new THREE.PlaneGeometry(2.3, 2.7),
            new THREE.MeshBasicMaterial({
              map: contactShadowTex,
              transparent: true,
              depthWrite: false,
              opacity: 0.45,
            }),
          );
          shadow.rotation.x = -Math.PI * 0.5;
          snowdownWorldGroup.add(shadow);

          group.position.set(c.x, c.y, c.z);
          group.rotation.set(c.pitch, c.yaw, c.roll, 'YXZ');
          shadow.position.set(c.x, arenaHeightAt(c.x, c.z) + 0.03, c.z);

          return { id: c.id, group, rig, rideMesh, shadow, hpGroup, hpFill, shieldBubble };
        });
    };

    swapRideMeshRef.current = (newRideId: RideId) => {
      playerGroup.remove(activeRideMesh);
      disposeGroupMeshes(activeRideMesh);
      activeRideMesh = buildRideMesh(
        newRideId,
        woodTex,
        getVisualSpecFromUpgrade(vehicleUpgradeRef.current),
      );
      playerGroup.add(activeRideMesh);
      positionRiderForRide(riderRig.root, newRideId);
      skyMesh.position.copy(camera.position);
      renderer.render(scene, camera);
    };

    // Zero-GC Pooled Particle System (Ambient Snow + Sled Powder Spray)
    const PARTICLE_COUNT = 260;
    const pPositions = new Float32Array(PARTICLE_COUNT * 3);
    const pVel = new Float32Array(PARTICLE_COUNT * 3);
    const pLife = new Float32Array(PARTICLE_COUNT);
    const pIsSpray = new Uint8Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const isSpray = i < 110;
      pIsSpray[i] = isSpray ? 1 : 0;
      if (isSpray) {
        pLife[i] = 0;
        pPositions[i * 3 + 1] = -999;
      } else {
        pLife[i] = 1;
        pPositions[i * 3] = (Math.random() - 0.5) * 45;
        pPositions[i * 3 + 1] = Math.random() * 22;
        pPositions[i * 3 + 2] = (Math.random() - 0.5) * 55;
        pVel[i * 3] = (Math.random() - 0.5) * 1.4;
        pVel[i * 3 + 1] = -2.2 - Math.random() * 1.8;
        pVel[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
      }
    }

    const particleGeo = new THREE.BufferGeometry();
    const particlePosAttr = new THREE.BufferAttribute(pPositions, 3);
    particlePosAttr.setUsage(THREE.DynamicDrawUsage);
    particleGeo.setAttribute('position', particlePosAttr);

    const particleMat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: snowflakeTex,
      size: 0.52,
      transparent: true,
      opacity: 0.88,
      alphaTest: 0.04,
      depthWrite: false,
    });
    const particleSystem = new THREE.Points(particleGeo, particleMat);
    particleSystem.frustumCulled = false;
    scene.add(particleSystem);

    let sprayCursor = 0;
    const spawnSpray = (px: number, py: number, pz: number, vx: number, vz: number, count: number) => {
      for (let k = 0; k < count; k++) {
        const i = sprayCursor;
        sprayCursor = (sprayCursor + 1) % 110;
        pPositions[i * 3] = px + (Math.random() - 0.5) * 0.9;
        pPositions[i * 3 + 1] = py + 0.25 + Math.random() * 0.3;
        pPositions[i * 3 + 2] = pz + (Math.random() - 0.5) * 0.9;
        pVel[i * 3] = -vx * 0.22 + (Math.random() - 0.5) * 4.5;
        pVel[i * 3 + 1] = 2.4 + Math.random() * 3.4;
        pVel[i * 3 + 2] = -vz * 0.22 + (Math.random() - 0.5) * 4.5;
        pLife[i] = 0.45 + Math.random() * 0.35;
      }
    };

    const getInitMaxBoost = () =>
      computeEffectiveRideStats(RIDES[rideIdRef.current], vehicleUpgradeRef.current).boostCapacity;

    // Physics State, AI Racers, Snowdown Arena State & Audio
    let phys = createInitialPhysicsState(getInitMaxBoost());
    let aiRacers = createRaceRoster(raceModeRef.current, activeBossIdRef.current);
    let snowdownState = createSnowdownState(
      rideIdRef.current,
      vehicleUpgradeRef.current,
      outfitIdRef.current,
      snowdownSettingsRef.current,
    );
    rebuildAiVisuals(aiRacers);
    rebuildSnowdownVisuals(snowdownState);
    rebuildArenaPickups(snowdownState);
    const audio = new SlidewildAudio();
    audio.setMuted(mutedRef.current);
    audio.setMusicEnabled(settingsRef.current.musicEnabled);
    audioRef.current = audio;

    let cameraTrauma = 0;
    let hudEmitAccum = 0;
    let finishReported = false;
    let tourClock = 0;
    let squashY = 1;
    let squashXZ = 1;
    let prevLeaderId = 'player';
    let calloutBanner = '';
    let calloutTimer = 0;

    const triggerCallout = (msg: string, duration = 3.2) => {
      calloutBanner = msg;
      calloutTimer = duration;
    };

    if (raceModeRef.current === 'boss') {
      const bossMeta = getMountainBoss(activeBossIdRef.current);
      triggerCallout(`${bossMeta.name}: "${bossMeta.introQuote}"`, 3.8);
    }

    // Initialize camera at active mode overlook
    if (raceModeRef.current === 'snowdown') {
      const sp = snowdownState.combatants[0];
      _camDesired.set(sp.x + 10, sp.y + 7.5, sp.z + 12);
      camera.position.copy(_camDesired);
      camera.lookAt(0, 2.5, 0);
    } else {
      _camDesired.set(phys.x + 8, phys.y + 5.5, phys.z + 9);
      camera.position.copy(_camDesired);
      camera.lookAt(phys.x, phys.y + 1, phys.z - 14);
    }

    resetTriggerRef.current = () => {
      const isSnowdown = raceModeRef.current === 'snowdown';
      mountainWorldGroup.visible = !isSnowdown;
      snowdownWorldGroup.visible = isSnowdown;
      playerShieldBubble.visible = false;

      phys = createInitialPhysicsState(getInitMaxBoost());
      aiRacers = createRaceRoster(raceModeRef.current, activeBossIdRef.current);
      snowdownState = createSnowdownState(
        rideIdRef.current,
        vehicleUpgradeRef.current,
        outfitIdRef.current,
        snowdownSettingsRef.current,
      );
      rebuildAiVisuals(aiRacers);
      rebuildSnowdownVisuals(snowdownState);
      rebuildArenaPickups(snowdownState);
      for (const pm of arenaProjMeshes) pm.visible = false;
      arenaNovaRing.visible = false;

      cameraTrauma = 0;
      finishReported = false;
      hudEmitAccum = 99;
      squashY = 1;
      squashXZ = 1;
      prevLeaderId = 'player';
      calloutBanner = '';
      calloutTimer = 0;

      if (!isSnowdown) {
        if (raceModeRef.current === 'boss') {
          const bossMeta = getMountainBoss(activeBossIdRef.current);
          triggerCallout(`${bossMeta.name}: "${bossMeta.introQuote}"`, 3.8);
        } else {
          const firstAi = aiRacers[0]?.profile;
          if (firstAi?.calloutStart) {
            triggerCallout(firstAi.calloutStart, 2.8);
          }
        }
      }

      lastTrackX = phys.x;
      lastTrackZ = phys.z;
      for (let i = 0; i < TRACK_COUNT; i++) {
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        trackInst.setMatrixAt(i, _dummy.matrix);
      }
      trackInst.instanceMatrix.needsUpdate = true;

      if (isSnowdown) {
        const sp = snowdownState.combatants[0];
        playerGroup.position.set(sp.x, sp.y, sp.z);
        playerGroup.rotation.set(sp.pitch, sp.yaw, sp.roll, 'YXZ');
        contactShadow.position.set(sp.x, arenaHeightAt(sp.x, sp.z) + 0.03, sp.z);
        stormWallMesh.scale.set(snowdownState.stormRadius, 1, snowdownState.stormRadius);
        stormGroundRing.scale.setScalar(snowdownState.stormRadius);
        if (gameStateRef.current === 'title') {
          _camDesired.set(sp.x + 12, sp.y + 8, sp.z + 14);
          camera.position.copy(_camDesired);
          camera.lookAt(0, 2.4, 0);
        } else {
          _camDesired.set(sp.x, sp.y + 4.8, sp.z + 10.5);
          camera.position.copy(_camDesired);
          camera.lookAt(0, 1.5, 0);
        }
        onSnowdownHudUpdateRef.current?.(computeSnowdownHud(snowdownState));
      } else {
        playerGroup.position.set(phys.x, phys.y, phys.z);
        playerGroup.rotation.set(phys.pitch, phys.yaw, phys.roll, 'YXZ');
        contactShadow.position.set(phys.x, groundHeightAt(phys.x, phys.z) + 0.03, phys.z);
        if (gameStateRef.current === 'title') {
          const angle = Math.sin(tourClock * 0.35) * 0.55;
          _camDesired.set(
            phys.x + Math.sin(angle) * 11,
            phys.y + 4.8 + Math.sin(tourClock * 0.5) * 0.6,
            phys.z + 9.5,
          );
          camera.position.copy(_camDesired);
          _camLookTarget.set(phys.x, phys.y + 1.1, phys.z - 12);
          camera.lookAt(_camLookTarget);
        } else {
          _camDesired.set(phys.x, phys.y + 4.2, phys.z + 8.5);
          camera.position.copy(_camDesired);
          _camLookTarget.set(phys.x, phys.y + 1.05, phys.z - 7);
          camera.lookAt(_camLookTarget);
        }
        emitHudSnapshot();
      }
      skyMesh.position.copy(camera.position);
      renderer.render(scene, camera);
    };

    // Unified Keyboard Input Listener
    const keys = new Set<string>();
    let jumpQueuedKb = false;
    let recoverQueuedKb = false;
    let fireQueuedKb = false;
    let novaQueuedKb = false;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const code = e.code;
      keys.add(code);
      if (code === 'Space') jumpQueuedKb = true;
      if (code === 'KeyR') recoverQueuedKb = true;
      if (code === 'KeyF') fireQueuedKb = true;
      if (code === 'KeyQ') novaQueuedKb = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const clearKeys = () => {
      keys.clear();
      jumpQueuedKb = false;
      recoverQueuedKb = false;
      fireQueuedKb = false;
      novaQueuedKb = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', clearKeys);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Software-WebGL-safe Animation Loop
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const BOOSTER_LABELS: Record<BoosterType, string> = {
      turbo_pad: 'Turbo Pad',
      nitro_gate: 'Nitro Stream',
      air_geyser: 'Air Geyser',
      powder_shield: 'Overdrive Shield',
      hyper_boost: 'Hyper Boost',
      mega_ramp: 'Mega Launch',
      magnet_field: 'Coin Magnet',
      shockwave_pulse: 'Shockwave Pulse',
      invincible_shield: 'Invincible Shield',
      gravity_flip: 'Zero-G Float',
      ice_path: 'Ice Glide',
      warp_portal: 'Warp Jump!',
    };

    function emitHudSnapshot() {
      const speedKmh = Math.round(Math.hypot(phys.vx, phys.vz) * 3.6);
      const progress = THREE.MathUtils.clamp(phys.distanceDownhill / COURSE_LENGTH, 0, 1);
      const standings = computeStandings(phys, rideIdRef.current, aiRacers);
      const playerStanding = standings.find((s) => s.isPlayer);
      const boostLabel = phys.activeBoostType
        ? BOOSTER_LABELS[phys.activeBoostType]
        : '';
      const bossEntry = aiRacers.find((a) => a.profile.isBoss);

      onHudUpdateRef.current({
        speedKmh,
        surface: phys.surface,
        surfaceLabel: SURFACE_MODIFIERS[phys.surface].label,
        elapsedTime: phys.elapsedTime,
        progress,
        place: playerStanding ? playerStanding.place : 1,
        totalRacers: standings.length,
        activeZone: activeZoneAt(phys.x, phys.z),
        score: phys.score,
        comboCount: phys.trick.comboCount,
        coins: phys.coinsCollected,
        crashes: phys.crashCount,
        grounded: phys.grounded,
        airTime: phys.trick.airTime,
        pendingTrickScore: phys.trick.pendingScore,
        trickBanner: phys.trick.lastTrickBannerTimer > 0 ? phys.trick.lastTrickLabel : '',
        ragdollActive: phys.ragdollTimer > 0,
        ragdollProgress: phys.ragdollTimer > 0 ? phys.ragdollTimer / 2.0 : 0,
        boostActive: phys.boostTimer > 0 || phys.manualBoostActive,
        boostType: phys.activeBoostType,
        boostLabel: phys.manualBoostActive && phys.boostTimer <= 0 ? 'Nitro Burst' : boostLabel,
        boostTimeRemaining: Math.max(0, phys.boostTimer),
        boostEnergyPct: Math.round((phys.boostEnergy / Math.max(1, phys.maxBoostEnergy)) * 100),
        magnetActive: phys.magnetTimer > 0,
        lowGravActive: phys.lowGravTimer > 0,
        vehicleLevel: vehicleUpgradeRef.current.evolutionLevel,
        bossActive: Boolean(bossEntry),
        bossName: bossEntry ? bossEntry.profile.name : null,
        bossGapMeters: computeBossGapMeters(phys, aiRacers),
        rivalCallout: calloutTimer > 0 ? calloutBanner : '',
        finished: phys.finished,
        topSpeedKmh: Math.round(phys.topSpeedKmh),
        bestTime: bestTimeRef.current,
      });
    }

    // Emit initial HUD snapshot immediately
    emitHudSnapshot();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      const mode = gameStateRef.current;
      const touch = touchControlsRef.current;
      const isSnowdown = raceModeRef.current === 'snowdown';
      mountainWorldGroup.visible = !isSnowdown;
      snowdownWorldGroup.visible = isSnowdown;

      const animateVehicleParts = (mesh: THREE.Group, speedMps: number) => {
        mesh.traverse((child) => {
          if (child.userData.spinBlade) {
            child.rotation.x += dt * (4 + speedMps * 0.45);
          } else if (child.userData.hoverRing) {
            child.rotation.z = now * 0.0022;
            child.position.y = 0.34 + Math.sin(now * 0.005) * 0.04;
          }
        });
      };

      if (isSnowdown) {
        if (mode === 'playing') {
          const steerKb =
            (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
            (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
          const tuckKb = keys.has('KeyW') || keys.has('ArrowUp');
          const brakeKb = keys.has('KeyS') || keys.has('ArrowDown');
          const boostKb = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyE');

          const sdInput: InputState = {
            steer: THREE.MathUtils.clamp(
              steerKb + touch.steer * settingsRef.current.touchSensitivity,
              -1,
              1,
            ),
            tuck: tuckKb || touch.tuck,
            brake: brakeKb || touch.brake,
            boostPressed: boostKb || touch.boost,
            jumpPressed: jumpQueuedKb || touch.jumpQueued,
            recoverPressed: recoverQueuedKb || touch.recoverQueued,
            firePressed: fireQueuedKb || keys.has('KeyF') || Boolean(touch.fireQueued),
            novaPressed: novaQueuedKb || keys.has('KeyQ') || Boolean(touch.novaQueued),
          };
          jumpQueuedKb = false;
          recoverQueuedKb = false;
          fireQueuedKb = false;
          novaQueuedKb = false;
          touch.jumpQueued = false;
          touch.recoverQueued = false;
          touch.fireQueued = false;
          touch.novaQueued = false;

          const sEvents = stepSnowdownMatch(
            snowdownState,
            sdInput,
            rideIdRef.current,
            vehicleUpgradeRef.current,
            dt,
          );
          const playerComp =
            snowdownState.combatants.find((c) => c.isPlayer) ?? snowdownState.combatants[0];

          if (sEvents.snowballsFired > 0) {
            audio.playSnowballFire();
          }
          if (sEvents.novaTriggered) {
            audio.playShockwave();
            cameraTrauma = Math.min(1, cameraTrauma + 0.52);
            spawnSpray(playerComp.x, playerComp.y + 0.4, playerComp.z, 0, 0, 24);
          }
          if (sEvents.playerHit || sEvents.enemyHit || sEvents.heavyHit) {
            audio.playCombatHit(sEvents.heavyHit);
            if (sEvents.playerHit || sEvents.heavyHit) {
              cameraTrauma = Math.min(1, cameraTrauma + (sEvents.heavyHit ? 0.55 : 0.28));
            }
          }
          if (sEvents.pickupType) {
            audio.playBooster(sEvents.pickupType);
            squashY = 0.88;
            squashXZ = 1.12;
            spawnSpray(playerComp.x, playerComp.y + 0.35, playerComp.z, playerComp.vx, playerComp.vz, 16);
          }
          if (sEvents.eliminatedName) {
            audio.playElimination();
          }

          const sdSpdKmh = Math.hypot(playerComp.vx, playerComp.vz) * 3.6;
          audio.updateContinuous(
            playerComp.alive && !snowdownState.matchFinished,
            sdSpdKmh,
            playerComp.grounded,
            arenaSurfaceAt(playerComp.x, playerComp.z),
            sdInput.steer,
          );

          if (playerComp.grounded && sdSpdKmh > 16 && (Math.abs(sdInput.steer) > 0.25 || sdInput.brake)) {
            spawnSpray(playerComp.x, playerComp.y, playerComp.z, playerComp.vx, playerComp.vz, 2);
          }

          // Rider procedural animation
          const targetLeanX = sdInput.tuck ? -0.38 : sdInput.brake ? 0.22 : -0.1;
          riderRig.torsoPivot.rotation.x = THREE.MathUtils.damp(riderRig.torsoPivot.rotation.x, targetLeanX, 10, dt);
          riderRig.torsoPivot.rotation.z = THREE.MathUtils.damp(riderRig.torsoPivot.rotation.z, -sdInput.steer * 0.3, 10, dt);
          riderRig.headGroup.rotation.y = THREE.MathUtils.damp(riderRig.headGroup.rotation.y, -sdInput.steer * 0.25, 8, dt);

          if (snowdownState.matchFinished && !finishReported) {
            finishReported = true;
            if (playerComp.alive) audio.playFinishFanfare();
            else audio.playCrash();
            const snap = computeSnowdownHud(snowdownState);
            onSnowdownHudUpdateRef.current?.(snap);
            onSnowdownFinishRef.current?.(computeSnowdownResult(snowdownState));
          }

          hudEmitAccum += dt;
          if (
            hudEmitAccum >= 0.08 ||
            sEvents.playerHit ||
            sEvents.enemyHit ||
            sEvents.eliminatedName ||
            sEvents.novaTriggered ||
            sEvents.pickupType !== null
          ) {
            hudEmitAccum = 0;
            onSnowdownHudUpdateRef.current?.(computeSnowdownHud(snowdownState));
          }
        } else if (mode === 'title') {
          tourClock += dt;
          riderRig.headGroup.rotation.y = Math.sin(tourClock * 1.1) * 0.2;
          riderRig.torsoPivot.rotation.x = -0.1 + Math.sin(tourClock * 2.2) * 0.03;
          const sp = snowdownState.combatants[0];
          const orb = tourClock * 0.28;
          _camDesired.set(
            sp.x + Math.sin(orb) * 14,
            sp.y + 7.5 + Math.sin(tourClock * 0.4) * 0.8,
            sp.z + Math.cos(orb) * 14,
          );
          camera.position.lerp(_camDesired, 1 - Math.exp(-3.5 * dt));
          camera.lookAt(0, 2.4, 0);
        }

        // Sync Snowdown Player Visual + KO Topple + Invincible Bubble
        const pComp = snowdownState.combatants.find((c) => c.isPlayer) ?? snowdownState.combatants[0];
        squashY = THREE.MathUtils.damp(squashY, 1, 12, dt);
        squashXZ = THREE.MathUtils.damp(squashXZ, 1, 12, dt);
        if (!pComp.alive) {
          const koFrac = 1 - pComp.koAnimTimer / 0.55;
          playerGroup.position.set(pComp.x, pComp.y - koFrac * 0.55, pComp.z);
          playerGroup.rotation.set(pComp.pitch, pComp.yaw, koFrac * 1.45, 'YXZ');
          playerGroup.scale.setScalar(Math.max(0.05, 1 - koFrac * 0.45));
          playerGroup.visible = pComp.koAnimTimer > 0.02;
        } else {
          playerGroup.visible = true;
          const flashBump = pComp.hitFlashTimer > 0 ? 1.09 : 1.0;
          playerGroup.scale.set(squashXZ * flashBump, squashY * flashBump, squashXZ * flashBump);
          playerGroup.position.set(pComp.x, pComp.y, pComp.z);
          playerGroup.rotation.set(pComp.pitch, pComp.yaw, pComp.roll, 'YXZ');
        }
        playerShieldBubble.visible = pComp.alive && pComp.invincibleTimer > 0;
        playerShieldBubble.rotation.y += dt * 1.4;
        animateVehicleParts(activeRideMesh, Math.hypot(pComp.vx, pComp.vz));

        const pGroundY = arenaHeightAt(pComp.x, pComp.z);
        contactShadow.position.set(pComp.x, pGroundY + 0.03, pComp.z);
        contactShadow.visible = pComp.alive;

        // Sync Snowdown Rival Visuals + Billboarded HP Bars
        for (const vis of snowdownVisuals) {
          const comp = snowdownState.combatants.find((c) => c.id === vis.id);
          if (!comp) continue;
          if (!comp.alive && comp.koAnimTimer <= 0.02) {
            vis.group.visible = false;
            vis.shadow.visible = false;
            continue;
          }
          vis.group.visible = true;
          vis.shadow.visible = comp.alive;
          if (!comp.alive) {
            const koFrac = 1 - comp.koAnimTimer / 0.55;
            vis.group.position.set(comp.x, comp.y - koFrac * 0.55, comp.z);
            vis.group.rotation.set(comp.pitch, comp.yaw, koFrac * 1.45, 'YXZ');
            vis.group.scale.setScalar(Math.max(0.05, 1 - koFrac * 0.45));
            vis.hpGroup.visible = false;
          } else {
            const flashBump = comp.hitFlashTimer > 0 ? 1.12 : 1.0;
            vis.group.scale.setScalar(flashBump);
            vis.group.position.set(comp.x, comp.y, comp.z);
            vis.group.rotation.set(comp.pitch, comp.yaw, comp.roll, 'YXZ');
            vis.hpGroup.visible = true;
            vis.hpGroup.quaternion.copy(camera.quaternion);
            const hpPct = Math.max(0.02, comp.hp / Math.max(1, comp.maxHp));
            vis.hpFill.scale.x = hpPct;
            vis.hpFill.position.x = -(1 - hpPct) * 0.825;
            vis.shieldBubble.visible = comp.invincibleTimer > 0;
          }
          animateVehicleParts(vis.rideMesh, Math.hypot(comp.vx, comp.vz));
          const cGy = arenaHeightAt(comp.x, comp.z);
          vis.shadow.position.set(comp.x, cGy + 0.03, comp.z);
        }

        // Sync Snowballs, Pickups, Storm Wall & Nova Ring
        for (let i = 0; i < arenaProjMeshes.length; i++) {
          const pm = arenaProjMeshes[i];
          const proj = snowdownState.projectiles[i];
          if (proj && proj.active) {
            pm.visible = true;
            pm.position.set(proj.x, proj.y, proj.z);
          } else {
            pm.visible = false;
          }
        }
        for (const pv of arenaPickupVisuals) {
          const pData = snowdownState.pickups.find((p) => p.id === pv.id);
          if (!pData || pData.cooldown > 0) {
            pv.group.visible = false;
          } else {
            pv.group.visible = true;
            pv.crystal.rotation.y += dt * 2.2;
            pv.crystal.position.y = 1.45 + Math.sin(now * 0.004) * 0.22;
          }
        }
        stormWallMesh.scale.set(snowdownState.stormRadius, 1, snowdownState.stormRadius);
        stormGroundRing.scale.setScalar(snowdownState.stormRadius);
        if (snowdownState.novaFlashTimer > 0) {
          arenaNovaRing.visible = true;
          const prog = 1 - snowdownState.novaFlashTimer / 0.45;
          arenaNovaRing.position.set(
            snowdownState.novaFlashX,
            arenaHeightAt(snowdownState.novaFlashX, snowdownState.novaFlashZ) + 0.6,
            snowdownState.novaFlashZ,
          );
          arenaNovaRing.scale.setScalar(1.5 + prog * 12.0);
        } else {
          arenaNovaRing.visible = false;
        }

        // Chase camera inside crater during playing / gameover
        if (mode === 'playing' || mode === 'gameover') {
          const fwdX = -Math.sin(pComp.yaw);
          const fwdZ = -Math.cos(pComp.yaw);
          const velLen = Math.hypot(pComp.vx, pComp.vz);
          const chaseDist = 9.2;
          const chaseHeight = 4.4;
          _camDesired.set(
            pComp.x - fwdX * chaseDist,
            pComp.y + chaseHeight,
            pComp.z - fwdZ * chaseDist,
          );
          const camGroundY = arenaHeightAt(_camDesired.x, _camDesired.z) + 1.15;
          if (_camDesired.y < camGroundY) _camDesired.y = camGroundY;
          camera.position.lerp(_camDesired, 1 - Math.exp(-8.5 * dt));

          cameraTrauma = Math.max(0, cameraTrauma - dt * 1.9);
          const shake = settingsRef.current.cameraShake ? cameraTrauma * cameraTrauma : 0;
          const targetFov = 64 + Math.min(12, velLen * 0.25);
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
          camera.updateProjectionMatrix();

          _camLookTarget.set(
            pComp.x + fwdX * 8 + (Math.random() - 0.5) * shake * 0.9,
            pComp.y + 1.1 + (Math.random() - 0.5) * shake * 0.7,
            pComp.z + fwdZ * 8,
          );
          camera.lookAt(_camLookTarget);
        }

        sunLight.position.set(pComp.x + 50, pComp.y + 84, pComp.z + 36);
        sunLight.target.position.set(pComp.x, pComp.y, pComp.z);
        sunLight.target.updateMatrixWorld();

        if (mode !== 'paused') {
          for (let i = 0; i < PARTICLE_COUNT; i++) {
            if (pIsSpray[i] === 1) {
              if (pLife[i] > 0) {
                pLife[i] -= dt;
                pVel[i * 3 + 1] -= 11 * dt;
                pPositions[i * 3] += pVel[i * 3] * dt;
                pPositions[i * 3 + 1] += pVel[i * 3 + 1] * dt;
                pPositions[i * 3 + 2] += pVel[i * 3 + 2] * dt;
                if (pLife[i] <= 0) pPositions[i * 3 + 1] = -999;
              }
            } else {
              pPositions[i * 3] += pVel[i * 3] * dt;
              pPositions[i * 3 + 1] += pVel[i * 3 + 1] * dt;
              pPositions[i * 3 + 2] += pVel[i * 3 + 2] * dt;
              if (pPositions[i * 3 + 1] < camera.position.y - 12) {
                pPositions[i * 3] = camera.position.x + (Math.random() - 0.5) * 48;
                pPositions[i * 3 + 1] = camera.position.y + 12 + Math.random() * 8;
                pPositions[i * 3 + 2] = camera.position.z + (Math.random() - 0.5) * 48;
              }
            }
          }
          particlePosAttr.needsUpdate = true;
        }

        skyMesh.position.copy(camera.position);
        renderer.render(scene, camera);
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
        return;
      }

      playerGroup.visible = true;
      playerShieldBubble.visible = false;

      if (mode === 'playing') {
        const steerKb =
          (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
          (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
        const tuckKb = keys.has('KeyW') || keys.has('ArrowUp');
        const brakeKb = keys.has('KeyS') || keys.has('ArrowDown');
        const boostKb = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyE');

        const input: InputState = {
          steer: THREE.MathUtils.clamp(
            steerKb + touch.steer * settingsRef.current.touchSensitivity,
            -1,
            1,
          ),
          tuck: tuckKb || touch.tuck,
          brake: brakeKb || touch.brake,
          boostPressed: boostKb || touch.boost,
          jumpPressed: jumpQueuedKb || touch.jumpQueued,
          recoverPressed: recoverQueuedKb || touch.recoverQueued,
        };
        jumpQueuedKb = false;
        recoverQueuedKb = false;
        fireQueuedKb = false;
        novaQueuedKb = false;
        touch.jumpQueued = false;
        touch.recoverQueued = false;

        const effectiveRide = computeEffectiveRideStats(
          RIDES[rideIdRef.current],
          vehicleUpgradeRef.current,
        );
        const events = stepSledPhysics(phys, input, effectiveRide, dt);
        stepAiRacers(aiRacers, dt, phys);
        const bumpIntensity = resolveRacerCollisions(phys, aiRacers);

        if (calloutTimer > 0) {
          calloutTimer = Math.max(0, calloutTimer - dt);
        }

        // Detect lead overtakes for Rival Callout banner
        const liveStandings = computeStandings(phys, rideIdRef.current, aiRacers);
        const currLeader = liveStandings[0];
        if (currLeader && currLeader.id !== prevLeaderId) {
          if (currLeader.isPlayer && prevLeaderId !== 'player') {
            triggerCallout('You seized 1st Place!', 2.5);
          } else if (!currLeader.isPlayer) {
            const aiMatch = aiRacers.find((a) => a.profile.id === currLeader.id);
            if (aiMatch?.profile.calloutOvertake) {
              triggerCallout(aiMatch.profile.calloutOvertake, 2.6);
            }
          }
          prevLeaderId = currLeader.id;
        }

        if (bumpIntensity > 0.12) {
          audio.playCollisionBump(bumpIntensity);
          cameraTrauma = Math.min(1, cameraTrauma + bumpIntensity * 0.35);
          spawnSpray(phys.x, phys.y + 0.3, phys.z, phys.vx, phys.vz, 8);
        }

        if (events.shockwaveTriggered) {
          audio.playShockwave();
          cameraTrauma = Math.min(1, cameraTrauma + 0.55);
          spawnSpray(phys.x, phys.y + 0.4, phys.z, 0, 0, 28);
        }

        if (events.boostTriggered) {
          audio.playBooster(events.boostTriggered);
          cameraTrauma = Math.min(1, cameraTrauma + 0.3);
          squashY = 0.88;
          squashXZ = 1.12;
          spawnSpray(phys.x, phys.y + 0.35, phys.z, phys.vx, phys.vz, 20);
        }
        if (events.jumped) {
          audio.playJump();
          squashY = 1.24;
          squashXZ = 0.86;
        }
        if (events.coinsPickedUp > 0) audio.playCoin();
        if (events.landedTrickPoints > 0) audio.playTrickSuccess();
        if (events.landed && !events.crashed) {
          audio.playLand(events.impactIntensity);
          cameraTrauma = Math.min(1, cameraTrauma + events.impactIntensity * 0.35);
          squashY = 0.78;
          squashXZ = 1.18;
          spawnSpray(phys.x, phys.y, phys.z, phys.vx, phys.vz, 14);
        }
        if (events.crashed) {
          audio.playCrash();
          cameraTrauma = 0.85;
          spawnSpray(phys.x, phys.y + 0.5, phys.z, phys.vx, phys.vz, 26);
        }

        // Stamp sled snow carve tracks when grounded
        if (phys.grounded && phys.ragdollTimer <= 0) {
          const movedSq =
            (phys.x - lastTrackX) * (phys.x - lastTrackX) +
            (phys.z - lastTrackZ) * (phys.z - lastTrackZ);
          if (movedSq > 1.85) {
            lastTrackX = phys.x;
            lastTrackZ = phys.z;
            _dummy.position.set(phys.x, groundHeightAt(phys.x, phys.z) + 0.04, phys.z);
            _dummy.rotation.set(phys.slopePitch, phys.yaw, 0, 'YXZ');
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            trackInst.setMatrixAt(trackCursor, _dummy.matrix);
            trackInst.instanceMatrix.needsUpdate = true;
            trackCursor = (trackCursor + 1) % TRACK_COUNT;
          }
        }

        const speedKmh = Math.hypot(phys.vx, phys.vz) * 3.6;
        audio.updateContinuous(
          !phys.finished && phys.ragdollTimer <= 0,
          speedKmh,
          phys.grounded,
          phys.surface,
          input.steer,
        );

        // Powder spray when carving or braking
        if (phys.grounded && speedKmh > 16 && (Math.abs(input.steer) > 0.25 || input.brake || phys.surface === 'powder')) {
          spawnSpray(phys.x, phys.y, phys.z, phys.vx, phys.vz, 2);
        }

        // Rider Procedural Animation (lean, tuck, scarf flutter, finish celebration, ragdoll flail)
        if (phys.ragdollTimer > 0) {
          riderRig.torsoPivot.rotation.set(0.6, 0, Math.sin(now * 0.02) * 0.8);
          riderRig.leftArm.rotation.set(-1.8, 0, -0.7);
          riderRig.rightArm.rotation.set(-1.5, 0, 0.7);
        } else if (phys.finished) {
          riderRig.torsoPivot.rotation.x = THREE.MathUtils.damp(riderRig.torsoPivot.rotation.x, 0.05, 8, dt);
          riderRig.torsoPivot.rotation.z = THREE.MathUtils.damp(riderRig.torsoPivot.rotation.z, 0, 8, dt);
          const wave = -2.4 + Math.sin(now * 0.014) * 0.45;
          riderRig.leftArm.rotation.x = wave;
          riderRig.rightArm.rotation.x = wave;
        } else {
          const targetTorsoLeanX = input.tuck ? -0.45 : input.brake ? 0.25 : -0.14;
          const targetTorsoLeanZ = -input.steer * 0.32;
          riderRig.torsoPivot.rotation.x = THREE.MathUtils.damp(
            riderRig.torsoPivot.rotation.x,
            targetTorsoLeanX,
            10,
            dt,
          );
          riderRig.torsoPivot.rotation.z = THREE.MathUtils.damp(
            riderRig.torsoPivot.rotation.z,
            targetTorsoLeanZ,
            10,
            dt,
          );
          riderRig.headGroup.rotation.y = THREE.MathUtils.damp(
            riderRig.headGroup.rotation.y,
            -input.steer * 0.28,
            8,
            dt,
          );

          const airArmLift = phys.grounded ? 0 : -1.25;
          riderRig.leftArm.rotation.x = THREE.MathUtils.damp(
            riderRig.leftArm.rotation.x,
            airArmLift,
            10,
            dt,
          );
          riderRig.rightArm.rotation.x = THREE.MathUtils.damp(
            riderRig.rightArm.rotation.x,
            airArmLift,
            10,
            dt,
          );
        }

        // Dynamic scarf flutter
        const flutter = Math.min(1, speedKmh / 65);
        riderRig.scarfTail1.rotation.x = Math.sin(now * 0.022) * 0.28 * flutter;
        riderRig.scarfTail2.rotation.x = Math.cos(now * 0.026) * 0.32 * flutter;

        // Finish trigger
        if (events.finished && !finishReported) {
          finishReported = true;
          audio.playFinishFanfare();
          const prevBest = bestTimeRef.current;
          const isNewBest = prevBest === null || phys.elapsedTime < prevBest;
          const newBest = isNewBest ? phys.elapsedTime : prevBest;
          const standings = computeStandings(phys, rideIdRef.current, aiRacers);
          const playerStanding = standings.find((s) => s.isPlayer);
          const place = playerStanding ? playerStanding.place : 1;
          const placeBonus = place === 1 ? 60 : place === 2 ? 35 : place === 3 ? 20 : 0;
          const totalCoinsReward =
            50 + placeBonus + phys.coinsCollected * 5 + Math.floor(phys.score / 30);
          const currencyBonus = computeRunCurrencyRewards({
            place,
            crashes: phys.crashCount,
            stuntScore: phys.score,
          });

          const bossMeta =
            raceModeRef.current === 'boss'
              ? getMountainBoss(activeBossIdRef.current)
              : null;
          const bossDefeated = Boolean(bossMeta && place === 1);

          emitHudSnapshot();
          onRunFinishRef.current({
            rideId: rideIdRef.current,
            raceMode: raceModeRef.current,
            bossId: bossMeta ? bossMeta.id : null,
            bossName: bossMeta ? bossMeta.name : null,
            bossDefeated,
            clearTime: phys.elapsedTime,
            bestTime: newBest,
            isNewBest,
            place,
            totalRacers: standings.length,
            standings,
            stuntScore: phys.score,
            coinsCollected: phys.coinsCollected,
            topSpeedKmh: Math.round(phys.topSpeedKmh),
            crashes: phys.crashCount,
            tookShortcut: phys.tookShortcut,
            maxCombo: phys.maxCombo,
            newlyCompletedChallenges: [],
            totalCoinsReward,
            energyCoresReward: currencyBonus.energyCores,
            legendTokensReward: currencyBonus.legendTokens,
          });
        }

        hudEmitAccum += dt;
        if (
          hudEmitAccum >= 0.09 ||
          events.crashed ||
          events.landedTrickPoints > 0 ||
          events.recovered ||
          events.boostTriggered !== null
        ) {
          hudEmitAccum = 0;
          emitHudSnapshot();
        }
      } else if (mode === 'title') {
        tourClock += dt;
        // Subtle idle rider breathing & head-look at summit gate
        riderRig.headGroup.rotation.y = Math.sin(tourClock * 1.1) * 0.22;
        riderRig.torsoPivot.rotation.x = -0.1 + Math.sin(tourClock * 2.2) * 0.03;

        // Live World Camera Tour sweeping gently around the summit gate & racers
        const angle = Math.sin(tourClock * 0.35) * 0.55;
        _camDesired.set(
          phys.x + Math.sin(angle) * 11,
          phys.y + 4.8 + Math.sin(tourClock * 0.5) * 0.6,
          phys.z + 9.5,
        );
        camera.position.lerp(_camDesired, 1 - Math.exp(-3.5 * dt));
        _camLookTarget.set(phys.x, phys.y + 1.1, phys.z - 12);
        camera.lookAt(_camLookTarget);
      }

      // Squash & stretch recovery
      squashY = THREE.MathUtils.damp(squashY, 1, 12, dt);
      squashXZ = THREE.MathUtils.damp(squashXZ, 1, 12, dt);
      playerGroup.scale.set(squashXZ, squashY, squashXZ);

      // Sync Player Visual Transform
      playerGroup.position.set(phys.x, phys.y, phys.z);
      playerGroup.rotation.set(phys.pitch, phys.yaw, phys.roll, 'YXZ');

      const groundY = groundHeightAt(phys.x, phys.z);
      const heightAbove = Math.max(0, phys.y - groundY);
      contactShadow.position.set(phys.x, groundY + 0.03, phys.z);
      const shadowScale = Math.max(0.4, 1 - heightAbove * 0.08);
      contactShadow.scale.setScalar(shadowScale);
      (contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0.1,
        0.5 - heightAbove * 0.06,
      );

      // Animate overhead ski-lift chairs & crackling campfires
      if (mode !== 'paused') {
        const liftClock = (now * 0.000009) % 1;
        for (const item of skiLiftChairs) {
          const u = (item.tOffset + liftClock) % 1;
          liftCurve.getPointAt(u, item.chair.position);
        }
        const flicker = 0.9 + Math.sin(now * 0.018) * 0.22;
        summitFire.flame.scale.set(1, flicker, 1);
        finishFire.flame.scale.set(1, flicker, 1);
      }

      // Animate dynamic vehicle features (Sawblade Carver discs & Anti-Grav / Hover rings)
      animateVehicleParts(activeRideMesh, Math.hypot(phys.vx, phys.vz));

      // Sync AI Competitor Visuals & Animations
      for (let i = 0; i < aiRacers.length; i++) {
        const ai = aiRacers[i];
        const ap = ai.physics;
        const vis = aiVisuals[i];
        if (!vis) continue;
        vis.group.position.set(ap.x, ap.y, ap.z);
        vis.group.rotation.set(ap.pitch, ap.yaw, ap.roll, 'YXZ');
        animateVehicleParts(vis.rideMesh, Math.hypot(ap.vx, ap.vz));
        if (vis.bossAura) {
          vis.bossAura.rotation.y = now * 0.002;
        }

        const aiGroundY = groundHeightAt(ap.x, ap.z);
        const aiAir = Math.max(0, ap.y - aiGroundY);
        vis.shadow.position.set(ap.x, aiGroundY + 0.03, ap.z);
        vis.shadow.scale.setScalar(Math.max(0.4, 1 - aiAir * 0.08));
        (vis.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
          0.1,
          0.45 - aiAir * 0.06,
        );

        const aiSpeed = Math.hypot(ap.vx, ap.vz) * 3.6;
        const aiFlutter = Math.min(1, aiSpeed / 65);
        vis.rig.scarfTail1.rotation.x = Math.sin(now * 0.022 + i) * 0.28 * aiFlutter;
        vis.rig.scarfTail2.rotation.x = Math.cos(now * 0.026 + i) * 0.32 * aiFlutter;
        if (ap.ragdollTimer > 0) {
          vis.rig.torsoPivot.rotation.set(0.6, 0, Math.sin(now * 0.02 + i) * 0.8);
          vis.rig.leftArm.rotation.set(-1.8, 0, -0.7);
          vis.rig.rightArm.rotation.set(-1.5, 0, 0.7);
        } else {
          vis.rig.torsoPivot.rotation.x = -0.25;
          vis.rig.torsoPivot.rotation.z = ap.roll * 0.6;
          const lift = ap.grounded ? 0 : -1.15;
          vis.rig.leftArm.rotation.x = lift;
          vis.rig.rightArm.rotation.x = lift;
        }
      }

      // Keep shadow frustum anchored near player and illuminate downhill snow faces cleanly
      sunLight.position.set(phys.x + 52, phys.y + 82, phys.z - 32);
      sunLight.target.position.set(phys.x, phys.y, phys.z - 14);
      sunLight.target.updateMatrixWorld();

      // Update Third-Person Chase Camera during gameplay & gameover
      if (mode === 'playing' || mode === 'gameover') {
        const fwdX = -Math.sin(phys.yaw);
        const fwdZ = -Math.cos(phys.yaw);
        const velLen = Math.hypot(phys.vx, phys.vz);
        const trackDirX = velLen > 3 ? phys.vx / velLen : fwdX;
        const trackDirZ = velLen > 3 ? phys.vz / velLen : fwdZ;

        const airCamLift = phys.grounded ? 0 : Math.min(2.2, heightAbove * 0.32);
        const chaseDist = phys.ragdollTimer > 0 ? 9.4 : 7.4 + airCamLift * 0.55;
        const chaseHeight = phys.ragdollTimer > 0 ? 4.4 : 3.45 + airCamLift;

        _camDesired.set(
          phys.x - trackDirX * chaseDist,
          phys.y + chaseHeight,
          phys.z - trackDirZ * chaseDist,
        );

        // Clamp camera above local terrain so it never clips under snow
        const camGroundY = groundHeightAt(_camDesired.x, _camDesired.z) + 1.15;
        if (_camDesired.y < camGroundY) {
          _camDesired.y = camGroundY;
        }

        const dampFactor = 1 - Math.exp(-8.5 * dt);
        camera.position.lerp(_camDesired, dampFactor);

        // Speed + Booster + Warp FOV kick + optional trauma camera shake
        const speedNorm = THREE.MathUtils.clamp(velLen / 40, 0, 1);
        const boostFovKick =
          phys.warpFlashTimer > 0
            ? 12
            : phys.boostTimer > 0 || phys.manualBoostActive
              ? 6
              : 0;
        const targetFov = 62 + speedNorm * 16 + boostFovKick;
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
        camera.updateProjectionMatrix();

        cameraTrauma = Math.max(0, cameraTrauma - dt * 1.9);
        const shake = settingsRef.current.cameraShake ? cameraTrauma * cameraTrauma : 0;

        _camLookTarget.set(
          phys.x + trackDirX * 7 + (Math.random() - 0.5) * shake * 0.9,
          phys.y + 1.05 + (Math.random() - 0.5) * shake * 0.7,
          phys.z + trackDirZ * 7,
        );
        camera.lookAt(_camLookTarget);
      }

      // Spin active coins & hide collected ones
      const spinAngle = now * 0.0028;
      for (let i = 0; i < COURSE_COINS.length; i++) {
        const c = COURSE_COINS[i];
        if (phys.collectedCoinIds.has(c.id)) {
          _dummy.position.set(0, -999, 0);
          _dummy.scale.setScalar(0.001);
        } else {
          const cy = groundHeightAt(c.x, c.z) + c.yOffset + Math.sin(spinAngle + i) * 0.16;
          _dummy.position.set(c.x, cy, c.z);
          _dummy.rotation.set(0, spinAngle + i * 0.4, 0);
          _dummy.scale.setScalar(1);
        }
        _dummy.updateMatrix();
        coinInst.setMatrixAt(i, _dummy.matrix);
      }
      coinInst.instanceMatrix.needsUpdate = true;

      // Step Snow & Spray Particles (only animate actively when playing/title)
      if (mode !== 'paused') {
        for (let i = 0; i < PARTICLE_COUNT; i++) {
          if (pIsSpray[i] === 1) {
            if (pLife[i] > 0) {
              pLife[i] -= dt;
              pVel[i * 3 + 1] -= 11 * dt;
              pPositions[i * 3] += pVel[i * 3] * dt;
              pPositions[i * 3 + 1] += pVel[i * 3 + 1] * dt;
              pPositions[i * 3 + 2] += pVel[i * 3 + 2] * dt;
              if (pLife[i] <= 0) {
                pPositions[i * 3 + 1] = -999;
              }
            }
          } else {
            // Ambient snowfall box centered around camera
            pPositions[i * 3] += pVel[i * 3] * dt;
            pPositions[i * 3 + 1] += pVel[i * 3 + 1] * dt;
            pPositions[i * 3 + 2] += pVel[i * 3 + 2] * dt;

            if (pPositions[i * 3 + 1] < camera.position.y - 12) {
              pPositions[i * 3] = camera.position.x + (Math.random() - 0.5) * 48;
              pPositions[i * 3 + 1] = camera.position.y + 12 + Math.random() * 8;
              pPositions[i * 3 + 2] = camera.position.z - 12 + (Math.random() - 0.5) * 52;
            }
          }
        }
        particlePosAttr.needsUpdate = true;
      }

      // Keep sky dome centered on camera
      skyMesh.position.copy(camera.position);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    // Render frame 0 immediately with synced racer positions so alpine summit is visible on first paint
    playerGroup.position.set(phys.x, phys.y, phys.z);
    for (let i = 0; i < aiRacers.length; i++) {
      const ap = aiRacers[i].physics;
      aiVisuals[i].group.position.set(ap.x, ap.y, ap.z);
    }
    skyMesh.position.copy(camera.position);
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      audio.dispose();

      disposeGroupMeshes(scene);
      snowBumpTex.dispose();
      woodTex.dispose();
      bannerTex.dispose();
      contactShadowTex.dispose();
      snowTrackTex.dispose();
      snowflakeTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="game-canvas"
      className="fixed inset-0 w-full h-full overflow-hidden bg-sky-200"
    />
  );
};
