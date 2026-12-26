import {
  AltLaneSegment,
  TrackGate,
  TrackPowerUpSpawn,
  TrackSample,
} from './types';

export interface ControlPoint {
  x: number;
  y: number;
  z: number;
  halfWidth: number;
}

/**
 * Toybox Speedway closed circuit control points (clockwise/CCW consistent).
 * Designed with wide sweeping turns, a straight start/finish, a gentle ramp hill,
 * a playful tunnel straight, and a curved sweeping return.
 * Approximate loop length: ~560m (3 laps ~90-140s at arcade kart speeds).
 */
export const TOYBOX_CONTROL_POINTS: ControlPoint[] = [
  { x: 0, y: 0, z: -50, halfWidth: 10.5 }, // Start/Finish straight (heading +Z)
  { x: 0, y: 0, z: 0, halfWidth: 10.5 },
  { x: 0, y: 0.4, z: 54, halfWidth: 10.5 }, // Slight rise into Turn 1
  { x: 26, y: 1.5, z: 92, halfWidth: 11.2 }, // Wide right sweep (Turn 1)
  { x: 76, y: 3.4, z: 96, halfWidth: 10.8 }, // Gentle bridge ramp crest
  { x: 118, y: 1.2, z: 68, halfWidth: 10.8 }, // Down ramp into Turn 2
  { x: 124, y: 0, z: 22, halfWidth: 10.2 }, // Toy Block Chicane entry
  { x: 96, y: 0, z: -12, halfWidth: 10.4 }, // Sweeping inner bend
  { x: 118, y: 0, z: -58, halfWidth: 10.8 }, // Outer curve around giant blocks
  { x: 88, y: 0, z: -98, halfWidth: 11.0 }, // Rainbow tunnel approach
  { x: 34, y: 0, z: -102, halfWidth: 10.5 }, // Inside the tunnel straight
  { x: 4, y: 0, z: -86, halfWidth: 10.5 }, // Final corner onto home straight
];

export const TOYBOX_ALT_LANES: AltLaneSegment[] = [
  {
    id: 'block_shortcut',
    tStart: 0.47,
    tEnd: 0.63,
    lateralOffset: -9.5,
    halfWidth: 4.5,
  },
];

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export interface TrackData {
  id: string;
  name: string;
  samples: TrackSample[];
  totalLength: number;
  checkpoints: TrackGate[];
  turboGates: TrackGate[];
  boostPads: TrackGate[];
  powerUpSpawns: TrackPowerUpSpawn[];
  altLanes: AltLaneSegment[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export function buildToyboxTrack(sampleCount = 320): TrackData {
  const pts = TOYBOX_CONTROL_POINTS;
  const n = pts.length;
  const raw: Array<{ x: number; y: number; z: number; halfWidth: number }> = [];

  for (let i = 0; i < sampleCount; i++) {
    const u = (i / sampleCount) * n;
    const seg = Math.floor(u) % n;
    const localT = u - Math.floor(u);

    const p0 = pts[(seg - 1 + n) % n];
    const p1 = pts[seg];
    const p2 = pts[(seg + 1) % n];
    const p3 = pts[(seg + 2) % n];

    raw.push({
      x: catmullRom(p0.x, p1.x, p2.x, p3.x, localT),
      y: Math.max(0, catmullRom(p0.y, p1.y, p2.y, p3.y, localT)),
      z: catmullRom(p0.z, p1.z, p2.z, p3.z, localT),
      halfWidth: catmullRom(p0.halfWidth, p1.halfWidth, p2.halfWidth, p3.halfWidth, localT),
    });
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let cumulative = 0;

  const samples: TrackSample[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const prev = raw[(i - 1 + sampleCount) % sampleCount];
    const curr = raw[i];
    const next = raw[(i + 1) % sampleCount];

    if (i > 0) {
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dz = curr.z - prev.z;
      cumulative += Math.hypot(dx, dy, dz);
    }

    const vx = next.x - prev.x;
    const vy = next.y - prev.y;
    const vz = next.z - prev.z;
    const len = Math.hypot(vx, vy, vz) || 1;
    const tx = vx / len;
    const ty = vy / len;
    const tz = vz / len;

    // Horizontal normal (pointing right when facing forward along tangent)
    const hLen = Math.hypot(tx, tz) || 1;
    const htx = tx / hLen;
    const htz = tz / hLen;
    const nx = -htz;
    const nz = htx;

    // Simple signed curvature estimate using angle change
    const dx1 = curr.x - prev.x;
    const dz1 = curr.z - prev.z;
    const dx2 = next.x - curr.x;
    const dz2 = next.z - curr.z;
    const cross = dx1 * dz2 - dz1 * dx2;
    const dot = dx1 * dx2 + dz1 * dz2;
    const curvature = Math.atan2(cross, dot);

    minX = Math.min(minX, curr.x - curr.halfWidth);
    maxX = Math.max(maxX, curr.x + curr.halfWidth);
    minZ = Math.min(minZ, curr.z - curr.halfWidth);
    maxZ = Math.max(maxZ, curr.z + curr.halfWidth);

    samples.push({
      t: i / sampleCount,
      x: curr.x,
      y: curr.y,
      z: curr.z,
      tx,
      ty,
      tz,
      nx,
      nz,
      halfWidth: curr.halfWidth,
      curvature,
      distance: cumulative,
    });
  }

  // Add closing segment distance
  const last = raw[sampleCount - 1];
  const first = raw[0];
  const totalLength =
    cumulative + Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z);

  // 4 sequential checkpoints around the loop (start/finish is t=0)
  // No alternate lane bypasses a checkpoint.
  const checkpoints: TrackGate[] = [
    { id: 'cp_0', t: 0.22, offsetLateral: 0, width: 22, kind: 'checkpoint', index: 1 },
    { id: 'cp_1', t: 0.44, offsetLateral: 0, width: 22, kind: 'checkpoint', index: 2 },
    { id: 'cp_2', t: 0.68, offsetLateral: 0, width: 22, kind: 'checkpoint', index: 3 },
    { id: 'cp_3', t: 0.88, offsetLateral: 0, width: 22, kind: 'checkpoint', index: 4 },
  ];

  // Signature Turbo Gates: players steer through center to charge Turbo Meter
  const turboGates: TrackGate[] = [
    { id: 'tg_0', t: 0.11, offsetLateral: -2.2, width: 5.4, kind: 'turbo_gate', index: 0 },
    { id: 'tg_1', t: 0.29, offsetLateral: 1.5, width: 5.4, kind: 'turbo_gate', index: 1 },
    { id: 'tg_2', t: 0.43, offsetLateral: 0.0, width: 5.6, kind: 'turbo_gate', index: 2 },
    { id: 'tg_3', t: 0.57, offsetLateral: 2.2, width: 5.4, kind: 'turbo_gate', index: 3 },
    { id: 'tg_4', t: 0.76, offsetLateral: -2.0, width: 5.4, kind: 'turbo_gate', index: 4 },
    { id: 'tg_5', t: 0.91, offsetLateral: 0.0, width: 5.8, kind: 'turbo_gate', index: 5 },
  ];

  const boostPads: TrackGate[] = [
    { id: 'bp_0', t: 0.07, offsetLateral: 2.8, width: 4.0, kind: 'boost_pad', index: 0 },
    { id: 'bp_1', t: 0.34, offsetLateral: -2.0, width: 4.2, kind: 'boost_pad', index: 1 },
    { id: 'bp_2', t: 0.52, offsetLateral: 0.0, width: 4.0, kind: 'boost_pad', index: 2 },
    { id: 'bp_3', t: 0.72, offsetLateral: 2.5, width: 4.0, kind: 'boost_pad', index: 3 },
    { id: 'bp_4', t: 0.84, offsetLateral: 0.0, width: 4.4, kind: 'boost_pad', index: 4 },
  ];

  // Three rows of 3 power-up boxes placed across wide straights
  const powerUpSpawns: TrackPowerUpSpawn[] = [
    { id: 'pu_0_l', t: 0.16, offsetLateral: -4.6 },
    { id: 'pu_0_c', t: 0.16, offsetLateral: 0 },
    { id: 'pu_0_r', t: 0.16, offsetLateral: 4.6 },
    { id: 'pu_1_l', t: 0.49, offsetLateral: -4.4 },
    { id: 'pu_1_c', t: 0.49, offsetLateral: 0 },
    { id: 'pu_1_r', t: 0.49, offsetLateral: 4.4 },
    { id: 'pu_2_l', t: 0.80, offsetLateral: -4.6 },
    { id: 'pu_2_c', t: 0.80, offsetLateral: 0 },
    { id: 'pu_2_r', t: 0.80, offsetLateral: 4.6 },
  ];

  return {
    id: 'toybox_speedway',
    name: 'Toybox Speedway',
    samples,
    totalLength,
    checkpoints,
    turboGates,
    boostPads,
    powerUpSpawns,
    altLanes: TOYBOX_ALT_LANES,
    bounds: { minX, maxX, minZ, maxZ },
  };
}

export function wrapT(t: number): number {
  const r = t % 1;
  return r < 0 ? r + 1 : r;
}

export function sampleTrackAt(track: TrackData, rawT: number): TrackSample {
  const t = wrapT(rawT);
  const n = track.samples.length;
  const f = t * n;
  const i0 = Math.floor(f) % n;
  const i1 = (i0 + 1) % n;
  const alpha = f - Math.floor(f);
  const a = track.samples[i0];
  const b = track.samples[i1];

  const tx = a.tx + (b.tx - a.tx) * alpha;
  const ty = a.ty + (b.ty - a.ty) * alpha;
  const tz = a.tz + (b.tz - a.tz) * alpha;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  const ntx = tx / tLen;
  const nty = ty / tLen;
  const ntz = tz / tLen;
  const hLen = Math.hypot(ntx, ntz) || 1;

  return {
    t,
    x: a.x + (b.x - a.x) * alpha,
    y: a.y + (b.y - a.y) * alpha,
    z: a.z + (b.z - a.z) * alpha,
    tx: ntx,
    ty: nty,
    tz: ntz,
    nx: -ntz / hLen,
    nz: ntx / hLen,
    halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * alpha,
    curvature: a.curvature + (b.curvature - a.curvature) * alpha,
    distance: a.distance + (b.distance - a.distance) * alpha,
  };
}

export interface TrackProjection {
  sample: TrackSample;
  t: number;
  lateralOffset: number; // signed distance from centerline (+ right, - left)
  distanceSq: number;
  inAltLane: boolean;
  effectiveHalfWidth: number;
}

/**
 * Find the closest track sample to (x, z).
 * If hintT is provided, searches a local window first for O(1) speed,
 * falling back to full scan if far from the road.
 */
export function projectOntoTrack(
  track: TrackData,
  x: number,
  z: number,
  hintT?: number,
): TrackProjection {
  const samples = track.samples;
  const n = samples.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintT !== undefined) {
    const center = Math.floor(wrapT(hintT) * n);
    const window = 24;
    for (let k = -window; k <= window; k++) {
      const idx = (center + k + n) % n;
      const s = samples[idx];
      const dx = x - s.x;
      const dz = z - s.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
  }

  // Fallback full search if no hint or kart is very far away
  if (bestDistSq > 900 || hintT === undefined) {
    for (let i = 0; i < n; i++) {
      const s = samples[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
  }

  const s = samples[bestIdx];
  const dx = x - s.x;
  const dz = z - s.z;
  const lateralOffset = dx * s.nx + dz * s.nz;

  // Check if inside optional alternate lane (short side detour)
  let inAltLane = false;
  let effectiveHalfWidth = s.halfWidth;
  for (const lane of track.altLanes) {
    if (s.t >= lane.tStart && s.t <= lane.tEnd) {
      const laneEdge =
        lane.lateralOffset < 0
          ? lane.lateralOffset - lane.halfWidth
          : lane.lateralOffset + lane.halfWidth;
      if (
        (lane.lateralOffset < 0 && lateralOffset < -s.halfWidth + 2) ||
        (lane.lateralOffset > 0 && lateralOffset > s.halfWidth - 2)
      ) {
        inAltLane = true;
        effectiveHalfWidth = Math.max(s.halfWidth, Math.abs(laneEdge));
      }
    }
  }

  return {
    sample: s,
    t: s.t,
    lateralOffset,
    distanceSq: bestDistSq,
    inAltLane,
    effectiveHalfWidth,
  };
}

export function getTrackWorldPoint(
  track: TrackData,
  t: number,
  lateralOffset = 0,
): { x: number; y: number; z: number; heading: number; sample: TrackSample } {
  const s = sampleTrackAt(track, t);
  return {
    x: s.x + s.nx * lateralOffset,
    y: s.y,
    z: s.z + s.nz * lateralOffset,
    heading: Math.atan2(s.tx, s.tz),
    sample: s,
  };
}

export function getSignedTDelta(fromT: number, toT: number): number {
  let d = wrapT(toT) - wrapT(fromT);
  if (d > 0.5) d -= 1;
  if (d < -0.5) d += 1;
  return d;
}

export function angleDiff(from: number, to: number): number {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function formatRaceTime(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return '--:--.--';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function getOrdinal(pos: number): string {
  if (pos === 1) return '1st';
  if (pos === 2) return '2nd';
  if (pos === 3) return '3rd';
  return `${pos}th`;
}
