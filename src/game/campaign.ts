import type { BossId, DifficultyTierId, RunSummary, SnowdownMatchResult } from './types';
import {
  DIFFICULTY_TIER_ORDER,
  getDifficultyTierDef,
  getHighestUnlockedDifficultyTier,
  isDifficultyTierUnlocked,
  sanitizeDifficultyTierId,
} from './difficulty';

export type RegionId = 'frozen_valley' | 'icebreaker_canyon' | 'blizzard_peaks' | 'glacier_chute' | 'wild_summit';
export type CampaignEventKind = 'race' | 'trick' | 'time_trial' | 'champion' | 'snowdown';
export type ChallengeMetric = 'races' | 'wins' | 'clean' | 'stunt' | 'shortcut' | 'boss' | 'snowdown_win';

export interface CampaignEvent {
  id: string;
  regionId: RegionId;
  title: string;
  kind: CampaignEventKind;
  difficultyTier: DifficultyTierId;
  description: string;
  bossId?: BossId;
  target?: number;
  rewardXp: number;
  rewardCoins: number;
}

export interface CampaignRegion {
  id: RegionId;
  title: string;
  subtitle: string;
  difficultyTier: DifficultyTierId;
  description: string;
  events: readonly CampaignEvent[];
}

export interface ChallengeProgress {
  id: string;
  title: string;
  description: string;
  metric: ChallengeMetric;
  target: number;
  progress: number;
  rewardXp: number;
  rewardCoins: number;
  claimed: boolean;
}

export interface CareerStats {
  races: number;
  wins: number;
  cleanRaces: number;
  totalStuntScore: number;
  shortcuts: number;
  bossWins: number;
  snowdownMatches: number;
  snowdownWins: number;
}

export interface CareerProgress {
  version: 1;
  xp: number;
  reputation: number;
  selectedDifficulty: DifficultyTierId;
  autoAscendDifficulty: boolean;
  tierWins: Record<DifficultyTierId, number>;
  completedEventIds: string[];
  eventStars: Record<string, number>;
  achievementIds: string[];
  stats: CareerStats;
  dailyPeriod: string;
  dailyChallenges: ChallengeProgress[];
  weeklyPeriod: string;
  weeklyChallenges: ChallengeProgress[];
}

export interface CareerRewardResult {
  career: CareerProgress;
  xpEarned: number;
  coinsEarned: number;
  newStars: number;
  newlyUnlockedAchievements: string[];
  unlockedNextTier: DifficultyTierId | null;
}

const makeEvent = (
  regionId: RegionId,
  id: string,
  title: string,
  kind: CampaignEventKind,
  difficultyTier: DifficultyTierId,
  description: string,
  rewardXp: number,
  rewardCoins: number,
  options: { bossId?: BossId; target?: number } = {},
): CampaignEvent => ({ id, regionId, title, kind, difficultyTier, description, rewardXp, rewardCoins, ...options });

export const CAMPAIGN_REGIONS: readonly CampaignRegion[] = [
  {
    id: 'frozen_valley',
    title: 'Frozen Valley',
    subtitle: 'Tier 1 · Standard',
    difficultyTier: 'standard',
    description: 'Approachable opening runs on the Frostbite course before stepping into Mid-Range pace.',
    events: [
      makeEvent('frozen_valley', 'fv_opening_run', 'Opening Run', 'race', 'standard', 'Finish in the top three.', 80, 35),
      makeEvent('frozen_valley', 'fv_trick_school', 'Trick School', 'trick', 'standard', 'Score at least 600 stunt points.', 90, 40, { target: 600 }),
      makeEvent('frozen_valley', 'fv_clockwork', 'Clockwork Descent', 'time_trial', 'standard', 'Beat the 150 second target.', 100, 45, { target: 150 }),
      makeEvent('frozen_valley', 'fv_snowdown', 'Valley Snowdown', 'snowdown', 'mid_range', 'Mid-Range clash: place top three; win for 3 medals.', 120, 50),
      makeEvent('frozen_valley', 'fv_champion', 'Baron Frostbite', 'champion', 'mid_range', 'Defeat Baron Frostbite at Mid-Range pace.', 180, 80, { bossId: 'boss_baron' }),
    ],
  },
  {
    id: 'icebreaker_canyon',
    title: 'Icebreaker Canyon',
    subtitle: 'Tier 2 · Mid-Range',
    difficultyTier: 'mid_range',
    description: 'Mid-Range speedsters and tighter targets bridge the climb into Pro Carve competition.',
    events: [
      makeEvent('icebreaker_canyon', 'ic_apex_run', 'Apex Run', 'race', 'mid_range', 'Finish in the top three against Lv 3-4 rivals.', 100, 45),
      makeEvent('icebreaker_canyon', 'ic_big_air', 'Big Air', 'trick', 'mid_range', 'Score at least 900 stunt points.', 110, 50, { target: 900 }),
      makeEvent('icebreaker_canyon', 'ic_against_clock', 'Against the Clock', 'time_trial', 'mid_range', 'Beat the 140 second target.', 120, 55, { target: 140 }),
      makeEvent('icebreaker_canyon', 'ic_snowdown', 'Canyon Snowdown', 'snowdown', 'pro', 'Pro Carve arena: place top three or win for 3 medals.', 140, 65),
      makeEvent('icebreaker_canyon', 'ic_champion', 'Kestrel Velocity', 'champion', 'pro', 'Defeat Kestrel Velocity on Pro Carve pace.', 210, 95, { bossId: 'boss_queen' }),
    ],
  },
  {
    id: 'blizzard_peaks',
    title: 'Blizzard Peaks',
    subtitle: 'Tier 3 · Pro Carve',
    difficultyTier: 'pro',
    description: 'High-pace Pro Carve rivals, faster storm closures, and punishing stunt thresholds.',
    events: [
      makeEvent('blizzard_peaks', 'bp_peak_run', 'Peak Run', 'race', 'pro', 'Finish in the top three against Lv 4-5 rivals.', 125, 60),
      makeEvent('blizzard_peaks', 'bp_air_time', 'Air Time', 'trick', 'pro', 'Score at least 1,200 stunt points.', 135, 65, { target: 1200 }),
      makeEvent('blizzard_peaks', 'bp_whiteout', 'Whiteout Sprint', 'time_trial', 'pro', 'Beat the 130 second target.', 145, 70, { target: 130 }),
      makeEvent('blizzard_peaks', 'bp_snowdown', 'Peak Snowdown', 'snowdown', 'hard', 'Hard Ridge arena: win a Snowdown match.', 165, 80),
      makeEvent('blizzard_peaks', 'bp_champion', 'The Yeti', 'champion', 'hard', 'Defeat Yeti Shredder on Hard Ridge.', 240, 110, { bossId: 'boss_yeti' }),
    ],
  },
  {
    id: 'glacier_chute',
    title: 'Glacier Chute',
    subtitle: 'Tier 4 · Hard Ridge',
    difficultyTier: 'hard',
    description: 'Hard Ridge shortcut specialists, Lv 5-6 builds, and relentless dual-lane boss traps.',
    events: [
      makeEvent('glacier_chute', 'gc_ridge_dash', 'Chute Ambush', 'race', 'hard', 'Win or place top two on Hard Ridge.', 150, 75),
      makeEvent('glacier_chute', 'gc_razor_air', 'Razor Air Line', 'trick', 'hard', 'Score at least 1,400 stunt points.', 160, 80, { target: 1400 }),
      makeEvent('glacier_chute', 'gc_frost_split', 'Glacier Split', 'time_trial', 'hard', 'Beat the 124 second target.', 170, 85, { target: 124 }),
      makeEvent('glacier_chute', 'gc_snowdown', 'Chute Snowdown', 'snowdown', 'very_hard', 'Very Hard arena: survive and win Snowdown.', 195, 95),
      makeEvent('glacier_chute', 'gc_champion', 'Valkyrie Blade', 'champion', 'very_hard', 'Defeat Valkyrie Blade on Very Hard pace.', 270, 125, { bossId: 'boss_phantom' }),
    ],
  },
  {
    id: 'wild_summit',
    title: 'Wild Summit',
    subtitle: 'Tier 5 · Very Hard',
    difficultyTier: 'very_hard',
    description: 'Very Hard Apex endgame against maxed Lv 6 rivals, rapid blizzard collapses, and Commander Zero.',
    events: [
      makeEvent('wild_summit', 'ws_final_run', 'Final Run', 'race', 'very_hard', 'Win 1st place on Very Hard Apex.', 180, 90),
      makeEvent('wild_summit', 'ws_master_trick', 'Master Trick Line', 'trick', 'very_hard', 'Score at least 1,650 stunt points.', 190, 95, { target: 1650 }),
      makeEvent('wild_summit', 'ws_final_clock', 'Summit Time Trial', 'time_trial', 'very_hard', 'Beat the 118 second target.', 200, 100, { target: 118 }),
      makeEvent('wild_summit', 'ws_snowdown', 'Summit Snowdown', 'snowdown', 'very_hard', 'Win a Very Hard Snowdown gauntlet.', 220, 110),
      makeEvent('wild_summit', 'ws_champion', 'King of the Mountain', 'champion', 'very_hard', 'Defeat Commander Zero at Very Hard Apex.', 340, 160, { bossId: 'boss_king' }),
    ],
  },
] as const;

export const CAMPAIGN_EVENTS: readonly CampaignEvent[] = CAMPAIGN_REGIONS.flatMap((region) => [...region.events]);
const EVENT_IDS = new Set(CAMPAIGN_EVENTS.map((event) => event.id));
const ACHIEVEMENT_IDS = new Set([
  'first_descent', 'race_veteran', 'first_victory', 'clean_line', 'trick_starter',
  'shortcut_scout', 'boss_breaker', 'snowdown_survivor', 'four_champions', 'five_champions',
]);

const DAILY_TEMPLATES: readonly Omit<ChallengeProgress, 'id' | 'progress' | 'claimed'>[] = [
  { title: 'Take the Line', description: 'Finish 2 downhill races.', metric: 'races', target: 2, rewardXp: 40, rewardCoins: 30 },
  { title: 'On the Podium', description: 'Win a downhill race.', metric: 'wins', target: 1, rewardXp: 50, rewardCoins: 40 },
  { title: 'Clean Descent', description: 'Finish a race without crashing.', metric: 'clean', target: 1, rewardXp: 45, rewardCoins: 35 },
  { title: 'Airborne', description: 'Earn 800 stunt points.', metric: 'stunt', target: 800, rewardXp: 45, rewardCoins: 35 },
  { title: 'Shortcut Finder', description: 'Use a course shortcut.', metric: 'shortcut', target: 1, rewardXp: 40, rewardCoins: 30 },
  { title: 'Snowdown Winner', description: 'Win a Snowdown match.', metric: 'snowdown_win', target: 1, rewardXp: 55, rewardCoins: 45 },
];

const WEEKLY_TEMPLATES: typeof DAILY_TEMPLATES = [
  { title: 'Race Regular', description: 'Finish 8 downhill races.', metric: 'races', target: 8, rewardXp: 180, rewardCoins: 120 },
  { title: 'Weekly Champion', description: 'Win 4 downhill races.', metric: 'wins', target: 4, rewardXp: 200, rewardCoins: 140 },
  { title: 'No Wipeouts', description: 'Finish 3 races without crashing.', metric: 'clean', target: 3, rewardXp: 190, rewardCoins: 130 },
  { title: 'Stunt Session', description: 'Earn 5,000 stunt points.', metric: 'stunt', target: 5000, rewardXp: 190, rewardCoins: 130 },
  { title: 'Boss Circuit', description: 'Defeat 2 mountain bosses.', metric: 'boss', target: 2, rewardXp: 220, rewardCoins: 150 },
  { title: 'Arena Ace', description: 'Win 3 Snowdown matches.', metric: 'snowdown_win', target: 3, rewardXp: 220, rewardCoins: 150 },
];

const EMPTY_STATS: CareerStats = {
  races: 0, wins: 0, cleanRaces: 0, totalStuntScore: 0, shortcuts: 0,
  bossWins: 0, snowdownMatches: 0, snowdownWins: 0,
};

function dailyKey(now: Date): string {
  return now.toISOString().slice(0, 10);
}

function weeklyKey(now: Date): string {
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayFromMonday = (monday.getUTCDay() + 6) % 7;
  monday.setUTCDate(monday.getUTCDate() - dayFromMonday);
  return monday.toISOString().slice(0, 10);
}

function challengeSet(period: string, templates: readonly Omit<ChallengeProgress, 'id' | 'progress' | 'claimed'>[]): ChallengeProgress[] {
  const seed = Array.from(period).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  return [0, 1, 2].map((offset) => {
    const item = templates[(seed + offset * 5) % templates.length];
    return { ...item, id: period + ':' + item.metric, progress: 0, claimed: false };
  });
}

function safeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(100000000, Math.floor(value))) : 0;
}

function sanitizeChallenge(raw: unknown, valid: ChallengeProgress): ChallengeProgress {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<ChallengeProgress>;
  return {
    ...valid,
    progress: Math.min(valid.target, safeCount(input.progress)),
    claimed: input.claimed === true,
  };
}

function emptyTierWins(): Record<DifficultyTierId, number> {
  return {
    standard: 0,
    mid_range: 0,
    pro: 0,
    hard: 0,
    very_hard: 0,
  };
}

export function createCareerProgress(now = new Date()): CareerProgress {
  const day = dailyKey(now);
  const week = weeklyKey(now);
  return {
    version: 1,
    xp: 0,
    reputation: 0,
    selectedDifficulty: 'standard',
    autoAscendDifficulty: true,
    tierWins: emptyTierWins(),
    completedEventIds: [],
    eventStars: {},
    achievementIds: [],
    stats: { ...EMPTY_STATS },
    dailyPeriod: day,
    dailyChallenges: challengeSet(day, DAILY_TEMPLATES),
    weeklyPeriod: week,
    weeklyChallenges: challengeSet(week, WEEKLY_TEMPLATES),
  };
}

export function sanitizeCareerProgress(raw?: Partial<CareerProgress> | null, now = new Date()): CareerProgress {
  const fallback = createCareerProgress(now);
  if (!raw || typeof raw !== 'object') return fallback;
  const stars: Record<string, number> = {};
  if (raw.eventStars && typeof raw.eventStars === 'object') {
    for (const [id, value] of Object.entries(raw.eventStars)) {
      if (EVENT_IDS.has(id) && typeof value === 'number' && Number.isFinite(value)) stars[id] = Math.max(0, Math.min(3, Math.floor(value)));
    }
  }
  const currentDay = dailyKey(now);
  const currentWeek = weeklyKey(now);
  const daily = raw.dailyPeriod === currentDay && Array.isArray(raw.dailyChallenges) ? raw.dailyChallenges : undefined;
  const weekly = raw.weeklyPeriod === currentWeek && Array.isArray(raw.weeklyChallenges) ? raw.weeklyChallenges : undefined;
  const validAchievementIds = Array.isArray(raw.achievementIds)
    ? raw.achievementIds.filter((id): id is string => typeof id === 'string' && ACHIEVEMENT_IDS.has(id))
    : [];
  const stats = (raw.stats && typeof raw.stats === 'object' ? raw.stats : {}) as Partial<CareerStats>;
  const rawTierWins = (raw.tierWins && typeof raw.tierWins === 'object' ? raw.tierWins : {}) as Partial<Record<DifficultyTierId, number>>;
  const tierWins = emptyTierWins();
  for (const tid of DIFFICULTY_TIER_ORDER) {
    tierWins[tid] = safeCount(rawTierWins[tid]);
  }
  const xp = safeCount(raw.xp);
  const completedEventIds = [...new Set(Object.keys(stars).filter((id) => stars[id] > 0))];
  const unlockInput = {
    tierWins,
    completedEventsCount: completedEventIds.length,
    playerLevel: getPlayerLevel(xp),
  };
  const requestedTier = sanitizeDifficultyTierId(raw.selectedDifficulty);
  const selectedDifficulty = isDifficultyTierUnlocked(requestedTier, unlockInput)
    ? requestedTier
    : getHighestUnlockedDifficultyTier(unlockInput);
  return {
    version: 1,
    xp,
    reputation: safeCount(raw.reputation),
    selectedDifficulty,
    autoAscendDifficulty: typeof raw.autoAscendDifficulty === 'boolean' ? raw.autoAscendDifficulty : true,
    tierWins,
    completedEventIds,
    eventStars: stars,
    achievementIds: [...new Set(validAchievementIds)],
    stats: {
      races: safeCount(stats.races),
      wins: safeCount(stats.wins),
      cleanRaces: safeCount(stats.cleanRaces),
      totalStuntScore: safeCount(stats.totalStuntScore),
      shortcuts: safeCount(stats.shortcuts),
      bossWins: safeCount(stats.bossWins),
      snowdownMatches: safeCount(stats.snowdownMatches),
      snowdownWins: safeCount(stats.snowdownWins),
    },
    dailyPeriod: currentDay,
    dailyChallenges: daily
      ? fallback.dailyChallenges.map((challenge) => sanitizeChallenge(daily.find((item) => item?.id === challenge.id), challenge))
      : fallback.dailyChallenges,
    weeklyPeriod: currentWeek,
    weeklyChallenges: weekly
      ? fallback.weeklyChallenges.map((challenge) => sanitizeChallenge(weekly.find((item) => item?.id === challenge.id), challenge))
      : fallback.weeklyChallenges,
  };
}

export function getPlayerLevel(xp: number): number {
  let level = 1;
  let remaining = safeCount(xp);
  while (level < 100) {
    const nextLevelCost = 100 + (level - 1) * 75;
    if (remaining < nextLevelCost) break;
    remaining -= nextLevelCost;
    level += 1;
  }
  return level;
}

export function getXpIntoLevel(xp: number): { current: number; needed: number } {
  let level = 1;
  let remaining = safeCount(xp);
  while (level < 100) {
    const cost = 100 + (level - 1) * 75;
    if (remaining < cost) return { current: remaining, needed: cost };
    remaining -= cost;
    level += 1;
  }
  return { current: 0, needed: 0 };
}

export function isCampaignEventUnlocked(career: CareerProgress, eventId: string): boolean {
  const event = CAMPAIGN_EVENTS.find((item) => item.id === eventId);
  if (!event) return false;
  const regionIndex = CAMPAIGN_REGIONS.findIndex((region) => region.id === event.regionId);
  if (regionIndex > 0) {
    const previousRegion = CAMPAIGN_REGIONS[regionIndex - 1];
    const previousChampion = previousRegion.events[previousRegion.events.length - 1];
    if (!career.completedEventIds.includes(previousChampion.id)) return false;
  }
  const region = CAMPAIGN_REGIONS[regionIndex];
  const eventIndex = region.events.findIndex((item) => item.id === eventId);
  return eventIndex === 0 || career.completedEventIds.includes(region.events[eventIndex - 1].id);
}

function bestStarsForEvent(event: CampaignEvent, summary: RunSummary | SnowdownMatchResult): number {
  if (event.kind === 'snowdown') {
    const result = summary as SnowdownMatchResult;
    return result.victory ? 3 : result.place <= 3 ? 1 : 0;
  }
  const result = summary as RunSummary;
  if (event.kind === 'champion') return result.bossDefeated ? 3 : 0;
  if (event.kind === 'trick') {
    const target = event.target ?? 600;
    return result.stuntScore >= target * 2 ? 3 : result.stuntScore >= target * 1.5 ? 2 : result.stuntScore >= target ? 1 : 0;
  }
  if (event.kind === 'time_trial') {
    const target = event.target ?? 150;
    return result.clearTime <= target * 0.8 ? 3 : result.clearTime <= target * 0.9 ? 2 : result.clearTime <= target ? 1 : 0;
  }
  if (event.id === 'ws_final_run') return result.place === 1 ? 3 : 0;
  return result.place === 1 ? 3 : result.place <= 3 ? 2 : 0;
}

function updateChallenges(career: CareerProgress, deltas: Record<ChallengeMetric, number>): CareerProgress {
  const advance = (list: ChallengeProgress[]) => list.map((challenge) => ({
    ...challenge,
    progress: Math.min(challenge.target, challenge.progress + (deltas[challenge.metric] ?? 0)),
  }));
  return { ...career, dailyChallenges: advance(career.dailyChallenges), weeklyChallenges: advance(career.weeklyChallenges) };
}

function unlockAchievements(career: CareerProgress): { career: CareerProgress; ids: string[]; xp: number; coins: number } {
  const champCount = career.completedEventIds.filter((id) => id.endsWith('_champion')).length;
  const conditions: Array<[string, boolean]> = [
    ['first_descent', career.stats.races >= 1],
    ['race_veteran', career.stats.races >= 10],
    ['first_victory', career.stats.wins >= 1],
    ['clean_line', career.stats.cleanRaces >= 1],
    ['trick_starter', career.stats.totalStuntScore >= 1000],
    ['shortcut_scout', career.stats.shortcuts >= 1],
    ['boss_breaker', career.stats.bossWins >= 1],
    ['snowdown_survivor', career.stats.snowdownWins >= 1],
    ['four_champions', champCount >= 4],
    ['five_champions', champCount >= 5],
  ];
  const ids = conditions.filter(([id, done]) => done && !career.achievementIds.includes(id)).map(([id]) => id);
  return { career: { ...career, achievementIds: [...career.achievementIds, ...ids] }, ids, xp: ids.length * 75, coins: ids.length * 50 };
}

function resolveTierUnlockProgress(
  before: CareerProgress,
  after: CareerProgress,
): { career: CareerProgress; unlockedNextTier: DifficultyTierId | null } {
  const beforeInput = {
    tierWins: before.tierWins,
    completedEventsCount: before.completedEventIds.length,
    playerLevel: getPlayerLevel(before.xp),
  };
  const afterInput = {
    tierWins: after.tierWins,
    completedEventsCount: after.completedEventIds.length,
    playerLevel: getPlayerLevel(after.xp),
  };
  const beforeMax = getHighestUnlockedDifficultyTier(beforeInput);
  const afterMax = getHighestUnlockedDifficultyTier(afterInput);
  const unlockedNextTier =
    getDifficultyTierDef(afterMax).order > getDifficultyTierDef(beforeMax).order ? afterMax : null;
  const nextSelected =
    unlockedNextTier && after.autoAscendDifficulty ? unlockedNextTier : after.selectedDifficulty;
  return {
    career: nextSelected !== after.selectedDifficulty ? { ...after, selectedDifficulty: nextSelected } : after,
    unlockedNextTier,
  };
}

export function applyCareerRun(
  source: CareerProgress,
  summary: RunSummary,
  eventId?: string | null,
  now = new Date(),
): CareerRewardResult {
  const before = sanitizeCareerProgress(source, now);
  let career = before;
  let xpEarned = 0;
  let coinsEarned = 0;
  let newStars = 0;

  const matchedEvent = eventId ? CAMPAIGN_EVENTS.find((item) => item.id === eventId) : undefined;
  const activeTier = sanitizeDifficultyTierId(
    summary.difficultyTier ?? matchedEvent?.difficultyTier ?? career.selectedDifficulty,
  );
  const tierDef = getDifficultyTierDef(activeTier);
  const tierWinEarned = summary.place === 1 || Boolean(summary.bossDefeated);
  const nextTierWins = {
    ...career.tierWins,
    [activeTier]: career.tierWins[activeTier] + (tierWinEarned ? 1 : 0),
  };

  const stats: CareerStats = {
    ...career.stats,
    races: career.stats.races + 1,
    wins: career.stats.wins + (summary.place === 1 ? 1 : 0),
    cleanRaces: career.stats.cleanRaces + (summary.crashes === 0 ? 1 : 0),
    totalStuntScore: career.stats.totalStuntScore + summary.stuntScore,
    shortcuts: career.stats.shortcuts + (summary.tookShortcut ? 1 : 0),
    bossWins: career.stats.bossWins + (summary.bossDefeated ? 1 : 0),
  };
  const baseRep = (summary.place === 1 ? 10 : summary.place <= 3 ? 5 : 2) + (summary.bossDefeated ? 15 : 0);
  career = {
    ...career,
    stats,
    tierWins: nextTierWins,
    reputation: career.reputation + Math.round(baseRep * tierDef.rewardMult),
  };

  if (matchedEvent && isCampaignEventUnlocked(career, matchedEvent.id)) {
    const stars = bestStarsForEvent(matchedEvent, summary);
    const previousStars = career.eventStars[matchedEvent.id] ?? 0;
    newStars = Math.max(0, stars - previousStars);
    if (newStars > 0) {
      const firstClear = previousStars === 0;
      career = {
        ...career,
        eventStars: { ...career.eventStars, [matchedEvent.id]: stars },
        reputation: career.reputation + newStars * 3,
        completedEventIds: firstClear ? [...career.completedEventIds, matchedEvent.id] : career.completedEventIds,
      };
      xpEarned += matchedEvent.rewardXp * (firstClear ? 1 : 0) + newStars * 25;
      coinsEarned += matchedEvent.rewardCoins * (firstClear ? 1 : 0) + newStars * 10;
    }
  } else if (!matchedEvent) {
    // Non-campaign free-race progression XP scaled by chosen Difficulty Tier
    const rankXp = summary.place === 1 ? 45 : summary.place <= 3 ? 25 : 15;
    xpEarned += Math.round((rankXp + (summary.bossDefeated ? 50 : 0)) * tierDef.rewardMult);
  }

  career = updateChallenges(career, {
    races: 1,
    wins: summary.place === 1 ? 1 : 0,
    clean: summary.crashes === 0 ? 1 : 0,
    stunt: summary.stuntScore,
    shortcut: summary.tookShortcut ? 1 : 0,
    boss: summary.bossDefeated ? 1 : 0,
    snowdown_win: 0,
  });
  career = { ...career, xp: career.xp + xpEarned };
  const achievements = unlockAchievements(career);
  career = { ...achievements.career, xp: achievements.career.xp + achievements.xp };
  xpEarned += achievements.xp;
  coinsEarned += achievements.coins;
  const tierResolved = resolveTierUnlockProgress(before, career);
  return {
    career: tierResolved.career,
    xpEarned,
    coinsEarned,
    newStars,
    newlyUnlockedAchievements: achievements.ids,
    unlockedNextTier: tierResolved.unlockedNextTier,
  };
}

export function applyCareerSnowdown(
  source: CareerProgress,
  result: SnowdownMatchResult,
  eventId?: string | null,
  now = new Date(),
): CareerRewardResult {
  const before = sanitizeCareerProgress(source, now);
  let career = before;
  const previousStats = career.stats;
  const matchedEvent = eventId ? CAMPAIGN_EVENTS.find((item) => item.id === eventId) : undefined;
  const activeTier = sanitizeDifficultyTierId(
    result.difficultyTier ?? matchedEvent?.difficultyTier ?? career.selectedDifficulty,
  );
  const tierDef = getDifficultyTierDef(activeTier);

  career = {
    ...career,
    tierWins: {
      ...career.tierWins,
      [activeTier]: career.tierWins[activeTier] + (result.victory ? 1 : 0),
    },
    stats: {
      ...previousStats,
      snowdownMatches: previousStats.snowdownMatches + 1,
      snowdownWins: previousStats.snowdownWins + (result.victory ? 1 : 0),
    },
    reputation: career.reputation + Math.round((result.victory ? 12 : result.place <= 3 ? 5 : 2) * tierDef.rewardMult),
  };
  let xpEarned = 0;
  let coinsEarned = 0;
  let newStars = 0;
  if (matchedEvent?.kind === 'snowdown' && isCampaignEventUnlocked(career, matchedEvent.id)) {
    const stars = bestStarsForEvent(matchedEvent, result);
    const previousStars = career.eventStars[matchedEvent.id] ?? 0;
    newStars = Math.max(0, stars - previousStars);
    if (newStars > 0) {
      const firstClear = previousStars === 0;
      career = {
        ...career,
        eventStars: { ...career.eventStars, [matchedEvent.id]: stars },
        reputation: career.reputation + newStars * 3,
        completedEventIds: firstClear ? [...career.completedEventIds, matchedEvent.id] : career.completedEventIds,
      };
      xpEarned += matchedEvent.rewardXp * (firstClear ? 1 : 0) + newStars * 25;
      coinsEarned += matchedEvent.rewardCoins * (firstClear ? 1 : 0) + newStars * 10;
    }
  } else if (!matchedEvent) {
    const baseSdXp = result.victory ? 55 : result.place <= 3 ? 30 : 15;
    xpEarned += Math.round(baseSdXp * tierDef.rewardMult);
  }
  career = updateChallenges(career, {
    races: 0, wins: 0, clean: 0, stunt: 0, shortcut: 0, boss: 0,
    snowdown_win: result.victory ? 1 : 0,
  });
  career = { ...career, xp: career.xp + xpEarned };
  const achievements = unlockAchievements(career);
  career = { ...achievements.career, xp: achievements.career.xp + achievements.xp };
  xpEarned += achievements.xp;
  coinsEarned += achievements.coins;
  const tierResolved = resolveTierUnlockProgress(before, career);
  return {
    career: tierResolved.career,
    xpEarned,
    coinsEarned,
    newStars,
    newlyUnlockedAchievements: achievements.ids,
    unlockedNextTier: tierResolved.unlockedNextTier,
  };
}

export function claimCareerChallenge(
  career: CareerProgress,
  period: 'daily' | 'weekly',
  challengeId: string,
  now = new Date(),
): { career: CareerProgress; xp: number; coins: number } | null {
  const current = sanitizeCareerProgress(career, now);
  const key = period === 'daily' ? 'dailyChallenges' : 'weeklyChallenges';
  const challenge = current[key].find((item) => item.id === challengeId);
  if (!challenge || challenge.claimed || challenge.progress < challenge.target) return null;
  const updated = current[key].map((item) => item.id === challengeId ? { ...item, claimed: true } : item);
  return {
    career: { ...current, [key]: updated, xp: current.xp + challenge.rewardXp },
    xp: challenge.rewardXp,
    coins: challenge.rewardCoins,
  };
}

export function countRegionStars(career: CareerProgress, regionId: RegionId): number {
  const region = CAMPAIGN_REGIONS.find((item) => item.id === regionId);
  if (!region) return 0;
  return region.events.reduce((total, event) => total + (career.eventStars[event.id] ?? 0), 0);
}

export function getAchievementCatalog() {
  return [
    { id: 'first_descent', title: 'First Descent', description: 'Finish your first downhill race.' },
    { id: 'race_veteran', title: 'Race Regular', description: 'Finish 10 downhill races.' },
    { id: 'first_victory', title: 'First Victory', description: 'Win a downhill race.' },
    { id: 'clean_line', title: 'Clean Line', description: 'Finish a race without crashing.' },
    { id: 'trick_starter', title: 'Airborne Ace', description: 'Earn 1,000 stunt points across your career.' },
    { id: 'shortcut_scout', title: 'Shortcut Scout', description: 'Use a mountain shortcut.' },
    { id: 'boss_breaker', title: 'Boss Breaker', description: 'Defeat a mountain boss.' },
    { id: 'snowdown_survivor', title: 'Snowdown Survivor', description: 'Win a Snowdown match.' },
    { id: 'four_champions', title: 'Wild Summit Champion', description: 'Defeat four campaign champions.' },
    { id: 'five_champions', title: 'All Five Bosses Conquered', description: 'Defeat all five campaign champions including Valkyrie Blade.' },
  ] as const;
}
