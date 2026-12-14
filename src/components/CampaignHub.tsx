import React, { useMemo, useState } from 'react';
import {
  CAMPAIGN_REGIONS,
  countRegionStars,
  getAchievementCatalog,
  getPlayerLevel,
  getXpIntoLevel,
  isCampaignEventUnlocked,
  type CareerProgress,
  type CampaignEvent,
} from '../game/campaign';
import { getMonetizationReadiness } from '../game/monetization';
import { getDifficultyTierDef } from '../game/difficulty';

type HubTab = 'campaign' | 'challenges' | 'achievements' | 'store';

interface CampaignHubProps {
  career: CareerProgress;
  networkRoomActive: boolean;
  onClose: () => void;
  onStartEvent: (eventId: string) => void;
  onClaimChallenge: (period: 'daily' | 'weekly', challengeId: string) => void;
}

const eventKindLabel: Record<CampaignEvent['kind'], string> = {
  race: 'DOWNHILL RACE',
  trick: 'STUNT EVENT',
  time_trial: 'TIME TRIAL',
  champion: 'REGION CHAMPIONSHIP',
  snowdown: 'SNOWDOWN',
};

export function CampaignHub({ career, networkRoomActive, onClose, onStartEvent, onClaimChallenge }: CampaignHubProps) {
  const [tab, setTab] = useState<HubTab>('campaign');
  const level = getPlayerLevel(career.xp);
  const levelProgress = getXpIntoLevel(career.xp);
  const achievements = useMemo(() => getAchievementCatalog(), []);
  const unlockedAchievements = new Set(career.achievementIds);
  const monetization = getMonetizationReadiness();

  const renderChallenges = (period: 'daily' | 'weekly') => {
    const list = period === 'daily' ? career.dailyChallenges : career.weeklyChallenges;
    return (
      <div className="space-y-2">
        {list.map((challenge) => {
          const done = challenge.progress >= challenge.target;
          return (
            <article key={challenge.id} className="rounded-xl border border-slate-700 bg-slate-950 p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white">{challenge.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-400">{challenge.description}</p>
                </div>
                <span className="shrink-0 text-[11px] font-bold text-amber-300">
                  {challenge.rewardXp} XP · {challenge.rewardCoins} coins
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full ${done ? 'bg-emerald-400' : 'bg-sky-400'}`}
                  style={{ width: `${Math.min(100, (challenge.progress / challenge.target) * 100)}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                <span>{challenge.progress} / {challenge.target}</span>
                {challenge.claimed ? (
                  <span className="font-bold text-emerald-300">Claimed</span>
                ) : done ? (
                  <button
                    type="button"
                    onClick={() => onClaimChallenge(period, challenge.id)}
                    className="rounded-lg bg-amber-400 px-3 py-1.5 font-extrabold text-slate-950 hover:bg-amber-300"
                  >
                    Claim reward
                  </button>
                ) : (
                  <span>In progress</span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 backdrop-blur-sm p-3 sm:p-6 pointer-events-auto">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="campaign-hub-title"
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
      >
        <header className="shrink-0 flex items-start justify-between gap-4 border-b border-slate-700 bg-slate-950/80 p-4 sm:p-5">
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-black tracking-[0.2em] text-sky-300">SLIDEWILD CAREER</div>
            <h2 id="campaign-hub-title" className="mt-1 font-display text-2xl font-black text-white sm:text-3xl">
              Campaign &amp; Progress
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-black text-slate-950">LEVEL {level}</span>
              <span className="rounded-lg bg-indigo-500/20 px-2.5 py-1 text-xs font-black text-indigo-200">REP {career.reputation.toLocaleString()}</span>
              <div className="min-w-28 flex-1">
                <div className="mb-1 flex justify-between text-[10px] font-semibold text-slate-400">
                  <span>{career.xp.toLocaleString()} career XP</span>
                  <span>{levelProgress.needed ? `${levelProgress.current} / ${levelProgress.needed} XP` : 'MAX LEVEL'}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-amber-400"
                    style={{ width: levelProgress.needed ? `${Math.min(100, levelProgress.current / levelProgress.needed * 100)}%` : '100%' }}
                  />
                </div>
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close campaign hub" className="shrink-0 rounded-lg bg-slate-800 px-3 py-2 text-sm font-bold text-slate-200 hover:bg-slate-700">
            Close
          </button>
        </header>

        <nav className="shrink-0 flex gap-1 overflow-x-auto border-b border-slate-700 bg-slate-900 px-3 py-2 sm:gap-1.5 sm:px-5 sm:py-2.5" aria-label="Career sections">
          {([
            ['campaign', 'Campaign'],
            ['challenges', 'Challenges'],
            ['achievements', 'Achievements'],
            ['store', 'Premium'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => setTab(id)}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold sm:px-4 sm:py-2 ${tab === id ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
          {tab === 'campaign' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-400">
                Earn medals through the existing Frostbite mountain course and Snowdown arena. Region names organize the campaign; this build reuses the current environments and does not imply four new maps.
              </p>
              {networkRoomActive && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-100">
                  Leave the active multiplayer room before starting a campaign event. Multiplayer racing and Snowdown remain available from their existing menus.
                </div>
              )}
              {CAMPAIGN_REGIONS.map((region) => {
                const regionIndex = CAMPAIGN_REGIONS.findIndex((item) => item.id === region.id);
                const previous = regionIndex > 0 ? CAMPAIGN_REGIONS[regionIndex - 1] : null;
                const previousChampion = previous?.events[previous.events.length - 1];
                const regionUnlocked = !previousChampion || career.completedEventIds.includes(previousChampion.id);
                const regionTier = getDifficultyTierDef(region.difficultyTier);
                return (
                  <section key={region.id} className={`rounded-2xl border p-3 sm:p-4 ${regionUnlocked ? 'border-slate-700 bg-slate-950/60' : 'border-slate-800 bg-slate-950/30 opacity-70'}`}>
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-black tracking-widest text-sky-300">{region.subtitle}</span>
                          <span
                            className="rounded px-1.5 py-0.5 text-[9px] font-black text-slate-950"
                            style={{ backgroundColor: regionTier.badgeHex }}
                          >
                            {regionTier.label} · {regionTier.rewardMult}x
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-extrabold text-white">{region.title}</h3>
                        <p className="mt-1 max-w-2xl text-xs text-slate-400">{region.description}</p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-amber-300">
                        {countRegionStars(career, region.id)} medals
                      </span>
                    </div>
                    <div className="grid gap-2 md:grid-cols-2">
                      {region.events.map((event) => {
                        const unlocked = regionUnlocked && isCampaignEventUnlocked(career, event.id);
                        const stars = career.eventStars[event.id] ?? 0;
                        const eventTier = getDifficultyTierDef(event.difficultyTier);
                        return (
                          <article key={event.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[9px] font-black tracking-widest text-slate-500">{eventKindLabel[event.kind]}</span>
                                <span
                                  className="rounded px-1.5 py-0.5 text-[9px] font-extrabold text-slate-950"
                                  style={{ backgroundColor: eventTier.badgeHex }}
                                >
                                  {eventTier.label}
                                </span>
                              </div>
                              <h4 className="truncate text-sm font-bold text-white mt-0.5">{event.title}</h4>
                              <p className="mt-0.5 text-[11px] text-slate-400">{event.description}</p>
                              <div className="mt-1 text-[11px] font-bold tracking-widest text-amber-300">{'★'.repeat(stars)}{'☆'.repeat(3 - stars)}</div>
                            </div>
                            <button
                              type="button"
                              disabled={!unlocked || networkRoomActive}
                              onClick={() => onStartEvent(event.id)}
                              className={`shrink-0 rounded-lg px-3 py-2 text-xs font-extrabold ${unlocked ? 'bg-amber-400 text-slate-950 hover:bg-amber-300' : 'cursor-not-allowed bg-slate-800 text-slate-500'}`}
                            >
                              {networkRoomActive ? 'Room active' : unlocked ? (stars ? 'Replay' : 'Start') : 'Locked'}
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {tab === 'challenges' && (
            <div className="space-y-5">
              <section>
                <div className="mb-2 flex items-end justify-between">
                  <h3 className="font-display text-lg font-extrabold text-white">Daily challenges</h3>
                  <span className="text-[10px] font-bold text-slate-500">Refresh at 00:00 UTC</span>
                </div>
                {renderChallenges('daily')}
              </section>
              <section>
                <div className="mb-2 flex items-end justify-between">
                  <h3 className="font-display text-lg font-extrabold text-white">Weekly challenges</h3>
                  <span className="text-[10px] font-bold text-slate-500">Refresh Monday 00:00 UTC</span>
                </div>
                {renderChallenges('weekly')}
              </section>
            </div>
          )}

          {tab === 'achievements' && (
            <div className="grid gap-2 sm:grid-cols-2">
              {achievements.map((achievement) => {
                const unlocked = unlockedAchievements.has(achievement.id);
                return (
                  <article key={achievement.id} className={`rounded-xl border p-3 ${unlocked ? 'border-amber-500/40 bg-amber-950/20' : 'border-slate-700 bg-slate-950'}`}>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-sm font-bold text-white">{achievement.title}</h3>
                      <span className={`text-[10px] font-black ${unlocked ? 'text-emerald-300' : 'text-slate-500'}`}>{unlocked ? 'UNLOCKED' : 'LOCKED'}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{achievement.description}</p>
                    <div className="mt-2 text-[10px] font-bold text-amber-300">One-time reward: 75 XP · 50 coins</div>
                  </article>
                );
              })}
            </div>
          )}

          {tab === 'store' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-700 bg-slate-950 p-4 sm:p-5">
                <div className="text-[10px] font-black tracking-widest text-amber-300">PREMIUM COSMETICS</div>
                <h3 className="mt-1 font-display text-xl font-extrabold text-white">Support the ride</h3>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
                  SLIDEWILD keeps race progression, vehicles, and performance upgrades available through play. Premium content is reserved for optional appearance items and supporter cosmetics; it will not change competitive stats.
                </p>
                <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 text-xs leading-relaxed text-amber-100">
                  {monetization.explanation}
                </div>
                <button type="button" disabled className="mt-4 cursor-not-allowed rounded-xl bg-slate-800 px-4 py-3 text-sm font-extrabold text-slate-500">
                  Purchases unavailable · no Play products configured
                </button>
              </div>
              <div className="rounded-2xl border border-slate-700 bg-slate-950 p-4">
                <div className="text-[10px] font-black tracking-widest text-sky-300">OPTIONAL REWARDED ADS</div>
                <h3 className="mt-1 text-base font-extrabold text-white">Never during a race or Snowdown match</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  Rewarded ads are designed to be opt-in and frequency-limited. No ad SDK is installed in this browser build, so no ad is requested and no reward can be granted.
                </p>
                <button type="button" disabled className="mt-3 cursor-not-allowed rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-slate-500">
                  Rewarded ads unavailable · provider not configured
                </button>
              </div>
              <div className="text-[10px] text-slate-500">
                Purchase restore and ad rewards require a real Android bridge, configured provider products, and verified server callbacks. This browser build does not simulate transactions or ads.
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
