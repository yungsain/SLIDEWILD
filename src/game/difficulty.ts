import type { DifficultyTierId } from './types';

export interface DifficultyTierDef {
  id: DifficultyTierId;
  order: number;
  label: string;
  shortLabel: string;
  tagline: string;
  badgeHex: string;
  aiSkillMult: number;
  aiEvoFloor: 1 | 2 | 3 | 4 | 5 | 6;
  aiEvoMax: 1 | 2 | 3 | 4 | 5 | 6;
  aiReactionMult: number;
  aiAggressionBonus: number;
  bossHpMult: number;
  bossCooldownMult: number;
  bossTelegraphSec: number;
  bossExtraHazards: number;
  bossSkillMult: number;
  snowdownCooldownMult: number;
  snowdownAimTol: number;
  snowdownDamageMult: number;
  stormSpeedMult: number;
  rewardMult: number;
  unlockHint: string;
}

export const DIFFICULTY_TIER_ORDER: readonly DifficultyTierId[] = [
  'standard',
  'mid_range',
  'pro',
  'hard',
  'very_hard',
] as const;

export const DIFFICULTY_TIERS: Record<DifficultyTierId, DifficultyTierDef> = {
  standard: {
    id: 'standard',
    order: 1,
    label: 'Standard',
    shortLabel: 'Tier 1 · Standard',
    tagline: 'Approachable opening slopes & forgiving AI lines',
    badgeHex: '#10b981',
    aiSkillMult: 0.96,
    aiEvoFloor: 2,
    aiEvoMax: 3,
    aiReactionMult: 0.85,
    aiAggressionBonus: 0,
    bossHpMult: 1.0,
    bossCooldownMult: 1.0,
    bossTelegraphSec: 1.45,
    bossExtraHazards: 0,
    bossSkillMult: 0.98,
    snowdownCooldownMult: 1.15,
    snowdownAimTol: 0.24,
    snowdownDamageMult: 0.88,
    stormSpeedMult: 0.92,
    rewardMult: 1.0,
    unlockHint: 'Unlocked from the start',
  },
  mid_range: {
    id: 'mid_range',
    order: 2,
    label: 'Mid-Range',
    shortLabel: 'Tier 2 · Mid-Range',
    tagline: 'Faster rivals, sharper shortcut lines & steady boss pressure',
    badgeHex: '#38bdf8',
    aiSkillMult: 1.03,
    aiEvoFloor: 3,
    aiEvoMax: 4,
    aiReactionMult: 1.0,
    aiAggressionBonus: 0.1,
    bossHpMult: 1.25,
    bossCooldownMult: 0.88,
    bossTelegraphSec: 1.32,
    bossExtraHazards: 0,
    bossSkillMult: 1.03,
    snowdownCooldownMult: 1.0,
    snowdownAimTol: 0.29,
    snowdownDamageMult: 1.0,
    stormSpeedMult: 1.02,
    rewardMult: 1.25,
    unlockHint: 'Win 1 Standard event/run, clear 2 campaign events, or reach Rank Lv 2',
  },
  pro: {
    id: 'pro',
    order: 3,
    label: 'Pro Carve',
    shortLabel: 'Tier 3 · Pro Carve',
    tagline: 'Upgraded Lv 4-5 builds, aggressive Nitro exits & extra boss traps',
    badgeHex: '#f59e0b',
    aiSkillMult: 1.09,
    aiEvoFloor: 4,
    aiEvoMax: 5,
    aiReactionMult: 1.18,
    aiAggressionBonus: 0.22,
    bossHpMult: 1.5,
    bossCooldownMult: 0.78,
    bossTelegraphSec: 1.18,
    bossExtraHazards: 1,
    bossSkillMult: 1.07,
    snowdownCooldownMult: 0.86,
    snowdownAimTol: 0.35,
    snowdownDamageMult: 1.12,
    stormSpeedMult: 1.14,
    rewardMult: 1.55,
    unlockHint: 'Win 1 Mid-Range event/run, clear 6 campaign events, or reach Rank Lv 4',
  },
  hard: {
    id: 'hard',
    order: 4,
    label: 'Hard Ridge',
    shortLabel: 'Tier 4 · Hard Ridge',
    tagline: 'Elite Lv 5-6 rivals, proactive blocks/dodges & heavy boss armor',
    badgeHex: '#f97316',
    aiSkillMult: 1.16,
    aiEvoFloor: 5,
    aiEvoMax: 6,
    aiReactionMult: 1.38,
    aiAggressionBonus: 0.34,
    bossHpMult: 1.8,
    bossCooldownMult: 0.68,
    bossTelegraphSec: 1.06,
    bossExtraHazards: 1,
    bossSkillMult: 1.12,
    snowdownCooldownMult: 0.75,
    snowdownAimTol: 0.41,
    snowdownDamageMult: 1.25,
    stormSpeedMult: 1.26,
    rewardMult: 1.9,
    unlockHint: 'Win 1 Pro Carve event/run, clear 12 campaign events, or reach Rank Lv 6',
  },
  very_hard: {
    id: 'very_hard',
    order: 5,
    label: 'Very Hard',
    shortLabel: 'Tier 5 · Very Hard',
    tagline: 'Max Lv 6 Apex gauntlet, triple boss barrages & ruthless Snowdown AI',
    badgeHex: '#f43f5e',
    aiSkillMult: 1.24,
    aiEvoFloor: 6,
    aiEvoMax: 6,
    aiReactionMult: 1.6,
    aiAggressionBonus: 0.45,
    bossHpMult: 2.15,
    bossCooldownMult: 0.58,
    bossTelegraphSec: 0.94,
    bossExtraHazards: 2,
    bossSkillMult: 1.18,
    snowdownCooldownMult: 0.64,
    snowdownAimTol: 0.48,
    snowdownDamageMult: 1.38,
    stormSpeedMult: 1.38,
    rewardMult: 2.4,
    unlockHint: 'Win 1 Hard Ridge event/run, clear 18 campaign events, or reach Rank Lv 8',
  },
};

export interface DifficultyUnlockInput {
  tierWins: Partial<Record<DifficultyTierId, number>>;
  completedEventsCount: number;
  playerLevel: number;
}

export function getDifficultyTierDef(tierId?: DifficultyTierId | null): DifficultyTierDef {
  if (tierId && tierId in DIFFICULTY_TIERS) {
    return DIFFICULTY_TIERS[tierId];
  }
  return DIFFICULTY_TIERS.standard;
}

export function sanitizeDifficultyTierId(value: unknown): DifficultyTierId {
  if (
    value === 'standard' ||
    value === 'mid_range' ||
    value === 'pro' ||
    value === 'hard' ||
    value === 'very_hard'
  ) {
    return value;
  }
  return 'standard';
}

export function isDifficultyTierUnlocked(
  tierId: DifficultyTierId,
  progress: DifficultyUnlockInput,
): boolean {
  const wins = progress.tierWins ?? {};
  const completed = Math.max(0, progress.completedEventsCount || 0);
  const level = Math.max(1, progress.playerLevel || 1);

  switch (tierId) {
    case 'standard':
      return true;
    case 'mid_range':
      return (wins.standard ?? 0) >= 1 || completed >= 2 || level >= 2;
    case 'pro':
      return (wins.mid_range ?? 0) >= 1 || completed >= 6 || level >= 4;
    case 'hard':
      return (wins.pro ?? 0) >= 1 || completed >= 12 || level >= 6;
    case 'very_hard':
      return (wins.hard ?? 0) >= 1 || completed >= 18 || level >= 8;
  }
}

export function getHighestUnlockedDifficultyTier(
  progress: DifficultyUnlockInput,
): DifficultyTierId {
  let highest: DifficultyTierId = 'standard';
  for (const tierId of DIFFICULTY_TIER_ORDER) {
    if (isDifficultyTierUnlocked(tierId, progress)) {
      highest = tierId;
    }
  }
  return highest;
}

export function getNextLockedDifficultyTier(
  progress: DifficultyUnlockInput,
): DifficultyTierDef | null {
  for (const tierId of DIFFICULTY_TIER_ORDER) {
    if (!isDifficultyTierUnlocked(tierId, progress)) {
      return DIFFICULTY_TIERS[tierId];
    }
  }
  return null;
}

/**
 * Progressive mid-run intensity curve across the 2.2 km descent.
 * Keeps the opening 15% approachable, builds through Mid-Range & Glacier Chute,
 * and pushes hardest on the final Village Sprint for higher difficulty tiers.
 */
export function getZonePaceMultiplier(
  progressFraction: number,
  tierId: DifficultyTierId = 'standard',
): number {
  const p = Math.max(0, Math.min(1, progressFraction));
  const tier = getDifficultyTierDef(tierId);
  const rampDepth = (tier.order - 1) * 0.025; // 0 .. +0.10 extra endgame pressure
  if (p < 0.16) {
    return 0.94;
  }
  if (p < 0.5) {
    const t = (p - 0.16) / 0.34;
    return 0.94 + t * (0.06 + rampDepth * 0.35);
  }
  if (p < 0.8) {
    const t = (p - 0.5) / 0.3;
    return 1.0 + rampDepth * 0.35 + t * (0.03 + rampDepth * 0.35);
  }
  const t = (p - 0.8) / 0.2;
  return 1.03 + rampDepth * 0.7 + t * (0.03 + rampDepth * 0.4);
}

/**
 * Progressive escalation inside Snowdown Arena as the blizzard closes in.
 */
export function getSnowdownEscalationMultiplier(
  elapsedTime: number,
  stormPhase: number,
  tierId: DifficultyTierId = 'standard',
): number {
  const tier = getDifficultyTierDef(tierId);
  const openingGrace = Math.min(1, Math.max(0.75, 0.82 + (elapsedTime / 14) * 0.18));
  const phaseBonus = Math.max(0, stormPhase - 1) * (0.03 + (tier.order - 1) * 0.014);
  return openingGrace * (1 + phaseBonus);
}
