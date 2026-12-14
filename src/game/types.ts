export const TEST_FREE_ALL_MODE = false;
export const INFINITE_CURRENCY_AMOUNT = 999999;

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type RideId =
  | 'wooden_sled'
  | 'racing_sled'
  | 'snow_tube'
  | 'snowboard'
  | 'rocket_sled'
  | 'jet_snowmobile'
  | 'hover_glider'
  | 'ice_drifter'
  | 'spring_jumper'
  | 'sawblade_carver'
  | 'armoured_tank'
  | 'anti_grav_pod';

export type SurfaceType = 'packed' | 'powder' | 'ice' | 'rock';

export type AtmosphereMode = 'morning' | 'sunset' | 'twilight';

export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high';

export type TouchLayoutMode = 'standard' | 'compact' | 'left_handed';

export type RiderOutfitId = 'crimson' | 'cobalt' | 'emerald' | 'gold';

export type BoosterType =
  | 'turbo_pad'
  | 'nitro_gate'
  | 'air_geyser'
  | 'powder_shield'
  | 'hyper_boost'
  | 'mega_ramp'
  | 'magnet_field'
  | 'shockwave_pulse'
  | 'invincible_shield'
  | 'gravity_flip'
  | 'ice_path'
  | 'warp_portal'
  | 'heal_pack'
  | 'energy_cell';

export type AiBehaviorClass =
  | 'speedster'
  | 'trickster'
  | 'enforcer'
  | 'shortcut_hunter'
  | 'tactical'
  | 'chaotic';

export type BossId =
  | 'boss_baron'
  | 'boss_queen'
  | 'boss_yeti'
  | 'boss_phantom'
  | 'boss_king';

export type RaceMode = 'pack' | 'boss' | 'snowdown';

export type DifficultyTierId =
  | 'standard'
  | 'mid_range'
  | 'pro'
  | 'hard'
  | 'very_hard';

export interface BoosterDef {
  id: string;
  type: BoosterType;
  label: string;
  x: number;
  z: number;
  width: number;
  length: number;
  yaw: number;
}

export interface GameSettings {
  atmosphere: AtmosphereMode;
  touchSensitivity: number; // 0.7 .. 1.6
  cameraShake: boolean;
  musicEnabled: boolean;
  graphicsQuality?: GraphicsQuality;
  touchScale?: number; // 0.8 .. 1.35
  touchOpacity?: number; // 0.5 .. 1.0
  touchLayout?: TouchLayoutMode;
  playerName?: string;
}

export interface ChallengeDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
}

export interface SurfaceModifiers {
  id: SurfaceType;
  label: string;
  friction: number;
  grip: number;
  topSpeedMultiplier: number;
  bounceFactor: number;
  bumpiness: number;
  sprayColor: number;
}

export interface VehicleSpecialAbilityDef {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  cooldownSec: number;
  durationSec: number;
  accentColor: string;
}

export interface RideConfig {
  id: RideId;
  name: string;
  tagline: string;
  accentColor: string;
  unlockCost: number;
  unlockCoreCost?: number;
  unlockTokenCost?: number;
  rarity?: VehicleRarity;
  ridingStance?: 'seated' | 'standing' | 'pod';
  maxSpeed: number; // m/s
  accelBoost: number; // m/s^2 when tucking
  steerRate: number; // rad/s
  lateralGrip: number; // 0..1 higher = tighter carving
  brakePower: number;
  jumpImpulse: number;
  airSpinRate: number; // rad/s
  airFlipRate: number; // rad/s
  bounce: number;
  crashTolerance: number; // max safe landing tilt radians
  trickMultiplier: number;
  specialAbility?: VehicleSpecialAbilityDef;
}

export interface RampDef {
  id: string;
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  yaw: number;
  kind: 'wood_kicker' | 'snow_booter' | 'log_rail';
}

export interface ObstacleDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  kind: 'pine' | 'boulder' | 'cabin_post';
  scale: number;
}

export interface CollectibleDef {
  id: string;
  x: number;
  yOffset: number;
  z: number;
  value: number;
}

export type InputState = {
  steer: number; // -1 (left) .. +1 (right)
  tuck: boolean; // accelerate / lean forward
  brake: boolean; // brake / backflip in air
  jumpPressed: boolean; // edge-triggered jump
  recoverPressed: boolean; // edge-triggered recover
  boostPressed?: boolean; // manual Nitro Burst powered by Boost Capacity
  abilityPressed?: boolean; // vehicle signature active ability
  firePressed?: boolean; // Snowdown basic frost bolt
  powerAttackPressed?: boolean; // Snowdown heavy Cryo Lance
  novaPressed?: boolean; // Snowdown shockwave nova
  superPressed?: boolean; // Snowdown Super Ability (100% meter)
  blockHeld?: boolean; // Snowdown temporary shield / parry block
  dodgePressed?: boolean; // Snowdown i-frame dash dodge
  targetLockPressed?: boolean; // Snowdown toggle target lock
  targetCyclePressed?: boolean; // Snowdown cycle locked target
};

export type VehicleStatKey =
  | 'maxSpeed'
  | 'acceleration'
  | 'steering'
  | 'stability'
  | 'braking'
  | 'jump'
  | 'airControl'
  | 'boostCapacity'
  | 'boostRecharge'
  | 'durability';

export type EvolutionLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type VehicleRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type ComponentSlot =
  | 'engine'
  | 'suspension'
  | 'steering'
  | 'traction'
  | 'boost_chamber'
  | 'frame'
  | 'aero'
  | 'energy_core';

export type BuildPresetId =
  | 'balanced'
  | 'speed'
  | 'stunt'
  | 'heavy'
  | 'extreme_boost';

export interface VehicleUpgradeState {
  evolutionLevel: EvolutionLevel;
  statLevels: Record<VehicleStatKey, number>;
  equippedComponents: Record<ComponentSlot, string | null>;
  componentLevels: Record<ComponentSlot, number>;
  activePreset: BuildPresetId | 'custom';
  paintHex: string | null;
}

export interface VehicleVisualSpec {
  evolutionLevel: EvolutionLevel;
  equippedComponents: Record<ComponentSlot, string | null>;
  componentLevels: Record<ComponentSlot, number>;
  paintHex: string | null;
}

export interface EffectiveRideStats extends RideConfig {
  rarity: VehicleRarity;
  evolutionLevel: EvolutionLevel;
  stability: number; // 0.5 .. 1.6 rough-terrain & roll damping
  boostCapacity: number; // 100 .. 250 boost tank energy
  boostRecharge: number; // energy units / sec
  durability: number; // 1.0 .. 1.85 collision speed & landing resistance
}

export interface TrickState {
  airTime: number;
  cumSpinRad: number;
  cumFlipRad: number;
  comboCount: number;
  comboTimer: number;
  lastTrickLabel: string;
  lastTrickBannerTimer: number;
  pendingScore: number;
}

export interface PhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number; // heading in radians (0 = facing -Z downhill)
  pitch: number; // air flip angle
  slopePitch: number; // terrain slope inclination when grounded
  roll: number; // carve lean / air roll
  angularVelYaw: number;
  angularVelPitch: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  surface: SurfaceType;
  onRampId: string | null;
  ragdollTimer: number;
  ragdollSpin: number;
  ragdollTumble: number;
  crashCount: number;
  score: number;
  coinsCollected: number;
  collectedCoinIds: Set<string>;
  topSpeedKmh: number;
  elapsedTime: number;
  distanceDownhill: number;
  tookShortcut: boolean;
  visitedShortcuts: Set<string>;
  maxCombo: number;
  boostTimer: number;
  activeBoostType: BoosterType | null;
  overdriveTimer: number;
  magnetTimer: number;
  lowGravTimer: number;
  icePathTimer: number;
  shockwaveTimer: number;
  warpFlashTimer: number;
  abilityTimer: number;
  abilityCooldown: number;
  activeAbilityName: string;
  boostEnergy: number;
  maxBoostEnergy: number;
  manualBoostActive: boolean;
  lastBoosterId: string | null;
  lastBoosterCooldown: number;
  boostsHit: number;
  finished: boolean;
  trick: TrickState;
}

export interface ShortcutBranchDef {
  id: string;
  name: string;
  zStart: number; // uphill entrance (less negative)
  zEnd: number;   // downhill exit back to center (more negative)
  peakOffset: number; // lateral offset from trailCenterX (+ right, - left)
  halfWidth: number;
  elevationBump: number; // positive = upper ridge shortcut, negative = lower canyon chute
  surface: SurfaceType;
}

export interface AiRacerProfile {
  id: string;
  name: string;
  rideId: RideId;
  behaviorClass: AiBehaviorClass;
  jacketColor: number;
  beanieColor: number;
  skillFactor: number; // 0.88 .. 1.14
  shortcutPreference: number; // 0..1 chance to take shortcuts
  startOffsetX: number;
  isBoss?: boolean;
  bossId?: BossId;
  evolutionLevel?: EvolutionLevel;
  calloutStart?: string;
  calloutOvertake?: string;
  calloutFinishWin?: string;
}

export interface MountainBossDef {
  id: BossId;
  name: string;
  title: string;
  zone: string;
  behaviorClass: AiBehaviorClass;
  rideId: RideId;
  evolutionLevel: EvolutionLevel;
  jacketColor: number;
  beanieColor: number;
  accentHex: string;
  skillFactor: number;
  rewardCoins: number;
  rewardCores: number;
  rewardTokens: number;
  trophyName: string;
  introQuote: string;
  signatureAttackName: string;
  weaknessHint: string;
}

export type BossHazardKind =
  | 'mortar_ring'
  | 'ice_lance'
  | 'boulder_quake'
  | 'sawblade_line'
  | 'plasma_orb';

export interface BossHazardZone {
  id: string;
  kind: BossHazardKind;
  x: number;
  z: number;
  radius: number;
  telegraphTimer: number;
  maxTelegraph: number;
  activeTimer: number;
  triggered: boolean;
}

export interface BossEncounterRuntime {
  bossId: BossId;
  difficultyTier?: DifficultyTierId;
  phase: 1 | 2;
  hp: number;
  maxHp: number;
  armorBroken: boolean;
  countersLanded: number;
  introTimer: number;
  attackCooldown: number;
  vulnerableTimer: number;
  telegraphAlert: string;
  weaknessCounterAlert: string;
  counterAlertTimer: number;
  hazards: BossHazardZone[];
}

export interface AiRacerState {
  profile: AiRacerProfile;
  physics: PhysicsState;
  targetLaneOffset: number;
  decisionTimer: number;
  finishTime: number | null;
}

export interface RacerStanding {
  id: string;
  name: string;
  rideId: RideId;
  behaviorClass?: AiBehaviorClass;
  isBoss?: boolean;
  isLanPeer?: boolean;
  isPlayer: boolean;
  place: number;
  finishTime: number | null;
  progress: number;
}

export interface HudSnapshot {
  speedKmh: number;
  surface: SurfaceType;
  surfaceLabel: string;
  elapsedTime: number;
  progress: number; // 0..1
  place: number;
  totalRacers: number;
  activeZone: string;
  score: number;
  comboCount: number;
  coins: number;
  crashes: number;
  grounded: boolean;
  airTime: number;
  pendingTrickScore: number;
  trickBanner: string;
  ragdollActive: boolean;
  ragdollProgress: number;
  boostActive: boolean;
  boostType: BoosterType | null;
  boostLabel: string;
  boostTimeRemaining: number;
  boostEnergyPct: number;
  abilityName: string;
  abilityReadyPct: number; // 1 = ready
  abilityActive: boolean;
  magnetActive: boolean;
  lowGravActive: boolean;
  vehicleLevel: EvolutionLevel;
  bossActive: boolean;
  bossName: string | null;
  bossTitle?: string | null;
  bossPhase: 1 | 2 | null;
  bossHp?: number;
  bossMaxHp?: number;
  bossArmorBroken?: boolean;
  bossIntroActive?: boolean;
  bossSignatureAttack?: string;
  bossGapMeters: number | null; // positive = player ahead, negative = boss ahead
  bossAlert: string;
  bossCounterAlert?: string;
  bossWeaknessTip: string;
  bossStunned: boolean;
  rivalCallout: string;
  difficultyTier?: DifficultyTierId;
  finished: boolean;
  topSpeedKmh: number;
  bestTime: number | null;
}

export interface RunSummary {
  rideId: RideId;
  raceMode?: RaceMode;
  difficultyTier?: DifficultyTierId;
  unlockedNextTier?: DifficultyTierId | null;
  bossId?: BossId | null;
  bossName?: string | null;
  bossDefeated?: boolean;
  bossArmorBroken?: boolean;
  bossWeaknessHint?: string | null;
  clearTime: number;
  bestTime: number;
  isNewBest: boolean;
  place: number;
  totalRacers: number;
  standings: RacerStanding[];
  stuntScore: number;
  coinsCollected: number;
  topSpeedKmh: number;
  crashes: number;
  tookShortcut: boolean;
  maxCombo: number;
  newlyCompletedChallenges: ChallengeDef[];
  totalCoinsReward: number;
  energyCoresReward?: number;
  legendTokensReward?: number;
  careerXpReward?: number;
  campaignStars?: number;
  newlyUnlockedAchievements?: string[];
}

export type SnowdownRuleset = 'last_rider' | 'armor_brawl' | 'frostball_frenzy';

export type SnowdownAiPolicy = 'brawler' | 'sharpshooter' | 'scavenger' | 'flanker';

export interface SnowdownLobbySettings {
  maxPlayers: 7 | 8 | 9 | 10;
  ruleset: SnowdownRuleset;
  startingHp: 100 | 150 | 200;
  stormSpeed: 'standard' | 'blitz' | 'endurance';
  boostersEnabled: boolean;
  fairPlayStats: boolean;
  lanMode: 'solo_bots' | 'host_lan' | 'join_lan';
  lanRoomCode: string;
  lanServerUrl?: string;
}

export interface SnowdownCombatant {
  id: string;
  name: string;
  isPlayer: boolean;
  isLanPeer?: boolean;
  netClientId?: string;
  rideId: RideId;
  evolutionLevel: EvolutionLevel;
  jacketColor: number;
  beanieColor: number;
  aiPolicy: SnowdownAiPolicy;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  grounded: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  alive: boolean;
  eliminatedOrder: number | null;
  koAnimTimer: number;
  hitFlashTimer: number;
  lastAttackerId: string | null;
  lastAttackedAt: number;
  eliminations: number;
  damageDealt: number;
  boostEnergy: number;
  maxBoostEnergy: number;
  manualBoostActive: boolean;
  fireCooldown: number;
  powerAttackCooldown: number;
  novaCooldown: number;
  specialCooldown: number;
  specialActiveTimer: number;
  superCharge: number; // 0 .. 100
  superActiveTimer: number;
  dodgeCooldown: number;
  dodgeTimer: number; // i-frames during dash
  blockActive: boolean;
  parryWindowTimer: number; // timed parry window on block onset
  blockEnergy: number; // 0 .. 100
  counterWindowTimer: number; // window after timed parry
  knockbackResist: number; // 0 .. 0.85
  stealthActive: boolean;
  lockedTargetId: string | null;
  invincibleTimer: number;
  speedBoostTimer: number;
  lowGravTimer: number;
  decisionTimer: number;
  targetId: string | null;
  strafeSign: number;
}

export interface SnowdownProjectile {
  id: number;
  ownerId: string;
  kind: 'frost_bolt' | 'cryo_lance' | 'super_orb';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
  active: boolean;
}

export interface SnowdownPickup {
  id: string;
  type: BoosterType;
  label: string;
  x: number;
  z: number;
  cooldown: number;
}

export interface SnowdownIceBarrier {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
}

export interface SnowdownStealthZone {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface SnowdownHazard {
  id: string;
  x: number;
  z: number;
  radius: number;
  cyclePeriod: number;
  phaseOffset: number;
  active: boolean;
  telegraphing: boolean;
}

export interface SnowdownDamagePopup {
  id: number;
  x: number;
  y: number;
  z: number;
  amount: number;
  label: string;
  isCritOrCounter: boolean;
  isHeal: boolean;
  ttl: number;
}

export interface SnowdownState {
  settings: SnowdownLobbySettings;
  difficultyTier?: DifficultyTierId;
  combatants: SnowdownCombatant[];
  projectiles: SnowdownProjectile[];
  pickups: SnowdownPickup[];
  iceBarriers: SnowdownIceBarrier[];
  stealthZones: SnowdownStealthZone[];
  hazards: SnowdownHazard[];
  damagePopups: SnowdownDamagePopup[];
  elapsedTime: number;
  stormRadius: number;
  stormMaxRadius: number;
  stormMinRadius: number;
  stormPhase: number;
  stormDps: number;
  novaFlashTimer: number;
  novaFlashX: number;
  novaFlashZ: number;
  hitstopTimer: number;
  killFeedText: string;
  killFeedTimer: number;
  nextProjId: number;
  nextPopupId: number;
  eliminatedCounter: number;
  spectatingId: string | null;
  matchFinished: boolean;
  winnerId: string | null;
}

export interface LockedTargetHudInfo {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  shield: number;
  distanceMeters: number;
  occluded: boolean;
  screenX?: number;
  screenY?: number;
  onScreen?: boolean;
}

export interface SnowdownHudSnapshot {
  aliveCount: number;
  totalCombatants: number;
  playerHp: number;
  playerMaxHp: number;
  playerShield: number;
  playerAlive: boolean;
  eliminations: number;
  damageDealt: number;
  speedKmh: number;
  boostEnergyPct: number;
  fireCooldownPct: number; // 0 = ready
  powerCooldownPct: number; // 0 = ready
  novaCooldownPct: number; // 0 = ready
  specialCooldownPct: number; // 0 = ready
  dodgeCooldownPct: number; // 0 = ready
  superCharge: number; // 0 .. 100
  blockActive: boolean;
  blockEnergyPct: number;
  counterReady: boolean;
  stealthActive: boolean;
  lockedTarget: LockedTargetHudInfo | null;
  specialAbilityName: string;
  stormRadius: number;
  outsideStorm: boolean;
  stormPhase: number;
  elapsedTime: number;
  activeBuffLabel: string;
  killFeedText: string;
  ruleset: SnowdownRuleset;
  canSpectate: boolean;
  spectatingName: string | null;
  damagePopups: {
    id: number;
    amount: number;
    label: string;
    isCritOrCounter: boolean;
    isHeal: boolean;
    screenX: number;
    screenY: number;
  }[];
  difficultyTier?: DifficultyTierId;
  livePlayerCount: number;
}

export interface SnowdownStandingRow {
  id: string;
  name: string;
  rideId: RideId;
  isPlayer: boolean;
  isLanPeer?: boolean;
  place: number;
  alive: boolean;
  eliminations: number;
  damageDealt: number;
}

export interface SnowdownMatchResult {
  victory: boolean;
  place: number;
  totalCombatants: number;
  eliminations: number;
  damageDealt: number;
  survivalTime: number;
  stormPhaseReached: number;
  ruleset: SnowdownRuleset;
  difficultyTier?: DifficultyTierId;
  unlockedNextTier?: DifficultyTierId | null;
  standings: SnowdownStandingRow[];
  rewardCoins: number;
  careerXpReward?: number;
  campaignStars?: number;
  newlyUnlockedAchievements?: string[];
}

export interface SnowdownCareerStats {
  matchesPlayed: number;
  wins: number;
  totalEliminations: number;
  bestSurvivalTime: number | null;
  lobbySettings: SnowdownLobbySettings;
}
