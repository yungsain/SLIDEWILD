import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowUpCircle,
  BookmarkCheck,
  Check,
  Coins,
  Cpu,
  Crown,
  Lock,
  RotateCcw,
  RotateCw,
  Shield,
  Sparkles,
  Trophy,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { buildRideMesh } from '../game/models';
import { RIDES, canUnlockRide } from '../game/physics';
import {
  PlayerSaveData,
  RIDER_OUTFITS,
  TEST_FREE_ALL_MODE,
  formatCurrencyCount,
} from '../game/progression';
import { createContactShadowTexture, createWoodGrainTexture } from '../game/textures';
import {
  BuildPresetId,
  ComponentSlot,
  EvolutionLevel,
  RideId,
  RiderOutfitId,
  VehicleRarity,
  VehicleStatKey,
  VehicleVisualSpec,
} from '../game/types';
import {
  BUILD_PRESETS,
  COMPONENT_SLOTS,
  EVOLUTION_LEVELS,
  MAX_COMPONENT_LEVEL,
  MAX_STAT_BONUS_LEVEL,
  PAINT_SWATCHES,
  VEHICLE_STAT_META,
  canEvolveVehicle,
  computeEffectiveRideStats,
  computeStatRatings,
  getComponentUpgradeCost,
  getStatUpgradeCost,
  getVisualSpecFromUpgrade,
  isVehicleMaxUpgraded,
} from '../game/upgrades';

interface GarageModalProps {
  open: boolean;
  equippedRideId: RideId;
  saveData: PlayerSaveData;
  onClose: () => void;
  onSelectOrUnlockRide: (id: RideId) => void;
  onSelectOutfit: (id: RiderOutfitId) => void;
  onEvolveRide: (id: RideId) => void;
  onMaxUpgradeRide: (id: RideId) => void;
  onUpgradeStat: (id: RideId, statKey: VehicleStatKey) => void;
  onUpgradeComponent: (id: RideId, slot: ComponentSlot) => void;
  onEquipComponent: (id: RideId, slot: ComponentSlot, optionId: string | null) => void;
  onApplyPreset: (id: RideId, preset: BuildPresetId) => void;
  onSetPaint: (id: RideId, hex: string | null) => void;
  onSaveLoadout: (id: RideId) => void;
  onLoadSavedLoadout: (id: RideId) => void;
  onResetLoadout: (id: RideId) => void;
}

type GarageTab = 'evolution' | 'components' | 'compare';

export const GarageModal: React.FC<GarageModalProps> = ({
  open,
  equippedRideId,
  saveData,
  onClose,
  onSelectOrUnlockRide,
  onSelectOutfit,
  onEvolveRide,
  onMaxUpgradeRide,
  onUpgradeStat,
  onUpgradeComponent,
  onEquipComponent,
  onApplyPreset,
  onSetPaint,
  onSaveLoadout,
  onLoadSavedLoadout,
  onResetLoadout,
}) => {
  const [inspectedRideId, setInspectedRideId] = useState<RideId>(equippedRideId);
  const [compareRideId, setCompareRideId] = useState<RideId>('racing_sled');
  const [activeTab, setActiveTab] = useState<GarageTab>('evolution');
  const [previewLevelOverride, setPreviewLevelOverride] = useState<EvolutionLevel | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string>('');

  const previewMountRef = useRef<HTMLDivElement>(null);
  const controlsApiRef = useRef<{
    zoom: (factor: number) => void;
    rotateStep: (deltaAzimuth: number) => void;
    resetView: () => void;
  } | null>(null);
  const meshSwapRef = useRef<
    ((id: RideId, spec: VehicleVisualSpec) => void) | null
  >(null);

  useEffect(() => {
    if (open) {
      setInspectedRideId(equippedRideId);
      setPreviewLevelOverride(null);
      setActionFeedback('');
    }
  }, [open, equippedRideId]);

  const rideList = useMemo(() => Object.values(RIDES), []);
  const inspectedRide = RIDES[inspectedRideId];
  const upgradeState = saveData.vehicleUpgrades[inspectedRideId];
  const displayLevel: EvolutionLevel =
    previewLevelOverride ?? upgradeState.evolutionLevel;
  const visualSpec = useMemo(
    () => getVisualSpecFromUpgrade(upgradeState, displayLevel),
    [upgradeState, displayLevel],
  );

  // Initialize isolated interactive 3D Garage WebGL viewport while modal is open
  useEffect(() => {
    if (!open) return;
    const container = previewMountRef.current;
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

    const width = container.clientWidth || 460;
    const height = container.clientHeight || 300;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setSize(width, height);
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
    scene.background = new THREE.Color(0x0b1628);
    scene.fog = new THREE.Fog(0x0b1628, 7.5, 18);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 40);
    const defaultCamPos = new THREE.Vector3(2.45, 1.55, 2.55);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.34, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 6.2;
    controls.minPolarAngle = 0.24;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.update();

    // Workshop warm-sun + glacier rim lighting
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.0);
    keyLight.position.set(3.5, 5.2, 3.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-3.2, 2.8, -3.5);
    scene.add(rimLight);

    const woodTex = createWoodGrainTexture(renderer.capabilities.getMaxAnisotropy());
    const contactTex = createContactShadowTexture();

    // Turntable workshop plinth
    const plinthGroup = new THREE.Group();
    const stoneBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.92, 0.24, 36),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.55,
        metalness: 0.35,
      }),
    );
    stoneBase.position.y = -0.14;
    stoneBase.receiveShadow = true;
    plinthGroup.add(stoneBase);

    const snowDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(1.62, 1.65, 0.04, 36),
      new THREE.MeshStandardMaterial({
        color: 0xe2eefb,
        roughness: 0.8,
        metalness: 0.02,
      }),
    );
    snowDeck.position.y = -0.01;
    snowDeck.receiveShadow = true;
    plinthGroup.add(snowDeck);

    const accentRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.68, 0.028, 8, 42),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      }),
    );
    accentRing.rotation.x = Math.PI * 0.5;
    accentRing.position.y = 0.01;
    plinthGroup.add(accentRing);
    scene.add(plinthGroup);

    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 2.65),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.52,
      }),
    );
    shadowDisc.rotation.x = -Math.PI * 0.5;
    shadowDisc.position.y = 0.018;
    scene.add(shadowDisc);

    let vehicleGroup = buildRideMesh(inspectedRideId, woodTex, visualSpec);
    scene.add(vehicleGroup);

    const disposeGroup = (grp: THREE.Object3D) => {
      grp.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
          else m.material.dispose();
        }
      });
    };

    let disposed = false;
    let rafId = 0;
    let renderPending = false;

    const requestRender = () => {
      if (disposed || renderPending) return;
      renderPending = true;
      rafId = requestAnimationFrame(() => {
        renderPending = false;
        if (disposed) return;
        if (!isSoftwareGl) {
          controls.update();
        }
        renderer.render(scene, camera);
      });
    };

    controls.addEventListener('change', requestRender);

    meshSwapRef.current = (id: RideId, spec: VehicleVisualSpec) => {
      scene.remove(vehicleGroup);
      disposeGroup(vehicleGroup);
      vehicleGroup = buildRideMesh(id, woodTex, spec);
      scene.add(vehicleGroup);
      requestRender();
    };

    const offsetVec = new THREE.Vector3();
    controlsApiRef.current = {
      zoom: (factor: number) => {
        offsetVec.copy(camera.position).sub(controls.target);
        const len = THREE.MathUtils.clamp(offsetVec.length() * factor, 2.0, 6.2);
        offsetVec.setLength(len);
        camera.position.copy(controls.target).add(offsetVec);
        controls.update();
        requestRender();
      },
      rotateStep: (deltaAzimuth: number) => {
        offsetVec.copy(camera.position).sub(controls.target);
        offsetVec.applyAxisAngle(THREE.Object3D.DEFAULT_UP, deltaAzimuth);
        camera.position.copy(controls.target).add(offsetVec);
        controls.update();
        requestRender();
      },
      resetView: () => {
        camera.position.copy(defaultCamPos);
        controls.target.set(0, 0.34, 0);
        controls.update();
        requestRender();
      },
    };

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 460;
      const h = container.clientHeight || 300;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResize);

    // Immediate frame 0 render
    renderer.render(scene, camera);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      controlsApiRef.current = null;
      meshSwapRef.current = null;
      disposeGroup(scene);
      woodTex.dispose();
      contactTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [open]);

  // Swap 3D preview mesh smoothly when ride, evolution level, paint, or components change
  useEffect(() => {
    if (!open) return;
    meshSwapRef.current?.(inspectedRideId, visualSpec);
  }, [open, inspectedRideId, visualSpec]);

  if (!open) return null;

  const isUnlocked = saveData.unlockedRides.includes(inspectedRideId);
  const isEquipped = equippedRideId === inspectedRideId;
  const wallet = {
    totalCoins: saveData.totalCoins,
    energyCores: saveData.energyCores,
    legendTokens: saveData.legendTokens,
  };
  const canUnlockInspected = canUnlockRide(wallet, inspectedRide);
  const formatUnlockCost = (r: typeof inspectedRide) => {
    const parts = [`${r.unlockCost}c`];
    if (r.unlockCoreCost) parts.push(`${r.unlockCoreCost} Core`);
    if (r.unlockTokenCost) parts.push(`${r.unlockTokenCost} Token`);
    return parts.join(' · ');
  };
  const RARITY_COLOR: Record<VehicleRarity, string> = {
    common: 'text-slate-400',
    rare: 'text-sky-300',
    epic: 'text-fuchsia-300',
    legendary: 'text-amber-300',
    mythic: 'text-yellow-300',
  };
  const effectiveNow = computeEffectiveRideStats(inspectedRide, upgradeState);
  const ratingsNow = computeStatRatings(effectiveNow);

  const nextLevel =
    upgradeState.evolutionLevel < 6
      ? ((upgradeState.evolutionLevel + 1) as EvolutionLevel)
      : null;
  const previewOrNextLevel = previewLevelOverride ?? nextLevel;
  const effectivePreview = previewOrNextLevel
    ? computeEffectiveRideStats(inspectedRide, upgradeState, previewOrNextLevel)
    : null;
  const ratingsPreview = effectivePreview
    ? computeStatRatings(effectivePreview)
    : null;

  const evoCheck = canEvolveVehicle(wallet, upgradeState);
  const nextEvoTier = evoCheck.nextLevel ? EVOLUTION_LEVELS[evoCheck.nextLevel] : null;
  const activeEvoTier = EVOLUTION_LEVELS[upgradeState.evolutionLevel];
  const displayEvoTier = EVOLUTION_LEVELS[displayLevel];

  const safeCompareId: RideId =
    compareRideId === inspectedRideId
      ? (rideList.find((r) => r.id !== inspectedRideId)?.id ?? 'racing_sled')
      : compareRideId;
  const compareRide = RIDES[safeCompareId];
  const compareEffective = computeEffectiveRideStats(
    compareRide,
    saveData.vehicleUpgrades[safeCompareId],
  );
  const compareRatings = computeStatRatings(compareEffective);

  const showToast = (msg: string) => {
    setActionFeedback(msg);
    window.setTimeout(() => {
      setActionFeedback((curr) => (curr === msg ? '' : curr));
    }, 2400);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="SLIDEWILD 3D Evolution Garage"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 p-2 sm:p-4 pointer-events-auto"
    >
      <div className="flex flex-col w-full max-w-6xl max-h-[94vh] rounded-2xl border border-slate-700/80 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        {/* Top Currency & Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2.5 min-w-0">
            <Wrench className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white leading-tight">
                Mountain Evolution Garage
              </h2>
              <p className="text-[11px] text-slate-400">
                Inspect 3D builds · Upgrade 10 stats · Evolve L1–L6 · Equip 8 component slots
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {TEST_FREE_ALL_MODE && (
              <span
                data-testid="garage-free-badge"
                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[10px] font-extrabold tracking-wider uppercase"
              >
                FREE ACCESS
              </span>
            )}
            <div className="flex items-center gap-2 sm:gap-3 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-mono-tabular">
              <span className="flex items-center gap-1 text-amber-300 font-bold" data-testid="garage-coins">
                <Coins className="w-3.5 h-3.5" />
                {formatCurrencyCount(saveData.totalCoins)}
                <span className="text-[10px] font-sans font-medium text-slate-400 hidden sm:inline">
                  Coins
                </span>
              </span>
              <span className="text-slate-700">|</span>
              <span className="flex items-center gap-1 text-cyan-300 font-bold" data-testid="garage-cores">
                <Cpu className="w-3.5 h-3.5" />
                {formatCurrencyCount(saveData.energyCores)}
                <span className="text-[10px] font-sans font-medium text-slate-400 hidden sm:inline">
                  Cores
                </span>
              </span>
              <span className="text-slate-700">|</span>
              <span
                className="flex items-center gap-1 text-yellow-300 font-bold"
                data-testid="garage-tokens"
                title="Legend Tokens"
              >
                <Crown className="w-3.5 h-3.5" />
                {formatCurrencyCount(saveData.legendTokens)}
                <span className="text-[10px] font-sans font-medium text-slate-400 hidden sm:inline">
                  Tokens
                </span>
              </span>
              <span className="text-slate-700 hidden md:inline">|</span>
              <span className="hidden md:flex items-center gap-1 text-emerald-300 font-bold">
                <Trophy className="w-3.5 h-3.5" />
                {saveData.bossTrophies.length}/5
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Garage"
              className="flex items-center justify-center w-9 h-9 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Split Layout: Left 3D Turntable + Ride Selector | Right Tabs & Upgrades */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT COLUMN: 3D Preview & Vehicle Picker */}
          <div className="lg:col-span-5 lg:min-h-0 lg:overflow-y-auto flex flex-col border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-950/75 p-3 sm:p-4 gap-3">
            {/* 3D Interactive Canvas Container */}
            <div className="relative h-56 sm:h-64 lg:h-72 rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
              <div
                ref={previewMountRef}
                data-testid="garage-3d-viewport"
                className="w-full h-full cursor-grab active:cursor-grabbing"
              />

              {/* Top-left Tier Badge */}
              <div className="absolute top-2.5 left-2.5 flex items-center gap-2 pointer-events-none">
                <span
                  data-testid="garage-evo-badge"
                  className="px-2.5 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-wider text-slate-950 shadow"
                  style={{ backgroundColor: displayEvoTier.badgeColor }}
                >
                  Lv {displayLevel} · {displayEvoTier.title}
                </span>
                {previewLevelOverride !== null &&
                  previewLevelOverride !== upgradeState.evolutionLevel && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-900/95 border border-sky-400/50 text-[10px] font-bold text-sky-300">
                      Previewing
                    </span>
                  )}
              </div>

              {/* Camera Controls Overlay */}
              <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Rotate Left"
                  onClick={() => controlsApiRef.current?.rotateStep(-0.55)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Rotate Right"
                  onClick={() => controlsApiRef.current?.rotateStep(0.55)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Zoom In"
                  onClick={() => controlsApiRef.current?.zoom(0.84)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Zoom Out"
                  onClick={() => controlsApiRef.current?.zoom(1.18)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => controlsApiRef.current?.resetView()}
                  className="px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-200"
                >
                  Reset Cam
                </button>
              </div>

              <div className="hidden sm:block absolute bottom-2.5 left-2.5 text-[10px] text-slate-300 bg-slate-950/80 px-2 py-0.5 rounded pointer-events-none">
                Drag to rotate · Scroll to zoom
              </div>
            </div>

            {/* Visual Evolution Preview Strip (Inspect L1..L6) + Paint Finish */}
            <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-300">
                  Visual Evolution Tier
                </span>
                <span className="text-[10px] text-slate-400 truncate">
                  {displayEvoTier.visualNotes}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {([1, 2, 3, 4, 5, 6] as EvolutionLevel[]).map((lv) => {
                  const owned = lv <= upgradeState.evolutionLevel;
                  const viewing = displayLevel === lv;
                  return (
                    <button
                      key={lv}
                      type="button"
                      onClick={() =>
                        setPreviewLevelOverride(
                          lv === upgradeState.evolutionLevel ? null : lv,
                        )
                      }
                      className={`py-1 rounded-md text-[11px] font-mono-tabular font-bold border transition-colors ${
                        viewing
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : owned
                            ? 'bg-slate-800 text-emerald-300 border-emerald-500/40 hover:bg-slate-700'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      L{lv}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  CUSTOMISE · Paint
                </span>
                <div className="flex items-center gap-1.5">
                  {PAINT_SWATCHES.map((sw) => {
                    const active = (upgradeState.paintHex ?? '') === sw.hex;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        title={sw.label}
                        aria-label={`Customise finish ${sw.label}`}
                        onClick={() => onSetPaint(inspectedRideId, sw.hex || null)}
                        className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                          active
                            ? 'border-white ring-2 ring-amber-400 scale-110'
                            : 'border-slate-600'
                        }`}
                        style={{
                          backgroundColor: sw.hex || '#b45309',
                        }}
                      >
                        {active && <Check className="w-3 h-3 text-white drop-shadow" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  CUSTOMISE · Rider Gear
                </span>
                <div className="flex items-center gap-1.5">
                  {Object.values(RIDER_OUTFITS).map((outfit) => {
                    const outfitUnlocked =
                      TEST_FREE_ALL_MODE || saveData.unlockedOutfits.includes(outfit.id);
                    const canAffordOutfit = outfitUnlocked || saveData.totalCoins >= outfit.unlockCost;
                    const active = saveData.selectedOutfit === outfit.id;
                    return (
                      <button
                        key={outfit.id}
                        type="button"
                        disabled={!canAffordOutfit}
                        title={
                          outfitUnlocked
                            ? `${outfit.name} (Unlocked)`
                            : `${outfit.name} (${outfit.unlockCost} Coins)`
                        }
                        aria-label={
                          outfitUnlocked
                            ? `Customise outfit ${outfit.name}`
                            : `Unlock outfit ${outfit.name} for ${outfit.unlockCost} coins`
                        }
                        onClick={() => {
                          onSelectOutfit(outfit.id);
                          showToast(
                            outfitUnlocked
                              ? `Equipped ${outfit.name}`
                              : `Unlocked & equipped ${outfit.name}!`,
                          );
                        }}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border flex items-center gap-1 transition-colors ${
                          active
                            ? 'border-amber-300 bg-amber-500 text-slate-950'
                            : outfitUnlocked
                              ? 'border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                              : canAffordOutfit
                                ? 'border-amber-500/50 bg-slate-950 text-amber-200 hover:bg-slate-800'
                                : 'border-slate-800 bg-slate-950/60 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                          style={{ backgroundColor: outfit.swatchHex }}
                        />
                        <span>{outfit.name.split(' ')[1] ?? outfit.name}</span>
                        {!outfitUnlocked && (
                          <span className="font-mono-tabular text-[9px] text-amber-300">
                            ({outfit.unlockCost}c)
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Ride Roster Picker (All 12 Vehicles) & Equip / Unlock CTA */}
            <div className="space-y-2">
              <div
                data-testid="garage-ride-list"
                className="grid grid-cols-2 gap-1.5 max-h-40 sm:max-h-44 overflow-y-auto pr-1"
              >
                {rideList.map((r) => {
                  const unlocked = TEST_FREE_ALL_MODE || saveData.unlockedRides.includes(r.id);
                  const inspecting = inspectedRideId === r.id;
                  const equipped = equippedRideId === r.id;
                  const lv = saveData.vehicleUpgrades[r.id]?.evolutionLevel ?? 1;
                  const rarity = r.rarity ?? 'common';
                  return (
                    <button
                      key={r.id}
                      type="button"
                      data-testid={`garage-ride-${r.id}`}
                      onClick={() => {
                        setInspectedRideId(r.id);
                        setPreviewLevelOverride(null);
                      }}
                      className={`text-left px-2.5 py-2 rounded-lg border transition-colors ${
                        inspecting
                          ? 'bg-slate-800 border-amber-400 text-white'
                          : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold truncate">{r.name}</span>
                        <span className="font-mono-tabular text-[10px] font-bold text-amber-300 shrink-0">
                          L{lv}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] mt-0.5 gap-1">
                        <span className={unlocked ? RARITY_COLOR[rarity] : 'text-slate-400 truncate'}>
                          {equipped
                            ? 'EQUIPPED'
                            : unlocked
                              ? TEST_FREE_ALL_MODE
                                ? 'UNLOCKED'
                                : rarity.toUpperCase()
                              : formatUnlockCost(r)}
                        </span>
                        {!unlocked && <Lock className="w-3 h-3 text-slate-500 shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* UNLOCK / EQUIP Ride Button */}
              <div className="flex items-center gap-2">
                {isUnlocked ? (
                  <button
                    type="button"
                    data-testid="btn-equip-ride"
                    disabled={isEquipped}
                    onClick={() => {
                      onSelectOrUnlockRide(inspectedRideId);
                      showToast(`${inspectedRide.name} equipped for descent`);
                    }}
                    className={`flex-1 py-2 rounded-xl font-bold text-xs uppercase tracking-wide transition-colors ${
                      isEquipped
                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 cursor-default'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {isEquipped ? 'EQUIPPED' : `EQUIP · ${inspectedRide.name}`}
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="btn-unlock-ride"
                    disabled={!canUnlockInspected}
                    onClick={() => {
                      onSelectOrUnlockRide(inspectedRideId);
                      showToast(`Unlocked ${inspectedRide.name}!`);
                    }}
                    className="flex-1 py-2 rounded-xl font-bold text-xs uppercase tracking-wide bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950"
                  >
                    {TEST_FREE_ALL_MODE
                      ? `UNLOCK · ${inspectedRide.name}`
                      : `UNLOCK (${formatUnlockCost(inspectedRide)})`}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Upgrades, 10 Attributes, 8 Components & Compare */}
          <div className="lg:col-span-7 flex flex-col min-h-0">
            {/* Sub-Tabs + Feedback Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800 bg-slate-900">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('evolution')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activeTab === 'evolution'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Evolution &amp; 10 Stats
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('components')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activeTab === 'components'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Components (8) &amp; Builds
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('compare')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activeTab === 'compare'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Compare Rides
                </button>
              </div>

              {actionFeedback && (
                <span className="text-[11px] font-bold text-emerald-300">
                  {actionFeedback}
                </span>
              )}
            </div>

            {/* Scrollable Tab Panel */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {activeTab === 'evolution' && (
                <>
                  {/* Evolution Tier Upgrade Banner */}
                  <div className="rounded-xl border border-slate-700/80 bg-slate-950 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="font-display text-sm font-extrabold text-white">
                          {inspectedRide.name} · Lv {upgradeState.evolutionLevel} {activeEvoTier.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {nextEvoTier
                          ? `Next: Lv ${nextEvoTier.level} ${nextEvoTier.title} — ${nextEvoTier.visualNotes}`
                          : 'Maximum Legendary Evolution unlocked!'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {nextEvoTier ? (
                        <button
                          type="button"
                          data-testid="btn-evolve-vehicle"
                          disabled={!isUnlocked || !evoCheck.ok}
                          onClick={() => {
                            onEvolveRide(inspectedRideId);
                            setPreviewLevelOverride(null);
                            showToast(`Upgraded to Lv ${nextEvoTier.level} ${nextEvoTier.title}!`);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0"
                        >
                          <ArrowUpCircle className="w-4 h-4" />
                          <span>
                            {TEST_FREE_ALL_MODE
                              ? `UPGRADE · LV ${nextEvoTier.level}`
                              : `UPGRADE Lv ${nextEvoTier.level} (${nextEvoTier.coinCost}c${
                                  nextEvoTier.energyCoreCost > 0
                                    ? ` · ${nextEvoTier.energyCoreCost}C`
                                    : ''
                                }${
                                  nextEvoTier.legendTokenCost > 0
                                    ? ` · ${nextEvoTier.legendTokenCost}T`
                                    : ''
                                })`}
                          </span>
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 rounded-lg bg-yellow-500/15 border border-yellow-400/50 text-yellow-300 text-xs font-bold">
                          LEGENDARY LV 6
                        </span>
                      )}

                      {TEST_FREE_ALL_MODE && !isVehicleMaxUpgraded(upgradeState) && (
                        <button
                          type="button"
                          data-testid="btn-max-upgrade"
                          onClick={() => {
                            onMaxUpgradeRide(inspectedRideId);
                            setPreviewLevelOverride(null);
                            showToast(`${inspectedRide.name} maxed to Lv 6 Legendary!`);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs tracking-wide flex items-center gap-1.5 shrink-0 shadow"
                        >
                          <Sparkles className="w-4 h-4" />
                          MAX UPGRADE
                        </button>
                      )}
                      {TEST_FREE_ALL_MODE && isVehicleMaxUpgraded(upgradeState) && (
                        <span
                          data-testid="garage-maxed-badge"
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-xs font-extrabold"
                        >
                          UNLOCKED · MAXED
                        </span>
                      )}
                    </div>
                  </div>

                  {/* All 10 Vehicle Attributes Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {VEHICLE_STAT_META.map((stat) => {
                      const valNow = ratingsNow[stat.key];
                      const valPreview = ratingsPreview ? ratingsPreview[stat.key] : valNow;
                      const delta = valPreview - valNow;
                      const statPipLv = upgradeState.statLevels[stat.key] ?? 0;
                      const maxed = statPipLv >= MAX_STAT_BONUS_LEVEL;
                      const cost = getStatUpgradeCost(stat.key, statPipLv);
                      const canAfford = isUnlocked && !maxed && (TEST_FREE_ALL_MODE || saveData.totalCoins >= cost);

                      return (
                        <div
                          key={stat.key}
                          className="rounded-xl bg-slate-950/85 border border-slate-800 p-2.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {stat.label}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                Tuning {statPipLv}/{MAX_STAT_BONUS_LEVEL}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="font-mono-tabular text-xs font-extrabold text-white">
                                {valNow}
                              </span>
                              {delta !== 0 && (
                                <span
                                  className={`font-mono-tabular text-[11px] font-bold ${
                                    delta > 0 ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {delta > 0 ? `+${delta}` : delta}
                                </span>
                              )}
                              <button
                                type="button"
                                disabled={!canAfford}
                                aria-label={`Upgrade ${stat.label}`}
                                onClick={() => {
                                  onUpgradeStat(inspectedRideId, stat.key);
                                  showToast(`${stat.shortLabel} upgraded to +${statPipLv + 1}`);
                                }}
                                className="px-2 py-1 rounded-md text-[10px] font-mono-tabular font-bold bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950"
                              >
                                {maxed ? 'MAX' : TEST_FREE_ALL_MODE ? 'UPGRADE' : `UPGRADE (${cost})`}
                              </button>
                            </div>
                          </div>

                          {/* Stat Meter with Next-Evolution / Preview Delta Bar */}
                          <div className="relative h-2 rounded-full bg-slate-800 overflow-hidden">
                            {delta > 0 && (
                              <div
                                className="absolute inset-y-0 left-0 bg-emerald-400/75"
                                style={{ width: `${valPreview}%` }}
                              />
                            )}
                            <div
                              className="relative h-full bg-amber-400 transition-all duration-200"
                              style={{ width: `${valNow}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {activeTab === 'components' && (
                <>
                  {/* Build Presets & Loadout Actions */}
                  <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">
                        Build Presets ({upgradeState.activePreset === 'custom' ? 'Custom' : BUILD_PRESETS[upgradeState.activePreset].name})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onSaveLoadout(inspectedRideId);
                            showToast('Loadout configuration saved');
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold"
                        >
                          <BookmarkCheck className="w-3 h-3" />
                          Save
                        </button>
                        {saveData.savedLoadouts[inspectedRideId] && (
                          <button
                            type="button"
                            onClick={() => {
                              onLoadSavedLoadout(inspectedRideId);
                              showToast('Loaded saved configuration');
                            }}
                            className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold"
                          >
                            Load Saved
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onResetLoadout(inspectedRideId);
                            showToast('Reset to Balanced build');
                          }}
                          className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[11px] font-bold"
                        >
                          Reset
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                      {(Object.keys(BUILD_PRESETS) as BuildPresetId[]).map((pid) => {
                        const preset = BUILD_PRESETS[pid];
                        const active = upgradeState.activePreset === pid;
                        return (
                          <button
                            key={pid}
                            type="button"
                            title={preset.subtitle}
                            onClick={() => {
                              onApplyPreset(inspectedRideId, pid);
                              showToast(`Applied ${preset.name}`);
                            }}
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                              active
                                ? 'bg-amber-500 text-slate-950 border-amber-300'
                                : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                            }`}
                          >
                            {preset.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* All 8 Component Slots */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {COMPONENT_SLOTS.map((slotMeta) => {
                      const equippedId = upgradeState.equippedComponents[slotMeta.slot];
                      const compLv = upgradeState.componentLevels[slotMeta.slot] ?? 1;
                      const compMax = compLv >= MAX_COMPONENT_LEVEL;
                      const compCost = getComponentUpgradeCost(slotMeta.slot, compLv);
                      const canUpgrade = isUnlocked && !compMax && (TEST_FREE_ALL_MODE || saveData.totalCoins >= compCost);

                      return (
                        <div
                          key={slotMeta.slot}
                          className="rounded-xl bg-slate-950/90 border border-slate-800 p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white">
                              {slotMeta.label} · Lv {compLv}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const nextOpt = equippedId ? null : slotMeta.options[0].id;
                                  onEquipComponent(inspectedRideId, slotMeta.slot, nextOpt);
                                }}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  equippedId
                                    ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                }`}
                              >
                                {equippedId ? 'UNEQUIP' : 'EQUIP'}
                              </button>
                              <button
                                type="button"
                                disabled={!canUpgrade}
                                onClick={() => {
                                  onUpgradeComponent(inspectedRideId, slotMeta.slot);
                                  showToast(`${slotMeta.label} upgraded to Lv ${compLv + 1}`);
                                }}
                                className="px-2 py-0.5 rounded text-[10px] font-mono-tabular font-bold bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950"
                              >
                                {compMax ? 'MAX' : TEST_FREE_ALL_MODE ? 'UPGRADE' : `UPGRADE (${compCost})`}
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-1.5">
                            {slotMeta.options.map((opt) => {
                              const selected = equippedId === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    onEquipComponent(inspectedRideId, slotMeta.slot, opt.id)
                                  }
                                  className={`text-left p-1.5 rounded-lg border transition-colors ${
                                    selected
                                      ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  <div className="text-[11px] font-bold truncate">
                                    {opt.name}
                                  </div>
                                  <div className="text-[10px] opacity-85 truncate">
                                    {opt.summary}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {activeTab === 'compare' && (
                <div className="space-y-3">
                  <div className="flex flex-col gap-2 rounded-xl bg-slate-950 border border-slate-800 p-3">
                    <div className="text-xs font-bold text-white">
                      Comparing <span className="text-amber-300">{inspectedRide.name}</span> (Lv {upgradeState.evolutionLevel}) vs <span className="text-sky-300">{compareRide.name}</span>:
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {rideList
                        .filter((r) => r.id !== inspectedRideId)
                        .map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setCompareRideId(r.id)}
                            className={`px-2 py-1 rounded-md text-[10px] font-bold ${
                              safeCompareId === r.id
                                ? 'bg-sky-400 text-slate-950'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {r.name}
                          </button>
                        ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-950 border border-slate-800 divide-y divide-slate-800/80">
                    {VEHICLE_STAT_META.map((stat) => {
                      const a = ratingsNow[stat.key];
                      const b = compareRatings[stat.key];
                      const diff = a - b;
                      return (
                        <div
                          key={stat.key}
                          className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                        >
                          <span className="font-semibold text-slate-300 w-36 shrink-0">
                            {stat.label}
                          </span>
                          <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden relative">
                            <div
                              className="h-full bg-amber-400"
                              style={{ width: `${a}%` }}
                            />
                          </div>
                          <div className="font-mono-tabular flex items-center gap-2 shrink-0 w-32 justify-end">
                            <span className="font-bold text-white">{a}</span>
                            <span className="text-slate-500">vs {b}</span>
                            <span
                              className={`font-bold w-9 text-right ${
                                diff > 0
                                  ? 'text-emerald-400'
                                  : diff < 0
                                    ? 'text-rose-400'
                                    : 'text-slate-400'
                              }`}
                            >
                              {diff > 0 ? `+${diff}` : diff}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 flex items-center gap-2.5 text-xs text-slate-300">
                    <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      A well-upgraded Level 5–6 Classic Wooden Sled rivals higher-tier rides while keeping balanced Fair-Play handling.
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
