import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from '../game/audio';
import { createAiCustomizations } from '../game/catalog';
import { detectSoftwareWebGL } from '../game/glDetect';
import { KartRig, WorldHandles, buildKartRig, buildToyboxWorld } from '../game/models';
import {
  FIXED_DT,
  SimContext,
  computeAiInput,
  getDifficultySkill,
  resetRacerToTrack,
  resolveKartCollisions,
  stepRacerPhysics,
} from '../game/physics';
import {
  TOTAL_LAPS,
  computeIsWrongWay,
  createDrivingSchoolSteps,
  evaluateMilestones,
  sortRacePositions,
} from '../game/raceRules';
import { TrackData, buildToyboxTrack, getTrackWorldPoint } from '../game/trackMath';
import {
  GameMode,
  GameSettings,
  HudSnapshot,
  PlayerCustomization,
  RaceEvent,
  RacePhase,
  RaceResultsSnapshot,
  RacerState,
  SchoolStep,
  StoredProgress,
} from '../game/types';

export interface TouchInputState {
  left: boolean;
  right: boolean;
  accel: boolean;
  brake: boolean;
  drift: boolean;
  actionQueued: boolean;
}

export interface RaceController {
  restart: () => void;
  togglePause: () => void;
  resume: () => void;
  resetKart: () => void;
  triggerAction: () => void;
  triggerTurboSurge: () => void;
}

interface RaceViewportProps {
  activeScreen: 'title' | 'racing';
  mode: GameMode;
  raceInstanceKey: number;
  customization: PlayerCustomization;
  settings: GameSettings;
  progress: StoredProgress;
  soundEngine: SoundEngine;
  touchInputRef: React.MutableRefObject<TouchInputState>;
  controllerRef: React.MutableRefObject<RaceController | null>;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRaceFinish: (results: RaceResultsSnapshot) => void;
  onSchoolComplete: () => void;
  onPhaseChange: (phase: RacePhase) => void;
  onWebglError: (msg: string) => void;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const PARTICLE_COUNT = 120;

// Module-scope scratch math to avoid GC allocations in rAF loop
const _camPosTarget = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _curLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

export function RaceViewport({
  activeScreen,
  mode,
  raceInstanceKey,
  customization,
  settings,
  progress,
  soundEngine,
  touchInputRef,
  controllerRef,
  onHudUpdate,
  onRaceFinish,
  onSchoolComplete,
  onPhaseChange,
  onWebglError,
}: RaceViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Store latest props in refs so WebGLRenderer mounts once and never tears down on HUD updates
  const propsRef = useRef({
    activeScreen,
    mode,
    customization,
    settings,
    progress,
    soundEngine,
    onHudUpdate,
    onRaceFinish,
    onSchoolComplete,
    onPhaseChange,
    onWebglError,
  });
  propsRef.current = {
    activeScreen,
    mode,
    customization,
    settings,
    progress,
    soundEngine,
    onHudUpdate,
    onRaceFinish,
    onSchoolComplete,
    onPhaseChange,
    onWebglError,
  };

  // Signal re-init of race state when raceInstanceKey, mode, or screen changes
  const raceInitSignalRef = useRef<() => void>(() => {});
  const syncCustRef = useRef<() => void>(() => {});

  useEffect(() => {
    raceInitSignalRef.current();
  }, [activeScreen, mode, raceInstanceKey]);

  useEffect(() => {
    syncCustRef.current();
  }, [customization]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      propsRef.current.onWebglError(
        '3D graphics could not start in this browser. Please enable WebGL or try another browser.',
      );
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    const pr =
      isSoftwareGl || propsRef.current.settings.graphicsQuality === 'balanced'
        ? 1
        : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pr);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Scene, sky gradient background, horizon-matched fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x56b6f7);
    scene.fog = new THREE.Fog(0x9bd7fc, 130, 390);

    // Mandatory studio environment map for PBR reflections on chrome & glossy kart paint
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // Warm/cool 3-point outdoor daylight rig (calibrated so vibrant toy colors never wash out)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x2f8f55, 0.56);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1cc, 1.18);
    sunLight.position.set(70, 120, 45);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 340;
    sunLight.shadow.camera.left = -140;
    sunLight.shadow.camera.right = 140;
    sunLight.shadow.camera.top = 140;
    sunLight.shadow.camera.bottom = -140;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    rimLight.position.set(-80, 40, -90);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.2,
      520,
    );

    const track: TrackData = buildToyboxTrack(320);
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const world: WorldHandles = buildToyboxWorld(track, anisotropy, isSoftwareGl);
    scene.add(world.root);

    // Zero-GC pooled particle InstancedMesh
    const pGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
    particleMesh.frustumCulled = false;
    particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(particleMesh);
    const particles: Particle[] = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffd447),
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      particleMesh.setMatrixAt(i, _dummy.matrix);
      particleMesh.setColorAt(i, particles[i].color);
    }
    particleMesh.instanceMatrix.needsUpdate = true;
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
    let pCursor = 0;

    function spawnParticle(
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      hex: number,
      scale = 1,
      maxLife = 0.5,
    ) {
      const p = particles[pCursor];
      pCursor = (pCursor + 1) % PARTICLE_COUNT;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.life = maxLife;
      p.maxLife = maxLife;
      p.scale = scale;
      p.color.setHex(hex);
    }

    // Hazard meshes group
    const hazardGroup = new THREE.Group();
    scene.add(hazardGroup);
    const hazardGeo = new THREE.CylinderGeometry(2.8, 3.0, 0.24, 16);
    const hazardMat = new THREE.MeshStandardMaterial({
      color: 0xffd447,
      emissive: 0xff6b00,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.78,
      roughness: 0.3,
    });
    const hazardMeshPool: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(hazardGeo, hazardMat);
      m.visible = false;
      hazardGroup.add(m);
      hazardMeshPool.push(m);
    }

    // Kart rigs map
    const kartRigs = new Map<string, KartRig>();
    const kartGroup = new THREE.Group();
    scene.add(kartGroup);

    // Simulation state
    let simCtx: SimContext;
    let phase: RacePhase = 'countdown';
    let countdownTimer = 3.2;
    let lastCountdownInt = 4;
    let accumulator = 0;
    let hudTimer = 0;
    let bannerText: string | null = null;
    let bannerTone: HudSnapshot['bannerTone'] = 'info';
    let bannerTimer = 0;
    let schoolSteps: SchoolStep[] = createDrivingSchoolSteps();
    let schoolCompleted = false;
    let finalResults: RaceResultsSnapshot | null = null;
    let trauma = 0;
    let titleTime = 0;
    let queuedPowerUp = false;
    let queuedTurboSurge = false;
    let disposed = false;

    const keys = new Set<string>();

    function showBanner(text: string, tone: HudSnapshot['bannerTone'], duration = 1.6) {
      bannerText = text;
      bannerTone = tone;
      bannerTimer = duration;
    }

    function clearKartRigs() {
      kartRigs.forEach((rig) => {
        kartGroup.remove(rig.root);
        rig.dispose();
      });
      kartRigs.clear();
    }

    function makeRacer(
      id: string,
      name: string,
      isPlayer: boolean,
      custom: PlayerCustomization,
      slotIdx: number,
    ): RacerState {
      // Staggered starting grid with clean camera lane behind the player kart
      const gridOffsets: Array<[number, number]> = [
        [0.0, -0.022], // Player gets clear rear chase view of all 3 rivals ahead!
        [-4.8, -0.011],
        [4.8, -0.011],
        [0.0, -0.008],
      ];
      const [lat, dtBack] = gridOffsets[slotIdx] ?? [0, -0.012];
      const startT = ((1 + dtBack) % 1 + 1) % 1;
      const pt = getTrackWorldPoint(track, startT, lat);
      return {
        id,
        name,
        isPlayer,
        customization: { ...custom },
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
        boostStrength: 1.0,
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
        nearestT: startT,
        lap: 1,
        maxCheckpoint: 0,
        totalProgress: dtBack,
        lapStartTimeMs: 0,
        bestLapMs: null,
        lapTimesMs: [],
        finished: false,
        finishTimeMs: null,
        position: slotIdx + 1,
        offTrack: false,
        usedAltLane: false,
        wallHitsThisLap: 0,
        cleanLapAchieved: false,
        lowestPositionReached: slotIdx + 1,
        stuckTimer: 0,
        lastSafeT: startT,
        aiTargetOffset: lat * 0.6,
        aiLaneTimer: 0.6 + slotIdx * 0.4,
        aiPowerUpDelay: 1.2 + slotIdx * 0.3,
        aiBaseSkill: isPlayer ? 1.0 : getDifficultySkill(propsRef.current.settings.difficulty, slotIdx - 1),
      };
    }

    function initRace() {
      const { activeScreen: scr, mode: m, customization: cust, settings: set } = propsRef.current;
      clearKartRigs();
      keys.clear();
      touchInputRef.current.actionQueued = false;
      queuedPowerUp = false;
      queuedTurboSurge = false;
      bannerText = null;
      bannerTimer = 0;
      finalResults = null;
      schoolSteps = createDrivingSchoolSteps();
      schoolCompleted = false;
      trauma = 0;
      accumulator = 0;

      const racers: RacerState[] = [makeRacer('player', cust.nickname, true, cust, 0)];
      if (scr === 'racing' && m === 'quick_race') {
        const aiList = createAiCustomizations(cust.characterId);
        aiList.forEach((ai, idx) => {
          racers.push(makeRacer(`ai_${idx}`, ai.name, false, ai.customization, idx + 1));
        });
      }

      simCtx = {
        track,
        racers,
        powerUpBoxes: track.powerUpSpawns.map((s) => {
          const p = getTrackWorldPoint(track, s.t, s.offsetLateral);
          return { id: s.id, x: p.x, y: p.y + 1.65, z: p.z, respawnTimer: 0 };
        }),
        hazards: [],
        nextHazardId: 1,
        raceTimeMs: 0,
        totalLaps: m === 'driving_school' ? 1 : TOTAL_LAPS,
        mode: m,
        difficulty: set.difficulty,
        autoAccelerate: set.autoAccelerate,
        steeringAssist: set.steeringAssist,
        rng: Math.random,
        schoolTrack: {
          acceleratedDist: 0,
          turboGatesHit: 0,
          usedPowerUp: false,
          driftedTime: 0,
        },
      };

      for (const r of racers) {
        const rig = buildKartRig(r.customization, { castShadow: !isSoftwareGl });
        rig.root.position.set(r.x, r.y, r.z);
        rig.root.rotation.y = r.heading;
        kartGroup.add(rig.root);
        kartRigs.set(r.id, rig);
      }

      if (scr === 'title') {
        phase = 'playing';
        document.body.dataset.state = 'title';
        propsRef.current.soundEngine.stopEngineLoop();
      } else {
        phase = 'countdown';
        countdownTimer = 2.8;
        lastCountdownInt = 4;
        document.body.dataset.state = 'playing';
        propsRef.current.onPhaseChange('countdown');
        propsRef.current.soundEngine.startEngineLoop();
        propsRef.current.soundEngine.startMusic();

        // Place camera immediately behind player kart so frame 1 is perfectly framed
        const player = simCtx.racers[0];
        camera.position.set(
          player.x - Math.sin(player.heading) * 11.5,
          player.y + 5.8,
          player.z - Math.cos(player.heading) * 11.5,
        );
        _curLook.set(
          player.x + Math.sin(player.heading) * 5,
          player.y + 1.6,
          player.z + Math.cos(player.heading) * 5,
        );
        camera.lookAt(_curLook);
      }

      pushHudSnapshot();
    }

    function syncPlayerCustomization() {
      if (!simCtx) return;
      const p = simCtx.racers[0];
      if (!p) return;
      p.customization = { ...propsRef.current.customization };
      p.name = propsRef.current.customization.nickname;
      const old = kartRigs.get(p.id);
      if (old) {
        kartGroup.remove(old.root);
        old.dispose();
      }
      const next = buildKartRig(p.customization, { castShadow: !isSoftwareGl });
      next.root.position.set(p.x, p.y, p.z);
      next.root.rotation.y = p.heading;
      kartGroup.add(next.root);
      kartRigs.set(p.id, next);
    }

    raceInitSignalRef.current = initRace;
    syncCustRef.current = syncPlayerCustomization;

    function handleRaceEvents(events: RaceEvent[]) {
      const snd = propsRef.current.soundEngine;
      for (const ev of events) {
        if (ev.type === 'turbo_gate') {
          snd.playTurboGate();
          showBanner(ev.label ?? 'Turbo Energy!', 'boost', 1.2);
          trauma = Math.min(1, trauma + 0.18);
          const p = simCtx.racers[0];
          for (let i = 0; i < 10; i++) {
            spawnParticle(
              p.x + (Math.random() - 0.5) * 2,
              p.y + 1.5,
              p.z + (Math.random() - 0.5) * 2,
              (Math.random() - 0.5) * 8,
              Math.random() * 6 + 2,
              (Math.random() - 0.5) * 8,
              0x36d9a3,
              1.1,
              0.55,
            );
          }
        } else if (ev.type === 'turbo_surge') {
          snd.playBoost();
          showBanner('TURBO SURGE!', 'boost', 1.6);
          trauma = Math.min(1, trauma + 0.35);
        } else if (ev.type === 'boost_pad' || ev.type === 'drift_boost') {
          snd.playBoost();
          if (ev.label) showBanner(ev.label, 'boost', 1.0);
        } else if (ev.type === 'powerup_pickup') {
          snd.playPowerUpPickup();
          showBanner('Power-Up Ready! [E]', 'info', 1.2);
        } else if (ev.type === 'powerup_use') {
          snd.playBoost();
          if (ev.label) showBanner(ev.label, 'boost', 1.1);
        } else if (ev.type === 'bubble_block') {
          snd.playBubbleBlock();
          showBanner('Bubble Blocked!', 'info', 1.2);
        } else if (ev.type === 'spark_slow') {
          snd.playSlow();
          showBanner('Spark Slowdown!', 'warn', 1.2);
          trauma = Math.min(1, trauma + 0.3);
        } else if (ev.type === 'collision') {
          snd.playCollision(ev.intensity ?? 0.4);
          trauma = Math.min(1, trauma + (ev.intensity ?? 0.3) * 0.28);
        } else if (ev.type === 'lap_complete') {
          snd.playLap(false);
          showBanner(ev.label ?? 'Next Lap!', 'lap', 1.6);
        } else if (ev.type === 'final_lap') {
          snd.playLap(true);
          showBanner('FINAL LAP!', 'lap', 2.0);
        } else if (ev.type === 'race_finish') {
          finishRace();
        }
      }
    }

    function finishRace() {
      if (phase === 'finished') return;
      phase = 'finished';
      document.body.dataset.state = 'gameover';
      propsRef.current.onPhaseChange('finished');
      propsRef.current.soundEngine.stopEngineLoop();
      propsRef.current.soundEngine.playCelebrate();

      const player = simCtx.racers[0];
      const prevBestLap = propsRef.current.progress.personalBestLapMs;
      const prevBestRace = propsRef.current.progress.personalBestRaceMs;
      const totalMs = player.finishTimeMs ?? simCtx.raceTimeMs;
      const isNewBestLap =
        player.bestLapMs !== null && (prevBestLap === null || player.bestLapMs < prevBestLap);
      const isNewBestRace = prevBestRace === null || totalMs < prevBestRace;

      const earnedMilestones = evaluateMilestones({
        player,
        isNewPersonalBestLap: isNewBestLap,
        isTimeAttack: propsRef.current.mode === 'time_attack',
      });

      const standings = [...simCtx.racers]
        .sort((a, b) => a.position - b.position)
        .map((r) => ({
          id: r.id,
          name: r.name,
          isPlayer: r.isPlayer,
          position: r.position,
          totalTimeMs: r.finished ? r.finishTimeMs : null,
          bestLapMs: r.bestLapMs,
          turboGatesHit: r.turboGatesHit,
          kartPrimary: r.customization.kartPrimary,
        }));

      finalResults = {
        mode: propsRef.current.mode,
        difficulty: propsRef.current.settings.difficulty,
        playerPosition: player.position,
        totalTimeMs: totalMs,
        bestLapMs: player.bestLapMs,
        previousBestLapMs: prevBestLap,
        isNewPersonalBestLap: isNewBestLap,
        isNewPersonalBestRace: isNewBestRace,
        turboGatesHit: player.turboGatesHit,
        cleanLap: player.cleanLapAchieved,
        earnedMilestones,
        standings,
      };

      // Confetti celebration burst around player kart
      const confColors = [0xffd447, 0xff6b00, 0x36d9a3, 0x2563eb, 0x8358db, 0xf43f5e];
      for (let i = 0; i < 48; i++) {
        spawnParticle(
          player.x + (Math.random() - 0.5) * 4,
          player.y + 3,
          player.z + (Math.random() - 0.5) * 4,
          (Math.random() - 0.5) * 14,
          Math.random() * 10 + 5,
          (Math.random() - 0.5) * 14,
          confColors[i % confColors.length],
          1.2,
          1.8,
        );
      }

      if (propsRef.current.mode === 'driving_school') {
        schoolCompleted = true;
        schoolSteps = schoolSteps.map((s) => ({ ...s, done: true }));
        propsRef.current.onSchoolComplete();
      }
      propsRef.current.onRaceFinish(finalResults);
      pushHudSnapshot();
    }

    function updateSchoolSteps() {
      if (propsRef.current.mode !== 'driving_school' || schoolCompleted) return;
      const p = simCtx.racers[0];
      const st = simCtx.schoolTrack;
      const updates: boolean[] = [
        st.acceleratedDist > 22,
        st.turboGatesHit >= 1,
        st.usedPowerUp,
        st.driftedTime >= 0.4,
        p.finished,
      ];
      let newlyDone = false;
      schoolSteps = schoolSteps.map((s, idx) => {
        if (!s.done && updates[idx]) {
          newlyDone = true;
          return { ...s, done: true };
        }
        return s;
      });
      if (newlyDone) {
        propsRef.current.soundEngine.playTurboGate();
        showBanner('Nice job! Next lesson!', 'boost', 1.4);
      }
    }

    function pushHudSnapshot() {
      const player = simCtx.racers[0];
      const activeSchoolIdx = schoolSteps.findIndex((s) => !s.done);
      propsRef.current.onHudUpdate({
        phase,
        mode: propsRef.current.mode,
        countdownValue: Math.max(0, Math.ceil(countdownTimer - 0.2)),
        position: player.position,
        totalRacers: simCtx.racers.length,
        lap: player.lap,
        totalLaps: simCtx.totalLaps,
        raceTimeMs: simCtx.raceTimeMs,
        bestLapMs: player.bestLapMs,
        speedKmh: Math.round(Math.abs(player.speed) * 3.6),
        heldPowerUp: player.heldPowerUp,
        bubbleGuard: player.bubbleGuardActive,
        turboEnergy: Math.round(player.turboEnergy),
        turboSurgeReady: player.turboEnergy >= 100,
        driftCharge: player.driftCharge,
        wrongWay: computeIsWrongWay(player, track),
        offTrack: player.offTrack,
        boostActive: player.boostTimer > 0,
        slowActive: player.slowTimer > 0,
        bannerText: bannerTimer > 0 ? bannerText : null,
        bannerTone,
        schoolSteps,
        schoolStepIndex: activeSchoolIdx === -1 ? schoolSteps.length - 1 : activeSchoolIdx,
        schoolCompleted,
        results: finalResults,
        minimapRacers: simCtx.racers.map((r) => ({
          id: r.id,
          x: r.x,
          z: r.z,
          color: r.customization.kartPrimary,
          isPlayer: r.isPlayer,
        })),
        minimapHazards: simCtx.hazards.map((h) => ({ x: h.x, z: h.z })),
      });
    }

    // Wire controller methods
    controllerRef.current = {
      restart: () => {
        initRace();
      },
      togglePause: () => {
        if (propsRef.current.activeScreen !== 'racing') return;
        if (phase === 'playing' || phase === 'countdown') {
          phase = 'paused';
          document.body.dataset.state = 'paused';
          propsRef.current.soundEngine.updateEngine(0, false, false, false);
          propsRef.current.onPhaseChange('paused');
          pushHudSnapshot();
        } else if (phase === 'paused') {
          phase = 'playing';
          document.body.dataset.state = 'playing';
          propsRef.current.onPhaseChange('playing');
          pushHudSnapshot();
        }
      },
      resume: () => {
        if (phase === 'paused') {
          phase = 'playing';
          document.body.dataset.state = 'playing';
          propsRef.current.onPhaseChange('playing');
          pushHudSnapshot();
        }
      },
      resetKart: () => {
        if (propsRef.current.activeScreen !== 'racing') return;
        if (phase === 'playing') {
          resetRacerToTrack(simCtx.racers[0], track);
          showBanner('Back on track!', 'info', 1.0);
        }
      },
      triggerAction: () => {
        if (simCtx.racers[0].turboEnergy >= 100) queuedTurboSurge = true;
        else queuedPowerUp = true;
      },
      triggerTurboSurge: () => {
        queuedTurboSurge = true;
      },
    };

    // Keyboard input listeners on window
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) &&
        propsRef.current.activeScreen === 'racing'
      ) {
        e.preventDefault();
      }
      if (!e.repeat && propsRef.current.activeScreen === 'racing') {
        if (code === 'Escape' || code === 'KeyP') {
          controllerRef.current?.togglePause();
          return;
        }
        if (code === 'KeyE' || code === 'ShiftLeft' || code === 'ShiftRight') {
          if (simCtx.racers[0].heldPowerUp) queuedPowerUp = true;
          else if (simCtx.racers[0].turboEnergy >= 100) queuedTurboSurge = true;
        }
        if (code === 'KeyQ' || code === 'KeyF') {
          queuedTurboSurge = true;
        }
        if (code === 'KeyR') {
          controllerRef.current?.resetKart();
        }
      }
      keys.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const onBlur = () => {
      keys.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Initialize starting state
    initRace();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      const isTitle = propsRef.current.activeScreen === 'title';

      // Ambient world animations (clouds, flags, Turbo Gate rings, power-up boxes)
      const animSpeed = propsRef.current.settings.reducedMotion ? 0.2 : 1.0;
      const tSec = now * 0.001 * animSpeed;
      for (let i = 0; i < world.turboGateRings.length; i++) {
        world.turboGateRings[i].rotation.z = tSec * 0.9 + i * 0.8;
      }
      for (let i = 0; i < world.flags.length; i++) {
        world.flags[i].rotation.y = Math.sin(tSec * 3.4 + i * 0.6) * 0.22;
      }
      for (let i = 0; i < world.clouds.length; i++) {
        world.clouds[i].position.x += dt * 0.6 * animSpeed;
        if (world.clouds[i].position.x > 210) world.clouds[i].position.x = -120;
      }

      if (isTitle) {
        // Gentle scenic vista inside the road corridor framing the kart, Start Arch, Turbo Gate & toy blocks
        titleTime += dt * (propsRef.current.settings.reducedMotion ? 0.08 : 0.45);
        const p = simCtx.racers[0];
        const sway = Math.sin(titleTime) * 2.8;
        camera.position.set(
          p.x - 5.2 + sway,
          p.y + 4.3 + Math.sin(titleTime * 0.7) * 0.45,
          p.z + 11.2,
        );
        _curLook.set(p.x + 1.8, p.y + 2.2, p.z + 2.0);
        camera.lookAt(_curLook);
        camera.fov += (52 - camera.fov) * Math.min(1, dt * 4);
        camera.updateProjectionMatrix();

        // Keep player driver gently bobbing
        const rig = kartRigs.get(p.id);
        if (rig) {
          rig.driverGroup.position.y = 1.04 + Math.sin(tSec * 2.5) * 0.04;
        }
      } else {
        // Active racing loop
        simCtx.autoAccelerate = propsRef.current.settings.autoAccelerate;
        simCtx.steeringAssist = propsRef.current.settings.steeringAssist;

        if (bannerTimer > 0) {
          bannerTimer = Math.max(0, bannerTimer - dt);
        }

        if (phase === 'countdown') {
          countdownTimer -= dt;
          const cInt = Math.ceil(countdownTimer - 0.2);
          if (cInt !== lastCountdownInt && cInt >= 0 && cInt <= 3) {
            lastCountdownInt = cInt;
            propsRef.current.soundEngine.playCountdown(cInt === 0);
            if (cInt === 0) {
              phase = 'playing';
              showBanner('GO!', 'boost', 0.9);
              propsRef.current.onPhaseChange('playing');
            }
          }
          if (countdownTimer <= 0) {
            phase = 'playing';
            propsRef.current.onPhaseChange('playing');
          }
        }

        if (phase === 'playing' || phase === 'finished') {
          accumulator += dt;
          while (accumulator >= FIXED_DT) {
            accumulator -= FIXED_DT;
            if (phase === 'playing') {
              simCtx.raceTimeMs += FIXED_DT * 1000;
            }

            // Update power-up box respawn timers
            for (const box of simCtx.powerUpBoxes) {
              if (box.respawnTimer > 0) {
                box.respawnTimer = Math.max(0, box.respawnTimer - FIXED_DT);
              }
            }

            // Update hazards
            for (let i = simCtx.hazards.length - 1; i >= 0; i--) {
              simCtx.hazards[i].remaining -= FIXED_DT;
              if (simCtx.hazards[i].remaining <= 0) {
                simCtx.hazards.splice(i, 1);
              }
            }

            // Step each racer
            const touch = touchInputRef.current;
            for (const r of simCtx.racers) {
              let inp;
              if (r.isPlayer && phase === 'playing') {
                const throttle =
                  keys.has('KeyW') || keys.has('ArrowUp') || touch.accel ? 1 : 0;
                const brake =
                  keys.has('KeyS') || keys.has('ArrowDown') || touch.brake ? 1 : 0;
                const left = keys.has('KeyA') || keys.has('ArrowLeft') || touch.left;
                const right = keys.has('KeyD') || keys.has('ArrowRight') || touch.right;
                const steer = (right ? 1 : 0) - (left ? 1 : 0);
                const drift = keys.has('Space') || touch.drift;
                const usePU = queuedPowerUp || touch.actionQueued;
                const useTS = queuedTurboSurge;
                queuedPowerUp = false;
                queuedTurboSurge = false;
                touch.actionQueued = false;

                inp = { throttle, brake, steer, drift, usePowerUp: usePU, useTurboSurge: useTS };
              } else {
                // AI drivers run normally (and player auto-cruises gently on victory lap)
                inp = computeAiInput(r, simCtx, FIXED_DT);
              }
              const evs = stepRacerPhysics(r, inp, simCtx, FIXED_DT);
              if (r.isPlayer) handleRaceEvents(evs);
            }

            const colEvs = resolveKartCollisions(simCtx.racers);
            if (colEvs.length) handleRaceEvents(colEvs);
            sortRacePositions(simCtx.racers);
            if (phase === 'playing') updateSchoolSteps();
          }
        }

        // Sync 3D kart visuals & exhaust particles
        const player = simCtx.racers[0];
        for (const r of simCtx.racers) {
          const rig = kartRigs.get(r.id);
          if (!rig) continue;
          rig.root.position.set(r.x, r.y, r.z);
          const visualDriftYaw = r.drifting ? -r.driftDir * 0.24 : 0;
          rig.root.rotation.y = r.heading + visualDriftYaw;

          // Subtle pitch/roll body bounce
          rig.bodyGroup.rotation.z =
            THREE.MathUtils.damp(rig.bodyGroup.rotation.z, r.steerAngle * -0.14, 10, dt);
          const bounceY = r.spinBounceTimer > 0 ? Math.sin(r.spinBounceTimer * 30) * 0.28 : 0;
          rig.bodyGroup.position.y = bounceY;

          // Steering front wheels & spinning tires
          for (const pv of rig.frontWheelPivots) {
            pv.rotation.y = -r.steerAngle;
          }
          for (const w of rig.wheels) {
            w.rotation.x += r.speed * dt * 1.4;
          }

          rig.bubbleMesh.visible = r.bubbleGuardActive;
          const boosting = r.boostTimer > 0;
          for (const flame of rig.boostFlames) {
            flame.visible = boosting;
            if (boosting) {
              flame.scale.set(1, 0.85 + Math.sin(tSec * 28) * 0.3, 1);
            }
          }

          // Spawn subtle exhaust/drift sparks
          if ((boosting || (r.drifting && r.driftCharge > 0.3)) && Math.random() < 0.45) {
            const pHex = boosting
              ? 0xffd447
              : r.driftCharge >= 1.05
                ? 0xff6b00
                : 0x38bdf8;
            spawnParticle(
              r.x - Math.sin(r.heading) * 1.9 + (Math.random() - 0.5) * 0.8,
              r.y + 0.65,
              r.z - Math.cos(r.heading) * 1.9 + (Math.random() - 0.5) * 0.8,
              (Math.random() - 0.5) * 2,
              1.6 + Math.random() * 2,
              (Math.random() - 0.5) * 2,
              pHex,
              boosting ? 0.95 : 0.65,
              0.36,
            );
          }
        }

        // Update engine sound smoothly
        propsRef.current.soundEngine.updateEngine(
          Math.abs(player.speed) / 29.5,
          player.drifting,
          player.boostTimer > 0,
          phase === 'playing',
        );

        // Smooth third-person chase camera with FOV kick & decaying shake
        const isBoost = player.boostTimer > 0;
        const backDist = isBoost ? 10.6 : 11.4;
        const heightOff = 5.4;
        _camPosTarget.set(
          player.x - Math.sin(player.heading) * backDist,
          player.y + heightOff,
          player.z - Math.cos(player.heading) * backDist,
        );
        _camLookTarget.set(
          player.x + Math.sin(player.heading) * 6.5,
          player.y + 1.55,
          player.z + Math.cos(player.heading) * 6.5,
        );

        const dampAlpha = 1 - Math.exp(-8.5 * dt);
        camera.position.lerp(_camPosTarget, dampAlpha);
        _curLook.lerp(_camLookTarget, 1 - Math.exp(-12 * dt));

        // Camera shake (trauma * trauma) suppressed under reduced motion
        trauma = Math.max(0, trauma - dt * 1.8);
        if (!propsRef.current.settings.reducedMotion && trauma > 0.01) {
          const shake = trauma * trauma * 0.42;
          camera.position.x += (Math.random() - 0.5) * shake;
          camera.position.y += (Math.random() - 0.5) * shake;
        }
        camera.lookAt(_curLook);

        const targetFov = isBoost && !propsRef.current.settings.reducedMotion ? 70 : 62;
        if (Math.abs(camera.fov - targetFov) > 0.05) {
          camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
          camera.updateProjectionMatrix();
        }
      }

      // Sync power-up boxes visibility & spin
      for (const box of simCtx.powerUpBoxes) {
        const m = world.powerUpMeshes.get(box.id);
        if (!m) continue;
        m.visible = box.respawnTimer <= 0;
        if (m.visible) {
          m.rotation.y = tSec * 1.8;
          m.rotation.x = Math.sin(tSec * 2.2) * 0.2;
          m.position.y = box.y + Math.sin(tSec * 3.0 + box.x) * 0.28;
        }
      }

      // Sync Spark Trail hazard meshes
      for (let i = 0; i < hazardMeshPool.length; i++) {
        const mesh = hazardMeshPool[i];
        const h = simCtx.hazards[i];
        if (h) {
          mesh.visible = true;
          mesh.position.set(h.x, h.y + 0.14, h.z);
          mesh.rotation.y = tSec * 2.8;
          const sc = 0.92 + Math.sin(tSec * 8 + i) * 0.08;
          mesh.scale.set(sc, 1, sc);
        } else {
          mesh.visible = false;
        }
      }

      // Advance particles in-place
      let anyParticle = false;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = particles[i];
        if (!p.active) continue;
        anyParticle = true;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          _dummy.position.set(0, -50, 0);
          _dummy.scale.setScalar(0.001);
        } else {
          p.vy -= 12 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          const ratio = p.life / p.maxLife;
          _dummy.position.set(p.x, p.y, p.z);
          _dummy.rotation.set(p.life * 5, p.life * 3, 0);
          _dummy.scale.setScalar(p.scale * ratio);
          _tmpColor.copy(p.color);
          particleMesh.setColorAt(i, _tmpColor);
        }
        _dummy.updateMatrix();
        particleMesh.setMatrixAt(i, _dummy.matrix);
      }
      if (anyParticle) {
        particleMesh.instanceMatrix.needsUpdate = true;
        if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
      }

      // Throttle React HUD updates (~10Hz) so React never fights 60Hz loop
      if (!isTitle) {
        hudTimer += dt;
        if (hudTimer >= 0.1) {
          hudTimer = 0;
          pushHudSnapshot();
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      propsRef.current.soundEngine.stopEngineLoop();
      clearKartRigs();
      world.dispose();
      pGeo.dispose();
      pMat.dispose();
      hazardGeo.dispose();
      hazardMat.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="race-canvas-mount"
      className="fixed inset-0 h-full w-full overflow-hidden"
    />
  );
}
