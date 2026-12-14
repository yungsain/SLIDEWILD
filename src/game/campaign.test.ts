import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCareerRun,
  applyCareerSnowdown,
  CAMPAIGN_EVENTS,
  createCareerProgress,
  getPlayerLevel,
  isCampaignEventUnlocked,
  sanitizeCareerProgress,
} from './campaign';
import type { RunSummary, SnowdownMatchResult } from './types';

const run = (overrides: Partial<RunSummary> = {}): RunSummary => ({
  rideId: 'wooden_sled',
  raceMode: 'pack',
  clearTime: 100,
  bestTime: 100,
  isNewBest: false,
  place: 1,
  totalRacers: 5,
  standings: [],
  stuntScore: 0,
  coinsCollected: 0,
  topSpeedKmh: 100,
  crashes: 0,
  tookShortcut: false,
  maxCombo: 1,
  newlyCompletedChallenges: [],
  totalCoinsReward: 0,
  ...overrides,
});

const snowdown = (overrides: Partial<SnowdownMatchResult> = {}): SnowdownMatchResult => ({
  victory: true,
  place: 1,
  totalCombatants: 6,
  eliminations: 2,
  damageDealt: 300,
  survivalTime: 120,
  stormPhaseReached: 4,
  ruleset: 'last_rider',
  standings: [],
  rewardCoins: 50,
  ...overrides,
});

test('campaign regions progress in order and champions gate the next region', () => {
  const now = new Date('2026-12-09T12:00:00.000Z');
  let career = createCareerProgress(now);
  assert.equal(isCampaignEventUnlocked(career, 'fv_opening_run'), true);
  assert.equal(isCampaignEventUnlocked(career, 'fv_trick_school'), false);
  assert.equal(isCampaignEventUnlocked(career, 'ic_apex_run'), false);

  for (const eventId of ['fv_opening_run', 'fv_trick_school', 'fv_clockwork', 'fv_snowdown']) {
    const event = CAMPAIGN_EVENTS.find((item) => item.id === eventId)!;
    if (event.kind === 'snowdown') {
      career = applyCareerSnowdown(career, snowdown(), eventId, now).career;
    } else {
      career = applyCareerRun(career, run({ stuntScore: 2000 }), eventId, now).career;
    }
  }
  assert.equal(isCampaignEventUnlocked(career, 'fv_champion'), true);
  assert.equal(isCampaignEventUnlocked(career, 'ic_apex_run'), false);

  career = applyCareerRun(career, run({ bossDefeated: true, bossId: 'boss_baron' }), 'fv_champion', now).career;
  assert.equal(isCampaignEventUnlocked(career, 'ic_apex_run'), true);
});

test('campaign rewards are one-time and replaying a completed event cannot farm XP or coins', () => {
  const now = new Date('2026-12-09T12:00:00.000Z');
  const first = applyCareerRun(createCareerProgress(now), run(), 'fv_opening_run', now);
  assert.equal(first.newStars, 3);
  assert.ok(first.career.reputation > 0);
  assert.ok(first.xpEarned > 0);
  assert.ok(first.coinsEarned > 0);

  const replay = applyCareerRun(first.career, run(), 'fv_opening_run', now);
  assert.equal(replay.newStars, 0);
  assert.equal(replay.xpEarned, 0);
  assert.equal(replay.coinsEarned, 0);
});

test('daily and weekly challenges rotate on UTC period boundaries', () => {
  const firstDay = new Date('2026-12-09T23:59:00.000Z');
  const nextDay = new Date('2026-12-10T00:01:00.000Z');
  const career = createCareerProgress(firstDay);
  const next = sanitizeCareerProgress(career, nextDay);
  assert.notEqual(next.dailyPeriod, career.dailyPeriod);
  assert.equal(next.weeklyPeriod, career.weeklyPeriod);
  const nextWeek = sanitizeCareerProgress(next, new Date('2026-12-14T00:01:00.000Z'));
  assert.notEqual(nextWeek.weeklyPeriod, next.weeklyPeriod);
  assert.equal(nextWeek.dailyChallenges.every((challenge) => challenge.progress === 0 && !challenge.claimed), true);
});

test('career achievements are permanent and award once', () => {
  const now = new Date('2026-12-09T12:00:00.000Z');
  const first = applyCareerRun(createCareerProgress(now), run({ place: 1 }), 'fv_opening_run', now);
  assert.ok(first.newlyUnlockedAchievements.includes('first_descent'));
  assert.ok(first.newlyUnlockedAchievements.includes('first_victory'));
  const replay = applyCareerRun(first.career, run({ place: 1 }), 'fv_opening_run', now);
  assert.equal(replay.newlyUnlockedAchievements.length, 0);
});

import {
  DIFFICULTY_TIER_ORDER,
  DIFFICULTY_TIERS,
  getSnowdownEscalationMultiplier,
  getZonePaceMultiplier,
  isDifficultyTierUnlocked,
} from './difficulty';
import { createBossEncounterRuntime, createRaceRoster } from './ai';
import { createSnowdownState, computeSnowdownResult } from './snowdown';
import { getDefaultSnowdownLobbySettings } from './progression';
import { createDefaultVehicleUpgradeState } from './upgrades';

test('player level thresholds remain monotonic and cap safely', () => {
  assert.equal(getPlayerLevel(0), 1);
  assert.equal(getPlayerLevel(100), 2);
  assert.ok(getPlayerLevel(5000) > getPlayerLevel(100));
  assert.equal(getPlayerLevel(Number.MAX_SAFE_INTEGER), 100);
});

test('progressive 5-tier difficulty escalates monotonically from standard through mid-range to very_hard', () => {
  for (let i = 1; i < DIFFICULTY_TIER_ORDER.length; i++) {
    const prev = DIFFICULTY_TIERS[DIFFICULTY_TIER_ORDER[i - 1]];
    const curr = DIFFICULTY_TIERS[DIFFICULTY_TIER_ORDER[i]];
    assert.ok(curr.aiSkillMult > prev.aiSkillMult);
    assert.ok(curr.bossHpMult > prev.bossHpMult);
    assert.ok(curr.bossCooldownMult < prev.bossCooldownMult);
    assert.ok(curr.snowdownDamageMult > prev.snowdownDamageMult);
    assert.ok(curr.stormSpeedMult > prev.stormSpeedMult);
    assert.ok(curr.rewardMult > prev.rewardMult);
  }

  assert.ok(getZonePaceMultiplier(0.95, 'very_hard') > getZonePaceMultiplier(0.95, 'mid_range'));
  assert.ok(getSnowdownEscalationMultiplier(40, 4, 'very_hard') > getSnowdownEscalationMultiplier(40, 4, 'standard'));

  const bossStd = createBossEncounterRuntime('boss_baron', 'standard');
  const bossVh = createBossEncounterRuntime('boss_baron', 'very_hard');
  assert.ok(bossVh.maxHp > bossStd.maxHp);

  const packMid = createRaceRoster('pack', null, null, null, 'mid_range');
  const packVh = createRaceRoster('pack', null, null, null, 'very_hard');
  assert.ok((packVh[0].profile.evolutionLevel ?? 1) >= (packMid[0].profile.evolutionLevel ?? 1));
  assert.ok(packVh[0].profile.skillFactor > packMid[0].profile.skillFactor);

  const sdStd = createSnowdownState('wooden_sled', createDefaultVehicleUpgradeState(), 'crimson', getDefaultSnowdownLobbySettings(), 'Pip', null, null, 'standard');
  const sdVh = createSnowdownState('wooden_sled', createDefaultVehicleUpgradeState(), 'crimson', getDefaultSnowdownLobbySettings(), 'Pip', null, null, 'very_hard');
  assert.ok(computeSnowdownResult(sdVh).rewardCoins > computeSnowdownResult(sdStd).rewardCoins);
});

test('difficulty tiers unlock progressively via wins or career milestones and reject locked picks on sanitize', () => {
  const now = new Date('2026-12-09T12:00:00.000Z');
  const base = createCareerProgress(now);
  assert.equal(base.selectedDifficulty, 'standard');
  assert.equal(isDifficultyTierUnlocked('mid_range', { tierWins: base.tierWins, completedEventsCount: 0, playerLevel: 1 }), false);
  assert.equal(isDifficultyTierUnlocked('very_hard', { tierWins: base.tierWins, completedEventsCount: 0, playerLevel: 1 }), false);

  const tampered = sanitizeCareerProgress({ ...base, selectedDifficulty: 'very_hard' }, now);
  assert.equal(tampered.selectedDifficulty, 'standard');

  const winStd = applyCareerRun(base, run({ place: 1, difficultyTier: 'standard' }), null, now);
  assert.equal(winStd.unlockedNextTier, 'mid_range');
  assert.equal(winStd.career.selectedDifficulty, 'mid_range');

  const winMid = applyCareerRun(winStd.career, run({ place: 1, difficultyTier: 'mid_range' }), null, now);
  assert.equal(winMid.unlockedNextTier, 'pro');

  const winPro = applyCareerRun(winMid.career, run({ place: 1, difficultyTier: 'pro' }), null, now);
  assert.equal(winPro.unlockedNextTier, 'hard');

  const winHard = applyCareerSnowdown(winPro.career, snowdown({ victory: true, difficultyTier: 'hard' }), null, now);
  assert.equal(winHard.unlockedNextTier, 'very_hard');
  assert.equal(winHard.career.selectedDifficulty, 'very_hard');
});
