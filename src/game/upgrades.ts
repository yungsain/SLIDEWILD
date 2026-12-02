import {
  BuildPresetId,
  ComponentSlot,
  EffectiveRideStats,
  EvolutionLevel,
  RideConfig,
  RideId,
  TEST_FREE_ALL_MODE,
  VehicleRarity,
  VehicleStatKey,
  VehicleUpgradeState,
  VehicleVisualSpec,
} from './types';

export const MAX_STAT_BONUS_LEVEL = 5;
export const MAX_COMPONENT_LEVEL = 4;

export interface EvolutionTierInfo {
  level: EvolutionLevel;
  title: string;
  badgeColor: string;
  coinCost: number;
  energyCoreCost: number;
  legendTokenCost: number;
  statMultiplier: number;
  visualNotes: string;
}

export const EVOLUTION_LEVELS: Record<EvolutionLevel, EvolutionTierInfo> = {
  1: {
    level: 1,
    title: 'Standard',
    badgeColor: '#94a3b8',
    coinCost: 0,
    energyCoreCost: 0,
    legendTokenCost: 0,
    statMultiplier: 1.0,
    visualNotes: 'Stock alpine factory build',
  },
  2: {
    level: 2,
    title: 'Improved',
    badgeColor: '#38bdf8',
    coinCost: 75,
    energyCoreCost: 0,
    legendTokenCost: 0,
    statMultiplier: 1.07,
    visualNotes: 'Chrome runner wear-plates & twin trim rails',
  },
  3: {
    level: 3,
    title: 'Advanced',
    badgeColor: '#10b981',
    coinCost: 140,
    energyCoreCost: 1,
    legendTokenCost: 0,
    statMultiplier: 1.14,
    visualNotes: 'Helical suspension coils & side carving strakes',
  },
  4: {
    level: 4,
    title: 'Elite',
    badgeColor: '#a855f7',
    coinCost: 230,
    energyCoreCost: 2,
    legendTokenCost: 0,
    statMultiplier: 1.21,
    visualNotes: 'Titanium roll-cage frame & reinforced nose skid',
  },
  5: {
    level: 5,
    title: 'Extreme',
    badgeColor: '#f97316',
    coinCost: 340,
    energyCoreCost: 3,
    legendTokenCost: 0,
    statMultiplier: 1.28,
    visualNotes: 'Twin plasma afterburner thrusters & cryo manifold',
  },
  6: {
    level: 6,
    title: 'Legendary',
    badgeColor: '#facc15',
    coinCost: 480,
    energyCoreCost: 5,
    legendTokenCost: 1,
    statMultiplier: 1.36,
    visualNotes: 'Halo aero wing, glowing Energy Core & mythic crest',
  },
};

export interface VehicleStatMeta {
  key: VehicleStatKey;
  label: string;
  shortLabel: string;
  description: string;
  coinBaseCost: number;
}

export const VEHICLE_STAT_META: VehicleStatMeta[] = [
  {
    key: 'maxSpeed',
    label: 'Maximum Speed',
    shortLabel: 'Top Speed',
    description: 'Raises downhill terminal velocity cap on packed snow and ice.',
    coinBaseCost: 35,
  },
  {
    key: 'acceleration',
    label: 'Acceleration',
    shortLabel: 'Accel',
    description: 'Increases tuck thrust out of corners and after landings.',
    coinBaseCost: 30,
  },
  {
    key: 'steering',
    label: 'Steering Response',
    shortLabel: 'Steering',
    description: 'Sharpens carve turn rate between pines and shortcut gates.',
    coinBaseCost: 25,
  },
  {
    key: 'stability',
    label: 'Stability',
    shortLabel: 'Stability',
    description: 'Damps rough rocky-ridge chatter and stabilizes high-speed tracking.',
    coinBaseCost: 25,
  },
  {
    key: 'braking',
    label: 'Braking Power',
    shortLabel: 'Braking',
    description: 'Shortens stopping distance before tight canyon hairpins.',
    coinBaseCost: 20,
  },
  {
    key: 'jump',
    label: 'Jump Capability',
    shortLabel: 'Jump',
    description: 'Boosts vertical pop from snow lips and wooden kickers.',
    coinBaseCost: 30,
  },
  {
    key: 'airControl',
    label: 'Air Control',
    shortLabel: 'Air Ctrl',
    description: 'Speeds up 360° spins and flips to stick clean stunt landings.',
    coinBaseCost: 28,
  },
  {
    key: 'boostCapacity',
    label: 'Boost Capacity',
    shortLabel: 'Boost Cap',
    description: 'Expands Nitro Burst tank capacity for longer sustained surges.',
    coinBaseCost: 32,
  },
  {
    key: 'boostRecharge',
    label: 'Boost Recharge',
    shortLabel: 'Recharge',
    description: 'Accelerates passive Nitro regeneration and trick refill rate.',
    coinBaseCost: 30,
  },
  {
    key: 'durability',
    label: 'Durability',
    shortLabel: 'Durability',
    description: 'Absorbs glancing boulder/tree impacts and widens safe landing angles.',
    coinBaseCost: 28,
  },
];

export const ALL_STAT_KEYS: VehicleStatKey[] = VEHICLE_STAT_META.map((m) => m.key);

export interface ComponentOptionDef {
  id: string;
  name: string;
  summary: string;
  modifiers: Partial<Record<VehicleStatKey, number>>; // fractional bonus at level 1 (scaled by component level)
}

export interface ComponentSlotMeta {
  slot: ComponentSlot;
  label: string;
  options: ComponentOptionDef[];
  upgradeCoinCost: number;
}

export const COMPONENT_SLOTS: ComponentSlotMeta[] = [
  {
    slot: 'engine',
    label: 'Drive Thruster',
    upgradeCoinCost: 45,
    options: [
      {
        id: 'engine_cryo_twin',
        name: 'Cryo Twin-Drive',
        summary: '+Acceleration & +Top Speed',
        modifiers: { acceleration: 0.08, maxSpeed: 0.05 },
      },
      {
        id: 'engine_torque_core',
        name: 'Alpine Torque Block',
        summary: 'Stronger climb recovery & launch',
        modifiers: { acceleration: 0.11, jump: 0.04 },
      },
    ],
  },
  {
    slot: 'suspension',
    label: 'Suspension',
    upgradeCoinCost: 40,
    options: [
      {
        id: 'susp_coil_shocks',
        name: 'Dual Coil Shocks',
        summary: '+Stability & +Jump rebound',
        modifiers: { stability: 0.12, jump: 0.06, durability: 0.04 },
      },
      {
        id: 'susp_stiff_race',
        name: 'Track Stiff Dampers',
        summary: 'Sharper carving & corner speed',
        modifiers: { steering: 0.08, maxSpeed: 0.04, stability: 0.06 },
      },
    ],
  },
  {
    slot: 'steering',
    label: 'Steering Linkage',
    upgradeCoinCost: 35,
    options: [
      {
        id: 'steer_precision_bar',
        name: 'Precision Billet Bar',
        summary: '+Steering & +Braking control',
        modifiers: { steering: 0.11, braking: 0.08 },
      },
      {
        id: 'steer_drift_link',
        name: 'Loose Drift Swivel',
        summary: 'Quick air spins & flickable carve',
        modifiers: { airControl: 0.1, steering: 0.07 },
      },
    ],
  },
  {
    slot: 'traction',
    label: 'Runners & Traction',
    upgradeCoinCost: 42,
    options: [
      {
        id: 'trac_tungsten_edge',
        name: 'Tungsten Ice Blades',
        summary: '+Braking & +Stability on ice',
        modifiers: { braking: 0.12, stability: 0.09, maxSpeed: 0.03 },
      },
      {
        id: 'trac_powder_skis',
        name: 'Wide Powder Skis',
        summary: 'Floats through snow + faster glide',
        modifiers: { acceleration: 0.07, steering: 0.06, stability: 0.06 },
      },
    ],
  },
  {
    slot: 'boost_chamber',
    label: 'Boost Chamber',
    upgradeCoinCost: 48,
    options: [
      {
        id: 'boost_twin_nozzle',
        name: 'Twin Plasma Chamber',
        summary: '+Boost Capacity & +Top Speed',
        modifiers: { boostCapacity: 0.14, maxSpeed: 0.04 },
      },
      {
        id: 'boost_rapid_valve',
        name: 'Rapid Cryo Injector',
        summary: '+Boost Recharge & +Acceleration',
        modifiers: { boostRecharge: 0.16, acceleration: 0.05 },
      },
    ],
  },
  {
    slot: 'frame',
    label: 'Protective Frame',
    upgradeCoinCost: 40,
    options: [
      {
        id: 'frame_titanium_cage',
        name: 'Titanium Roll Cage',
        summary: 'High +Durability & +Stability',
        modifiers: { durability: 0.15, stability: 0.08 },
      },
      {
        id: 'frame_carbon_spine',
        name: 'Carbon Flex Spine',
        summary: 'Lighter hull for +Jump & +Air Ctrl',
        modifiers: { jump: 0.08, airControl: 0.08, durability: 0.05 },
      },
    ],
  },
  {
    slot: 'aero',
    label: 'Aero Bodywork',
    upgradeCoinCost: 44,
    options: [
      {
        id: 'aero_wedge_cowl',
        name: 'Slipstream Wedge',
        summary: 'Cuts drag for +Top Speed',
        modifiers: { maxSpeed: 0.09, acceleration: 0.04 },
      },
      {
        id: 'aero_stunt_winglets',
        name: 'Twin Stunt Winglets',
        summary: 'Extended hangtime & +Air Control',
        modifiers: { airControl: 0.13, jump: 0.06 },
      },
    ],
  },
  {
    slot: 'energy_core',
    label: 'Energy Core',
    upgradeCoinCost: 55,
    options: [
      {
        id: 'core_glacier_cell',
        name: 'Glacier Flux Core',
        summary: 'All-round +Boost Recharge & +Stability',
        modifiers: { boostRecharge: 0.12, boostCapacity: 0.08, stability: 0.05 },
      },
      {
        id: 'core_solar_apex',
        name: 'Apex Overdrive Core',
        summary: '+Boost Capacity, +Max Speed & +Durability',
        modifiers: { boostCapacity: 0.12, maxSpeed: 0.05, durability: 0.06 },
      },
    ],
  },
];

export interface BuildPresetDef {
  id: BuildPresetId;
  name: string;
  subtitle: string;
  components: Record<ComponentSlot, string>;
}

export const BUILD_PRESETS: Record<BuildPresetId, BuildPresetDef> = {
  balanced: {
    id: 'balanced',
    name: 'Balanced',
    subtitle: 'All-mountain versatility across ice, powder & kickers',
    components: {
      engine: 'engine_cryo_twin',
      suspension: 'susp_coil_shocks',
      steering: 'steer_precision_bar',
      traction: 'trac_powder_skis',
      boost_chamber: 'boost_rapid_valve',
      frame: 'frame_carbon_spine',
      aero: 'aero_wedge_cowl',
      energy_core: 'core_glacier_cell',
    },
  },
  speed: {
    id: 'speed',
    name: 'Speed Build',
    subtitle: 'Slipstream drag cut & peak straight-line velocity',
    components: {
      engine: 'engine_cryo_twin',
      suspension: 'susp_stiff_race',
      steering: 'steer_precision_bar',
      traction: 'trac_tungsten_edge',
      boost_chamber: 'boost_twin_nozzle',
      frame: 'frame_carbon_spine',
      aero: 'aero_wedge_cowl',
      energy_core: 'core_solar_apex',
    },
  },
  stunt: {
    id: 'stunt',
    name: 'Stunt Build',
    subtitle: 'Explosive kicker pop, fast flips & combo control',
    components: {
      engine: 'engine_torque_core',
      suspension: 'susp_coil_shocks',
      steering: 'steer_drift_link',
      traction: 'trac_powder_skis',
      boost_chamber: 'boost_rapid_valve',
      frame: 'frame_carbon_spine',
      aero: 'aero_stunt_winglets',
      energy_core: 'core_glacier_cell',
    },
  },
  heavy: {
    id: 'heavy',
    name: 'Heavy-Duty',
    subtitle: 'Armored stability to shrug off boulders & rough landings',
    components: {
      engine: 'engine_torque_core',
      suspension: 'susp_coil_shocks',
      steering: 'steer_precision_bar',
      traction: 'trac_tungsten_edge',
      boost_chamber: 'boost_twin_nozzle',
      frame: 'frame_titanium_cage',
      aero: 'aero_wedge_cowl',
      energy_core: 'core_solar_apex',
    },
  },
  extreme_boost: {
    id: 'extreme_boost',
    name: 'Extreme Boost',
    subtitle: 'Supersized Nitro reserves & rapid recharge cycling',
    components: {
      engine: 'engine_cryo_twin',
      suspension: 'susp_stiff_race',
      steering: 'steer_drift_link',
      traction: 'trac_tungsten_edge',
      boost_chamber: 'boost_twin_nozzle',
      frame: 'frame_carbon_spine',
      aero: 'aero_wedge_cowl',
      energy_core: 'core_glacier_cell',
    },
  },
};

export const ALL_RIDE_IDS: RideId[] = [
  'wooden_sled',
  'snow_tube',
  'racing_sled',
  'snowboard',
  'spring_jumper',
  'ice_drifter',
  'rocket_sled',
  'jet_snowmobile',
  'sawblade_carver',
  'hover_glider',
  'armoured_tank',
  'anti_grav_pod',
];

export const RIDE_BASE_META: Record<
  RideId,
  {
    rarity: VehicleRarity;
    stability: number;
    boostCapacity: number;
    boostRecharge: number;
    durability: number;
  }
> = {
  wooden_sled: {
    rarity: 'common',
    stability: 0.92,
    boostCapacity: 100,
    boostRecharge: 11,
    durability: 1.05,
  },
  snow_tube: {
    rarity: 'common',
    stability: 0.78,
    boostCapacity: 110,
    boostRecharge: 12.5,
    durability: 1.25,
  },
  racing_sled: {
    rarity: 'rare',
    stability: 1.02,
    boostCapacity: 120,
    boostRecharge: 12,
    durability: 0.95,
  },
  snowboard: {
    rarity: 'rare',
    stability: 0.98,
    boostCapacity: 115,
    boostRecharge: 13.5,
    durability: 1.12,
  },
  spring_jumper: {
    rarity: 'rare',
    stability: 0.88,
    boostCapacity: 125,
    boostRecharge: 14,
    durability: 1.18,
  },
  ice_drifter: {
    rarity: 'rare',
    stability: 1.08,
    boostCapacity: 125,
    boostRecharge: 13,
    durability: 1.1,
  },
  rocket_sled: {
    rarity: 'epic',
    stability: 0.94,
    boostCapacity: 150,
    boostRecharge: 14.5,
    durability: 1.0,
  },
  jet_snowmobile: {
    rarity: 'epic',
    stability: 1.16,
    boostCapacity: 145,
    boostRecharge: 13.5,
    durability: 1.32,
  },
  sawblade_carver: {
    rarity: 'epic',
    stability: 1.18,
    boostCapacity: 135,
    boostRecharge: 14,
    durability: 1.26,
  },
  hover_glider: {
    rarity: 'legendary',
    stability: 1.28,
    boostCapacity: 155,
    boostRecharge: 16,
    durability: 1.16,
  },
  armoured_tank: {
    rarity: 'legendary',
    stability: 1.38,
    boostCapacity: 145,
    boostRecharge: 12.5,
    durability: 1.56,
  },
  anti_grav_pod: {
    rarity: 'mythic',
    stability: 1.34,
    boostCapacity: 175,
    boostRecharge: 17.5,
    durability: 1.36,
  },
};

export const PAINT_SWATCHES: { id: string; label: string; hex: string }[] = [
  { id: 'stock', label: 'Factory', hex: '' },
  { id: 'glacier', label: 'Glacier Cyan', hex: '#06b6d4' },
  { id: 'crimson', label: 'Apex Red', hex: '#ef4444' },
  { id: 'emerald', label: 'Spruce Mint', hex: '#10b981' },
  { id: 'violet', label: 'Obsidian Violet', hex: '#8b5cf6' },
  { id: 'gold', label: 'Summit Gold', hex: '#f59e0b' },
];

export function createDefaultVehicleUpgradeState(): VehicleUpgradeState {
  const statLevels = {} as Record<VehicleStatKey, number>;
  for (const key of ALL_STAT_KEYS) statLevels[key] = 0;

  const equippedComponents = { ...BUILD_PRESETS.balanced.components };
  const componentLevels = {} as Record<ComponentSlot, number>;
  for (const slotMeta of COMPONENT_SLOTS) {
    componentLevels[slotMeta.slot] = 1;
  }

  return {
    evolutionLevel: 1,
    statLevels,
    equippedComponents,
    componentLevels,
    activePreset: 'balanced',
    paintHex: null,
  };
}

export function sanitizeVehicleUpgradeState(
  raw: Partial<VehicleUpgradeState> | undefined,
): VehicleUpgradeState {
  const def = createDefaultVehicleUpgradeState();
  if (!raw) return def;

  const evo =
    typeof raw.evolutionLevel === 'number' &&
    raw.evolutionLevel >= 1 &&
    raw.evolutionLevel <= 6
      ? (Math.floor(raw.evolutionLevel) as EvolutionLevel)
      : 1;

  const statLevels = { ...def.statLevels };
  if (raw.statLevels) {
    for (const key of ALL_STAT_KEYS) {
      const val = raw.statLevels[key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        statLevels[key] = Math.max(0, Math.min(MAX_STAT_BONUS_LEVEL, Math.floor(val)));
      }
    }
  }

  const equippedComponents = { ...def.equippedComponents };
  if (raw.equippedComponents) {
    for (const slotMeta of COMPONENT_SLOTS) {
      const v = raw.equippedComponents[slotMeta.slot];
      if (v === null) {
        equippedComponents[slotMeta.slot] = null;
      } else if (typeof v === 'string' && slotMeta.options.some((o) => o.id === v)) {
        equippedComponents[slotMeta.slot] = v;
      }
    }
  }

  const componentLevels = { ...def.componentLevels };
  if (raw.componentLevels) {
    for (const slotMeta of COMPONENT_SLOTS) {
      const lv = raw.componentLevels[slotMeta.slot];
      if (typeof lv === 'number' && Number.isFinite(lv)) {
        componentLevels[slotMeta.slot] = Math.max(
          1,
          Math.min(MAX_COMPONENT_LEVEL, Math.floor(lv)),
        );
      }
    }
  }

  return {
    evolutionLevel: evo,
    statLevels,
    equippedComponents,
    componentLevels,
    activePreset: raw.activePreset ?? 'balanced',
    paintHex: typeof raw.paintHex === 'string' && raw.paintHex ? raw.paintHex : null,
  };
}

export function createDefaultVehicleUpgradesMap(
  rideIds: RideId[] = ALL_RIDE_IDS,
): Record<RideId, VehicleUpgradeState> {
  const map = {} as Record<RideId, VehicleUpgradeState>;
  for (const id of rideIds) {
    map[id] = createDefaultVehicleUpgradeState();
  }
  return map;
}

export function getVisualSpecFromUpgrade(
  upgrade: VehicleUpgradeState,
  overrideLevel?: EvolutionLevel,
): VehicleVisualSpec {
  return {
    evolutionLevel: overrideLevel ?? upgrade.evolutionLevel,
    equippedComponents: { ...upgrade.equippedComponents },
    componentLevels: { ...upgrade.componentLevels },
    paintHex: upgrade.paintHex,
  };
}

/**
 * Computes combined additive fractional bonuses for each of the 10 stats
 * from: Evolution Level (L1..L6) + individual stat upgrades (0..5) + equipped components (L1..L4).
 */
export function computeStatBonuses(
  upgrade: VehicleUpgradeState,
  overrideLevel?: EvolutionLevel,
): Record<VehicleStatKey, number> {
  const evoLv = overrideLevel ?? upgrade.evolutionLevel;
  const evoMult = EVOLUTION_LEVELS[evoLv].statMultiplier - 1.0;

  const bonuses = {} as Record<VehicleStatKey, number>;
  for (const key of ALL_STAT_KEYS) {
    // Base evolution gain + up to +17.5% from per-stat fine tuning (3.5% per pip)
    bonuses[key] = evoMult + (upgrade.statLevels[key] ?? 0) * 0.035;
  }

  // Add equipped component bonuses scaled gently by component level (1.0 .. 1.6x)
  for (const slotMeta of COMPONENT_SLOTS) {
    const equippedId = upgrade.equippedComponents[slotMeta.slot];
    if (!equippedId) continue;
    const opt = slotMeta.options.find((o) => o.id === equippedId);
    if (!opt) continue;
    const compLv = upgrade.componentLevels[slotMeta.slot] ?? 1;
    const lvScale = 1 + (compLv - 1) * 0.22;
    for (const [k, val] of Object.entries(opt.modifiers) as [VehicleStatKey, number][]) {
      bonuses[k] += val * lvScale;
    }
  }

  return bonuses;
}

export function computeEffectiveRideStats(
  baseRide: RideConfig,
  upgrade: VehicleUpgradeState,
  overrideLevel?: EvolutionLevel,
): EffectiveRideStats {
  const baseMeta = RIDE_BASE_META[baseRide.id];
  const bonuses = computeStatBonuses(upgrade, overrideLevel);
  const evoLv = overrideLevel ?? upgrade.evolutionLevel;

  return {
    ...baseRide,
    rarity: baseMeta.rarity,
    evolutionLevel: evoLv,
    maxSpeed: Number((baseRide.maxSpeed * (1 + bonuses.maxSpeed * 0.72)).toFixed(2)),
    accelBoost: Number((baseRide.accelBoost * (1 + bonuses.acceleration * 0.85)).toFixed(2)),
    steerRate: Number((baseRide.steerRate * (1 + bonuses.steering * 0.65)).toFixed(2)),
    lateralGrip: Number(
      Math.min(0.99, baseRide.lateralGrip * (1 + bonuses.steering * 0.14 + bonuses.stability * 0.12)).toFixed(3),
    ),
    brakePower: Number((baseRide.brakePower * (1 + bonuses.braking * 0.8)).toFixed(2)),
    jumpImpulse: Number((baseRide.jumpImpulse * (1 + bonuses.jump * 0.55)).toFixed(2)),
    airSpinRate: Number((baseRide.airSpinRate * (1 + bonuses.airControl * 0.65)).toFixed(2)),
    airFlipRate: Number((baseRide.airFlipRate * (1 + bonuses.airControl * 0.65)).toFixed(2)),
    crashTolerance: Number(
      Math.min(1.65, baseRide.crashTolerance * (1 + bonuses.durability * 0.35)).toFixed(3),
    ),
    trickMultiplier: Number((baseRide.trickMultiplier * (1 + bonuses.airControl * 0.22)).toFixed(2)),
    stability: Number((baseMeta.stability * (1 + bonuses.stability * 0.75)).toFixed(2)),
    boostCapacity: Math.round(baseMeta.boostCapacity * (1 + bonuses.boostCapacity * 0.95)),
    boostRecharge: Number((baseMeta.boostRecharge * (1 + bonuses.boostRecharge * 0.95)).toFixed(1)),
    durability: Number((baseMeta.durability * (1 + bonuses.durability * 0.8)).toFixed(2)),
  };
}

/**
 * Converts EffectiveRideStats to normalized 0..100 UI ratings for clear garage comparison.
 */
export function computeStatRatings(
  effective: EffectiveRideStats,
): Record<VehicleStatKey, number> {
  const clamp = (v: number) => Math.max(8, Math.min(100, Math.round(v)));
  return {
    maxSpeed: clamp(((effective.maxSpeed - 26) / 34) * 100),
    acceleration: clamp(((effective.accelBoost - 8) / 17) * 100),
    steering: clamp(((effective.steerRate - 1.6) / 2.6) * 100),
    stability: clamp(((effective.stability - 0.6) / 1.35) * 100),
    braking: clamp(((effective.brakePower - 10) / 26) * 100),
    jump: clamp(((effective.jumpImpulse - 7.5) / 8.5) * 100),
    airControl: clamp(((effective.airSpinRate - 3.2) / 6.2) * 100),
    boostCapacity: clamp(((effective.boostCapacity - 80) / 175) * 100),
    boostRecharge: clamp(((effective.boostRecharge - 8) / 20) * 100),
    durability: clamp(((effective.durability - 0.75) / 1.35) * 100),
  };
}

export function getStatUpgradeCost(statKey: VehicleStatKey, currentLevel: number): number {
  const meta = VEHICLE_STAT_META.find((m) => m.key === statKey);
  const base = meta ? meta.coinBaseCost : 30;
  return Math.round(base * (1 + currentLevel * 0.55));
}

export function getComponentUpgradeCost(slot: ComponentSlot, currentLevel: number): number {
  const meta = COMPONENT_SLOTS.find((s) => s.slot === slot);
  const base = meta ? meta.upgradeCoinCost : 40;
  return Math.round(base * (1 + (currentLevel - 1) * 0.65));
}

export interface CurrencyWallet {
  totalCoins: number;
  energyCores: number;
  legendTokens: number;
}

export function canEvolveVehicle(
  wallet: CurrencyWallet,
  upgrade: VehicleUpgradeState,
  freeMode: boolean = TEST_FREE_ALL_MODE,
): { ok: boolean; nextLevel: EvolutionLevel | null; reason?: string } {
  if (upgrade.evolutionLevel >= 6) {
    return { ok: false, nextLevel: null, reason: 'Already Legendary (Max)' };
  }
  const nextLevel = (upgrade.evolutionLevel + 1) as EvolutionLevel;
  if (freeMode) {
    return { ok: true, nextLevel };
  }
  const tier = EVOLUTION_LEVELS[nextLevel];
  if (wallet.totalCoins < tier.coinCost) {
    return { ok: false, nextLevel, reason: `Need ${tier.coinCost} Mountain Coins` };
  }
  if (wallet.energyCores < tier.energyCoreCost) {
    return { ok: false, nextLevel, reason: `Need ${tier.energyCoreCost} Energy Cores` };
  }
  if (wallet.legendTokens < tier.legendTokenCost) {
    return { ok: false, nextLevel, reason: `Need ${tier.legendTokenCost} Legend Token` };
  }
  return { ok: true, nextLevel };
}

export function evolveVehiclePurchase(
  wallet: CurrencyWallet,
  upgrade: VehicleUpgradeState,
  freeMode: boolean = TEST_FREE_ALL_MODE,
): { wallet: CurrencyWallet; upgrade: VehicleUpgradeState; evolved: boolean } {
  const check = canEvolveVehicle(wallet, upgrade, freeMode);
  if (!check.ok || !check.nextLevel) {
    return { wallet, upgrade, evolved: false };
  }
  if (freeMode) {
    return {
      wallet: { ...wallet },
      upgrade: {
        ...upgrade,
        evolutionLevel: check.nextLevel,
      },
      evolved: true,
    };
  }
  const tier = EVOLUTION_LEVELS[check.nextLevel];
  return {
    wallet: {
      totalCoins: Math.max(0, wallet.totalCoins - tier.coinCost),
      energyCores: Math.max(0, wallet.energyCores - tier.energyCoreCost),
      legendTokens: Math.max(0, wallet.legendTokens - tier.legendTokenCost),
    },
    upgrade: {
      ...upgrade,
      evolutionLevel: check.nextLevel,
    },
    evolved: true,
  };
}

export function upgradeStatPurchase(
  wallet: CurrencyWallet,
  upgrade: VehicleUpgradeState,
  statKey: VehicleStatKey,
  freeMode: boolean = TEST_FREE_ALL_MODE,
): { wallet: CurrencyWallet; upgrade: VehicleUpgradeState; upgraded: boolean } {
  const currLv = upgrade.statLevels[statKey] ?? 0;
  if (currLv >= MAX_STAT_BONUS_LEVEL) {
    return { wallet, upgrade, upgraded: false };
  }
  if (!freeMode) {
    const cost = getStatUpgradeCost(statKey, currLv);
    if (wallet.totalCoins < cost) {
      return { wallet, upgrade, upgraded: false };
    }
    return {
      wallet: {
        ...wallet,
        totalCoins: Math.max(0, wallet.totalCoins - cost),
      },
      upgrade: {
        ...upgrade,
        statLevels: {
          ...upgrade.statLevels,
          [statKey]: currLv + 1,
        },
      },
      upgraded: true,
    };
  }
  return {
    wallet: { ...wallet },
    upgrade: {
      ...upgrade,
      statLevels: {
        ...upgrade.statLevels,
        [statKey]: currLv + 1,
      },
    },
    upgraded: true,
  };
}

export function upgradeComponentPurchase(
  wallet: CurrencyWallet,
  upgrade: VehicleUpgradeState,
  slot: ComponentSlot,
  freeMode: boolean = TEST_FREE_ALL_MODE,
): { wallet: CurrencyWallet; upgrade: VehicleUpgradeState; upgraded: boolean } {
  const currLv = upgrade.componentLevels[slot] ?? 1;
  if (currLv >= MAX_COMPONENT_LEVEL) {
    return { wallet, upgrade, upgraded: false };
  }
  if (!freeMode) {
    const cost = getComponentUpgradeCost(slot, currLv);
    if (wallet.totalCoins < cost) {
      return { wallet, upgrade, upgraded: false };
    }
    return {
      wallet: {
        ...wallet,
        totalCoins: Math.max(0, wallet.totalCoins - cost),
      },
      upgrade: {
        ...upgrade,
        componentLevels: {
          ...upgrade.componentLevels,
          [slot]: currLv + 1,
        },
      },
      upgraded: true,
    };
  }
  return {
    wallet: { ...wallet },
    upgrade: {
      ...upgrade,
      componentLevels: {
        ...upgrade.componentLevels,
        [slot]: currLv + 1,
      },
    },
    upgraded: true,
  };
}

export function isVehicleMaxUpgraded(upgrade: VehicleUpgradeState): boolean {
  if (upgrade.evolutionLevel < 6) return false;
  for (const k of ALL_STAT_KEYS) {
    if ((upgrade.statLevels[k] ?? 0) < MAX_STAT_BONUS_LEVEL) return false;
  }
  for (const slotMeta of COMPONENT_SLOTS) {
    if ((upgrade.componentLevels[slotMeta.slot] ?? 1) < MAX_COMPONENT_LEVEL) return false;
  }
  return true;
}

export function maxUpgradeVehicle(
  upgrade: VehicleUpgradeState,
): VehicleUpgradeState {
  const statLevels = { ...upgrade.statLevels };
  for (const k of ALL_STAT_KEYS) {
    statLevels[k] = MAX_STAT_BONUS_LEVEL;
  }
  const componentLevels = { ...upgrade.componentLevels };
  for (const slotMeta of COMPONENT_SLOTS) {
    componentLevels[slotMeta.slot] = MAX_COMPONENT_LEVEL;
  }
  return {
    ...upgrade,
    evolutionLevel: 6,
    statLevels,
    componentLevels,
  };
}

export function setComponentEquipped(
  upgrade: VehicleUpgradeState,
  slot: ComponentSlot,
  optionId: string | null,
): VehicleUpgradeState {
  return {
    ...upgrade,
    equippedComponents: {
      ...upgrade.equippedComponents,
      [slot]: optionId,
    },
    activePreset: 'custom',
  };
}

export function applyBuildPreset(
  upgrade: VehicleUpgradeState,
  presetId: BuildPresetId,
): VehicleUpgradeState {
  const preset = BUILD_PRESETS[presetId];
  return {
    ...upgrade,
    equippedComponents: { ...preset.components },
    activePreset: presetId,
  };
}

export function resetComponentsToBalanced(
  upgrade: VehicleUpgradeState,
): VehicleUpgradeState {
  return applyBuildPreset(upgrade, 'balanced');
}
