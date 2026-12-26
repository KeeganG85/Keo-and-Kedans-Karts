export type AppScreen = 'title' | 'garage' | 'racing';

export type GameMode = 'quick_race' | 'time_attack' | 'driving_school';

export type RacePhase = 'countdown' | 'playing' | 'paused' | 'finished';

export type Difficulty = 'rookie' | 'racer' | 'champion';

export type CharacterId = 'rocket' | 'nova' | 'bolt' | 'dash';

export type KartStyleId = 'turbo_buggy' | 'cosmic_cruiser' | 'street_sprinter' | 'jungle_hopper';

export type HairstyleId = 'spiky' | 'swoop' | 'puffs' | 'bob' | 'antenna' | 'curly';

export type ExpressionId = 'happy' | 'determined' | 'excited' | 'chill';

export type HelmetId = 'sport' | 'astro' | 'visor' | 'cap' | 'none';

export type SuitId = 'stripe' | 'checker' | 'stars' | 'bolt';

export type AccessoryId = 'none' | 'cape' | 'backpack' | 'wings' | 'goggles';

export type PoseId = 'ready' | 'cheer' | 'wave' | 'flex';

export type WheelStyleId = 'classic' | 'chunky' | 'turbo_rim' | 'star_hub';

export type DecalId = 'none' | 'stripes' | 'lightning' | 'stars' | 'number_01' | 'checker';

export type SpoilerId = 'none' | 'wing' | 'twin' | 'loop';

export type ExhaustId = 'bubbles' | 'sparks' | 'rainbow' | 'stars';

export type PowerUpType = 'turbo_pop' | 'bubble_guard' | 'spark_trail';

export type GraphicsQuality = 'auto' | 'balanced' | 'high';

export type TouchControlsMode = 'auto' | 'on' | 'off';

export type MilestoneId =
  | 'first_race'
  | 'clean_lap'
  | 'turbo_master'
  | 'personal_best'
  | 'track_explorer'
  | 'comeback_racer';

export interface PlayerCustomization {
  nickname: string;
  characterId: CharacterId;
  skinTone: string;
  hairstyle: HairstyleId;
  hairColor: string;
  expression: ExpressionId;
  helmet: HelmetId;
  suit: SuitId;
  suitColor: string;
  shoeColor: string;
  accessory: AccessoryId;
  pose: PoseId;
  kartStyle: KartStyleId;
  kartPrimary: string;
  kartSecondary: string;
  wheelStyle: WheelStyleId;
  decal: DecalId;
  spoiler: SpoilerId;
  exhaust: ExhaustId;
}

export interface GameSettings {
  difficulty: Difficulty;
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  muted: boolean;
  autoAccelerate: boolean;
  steeringAssist: boolean;
  highContrastHud: boolean;
  reducedMotion: boolean;
  touchControls: TouchControlsMode;
  graphicsQuality: GraphicsQuality;
}

export interface StoredProgress {
  customization: PlayerCustomization;
  settings: GameSettings;
  personalBestLapMs: number | null;
  personalBestRaceMs: number | null;
  racesCompleted: number;
  drivingSchoolComplete: boolean;
  totalTurboGatesHit: number;
  unlockedMilestones: MilestoneId[];
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface TrackSample {
  t: number; // 0..1
  x: number;
  y: number;
  z: number;
  tx: number; // tangent x
  ty: number;
  tz: number; // tangent z
  nx: number; // right-hand horizontal normal x
  nz: number; // right-hand horizontal normal z
  halfWidth: number;
  curvature: number;
  distance: number; // cumulative arc length in meters
}

export interface TrackGate {
  id: string;
  t: number;
  offsetLateral: number; // -halfWidth..+halfWidth
  width: number;
  kind: 'checkpoint' | 'turbo_gate' | 'boost_pad';
  index: number;
}

export interface TrackPowerUpSpawn {
  id: string;
  t: number;
  offsetLateral: number;
}

export interface AltLaneSegment {
  id: string;
  tStart: number;
  tEnd: number;
  lateralOffset: number; // shift to the side
  halfWidth: number;
}

export interface SparkTrailHazard {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  remaining: number;
}

export interface PowerUpBoxState {
  id: string;
  x: number;
  y: number;
  z: number;
  respawnTimer: number; // 0 means active
}

export interface KartInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. +1 (right)
  drift: boolean;
  usePowerUp: boolean;
  useTurboSurge: boolean;
}

export interface RacerState {
  id: string;
  name: string;
  isPlayer: boolean;
  customization: PlayerCustomization;
  // Position & orientation
  x: number;
  y: number;
  z: number;
  heading: number; // radians, 0 = +Z, +PI/2 = +X
  vx: number;
  vz: number;
  vy: number;
  speed: number; // signed forward speed (m/s)
  steerAngle: number;
  // Drifting
  drifting: boolean;
  driftDir: number; // -1 or 1
  driftCharge: number; // 0..1.5
  // Effects
  boostTimer: number; // temporary boost duration
  boostStrength: number; // extra top speed factor
  slowTimer: number;
  bubbleGuardActive: boolean;
  bubbleGuardTimer: number;
  hitFlashTimer: number;
  spinBounceTimer: number;
  // Power-ups & Turbo Meter
  heldPowerUp: PowerUpType | null;
  turboEnergy: number; // 0..100
  turboGatesHit: number;
  lastTurboGateId: string | null;
  turboGateCooldown: number;
  // Track progress
  nearestT: number;
  lap: number; // 1..totalLaps
  maxCheckpoint: number; // highest sequential checkpoint index crossed this lap
  totalProgress: number; // monotonic score for sorting race positions
  lapStartTimeMs: number;
  bestLapMs: number | null;
  lapTimesMs: number[];
  finished: boolean;
  finishTimeMs: number | null;
  position: number; // 1..4
  offTrack: boolean;
  usedAltLane: boolean;
  wallHitsThisLap: number;
  cleanLapAchieved: boolean;
  lowestPositionReached: number;
  // Stuck recovery
  stuckTimer: number;
  lastSafeT: number;
  // AI fields
  aiTargetOffset: number;
  aiLaneTimer: number;
  aiPowerUpDelay: number;
  aiBaseSkill: number; // 0.65..1.05
}

export interface SchoolStep {
  id: string;
  title: string;
  instruction: string;
  keyHint: string;
  done: boolean;
}

export interface RacerResultRow {
  id: string;
  name: string;
  isPlayer: boolean;
  position: number;
  totalTimeMs: number | null;
  bestLapMs: number | null;
  turboGatesHit: number;
  kartPrimary: string;
}

export interface RaceResultsSnapshot {
  mode: GameMode;
  difficulty: Difficulty;
  playerPosition: number;
  totalTimeMs: number;
  bestLapMs: number | null;
  previousBestLapMs: number | null;
  isNewPersonalBestLap: boolean;
  isNewPersonalBestRace: boolean;
  turboGatesHit: number;
  cleanLap: boolean;
  earnedMilestones: MilestoneId[];
  standings: RacerResultRow[];
}

export interface HudSnapshot {
  phase: RacePhase;
  mode: GameMode;
  countdownValue: number; // 3, 2, 1, 0 (GO)
  position: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  raceTimeMs: number;
  bestLapMs: number | null;
  speedKmh: number;
  heldPowerUp: PowerUpType | null;
  bubbleGuard: boolean;
  turboEnergy: number; // 0..100
  turboSurgeReady: boolean;
  driftCharge: number; // 0..1.5
  wrongWay: boolean;
  offTrack: boolean;
  boostActive: boolean;
  slowActive: boolean;
  bannerText: string | null;
  bannerTone: 'info' | 'boost' | 'lap' | 'finish' | 'warn';
  schoolSteps: SchoolStep[];
  schoolStepIndex: number;
  schoolCompleted: boolean;
  results: RaceResultsSnapshot | null;
  minimapRacers: Array<{ id: string; x: number; z: number; color: string; isPlayer: boolean }>;
  minimapHazards: Array<{ x: number; z: number }>;
}

export interface RaceEvent {
  type:
    | 'countdown_tick'
    | 'race_go'
    | 'turbo_gate'
    | 'turbo_surge'
    | 'boost_pad'
    | 'powerup_pickup'
    | 'powerup_use'
    | 'bubble_block'
    | 'spark_slow'
    | 'collision'
    | 'drift_boost'
    | 'lap_complete'
    | 'final_lap'
    | 'race_finish'
    | 'school_step';
  intensity?: number;
  label?: string;
}
