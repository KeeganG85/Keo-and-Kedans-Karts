import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildToyboxTrack,
  projectOntoTrack,
  getTrackWorldPoint,
  formatRaceTime,
  getOrdinal,
} from './trackMath';
import {
  validateNickname,
  addTurboEnergy,
  tryActivateTurboSurge,
  updateRacerProgress,
  sortRacePositions,
  evaluateMilestones,
  TOTAL_LAPS,
} from './raceRules';
import {
  SimContext,
  stepRacerPhysics,
  resolveKartCollisions,
  computeAiInput,
  FIXED_DT,
  resetRacerToTrack,
} from './physics';
import { DEFAULT_CUSTOMIZATION } from './catalog';
import { RacerState } from './types';

function makeRacer(id: string, isPlayer = true, t = 0, offset = 0): RacerState {
  const track = buildToyboxTrack();
  const pt = getTrackWorldPoint(track, t, offset);
  return {
    id,
    name: id,
    isPlayer,
    customization: { ...DEFAULT_CUSTOMIZATION },
    x: pt.x,
    y: pt.y,
    z: pt.z,
    heading: pt.heading,
    vx: 0,
    vz: 0,
    vy: 0,
    speed: 0,
    steerAngle: 0,
    drifting: false,
    driftDir: 0,
    driftCharge: 0,
    boostTimer: 0,
    boostStrength: 1,
    slowTimer: 0,
    bubbleGuardActive: false,
    bubbleGuardTimer: 0,
    hitFlashTimer: 0,
    spinBounceTimer: 0,
    heldPowerUp: null,
    turboEnergy: 0,
    turboGatesHit: 0,
    lastTurboGateId: null,
    turboGateCooldown: 0,
    nearestT: t,
    lap: 1,
    maxCheckpoint: 0,
    totalProgress: t,
    lapStartTimeMs: 0,
    bestLapMs: null,
    lapTimesMs: [],
    finished: false,
    finishTimeMs: null,
    position: 1,
    offTrack: false,
    usedAltLane: false,
    wallHitsThisLap: 0,
    cleanLapAchieved: false,
    lowestPositionReached: 1,
    stuckTimer: 0,
    lastSafeT: t,
    aiTargetOffset: 0,
    aiLaneTimer: 1,
    aiPowerUpDelay: 1,
    aiBaseSkill: 0.9,
  };
}

function makeCtx(racers: RacerState[]): SimContext {
  const track = buildToyboxTrack();
  return {
    track,
    racers,
    powerUpBoxes: track.powerUpSpawns.map((s) => {
      const p = getTrackWorldPoint(track, s.t, s.offsetLateral);
      return { id: s.id, x: p.x, y: p.y + 1, z: p.z, respawnTimer: 0 };
    }),
    hazards: [],
    nextHazardId: 1,
    raceTimeMs: 0,
    totalLaps: TOTAL_LAPS,
    mode: 'quick_race',
    difficulty: 'racer',
    autoAccelerate: false,
    steeringAssist: false,
    rng: () => 0.25,
    schoolTrack: {
      acceleratedDist: 0,
      turboGatesHit: 0,
      usedPowerUp: false,
      driftedTime: 0,
    },
  };
}

test('Toybox Speedway builds a continuous closed loop with expected features', () => {
  const track = buildToyboxTrack();
  assert.ok(track.samples.length >= 200);
  assert.ok(track.totalLength > 350 && track.totalLength < 900);
  assert.equal(track.checkpoints.length, 4);
  assert.equal(track.turboGates.length, 6);
  assert.ok(track.boostPads.length >= 4);
  assert.ok(track.powerUpSpawns.length >= 6);

  // Projecting a sample point returns near-zero lateral offset
  const sample = track.samples[40];
  const proj = projectOntoTrack(track, sample.x, sample.z);
  assert.ok(Math.abs(proj.lateralOffset) < 0.5);
});

test('validateNickname enforces kid-friendly length and characters', () => {
  assert.equal(validateNickname('RocketKid').valid, true);
  assert.equal(validateNickname('Nova 7').valid, true);
  assert.equal(validateNickname('A').valid, false);
  assert.equal(validateNickname('WayTooLongNicknameForKart').valid, false);
  assert.equal(validateNickname('Bad@Name!').valid, false);
  assert.equal(validateNickname('stupid racer').valid, false);
});

test('checkpoints prevent lap-counting exploit when crossing finish line without checkpoints', () => {
  const track = buildToyboxTrack();
  const r = makeRacer('p1', true, 0.96);
  const res = updateRacerProgress(r, track, 0.96, 0.02, 5000, 3);
  assert.equal(res.lapCompleted, false);
  assert.equal(r.lap, 1);
});

test('crossing checkpoints sequentially completes laps and finishes race', () => {
  const track = buildToyboxTrack();
  const r = makeRacer('p1', true, 0);

  // Walk through all 4 checkpoints in order for lap 1
  updateRacerProgress(r, track, 0.1, 0.25, 10000, 2);
  updateRacerProgress(r, track, 0.25, 0.48, 20000, 2);
  updateRacerProgress(r, track, 0.48, 0.72, 30000, 2);
  updateRacerProgress(r, track, 0.72, 0.92, 40000, 2);
  assert.equal(r.maxCheckpoint, 4);

  const lap1 = updateRacerProgress(r, track, 0.92, 0.03, 45000, 2);
  assert.equal(lap1.lapCompleted, true);
  assert.equal(lap1.finalLap, true);
  assert.equal(r.lap, 2);
  assert.equal(r.bestLapMs, 45000);
  assert.equal(r.cleanLapAchieved, true);

  // Lap 2
  updateRacerProgress(r, track, 0.1, 0.25, 55000, 2);
  updateRacerProgress(r, track, 0.25, 0.48, 65000, 2);
  updateRacerProgress(r, track, 0.48, 0.72, 75000, 2);
  updateRacerProgress(r, track, 0.72, 0.92, 84000, 2);
  const lap2 = updateRacerProgress(r, track, 0.92, 0.03, 88000, 2);
  assert.equal(lap2.raceFinished, true);
  assert.equal(r.finished, true);
  assert.equal(r.bestLapMs, 43000);
});

test('Turbo Energy charges to 100 and Turbo Surge consumes it for a boost', () => {
  const r = makeRacer('p1');
  assert.equal(addTurboEnergy(r, 36), false);
  assert.equal(addTurboEnergy(r, 36), false);
  assert.equal(addTurboEnergy(r, 36), true);
  assert.equal(r.turboEnergy, 100);
  assert.equal(tryActivateTurboSurge(r), true);
  assert.equal(r.turboEnergy, 0);
  assert.ok(r.boostTimer >= 2.0);
  assert.equal(tryActivateTurboSurge(r), false);
});

test('kart physics accelerates forward and respects soft collisions', () => {
  const p = makeRacer('p1', true, 0, 0);
  const ai = makeRacer('ai1', false, 0, 1.0);
  const ctx = makeCtx([p, ai]);

  for (let i = 0; i < 60; i++) {
    stepRacerPhysics(
      p,
      { throttle: 1, brake: 0, steer: 0, drift: false, usePowerUp: false, useTurboSurge: false },
      ctx,
      FIXED_DT,
    );
  }
  assert.ok(p.speed > 14, `Expected speed > 14, got ${p.speed}`);

  // Overlap collision pushes racers apart
  p.x = 0;
  p.z = 0;
  p.vx = 4;
  p.vz = 0;
  ai.x = 0.8;
  ai.z = 0;
  ai.vx = -2;
  ai.vz = 0;
  const colEvents = resolveKartCollisions([p, ai]);
  assert.ok(colEvents.length >= 1);
  assert.ok(Math.abs(ai.x - p.x) > 0.8);
});

test('Bubble Guard blocks Spark Trail slowdown hazard', () => {
  const p = makeRacer('p1', true, 0.05, 0);
  const ctx = makeCtx([p]);
  p.bubbleGuardActive = true;
  p.bubbleGuardTimer = 8;
  ctx.hazards.push({
    id: 1,
    ownerId: 'ai1',
    x: p.x,
    y: p.y,
    z: p.z,
    radius: 3.0,
    remaining: 5,
  });

  const events = stepRacerPhysics(
    p,
    { throttle: 1, brake: 0, steer: 0, drift: false, usePowerUp: false, useTurboSurge: false },
    ctx,
    FIXED_DT,
  );
  assert.equal(p.bubbleGuardActive, false);
  assert.equal(p.slowTimer, 0);
  assert.equal(ctx.hazards.length, 0);
  assert.ok(events.some((e) => e.type === 'bubble_block'));
});

test('AI racer follows waypoints and makes forward progress without getting stuck', () => {
  const ai = makeRacer('ai1', false, 0, 0);
  const ctx = makeCtx([ai]);
  const startT = ai.nearestT;

  for (let i = 0; i < 360; i++) {
    ctx.raceTimeMs += FIXED_DT * 1000;
    const input = computeAiInput(ai, ctx, FIXED_DT);
    stepRacerPhysics(ai, input, ctx, FIXED_DT);
  }
  assert.ok(ai.nearestT > startT + 0.12, `Expected AI to advance, got t=${ai.nearestT}`);
});

test('resetRacerToTrack places kart back on centerline safely', () => {
  const track = buildToyboxTrack();
  const r = makeRacer('p1', true, 0.1, 0);
  r.lastSafeT = 0.1;
  r.x = 999;
  r.z = -999;
  r.speed = 25;
  resetRacerToTrack(r, track);
  const proj = projectOntoTrack(track, r.x, r.z);
  assert.ok(Math.abs(proj.lateralOffset) < 0.2);
  assert.equal(r.speed, 0);
});

test('position sorting, milestone evaluation, and formatting helpers work accurately', () => {
  const a = makeRacer('a');
  const b = makeRacer('b');
  a.totalProgress = 1.4;
  b.totalProgress = 1.8;
  sortRacePositions([a, b]);
  assert.equal(b.position, 1);
  assert.equal(a.position, 2);

  a.cleanLapAchieved = true;
  a.turboGatesHit = 3;
  a.usedAltLane = true;
  a.lowestPositionReached = 4;
  a.position = 2;
  const milestones = evaluateMilestones({
    player: a,
    isNewPersonalBestLap: true,
    isTimeAttack: false,
  });
  assert.deepEqual(milestones.sort(), [
    'clean_lap',
    'comeback_racer',
    'first_race',
    'personal_best',
    'track_explorer',
    'turbo_master',
  ]);

  assert.equal(formatRaceTime(65432), '1:05.43');
  assert.equal(formatRaceTime(null), '--:--.--');
  assert.equal(getOrdinal(1), '1st');
  assert.equal(getOrdinal(2), '2nd');
  assert.equal(getOrdinal(3), '3rd');
  assert.equal(getOrdinal(4), '4th');
});
