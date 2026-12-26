import { TrackData, getSignedTDelta } from './trackMath';
import {
  MilestoneId,
  PowerUpType,
  RaceEvent,
  RacerState,
  SchoolStep,
} from './types';

export const TOTAL_LAPS = 3;
export const TURBO_GATE_ENERGY = 36; // 3 clean Turbo Gates -> full 100 Turbo Surge!
export const TURBO_SURGE_COST = 100;

const BLOCKED_NICKNAME_WORDS = [
  'badword',
  'stupid',
  'idiot',
  'hate',
  'kill',
  'shut up',
  'dummy',
  'admin',
];

export interface NicknameValidation {
  valid: boolean;
  sanitized: string;
  error: string | null;
}

export function validateNickname(raw: string): NicknameValidation {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2) {
    return { valid: false, sanitized: trimmed, error: 'Use at least 2 characters.' };
  }
  if (trimmed.length > 16) {
    return { valid: false, sanitized: trimmed.slice(0, 16), error: 'Keep it under 16 characters.' };
  }
  if (!/^[a-zA-Z0-9 _-]+$/.test(trimmed)) {
    return {
      valid: false,
      sanitized: trimmed,
      error: 'Use only letters, numbers, spaces, - or _.',
    };
  }
  const lower = trimmed.toLowerCase();
  for (const word of BLOCKED_NICKNAME_WORDS) {
    if (lower.includes(word)) {
      return { valid: false, sanitized: trimmed, error: 'Pick a friendly racing nickname.' };
    }
  }
  return { valid: true, sanitized: trimmed, error: null };
}

export function createDrivingSchoolSteps(): SchoolStep[] {
  return [
    {
      id: 'accelerate',
      title: 'Zoom Forward',
      instruction: 'Hold W or Up Arrow to accelerate down the straight.',
      keyHint: 'W / Up',
      done: false,
    },
    {
      id: 'turbo_gate',
      title: 'Thread a Turbo Gate',
      instruction: 'Steer through the center of a glowing Turbo Gate for Turbo energy.',
      keyHint: 'A / D',
      done: false,
    },
    {
      id: 'powerup',
      title: 'Grab & Use a Power-Up',
      instruction: 'Drive into a floating Power-Up Box, then press E to activate it.',
      keyHint: 'E',
      done: false,
    },
    {
      id: 'drift',
      title: 'Try an Arcade Drift',
      instruction: 'Hold Space while turning a corner to charge a drift boost.',
      keyHint: 'Space + Turn',
      done: false,
    },
    {
      id: 'complete_lap',
      title: 'Cross the Finish Line',
      instruction: 'Complete 1 full lap around Toybox Speedway!',
      keyHint: 'Lap 1',
      done: false,
    },
  ];
}

export function pickPowerUpForPosition(position: number, totalRacers: number, rng: () => number): PowerUpType {
  const r = rng();
  // Balanced, friendly distribution — racers behind get slightly more Turbo Pops
  if (position >= totalRacers) {
    return r < 0.6 ? 'turbo_pop' : r < 0.85 ? 'bubble_guard' : 'spark_trail';
  }
  if (position === 1 && totalRacers > 1) {
    return r < 0.35 ? 'spark_trail' : r < 0.72 ? 'bubble_guard' : 'turbo_pop';
  }
  return r < 0.42 ? 'turbo_pop' : r < 0.74 ? 'bubble_guard' : 'spark_trail';
}

export function addTurboEnergy(racer: RacerState, amount: number): boolean {
  const wasReady = racer.turboEnergy >= TURBO_SURGE_COST;
  racer.turboEnergy = Math.min(100, racer.turboEnergy + amount);
  return !wasReady && racer.turboEnergy >= TURBO_SURGE_COST;
}

export function tryActivateTurboSurge(racer: RacerState): boolean {
  if (racer.turboEnergy < TURBO_SURGE_COST) return false;
  racer.turboEnergy = 0;
  racer.boostTimer = Math.max(racer.boostTimer, 2.2);
  racer.boostStrength = Math.max(racer.boostStrength, 1.38);
  racer.slowTimer = 0;
  return true;
}

export interface CheckpointUpdateResult {
  lapCompleted: boolean;
  raceFinished: boolean;
  finalLap: boolean;
  events: RaceEvent[];
}

/**
 * Sequential checkpoint validation prevents skipping or reversing over the finish line.
 */
export function updateRacerProgress(
  racer: RacerState,
  track: TrackData,
  prevT: number,
  newT: number,
  raceTimeMs: number,
  totalLaps: number,
): CheckpointUpdateResult {
  const events: RaceEvent[] = [];
  let lapCompleted = false;
  let raceFinished = false;
  let finalLap = false;

  if (racer.finished) {
    return { lapCompleted, raceFinished, finalLap, events };
  }

  // Advance sequential checkpoints strictly in order
  const delta = getSignedTDelta(prevT, newT);
  if (delta > 0) {
    for (const cp of track.checkpoints) {
      if (cp.index === racer.maxCheckpoint + 1) {
        if (prevT < cp.t && newT >= cp.t) {
          racer.maxCheckpoint = cp.index;
          racer.lastSafeT = cp.t;
        }
      }
    }
  }

  // Finish-line crossing check: wrap from near 1.0 to near 0.0 while holding all checkpoints
  const crossedFinish = prevT > 0.78 && newT < 0.22 && delta > 0;
  const requiredCheckpoints = track.checkpoints.length;

  if (crossedFinish && racer.maxCheckpoint >= requiredCheckpoints) {
    const lapTime = Math.max(0, raceTimeMs - racer.lapStartTimeMs);
    racer.lapTimesMs.push(lapTime);
    if (racer.bestLapMs === null || lapTime < racer.bestLapMs) {
      racer.bestLapMs = lapTime;
    }
    if (racer.wallHitsThisLap === 0) {
      racer.cleanLapAchieved = true;
    }
    racer.wallHitsThisLap = 0;
    racer.lapStartTimeMs = raceTimeMs;
    racer.maxCheckpoint = 0;
    lapCompleted = true;

    if (racer.lap >= totalLaps) {
      racer.finished = true;
      racer.finishTimeMs = raceTimeMs;
      raceFinished = true;
      events.push({ type: 'race_finish', label: racer.name });
    } else {
      racer.lap += 1;
      if (racer.lap === totalLaps) {
        finalLap = true;
        events.push({ type: 'final_lap', label: 'Final Lap!' });
      } else {
        events.push({ type: 'lap_complete', label: `Lap ${racer.lap}` });
      }
    }
  }

  // Monotonic race progress score used for live position sorting
  // Prevent false lap bump when slightly behind the start line at t=0.98 on lap 1
  let adjustedT = newT;
  if (racer.maxCheckpoint === 0 && newT > 0.85) {
    adjustedT = newT - 1;
  }
  racer.totalProgress = racer.finished
    ? totalLaps + 100 - (racer.finishTimeMs ?? 0) / 1000000
    : racer.lap - 1 + Math.max(0, adjustedT);

  return { lapCompleted, raceFinished, finalLap, events };
}

export function sortRacePositions(racers: RacerState[]): void {
  const ordered = [...racers].sort((a, b) => {
    if (a.finished && b.finished) {
      return (a.finishTimeMs ?? Infinity) - (b.finishTimeMs ?? Infinity);
    }
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });

  ordered.forEach((racer, idx) => {
    racer.position = idx + 1;
    if (racer.position > racer.lowestPositionReached) {
      racer.lowestPositionReached = racer.position;
    }
  });
}

export function evaluateMilestones(params: {
  player: RacerState;
  isNewPersonalBestLap: boolean;
  isTimeAttack: boolean;
}): MilestoneId[] {
  const earned: MilestoneId[] = ['first_race'];
  if (params.player.cleanLapAchieved) {
    earned.push('clean_lap');
  }
  if (params.player.turboGatesHit >= 3) {
    earned.push('turbo_master');
  }
  if (params.isNewPersonalBestLap) {
    earned.push('personal_best');
  }
  if (params.player.usedAltLane) {
    earned.push('track_explorer');
  }
  if (
    !params.isTimeAttack &&
    params.player.lowestPositionReached >= 3 &&
    params.player.position <= 2
  ) {
    earned.push('comeback_racer');
  }
  return earned;
}

export function computeIsWrongWay(racer: RacerState, track: TrackData): boolean {
  if (Math.abs(racer.speed) < 3) return false;
  const idx = Math.floor(((racer.nearestT % 1) + 1) % 1 * track.samples.length) % track.samples.length;
  const s = track.samples[idx];
  const fwdX = Math.sin(racer.heading);
  const fwdZ = Math.cos(racer.heading);
  const dot = fwdX * s.tx + fwdZ * s.tz;
  return dot < -0.45 && racer.speed > 2;
}
