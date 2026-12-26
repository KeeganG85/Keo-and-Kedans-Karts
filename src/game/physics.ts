import {
  TURBO_GATE_ENERGY,
  addTurboEnergy,
  pickPowerUpForPosition,
  tryActivateTurboSurge,
  updateRacerProgress,
} from './raceRules';
import {
  TrackData,
  angleDiff,
  getSignedTDelta,
  getTrackWorldPoint,
  projectOntoTrack,
  sampleTrackAt,
  wrapT,
} from './trackMath';
import {
  Difficulty,
  GameMode,
  KartInput,
  PowerUpBoxState,
  RaceEvent,
  RacerState,
  SparkTrailHazard,
} from './types';

export const FIXED_DT = 1 / 60;
export const BASE_MAX_SPEED = 29.5; // m/s (~106 km/h arcade display)
export const REVERSE_MAX_SPEED = 11;
export const ACCEL_RATE = 23.5;
export const BRAKE_RATE = 32;
export const COAST_DRAG = 9.5;
export const KART_RADIUS = 1.35;

export interface SimContext {
  track: TrackData;
  racers: RacerState[];
  powerUpBoxes: PowerUpBoxState[];
  hazards: SparkTrailHazard[];
  nextHazardId: number;
  raceTimeMs: number;
  totalLaps: number;
  mode: GameMode;
  difficulty: Difficulty;
  autoAccelerate: boolean;
  steeringAssist: boolean;
  rng: () => number;
  // Player tracking for driving school
  schoolTrack: {
    acceleratedDist: number;
    turboGatesHit: number;
    usedPowerUp: boolean;
    driftedTime: number;
  };
}

export function getDifficultySkill(difficulty: Difficulty, slotIndex: number): number {
  const spread = [0.02, -0.02, -0.06][slotIndex] ?? 0;
  if (difficulty === 'rookie') return 0.72 + spread;
  if (difficulty === 'champion') return 0.99 + spread;
  return 0.87 + spread;
}

export function computeAiInput(racer: RacerState, ctx: SimContext, dt: number): KartInput {
  const { track, racers, hazards, powerUpBoxes } = ctx;

  // Periodic lane selection for natural overtaking and Turbo Gate hunting
  racer.aiLaneTimer -= dt;
  if (racer.aiLaneTimer <= 0) {
    racer.aiLaneTimer = 1.2 + ctx.rng() * 1.6;
    const baseOffset = (ctx.rng() - 0.5) * 8.5;
    racer.aiTargetOffset = baseOffset;

    // Look ahead for a nearby Turbo Gate to steer toward
    for (const gate of track.turboGates) {
      const d = getSignedTDelta(racer.nearestT, gate.t);
      if (d > 0.015 && d < 0.09) {
        racer.aiTargetOffset = gate.offsetLateral;
        break;
      }
    }

    // Look ahead for an active power-up box if empty
    if (!racer.heldPowerUp) {
      for (const box of powerUpBoxes) {
        if (box.respawnTimer > 0) continue;
        const proj = projectOntoTrack(track, box.x, box.z, racer.nearestT);
        const d = getSignedTDelta(racer.nearestT, proj.t);
        if (d > 0.01 && d < 0.06) {
          racer.aiTargetOffset = proj.lateralOffset;
          break;
        }
      }
    }
  }

  // Dodge spark hazards slightly
  for (const h of hazards) {
    if (h.ownerId === racer.id) continue;
    const dx = h.x - racer.x;
    const dz = h.z - racer.z;
    if (dx * dx + dz * dz < 144) {
      const proj = projectOntoTrack(track, h.x, h.z, racer.nearestT);
      racer.aiTargetOffset = proj.lateralOffset > 0 ? -4.5 : 4.5;
    }
  }

  const lookAheadT = wrapT(racer.nearestT + 0.042);
  const target = getTrackWorldPoint(track, lookAheadT, racer.aiTargetOffset);
  const desiredHeading = Math.atan2(target.x - racer.x, target.z - racer.z);
  const headingErr = angleDiff(racer.heading, desiredHeading);

  const steer = Math.max(-1, Math.min(1, -headingErr * 2.2));
  const sharpTurn = Math.abs(target.sample.curvature) > 0.075 || Math.abs(headingErr) > 0.55;
  const throttle = sharpTurn ? 0.78 : 1.0;
  const brake = Math.abs(headingErr) > 1.25 && racer.speed > 14 ? 0.5 : 0;
  const drift = Math.abs(headingErr) > 0.42 && racer.speed > 17;

  // Use power-ups after a friendly short delay
  let usePowerUp = false;
  if (racer.heldPowerUp) {
    racer.aiPowerUpDelay -= dt;
    if (racer.aiPowerUpDelay <= 0) {
      usePowerUp = true;
      racer.aiPowerUpDelay = 0.8 + ctx.rng() * 1.4;
    }
  }

  // Fair subtle rubber-banding (bounded, never teleporting or impossible speed)
  const player = racers.find((r) => r.isPlayer);
  let skillMod = racer.aiBaseSkill;
  if (player && !player.finished && !racer.finished) {
    const gap = racer.totalProgress - player.totalProgress;
    if (gap > 0.25) skillMod -= Math.min(0.08, (gap - 0.25) * 0.22);
    if (gap < -0.25) skillMod += Math.min(0.07, (-gap - 0.25) * 0.18);
  }
  racer.boostStrength = Math.max(racer.boostTimer > 0 ? racer.boostStrength : 1.0, Math.min(1.06, skillMod));
  // Use Turbo Surge on straightaways
  const useTurboSurge = racer.turboEnergy >= 100 && Math.abs(headingErr) < 0.22;

  return {
    throttle: Math.min(1, throttle * Math.max(0.68, Math.min(1.05, skillMod))),
    brake,
    steer,
    drift,
    usePowerUp,
    useTurboSurge,
  };
}

export function resetRacerToTrack(racer: RacerState, track: TrackData): void {
  const safeT = wrapT(racer.lastSafeT || racer.nearestT);
  const pt = getTrackWorldPoint(track, safeT, 0);
  racer.x = pt.x;
  racer.y = pt.y;
  racer.z = pt.z;
  racer.heading = pt.heading;
  racer.vx = 0;
  racer.vz = 0;
  racer.vy = 0;
  racer.speed = 0;
  racer.drifting = false;
  racer.driftCharge = 0;
  racer.stuckTimer = 0;
  racer.nearestT = safeT;
  racer.offTrack = false;
  racer.slowTimer = 0;
}

export function activateRacerPowerUp(racer: RacerState, ctx: SimContext): RaceEvent | null {
  const power = racer.heldPowerUp;
  if (!power) return null;
  racer.heldPowerUp = null;

  if (racer.isPlayer) {
    ctx.schoolTrack.usedPowerUp = true;
  }

  if (power === 'turbo_pop') {
    racer.boostTimer = Math.max(racer.boostTimer, 1.8);
    racer.boostStrength = Math.max(racer.boostStrength, 1.32);
    racer.slowTimer = 0;
    return { type: 'powerup_use', label: 'Turbo Pop!' };
  }

  if (power === 'bubble_guard') {
    racer.bubbleGuardActive = true;
    racer.bubbleGuardTimer = 9.0;
    return { type: 'powerup_use', label: 'Bubble Guard!' };
  }

  if (power === 'spark_trail') {
    const backX = racer.x - Math.sin(racer.heading) * 3.8;
    const backZ = racer.z - Math.cos(racer.heading) * 3.8;
    ctx.hazards.push({
      id: ctx.nextHazardId++,
      ownerId: racer.id,
      x: backX,
      y: racer.y,
      z: backZ,
      radius: 3.1,
      remaining: 7.5,
    });
    return { type: 'powerup_use', label: 'Spark Trail!' };
  }

  return null;
}

export function stepRacerPhysics(
  racer: RacerState,
  input: KartInput,
  ctx: SimContext,
  dt: number,
): RaceEvent[] {
  const events: RaceEvent[] = [];
  const { track } = ctx;

  const prevT = racer.nearestT;
  const prevX = racer.x;
  const prevZ = racer.z;

  // Timers decay
  if (racer.boostTimer > 0) {
    racer.boostTimer = Math.max(0, racer.boostTimer - dt);
    if (racer.boostTimer === 0) racer.boostStrength = 1.0;
  }
  if (racer.slowTimer > 0) racer.slowTimer = Math.max(0, racer.slowTimer - dt);
  if (racer.hitFlashTimer > 0) racer.hitFlashTimer = Math.max(0, racer.hitFlashTimer - dt);
  if (racer.spinBounceTimer > 0) racer.spinBounceTimer = Math.max(0, racer.spinBounceTimer - dt);
  if (racer.turboGateCooldown > 0) racer.turboGateCooldown = Math.max(0, racer.turboGateCooldown - dt);
  if (racer.bubbleGuardActive) {
    racer.bubbleGuardTimer -= dt;
    if (racer.bubbleGuardTimer <= 0) {
      racer.bubbleGuardActive = false;
      racer.bubbleGuardTimer = 0;
    }
  }

  // Turbo Surge activation
  if (input.useTurboSurge && tryActivateTurboSurge(racer)) {
    events.push({ type: 'turbo_surge', label: 'TURBO SURGE!' });
  }

  // Power-up activation
  if (input.usePowerUp && racer.heldPowerUp) {
    const ev = activateRacerPowerUp(racer, ctx);
    if (ev) events.push(ev);
  }

  // Speed multiplier combining boosts, slowdown, AI balance, and slight off-track drag
  let maxSpeed = BASE_MAX_SPEED;
  if (!racer.isPlayer) {
    maxSpeed *= Math.max(0.68, Math.min(1.03, racer.aiBaseSkill));
  }
  if (racer.boostTimer > 0) {
    maxSpeed *= Math.max(1.22, racer.boostStrength);
  }
  if (racer.slowTimer > 0) {
    maxSpeed *= 0.62;
  }
  if (racer.offTrack) {
    maxSpeed *= 0.78;
  }

  // Accessibility: auto-accelerate & steering assist for younger players
  const throttle = racer.isPlayer && ctx.autoAccelerate && input.brake < 0.2 ? 1.0 : input.throttle;
  let steer = input.steer;

  if (racer.isPlayer && ctx.steeringAssist && throttle > 0.1) {
    const ahead = sampleTrackAt(track, wrapT(racer.nearestT + 0.032));
    const desiredHeading = Math.atan2(ahead.x - racer.x, ahead.z - racer.z);
    const err = angleDiff(racer.heading, desiredHeading);
    const assist = Math.max(-0.55, Math.min(0.55, -err * 1.1));
    steer = Math.max(-1, Math.min(1, steer * 0.85 + assist * 0.55));
  }

  // Drifting logic
  const canDrift = racer.speed > 12 && Math.abs(steer) > 0.15;
  if (input.drift && canDrift) {
    if (!racer.drifting) {
      racer.drifting = true;
      racer.driftDir = steer > 0 ? 1 : -1;
    }
    racer.driftCharge = Math.min(1.5, racer.driftCharge + dt);
    if (racer.isPlayer) {
      ctx.schoolTrack.driftedTime += dt;
    }
  } else if (racer.drifting) {
    // Release drift -> mini-turbo if charged!
    if (racer.driftCharge >= 0.45) {
      const strength = racer.driftCharge >= 1.05 ? 1.3 : 1.2;
      const dur = racer.driftCharge >= 1.05 ? 1.15 : 0.75;
      racer.boostTimer = Math.max(racer.boostTimer, dur);
      racer.boostStrength = Math.max(racer.boostStrength, strength);
      if (racer.isPlayer) {
        events.push({ type: 'drift_boost', label: racer.driftCharge >= 1.05 ? 'Super Drift!' : 'Mini Boost!' });
      }
    }
    racer.drifting = false;
    racer.driftDir = 0;
    racer.driftCharge = 0;
  }

  // Longitudinal speed integration
  if (throttle > 0) {
    const accelBoost = racer.boostTimer > 0 ? 1.65 : 1.0;
    racer.speed += throttle * ACCEL_RATE * accelBoost * dt;
  }
  if (input.brake > 0) {
    if (racer.speed > 0.8) {
      racer.speed -= input.brake * BRAKE_RATE * dt;
    } else {
      racer.speed -= input.brake * (ACCEL_RATE * 0.65) * dt;
    }
  }
  if (throttle <= 0.01 && input.brake <= 0.01) {
    if (racer.speed > 0) racer.speed = Math.max(0, racer.speed - COAST_DRAG * dt);
    else if (racer.speed < 0) racer.speed = Math.min(0, racer.speed + COAST_DRAG * dt);
  }

  // Smoothly cap speed
  if (racer.speed > maxSpeed) {
    racer.speed += (maxSpeed - racer.speed) * Math.min(1, dt * 6);
  }
  if (racer.speed < -REVERSE_MAX_SPEED) {
    racer.speed = -REVERSE_MAX_SPEED;
  }

  // Speed-dependent steering
  racer.steerAngle += (steer * 0.55 - racer.steerAngle) * Math.min(1, dt * 12);
  const speedRatio = Math.min(1, Math.abs(racer.speed) / 9);
  const turnSign = racer.speed >= -0.2 ? 1 : -1;
  let turnRate = 2.05;
  if (racer.drifting) {
    // Allow slightly sharper drift angle in drift direction
    const driftSteer = racer.driftDir * 0.65 + steer * 0.65;
    racer.heading -= driftSteer * 2.35 * speedRatio * turnSign * dt;
  } else {
    racer.heading -= steer * turnRate * speedRatio * turnSign * dt;
  }

  // Move with subtle lateral grip / drift slip
  const fwdX = Math.sin(racer.heading);
  const fwdZ = Math.cos(racer.heading);
  const targetVx = fwdX * racer.speed;
  const targetVz = fwdZ * racer.speed;
  const grip = racer.drifting ? 4.2 : 10.5;
  racer.vx += (targetVx - racer.vx) * Math.min(1, dt * grip);
  racer.vz += (targetVz - racer.vz) * Math.min(1, dt * grip);

  racer.x += racer.vx * dt;
  racer.z += racer.vz * dt;

  // Track projection & boundary handling
  const proj = projectOntoTrack(track, racer.x, racer.z, racer.nearestT);
  racer.nearestT = proj.t;
  racer.y = proj.sample.y;
  if (proj.inAltLane) {
    racer.usedAltLane = true;
  }

  const maxLateral = proj.effectiveHalfWidth - KART_RADIUS * 0.45;
  const absLat = Math.abs(proj.lateralOffset);
  racer.offTrack = absLat > proj.effectiveHalfWidth - 1.1;

  if (absLat > maxLateral) {
    // Clamp gently to toy barrier & bounce slightly back toward road
    const sign = proj.lateralOffset >= 0 ? 1 : -1;
    const clampedLat = sign * maxLateral;
    racer.x = proj.sample.x + proj.sample.nx * clampedLat;
    racer.z = proj.sample.z + proj.sample.nz * clampedLat;

    // Remove outward velocity component
    const vn = racer.vx * proj.sample.nx + racer.vz * proj.sample.nz;
    if (vn * sign > 0) {
      racer.vx -= proj.sample.nx * vn * 1.35;
      racer.vz -= proj.sample.nz * vn * 1.35;
      racer.speed *= 0.84;
      racer.wallHitsThisLap += 1;
      if (racer.isPlayer && Math.abs(vn) > 3.5) {
        racer.hitFlashTimer = 0.08;
        events.push({ type: 'collision', intensity: Math.min(1, Math.abs(vn) / 14) });
      }
    }
  }

  // Track distance for driving school
  if (racer.isPlayer && racer.speed > 1.5) {
    ctx.schoolTrack.acceleratedDist += Math.hypot(racer.x - prevX, racer.z - prevZ);
  }

  // Check Turbo Gates (Signature mechanic!)
  if (racer.turboGateCooldown <= 0) {
    for (const gate of track.turboGates) {
      const dtGate = Math.abs(getSignedTDelta(racer.nearestT, gate.t));
      if (dtGate < 0.012) {
        const latDiff = Math.abs(proj.lateralOffset - gate.offsetLateral);
        if (latDiff < gate.width * 0.52) {
          racer.lastTurboGateId = gate.id;
          racer.turboGateCooldown = 1.6;
          racer.turboGatesHit += 1;
          racer.boostTimer = Math.max(racer.boostTimer, 0.55);
          racer.boostStrength = Math.max(racer.boostStrength, 1.18);
          const becameReady = addTurboEnergy(racer, TURBO_GATE_ENERGY);
          if (racer.isPlayer) {
            ctx.schoolTrack.turboGatesHit += 1;
            events.push({
              type: 'turbo_gate',
              label: becameReady ? 'TURBO READY! [E]' : `Turbo +${TURBO_GATE_ENERGY}%`,
            });
          }
          break;
        }
      }
    }
  }

  // Check Boost Pads
  for (const pad of track.boostPads) {
    const dtPad = Math.abs(getSignedTDelta(racer.nearestT, pad.t));
    if (dtPad < 0.013) {
      const latDiff = Math.abs(proj.lateralOffset - pad.offsetLateral);
      if (latDiff < pad.width * 0.58) {
        if (racer.boostTimer < 0.7) {
          if (racer.isPlayer) events.push({ type: 'boost_pad', label: 'Speed Pad!' });
        }
        racer.boostTimer = Math.max(racer.boostTimer, 0.95);
        racer.boostStrength = Math.max(racer.boostStrength, 1.28);
      }
    }
  }

  // Check Power-Up Boxes
  for (const box of ctx.powerUpBoxes) {
    if (box.respawnTimer > 0) continue;
    const dx = racer.x - box.x;
    const dz = racer.z - box.z;
    if (dx * dx + dz * dz < 4.8) {
      box.respawnTimer = 6.0;
      if (!racer.heldPowerUp) {
        racer.heldPowerUp = pickPowerUpForPosition(racer.position, ctx.racers.length, ctx.rng);
        racer.aiPowerUpDelay = 0.9 + ctx.rng() * 1.4;
        if (racer.isPlayer) {
          events.push({ type: 'powerup_pickup', label: 'Power-Up!' });
        }
      }
    }
  }

  // Check Spark Trail Hazards
  for (let i = ctx.hazards.length - 1; i >= 0; i--) {
    const h = ctx.hazards[i];
    if (h.ownerId === racer.id && h.remaining > 6.3) continue; // brief grace for dropper
    const dx = racer.x - h.x;
    const dz = racer.z - h.z;
    const hitDist = h.radius + KART_RADIUS * 0.6;
    if (dx * dx + dz * dz < hitDist * hitDist) {
      if (racer.bubbleGuardActive) {
        racer.bubbleGuardActive = false;
        racer.bubbleGuardTimer = 0;
        racer.hitFlashTimer = 0.14;
        ctx.hazards.splice(i, 1);
        if (racer.isPlayer) events.push({ type: 'bubble_block', label: 'Blocked!' });
      } else if (racer.slowTimer <= 0.1) {
        racer.slowTimer = 1.6;
        racer.hitFlashTimer = 0.18;
        racer.spinBounceTimer = 0.35;
        racer.speed *= 0.68;
        if (racer.isPlayer) events.push({ type: 'spark_slow', label: 'Spark Slowdown!' });
      }
    }
  }

  // Stuck detection & automatic recovery
  const moved = Math.hypot(racer.x - prevX, racer.z - prevZ);
  if (throttle > 0.5 && moved < 0.03) {
    racer.stuckTimer += dt;
    if (racer.stuckTimer > 3.0) {
      resetRacerToTrack(racer, track);
    }
  } else {
    racer.stuckTimer = Math.max(0, racer.stuckTimer - dt * 1.5);
  }

  // Checkpoint & Lap update
  const cpResult = updateRacerProgress(racer, track, prevT, racer.nearestT, ctx.raceTimeMs, ctx.totalLaps);
  if (racer.isPlayer) {
    events.push(...cpResult.events);
  }

  return events;
}

/**
 * Soft bouncy collisions between karts so racing feels playful & never destructive.
 */
export function resolveKartCollisions(racers: RacerState[]): RaceEvent[] {
  const events: RaceEvent[] = [];
  const minDist = KART_RADIUS * 2.05;

  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i];
      const b = racers[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > 0.0001 && distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minDist - dist) * 0.52;

        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        // Soft elastic impulse
        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const sepVel = rvx * nx + rvz * nz;
        if (sepVel <= 0.1) {
          const impulse = -Math.min(0, sepVel) * 0.65 + 1.4;
          a.vx -= nx * impulse * 0.5;
          a.vz -= nz * impulse * 0.5;
          b.vx += nx * impulse * 0.5;
          b.vz += nz * impulse * 0.5;
          if (a.isPlayer || b.isPlayer) {
            events.push({ type: 'collision', intensity: 0.45 });
          }
        }
      }
    }
  }
  return events;
}
