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

test('player level thresholds remain monotonic and cap safely', () => {
  assert.equal(getPlayerLevel(0), 1);
  assert.equal(getPlayerLevel(100), 2);
  assert.ok(getPlayerLevel(5000) > getPlayerLevel(100));
  assert.equal(getPlayerLevel(Number.MAX_SAFE_INTEGER), 100);
});
