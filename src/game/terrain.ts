import {
  BoosterDef,
  CollectibleDef,
  ObstacleDef,
  RampDef,
  ShortcutBranchDef,
  SurfaceType,
} from './types';

export const COURSE_START_Z = 0;
export const COURSE_FINISH_Z = -2200;
export const COURSE_LENGTH = Math.abs(COURSE_FINISH_Z - COURSE_START_Z);
export const TRAIL_HALF_WIDTH = 16.0;
export const VALLEY_HALF_WIDTH = 86;

export interface BridgeLandmarkDef {
  id: string;
  z: number;
  width: number;
  length: number;
}

export const COURSE_BRIDGES: BridgeLandmarkDef[] = [
  { id: 'bridge_glacial_upper', z: -395, width: 22, length: 18 },
  { id: 'bridge_gorge_mid', z: -1095, width: 22, length: 18 },
  { id: 'bridge_village_creek', z: -1975, width: 22, length: 18 },
];

export const COURSE_ICE_ARCH_Z = -690;
export const COURSE_ICE_ARCH_ZS = [-690, -1455];

/**
 * Smooth sweeping alpine S-curve centerline down the 2,200m (2.2 km) mountain (-Z is downhill).
 */
export function trailCenterX(z: number): number {
  const t = Math.max(0, Math.min(1, -z / COURSE_LENGTH));
  return (
    Math.sin(t * Math.PI * 5.2) * 19.0 +
    Math.sin(t * Math.PI * 11.4) * 5.8
  );
}

/**
 * Dedicated shortcut branches that peel off the center trail above (zStart)
 * and curve smoothly back into the center trail below (zEnd).
 */
export const COURSE_SHORTCUTS: ShortcutBranchDef[] = [
  {
    id: 'shortcut_upper_ridge',
    name: 'Timber Ridge Shortcut',
    zStart: -150,
    zEnd: -370,
    peakOffset: -28,
    halfWidth: 9.5,
    elevationBump: 3.6,
    surface: 'packed',
  },
  {
    id: 'shortcut_glacial_chute',
    name: 'Glacial Chute Shortcut',
    zStart: -430,
    zEnd: -670,
    peakOffset: 29,
    halfWidth: 9.5,
    elevationBump: -3.2,
    surface: 'ice',
  },
  {
    id: 'shortcut_wilds_pass',
    name: 'Whispering Pines Pass',
    zStart: -755,
    zEnd: -1035,
    peakOffset: -28,
    halfWidth: 9.5,
    elevationBump: 2.8,
    surface: 'packed',
  },
  {
    id: 'shortcut_gorge_express',
    name: 'Frost Gorge Express',
    zStart: -1125,
    zEnd: -1415,
    peakOffset: 29,
    halfWidth: 9.5,
    elevationBump: -3.0,
    surface: 'ice',
  },
  {
    id: 'shortcut_trickster_left',
    name: 'Trickster High-Line',
    zStart: -1495,
    zEnd: -1795,
    peakOffset: -27,
    halfWidth: 9.5,
    elevationBump: 2.8,
    surface: 'packed',
  },
  {
    id: 'shortcut_alpine_bowl_right',
    name: 'Alpine Bowl Bypass',
    zStart: -1525,
    zEnd: -1825,
    peakOffset: 27,
    halfWidth: 9.5,
    elevationBump: -2.2,
    surface: 'packed',
  },
  {
    id: 'shortcut_village_dash',
    name: 'Village Dash Chute',
    zStart: -1870,
    zEnd: -2110,
    peakOffset: -25,
    halfWidth: 9.2,
    elevationBump: -2.0,
    surface: 'ice',
  },
];

/**
 * Computes world X of a shortcut branch at coordinate z (equals trailCenterX at zStart and zEnd).
 */
export function shortcutBranchCenterX(
  branch: ShortcutBranchDef,
  z: number,
): number {
  const span = branch.zStart - branch.zEnd;
  const u = Math.max(0, Math.min(1, (branch.zStart - z) / span));
  const bell = Math.sin(u * Math.PI);
  return trailCenterX(z) + branch.peakOffset * Math.pow(bell, 0.85);
}

/**
 * Returns the nearest shortcut branch info if (x, z) lies inside its corridor.
 */
export function activeShortcutAt(
  x: number,
  z: number,
): { branch: ShortcutBranchDef; distFromBranchCenter: number; u: number } | null {
  for (let i = 0; i < COURSE_SHORTCUTS.length; i++) {
    const b = COURSE_SHORTCUTS[i];
    if (z <= b.zStart && z >= b.zEnd) {
      const bx = shortcutBranchCenterX(b, z);
      const dist = Math.abs(x - bx);
      if (dist <= b.halfWidth + 3.5) {
        const u = (b.zStart - z) / (b.zStart - b.zEnd);
        return { branch: b, distFromBranchCenter: dist, u };
      }
    }
  }
  return null;
}

/**
 * Returns the human-readable mountain zone or shortcut name at (x, z).
 */
export function activeZoneAt(x: number, z: number): string {
  const sc = activeShortcutAt(x, z);
  if (sc && sc.distFromBranchCenter <= sc.branch.halfWidth) {
    return sc.branch.name;
  }
  if (z > -320) return 'Frostbite Summit';
  if (z > -720) return 'Avalanche Ridge';
  if (z > -1120) return 'Frozen Wilds';
  if (z > -1520) return 'Glacier Gorge';
  if (z > -1940) return 'Trickster Peak';
  return 'Frostbite Village';
}

/**
 * Base mountain slope elevation before ramps.
 * Starts around y = 510m at z = 0 and descends smoothly over 2.2 km to y = 0m at Frostbite Finish Village.
 */
export function baseTerrainHeightAt(x: number, z: number): number {
  const clampedZ = Math.max(COURSE_FINISH_Z - 95, Math.min(80, z));
  const distDown = -clampedZ;

  let elevation: number;
  if (clampedZ > 0) {
    elevation = 510 + clampedZ * 0.06;
  } else if (distDown <= COURSE_LENGTH) {
    const u = distDown / COURSE_LENGTH;
    const mainDrop = 510 * (1 - u);
    const ridgeUndulation =
      Math.sin(u * Math.PI * 10.0) * 3.2 +
      Math.sin(u * Math.PI * 22.0) * 1.1;
    const startFlatten = u < 0.015 ? (1 - u / 0.015) * 1.8 : 0;
    const finishFlatten = u > 0.96 ? Math.pow((u - 0.96) / 0.04, 2) * 3.0 : 0;
    elevation = mainDrop + ridgeUndulation + startFlatten + finishFlatten;
  } else {
    const past = distDown - COURSE_LENGTH;
    elevation = Math.max(-2.5, -past * 0.02);
  }

  // Wide free-roam mountainside: gentle outer valley rise beyond shortcuts (|dx| > 52m)
  const cx = trailCenterX(clampedZ);
  const dx = Math.abs(x - cx);
  const outerValleyRise =
    dx > 52
      ? Math.pow(Math.min(dx - 52, 52) / 19, 1.65) * 3.0
      : 0;

  // Sculpt upper ridge / lower canyon elevation profiles smoothly along shortcut branches
  let shortcutRelief = 0;
  for (let i = 0; i < COURSE_SHORTCUTS.length; i++) {
    const b = COURSE_SHORTCUTS[i];
    if (clampedZ <= b.zStart && clampedZ >= b.zEnd) {
      const u = (b.zStart - clampedZ) / (b.zStart - b.zEnd);
      const alongBell = Math.sin(u * Math.PI);
      const bx = shortcutBranchCenterX(b, clampedZ);
      const dBranch = Math.abs(x - bx);
      const latBlend = Math.max(0, 1 - dBranch / (b.halfWidth + 9));
      shortcutRelief += b.elevationBump * alongBell * latBlend * latBlend;
    }
  }

  const microSnow =
    Math.sin(x * 0.12 + z * 0.08) * 0.2 +
    Math.cos(x * 0.06 - z * 0.1) * 0.16;

  const basinBlend =
    clampedZ < COURSE_FINISH_Z + 38
      ? Math.max(0, Math.min(1, (-clampedZ - (COURSE_LENGTH - 38)) / 38))
      : 0;

  return (
    elevation +
    outerValleyRise +
    shortcutRelief * (1 - basinBlend) +
    microSnow * (1 - basinBlend * 0.85)
  );
}

function getShortcutBranchById(id: string): ShortcutBranchDef {
  return COURSE_SHORTCUTS.find((b) => b.id === id)!;
}

/**
 * 16 deterministic course ramps spanning both the main center trail and shortcut branches.
 */
export const COURSE_RAMPS: RampDef[] = [
  {
    id: 'ramp_1_opener',
    x: trailCenterX(-66) - 1.2,
    z: -66,
    width: 8.2,
    length: 10.5,
    height: 3.2,
    yaw: 0.04,
    kind: 'wood_kicker',
  },
  {
    id: 'ramp_2_ridge',
    x: trailCenterX(-148) + 2.4,
    z: -148,
    width: 8.4,
    length: 11.0,
    height: 3.7,
    yaw: -0.05,
    kind: 'snow_booter',
  },
  {
    id: 'ramp_3_upper_shortcut',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_upper_ridge'), -260),
    z: -260,
    width: 8.4,
    length: 11.5,
    height: 4.2,
    yaw: 0.03,
    kind: 'wood_kicker',
  },
  {
    id: 'ramp_4_center_mid1',
    x: trailCenterX(-310),
    z: -310,
    width: 8.6,
    length: 11.5,
    height: 3.9,
    yaw: 0,
    kind: 'snow_booter',
  },
  {
    id: 'ramp_5_ice_leap',
    x: trailCenterX(-470) - 1.5,
    z: -470,
    width: 8.6,
    length: 11.5,
    height: 4.0,
    yaw: 0.04,
    kind: 'wood_kicker',
  },
  {
    id: 'ramp_6_chute_shortcut',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_glacial_chute'), -555),
    z: -555,
    width: 8.6,
    length: 11.5,
    height: 4.1,
    yaw: -0.03,
    kind: 'snow_booter',
  },
  {
    id: 'ramp_7_wilds',
    x: trailCenterX(-670),
    z: -670,
    width: 9.0,
    length: 12.0,
    height: 4.3,
    yaw: 0,
    kind: 'wood_kicker',
  },
  {
    id: 'ramp_8_wilds_shortcut',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_wilds_pass'), -890),
    z: -890,
    width: 8.8,
    length: 12.0,
    height: 4.4,
    yaw: 0.02,
    kind: 'wood_kicker',
  },
  {
    id: 'ramp_9_wilds_main',
    x: trailCenterX(-955),
    z: -955,
    width: 9.2,
    length: 12.2,
    height: 4.2,
    yaw: 0,
    kind: 'snow_booter',
  },
  {
    id: 'ramp_10_gorge_main',
    x: trailCenterX(-1190) + 1.5,
    z: -1190,
    width: 9.0,
    length: 12.2,
    height: 4.5,
    yaw: -0.03,
    kind: 'wood_kicker',
  },
  {
    id: 'ramp_11_gorge_shortcut',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_gorge_express'), -1275),
    z: -1275,
    width: 8.8,
    length: 12.0,
    height: 4.5,
    yaw: 0.03,
    kind: 'snow_booter',
  },
  {
    id: 'ramp_12_gorge_leap',
    x: trailCenterX(-1385),
    z: -1385,
    width: 9.4,
    length: 12.5,
    height: 4.6,
    yaw: 0,
    kind: 'wood_kicker',
  },
  {
    id: 'ramp_13_trickster_left',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_trickster_left'), -1645),
    z: -1645,
    width: 9.0,
    length: 12.5,
    height: 4.8,
    yaw: 0.03,
    kind: 'wood_kicker',
  },
  {
    id: 'ramp_14_bowl_right',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_alpine_bowl_right'), -1675),
    z: -1675,
    width: 9.0,
    length: 12.5,
    height: 4.6,
    yaw: -0.03,
    kind: 'snow_booter',
  },
  {
    id: 'ramp_15_trickster_main',
    x: trailCenterX(-1765),
    z: -1765,
    width: 9.6,
    length: 12.8,
    height: 4.8,
    yaw: 0,
    kind: 'wood_kicker',
  },
  {
    id: 'ramp_16_finale',
    x: trailCenterX(-2105),
    z: -2105,
    width: 10.5,
    length: 14.0,
    height: 5.2,
    yaw: 0,
    kind: 'wood_kicker',
  },
];

/**
 * 20 distinct boosters distributed across the 2.2 km main trail and shortcut corridors:
 * - turbo_pad: glowing chevron ground pad (+speed burst)
 * - nitro_gate: tall glowing cyan wind arch (+extended top speed slipstream)
 * - air_geyser: emerald thermal air cannon (launches skyward for mega flips/spins)
 * - powder_shield: golden overdrive ring (+50% boost + powder/bump immunity)
 */
export const COURSE_BOOSTERS: BoosterDef[] = [
  {
    id: 'boost_1_turbo_open',
    type: 'turbo_pad',
    label: 'Turbo Pad!',
    x: trailCenterX(-42) + 1.8,
    z: -42,
    width: 5.2,
    length: 7.5,
    yaw: 0,
  },
  {
    id: 'boost_2_nitro_ridge',
    type: 'nitro_gate',
    label: 'Nitro Gate!',
    x: trailCenterX(-115) - 2.0,
    z: -115,
    width: 7.0,
    length: 4.2,
    yaw: 0.04,
  },
  {
    id: 'boost_3_geyser_sc1',
    type: 'air_geyser',
    label: 'Air Geyser!',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_upper_ridge'), -215),
    z: -215,
    width: 5.4,
    length: 5.4,
    yaw: 0,
  },
  {
    id: 'boost_4_turbo_avalanche',
    type: 'turbo_pad',
    label: 'Turbo Pad!',
    x: trailCenterX(-245) + 3.0,
    z: -245,
    width: 5.4,
    length: 7.5,
    yaw: -0.05,
  },
  {
    id: 'boost_5_shield_bridge1',
    type: 'powder_shield',
    label: 'Overdrive!',
    x: trailCenterX(-395),
    z: -395,
    width: 7.2,
    length: 4.2,
    yaw: 0,
  },
  {
    id: 'boost_6_nitro_chute',
    type: 'nitro_gate',
    label: 'Nitro Gate!',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_glacial_chute'), -505),
    z: -505,
    width: 6.8,
    length: 4.2,
    yaw: 0,
  },
  {
    id: 'boost_7_geyser_wilds',
    type: 'air_geyser',
    label: 'Air Geyser!',
    x: trailCenterX(-610) - 2.2,
    z: -610,
    width: 5.6,
    length: 5.6,
    yaw: 0,
  },
  {
    id: 'boost_8_turbo_arch1',
    type: 'turbo_pad',
    label: 'Turbo Pad!',
    x: trailCenterX(-730) + 1.5,
    z: -730,
    width: 5.5,
    length: 7.5,
    yaw: 0,
  },
  {
    id: 'boost_9_shield_wilds_sc',
    type: 'powder_shield',
    label: 'Overdrive!',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_wilds_pass'), -835),
    z: -835,
    width: 7.0,
    length: 4.2,
    yaw: 0,
  },
  {
    id: 'boost_10_nitro_wilds',
    type: 'nitro_gate',
    label: 'Nitro Gate!',
    x: trailCenterX(-900) - 2.4,
    z: -900,
    width: 7.0,
    length: 4.2,
    yaw: 0.03,
  },
  {
    id: 'boost_11_turbo_bridge2',
    type: 'turbo_pad',
    label: 'Turbo Pad!',
    x: trailCenterX(-1065),
    z: -1065,
    width: 5.5,
    length: 7.5,
    yaw: 0,
  },
  {
    id: 'boost_12_geyser_gorge',
    type: 'air_geyser',
    label: 'Air Geyser!',
    x: trailCenterX(-1245) - 2.0,
    z: -1245,
    width: 5.6,
    length: 5.6,
    yaw: 0,
  },
  {
    id: 'boost_13_turbo_gorge_sc',
    type: 'turbo_pad',
    label: 'Turbo Pad!',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_gorge_express'), -1210),
    z: -1210,
    width: 5.4,
    length: 7.5,
    yaw: 0,
  },
  {
    id: 'boost_14_shield_arch2',
    type: 'powder_shield',
    label: 'Overdrive!',
    x: trailCenterX(-1445),
    z: -1445,
    width: 7.2,
    length: 4.2,
    yaw: 0,
  },
  {
    id: 'boost_15_nitro_trickster_sc',
    type: 'nitro_gate',
    label: 'Nitro Gate!',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_trickster_left'), -1580),
    z: -1580,
    width: 6.8,
    length: 4.2,
    yaw: 0,
  },
  {
    id: 'boost_16_geyser_bowl_sc',
    type: 'air_geyser',
    label: 'Air Geyser!',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_alpine_bowl_right'), -1605),
    z: -1605,
    width: 5.6,
    length: 5.6,
    yaw: 0,
  },
  {
    id: 'boost_17_turbo_trickster',
    type: 'turbo_pad',
    label: 'Turbo Pad!',
    x: trailCenterX(-1705) + 2.5,
    z: -1705,
    width: 5.5,
    length: 7.5,
    yaw: 0,
  },
  {
    id: 'boost_18_nitro_peak',
    type: 'nitro_gate',
    label: 'Nitro Gate!',
    x: trailCenterX(-1845),
    z: -1845,
    width: 7.2,
    length: 4.2,
    yaw: 0,
  },
  {
    id: 'boost_19_shield_village_sc',
    type: 'powder_shield',
    label: 'Overdrive!',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_village_dash'), -1995),
    z: -1995,
    width: 7.0,
    length: 4.2,
    yaw: 0,
  },
  {
    id: 'boost_20_turbo_final',
    type: 'turbo_pad',
    label: 'Turbo Pad!',
    x: trailCenterX(-2065),
    z: -2065,
    width: 5.8,
    length: 7.8,
    yaw: 0,
  },
  // --- 8 NEW EXTREME EVOLUTION BOOSTERS (2 placements each = 16 new) ---
  {
    id: 'boost_21_magnet_open',
    type: 'magnet_field',
    label: 'Magnet Field!',
    x: trailCenterX(-85) + 2.2,
    z: -85,
    width: 5.4,
    length: 5.4,
    yaw: 0,
  },
  {
    id: 'boost_22_hyper_ridge',
    type: 'hyper_boost',
    label: 'Hyper Boost!',
    x: trailCenterX(-190),
    z: -190,
    width: 5.8,
    length: 8.2,
    yaw: 0,
  },
  {
    id: 'boost_23_ice_path_sc1',
    type: 'ice_path',
    label: 'Ice Path!',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_upper_ridge'), -305),
    z: -305,
    width: 5.6,
    length: 12.0,
    yaw: 0,
  },
  {
    id: 'boost_24_mega_ramp_avalanche',
    type: 'mega_ramp',
    label: 'Mega Cannon!',
    x: trailCenterX(-345) - 2.0,
    z: -345,
    width: 6.4,
    length: 9.0,
    yaw: 0,
  },
  {
    id: 'boost_25_shockwave_ridge',
    type: 'shockwave_pulse',
    label: 'Shockwave!',
    x: trailCenterX(-530),
    z: -530,
    width: 5.8,
    length: 5.8,
    yaw: 0,
  },
  {
    id: 'boost_26_gravity_wilds',
    type: 'gravity_flip',
    label: 'Zero-G Zone!',
    x: trailCenterX(-640) + 2.4,
    z: -640,
    width: 6.2,
    length: 7.2,
    yaw: 0,
  },
  {
    id: 'boost_27_invincible_wilds',
    type: 'invincible_shield',
    label: 'Invincible!',
    x: trailCenterX(-790),
    z: -790,
    width: 6.6,
    length: 4.5,
    yaw: 0,
  },
  {
    id: 'boost_28_warp_sc3',
    type: 'warp_portal',
    label: 'Warp Tunnel!',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_wilds_pass'), -940),
    z: -940,
    width: 6.8,
    length: 4.5,
    yaw: 0,
  },
  {
    id: 'boost_29_magnet_mid',
    type: 'magnet_field',
    label: 'Magnet Field!',
    x: trailCenterX(-1010) - 2.0,
    z: -1010,
    width: 5.4,
    length: 5.4,
    yaw: 0,
  },
  {
    id: 'boost_30_ice_path_gorge',
    type: 'ice_path',
    label: 'Ice Path!',
    x: trailCenterX(-1160),
    z: -1160,
    width: 5.8,
    length: 12.5,
    yaw: 0,
  },
  {
    id: 'boost_31_hyper_gorge_sc',
    type: 'hyper_boost',
    label: 'Hyper Boost!',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_gorge_express'), -1330),
    z: -1330,
    width: 5.8,
    length: 8.2,
    yaw: 0,
  },
  {
    id: 'boost_32_shockwave_gorge',
    type: 'shockwave_pulse',
    label: 'Shockwave!',
    x: trailCenterX(-1415),
    z: -1415,
    width: 5.8,
    length: 5.8,
    yaw: 0,
  },
  {
    id: 'boost_33_gravity_trickster',
    type: 'gravity_flip',
    label: 'Zero-G Zone!',
    x: trailCenterX(-1540),
    z: -1540,
    width: 6.4,
    length: 7.4,
    yaw: 0,
  },
  {
    id: 'boost_34_mega_ramp_bowl',
    type: 'mega_ramp',
    label: 'Mega Cannon!',
    x: shortcutBranchCenterX(getShortcutBranchById('shortcut_alpine_bowl_right'), -1730),
    z: -1730,
    width: 6.4,
    length: 9.0,
    yaw: 0,
  },
  {
    id: 'boost_35_invincible_peak',
    type: 'invincible_shield',
    label: 'Invincible!',
    x: trailCenterX(-1895),
    z: -1895,
    width: 6.8,
    length: 4.5,
    yaw: 0,
  },
  {
    id: 'boost_36_warp_finale',
    type: 'warp_portal',
    label: 'Warp Tunnel!',
    x: trailCenterX(-2015),
    z: -2015,
    width: 7.0,
    length: 4.5,
    yaw: 0,
  },
];

/**
 * Evaluates ramp deck elevation offset at (x, z) if inside ramp footprint.
 */
export function rampSurfaceAt(
  x: number,
  z: number,
): { heightOffset: number; rampId: string | null } {
  for (let i = 0; i < COURSE_RAMPS.length; i++) {
    const r = COURSE_RAMPS[i];
    const dx = x - r.x;
    const dz = z - r.z;
    const cos = Math.cos(-r.yaw);
    const sin = Math.sin(-r.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;

    const halfW = r.width * 0.5;
    const halfL = r.length * 0.5;

    if (Math.abs(lx) <= halfW && lz <= halfL && lz >= -halfL) {
      const progress = (halfL - lz) / r.length;
      const h = Math.pow(progress, 1.45) * r.height;
      return { heightOffset: h, rampId: r.id };
    }
  }
  return { heightOffset: 0, rampId: null };
}

/**
 * Combined playable ground height (terrain + sculpted ramps).
 */
export function groundHeightAt(x: number, z: number): number {
  return baseTerrainHeightAt(x, z) + rampSurfaceAt(x, z).heightOffset;
}

/**
 * Finite-difference surface normal vector [nx, ny, nz] normalized.
 */
export function groundNormalAt(
  x: number,
  z: number,
): [number, number, number] {
  const eps = 0.45;
  const hL = groundHeightAt(x - eps, z);
  const hR = groundHeightAt(x + eps, z);
  const hU = groundHeightAt(x, z + eps);
  const hD = groundHeightAt(x, z - eps);

  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

/**
 * Determines terrain surface type at (x, z) for physics and rendering.
 */
export function surfaceAt(x: number, z: number): SurfaceType {
  // Check shortcut branches first so shortcuts remain fast and distinct
  const sc = activeShortcutAt(x, z);
  if (sc && sc.distFromBranchCenter <= sc.branch.halfWidth * 0.72) {
    return sc.branch.surface;
  }

  // Main course glacial ice stream crossings across the 2.2 km mountain
  const iceBand1 =
    z <= -370 &&
    z >= -420 &&
    Math.abs(x - (trailCenterX(z) + Math.sin(z * 0.06) * 4)) < 13.5;
  const iceBand2 =
    z <= -665 &&
    z >= -715 &&
    Math.abs(x - (trailCenterX(z) - 2.0)) < 12.0;
  const iceBand3 =
    z <= -1070 &&
    z >= -1120 &&
    Math.abs(x - trailCenterX(z)) < 13.5;
  const iceBand4 =
    z <= -1430 &&
    z >= -1480 &&
    Math.abs(x - (trailCenterX(z) + 2.0)) < 12.5;
  const iceBand5 =
    z <= -1950 &&
    z >= -2000 &&
    Math.abs(x - trailCenterX(z)) < 13.0;

  if (iceBand1 || iceBand2 || iceBand3 || iceBand4 || iceBand5) {
    return 'ice';
  }

  const cx = trailCenterX(z);
  const distFromCenter = Math.abs(x - cx);

  if (distFromCenter <= TRAIL_HALF_WIDTH * 0.68) {
    return 'packed';
  }
  if (distFromCenter > 48.0) {
    return 'rock';
  }
  return 'powder';
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function isInsideOpenPath(x: number, z: number): boolean {
  const cx = trailCenterX(z);
  if (Math.abs(x - cx) < TRAIL_HALF_WIDTH + 2.5) return true;
  const sc = activeShortcutAt(x, z);
  if (sc && sc.distFromBranchCenter < sc.branch.halfWidth + 2.5) return true;
  return false;
}

/**
 * Generates wide outer forest framing (leaving off-trail roaming & all shortcuts open!)
 * plus sparse dodgeable slalom boulders/trees across the 2.2 km mountain.
 */
function buildCourseObstacles(): ObstacleDef[] {
  const rand = seededRandom(42099);
  const list: ObstacleDef[] = [];
  let idx = 0;

  // Far outer alpine forest flanking the wide valley (never blocking shortcuts!)
  for (let z = 14; z >= COURSE_FINISH_Z - 45; z -= 10.5) {
    const cx = trailCenterX(z);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const offset = 46 + rand() * 24 + k * 11;
        const x = cx + side * offset;
        const zJitter = z + (rand() - 0.5) * 5.0;
        if (isInsideOpenPath(x, zJitter)) continue;
        const isBoulder = rand() < 0.25;
        const scale = 0.9 + rand() * 0.5;
        list.push({
          id: `edge_${idx++}`,
          x,
          z: zJitter,
          radius: isBoulder ? 1.55 * scale : 1.05 * scale,
          height: isBoulder ? 2.0 * scale : 7.8 * scale,
          kind: isBoulder ? 'boulder' : 'pine',
          scale,
        });
      }
    }
  }

  // Scattered free-roam meadow trees & dodgeable trail slalom markers (widely spaced!)
  for (let z = -58; z >= COURSE_FINISH_Z + 55; z -= 38) {
    const cx = trailCenterX(z);
    const side = Math.sin(z * 0.37) > 0 ? 1 : -1;
    const x = cx + side * (5.8 + rand() * 6.5);
    const nearRamp = COURSE_RAMPS.some(
      (r) => Math.abs(r.z - z) < 18 && Math.abs(r.x - x) < 11,
    );
    const nearBooster = COURSE_BOOSTERS.some(
      (b) => Math.abs(b.z - z) < 15 && Math.abs(b.x - x) < 9,
    );
    if (nearRamp || nearBooster) continue;

    const isBoulder = rand() < 0.52;
    const scale = 0.9 + rand() * 0.3;
    list.push({
      id: `slalom_${idx++}`,
      x,
      z,
      radius: isBoulder ? 1.3 * scale : 0.95 * scale,
      height: isBoulder ? 1.6 * scale : 6.2 * scale,
      kind: isBoulder ? 'boulder' : 'pine',
      scale,
    });
  }

  return list;
}

export const COURSE_OBSTACLES: ObstacleDef[] = buildCourseObstacles();

/**
 * Generates alpine coins along racing lines, shortcut branches, and hovering above ramp lips!
 */
function buildCourseCoins(): CollectibleDef[] {
  const coins: CollectibleDef[] = [];
  let idx = 0;

  // Arcs over each ramp lip to reward hitting jumps
  for (const r of COURSE_RAMPS) {
    for (let k = 0; k < 3; k++) {
      const z = r.z - r.length * 0.5 - 3 - k * 3.8;
      const yOffset = r.height + 1.5 + Math.sin(((k + 1) / 4) * Math.PI) * 1.9;
      coins.push({
        id: `coin_ramp_${idx++}`,
        x: r.x,
        yOffset,
        z,
        value: 25,
      });
    }
  }

  // Shortcut reward coin lines
  for (const b of COURSE_SHORTCUTS) {
    for (let z = b.zStart - 22; z >= b.zEnd + 22; z -= 30) {
      const nearRamp = COURSE_RAMPS.some((r) => Math.abs(r.z - z) < 14);
      if (nearRamp) continue;
      coins.push({
        id: `coin_sc_${idx++}`,
        x: shortcutBranchCenterX(b, z),
        yOffset: 1.0,
        z,
        value: 20,
      });
    }
  }

  // Main carving slalom trail coins
  for (let z = -30; z >= COURSE_FINISH_Z + 35; z -= 28) {
    const nearRamp = COURSE_RAMPS.some((r) => Math.abs(r.z - z) < 14);
    if (nearRamp) continue;
    const cx = trailCenterX(z);
    const carveOffset = Math.sin(z * 0.04) * 5.5;
    coins.push({
      id: `coin_trail_${idx++}`,
      x: cx + carveOffset,
      yOffset: 0.95,
      z,
      value: 10,
    });
  }

  return coins;
}

export const COURSE_COINS: CollectibleDef[] = buildCourseCoins();

