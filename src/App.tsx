import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Flag,
  GraduationCap,
  Settings as SettingsIcon,
  Timer,
  Wrench,
} from 'lucide-react';
import { RaceHud } from './components/RaceHud';
import { RaceController, RaceViewport, TouchInputState } from './components/RaceViewport';
import { SettingsDialog } from './components/SettingsDialog';
import { TitleEmblem } from './components/TitleEmblem';
import { TurboGarage } from './components/TurboGarage';
import { SoundEngine } from './game/audio';
import { isWebGLAvailable } from './game/glDetect';
import { loadProgress, saveProgress } from './game/storage';
import { formatRaceTime } from './game/trackMath';
import {
  AppScreen,
  GameMode,
  GameSettings,
  HudSnapshot,
  PlayerCustomization,
  RacePhase,
  RaceResultsSnapshot,
  StoredProgress,
} from './game/types';

export default function App() {
  const initialProgress = useMemo(() => loadProgress(), []);
  const [progress, setProgress] = useState<StoredProgress>(initialProgress);

  const shouldAutostart = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    } catch {
      return false;
    }
  }, []);

  const [screen, setScreen] = useState<AppScreen>(shouldAutostart ? 'racing' : 'title');
  const [mode, setMode] = useState<GameMode>('quick_race');
  const [raceInstanceKey, setRaceInstanceKey] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(() =>
    isWebGLAvailable()
      ? null
      : '3D graphics are not available in this browser. Please enable WebGL or use a modern browser.',
  );

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'countdown',
    mode: 'quick_race',
    countdownValue: 3,
    position: 1,
    totalRacers: 4,
    lap: 1,
    totalLaps: 3,
    raceTimeMs: 0,
    bestLapMs: null,
    speedKmh: 0,
    heldPowerUp: null,
    bubbleGuard: false,
    turboEnergy: 0,
    turboSurgeReady: false,
    driftCharge: 0,
    wrongWay: false,
    offTrack: false,
    boostActive: false,
    slowActive: false,
    bannerText: null,
    bannerTone: 'info',
    schoolSteps: [],
    schoolStepIndex: 0,
    schoolCompleted: false,
    results: null,
    minimapRacers: [],
    minimapHazards: [],
  });

  const touchInputRef = useRef<TouchInputState>({
    left: false,
    right: false,
    accel: false,
    brake: false,
    drift: false,
    actionQueued: false,
  });
  const controllerRef = useRef<RaceController | null>(null);

  const soundEngine = useMemo(() => new SoundEngine(initialProgress.settings), []);

  useEffect(() => {
    return () => {
      soundEngine.dispose();
    };
  }, [soundEngine]);

  useEffect(() => {
    soundEngine.updateSettings(progress.settings);
  }, [progress.settings, soundEngine]);

  // Sync document.body.dataset.state cleanly
  useEffect(() => {
    if (screen === 'title') {
      document.body.dataset.state = 'title';
    } else if (screen === 'garage') {
      document.body.dataset.state = 'garage';
    }
  }, [screen]);

  const startRace = useCallback(
    (nextMode: GameMode) => {
      soundEngine.unlock();
      soundEngine.playClick();
      (document.activeElement as HTMLElement | null)?.blur?.();
      setMode(nextMode);
      setRaceInstanceKey((k) => k + 1);
      setScreen('racing');
      setSettingsOpen(false);
    },
    [soundEngine],
  );

  // Title screen Enter/Space start handshake + global M mute toggle
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyM' && !e.repeat) {
        setProgress((prev) => {
          const next = {
            ...prev,
            settings: { ...prev.settings, muted: !prev.settings.muted },
          };
          saveProgress(next);
          return next;
        });
        return;
      }
      if (screen === 'title' && !settingsOpen && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        startRace('quick_race');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, settingsOpen, startRace]);

  const handleSaveCustomization = useCallback(
    (nextCust: PlayerCustomization) => {
      soundEngine.playCelebrate();
      setProgress((prev) => {
        const next: StoredProgress = { ...prev, customization: { ...nextCust } };
        saveProgress(next);
        return next;
      });
    },
    [soundEngine],
  );

  const handleUpdateSettings = useCallback((nextSettings: GameSettings) => {
    setProgress((prev) => {
      const next: StoredProgress = { ...prev, settings: { ...nextSettings } };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleRaceFinish = useCallback((results: RaceResultsSnapshot) => {
    setProgress((prev) => {
      const bestLap =
        results.bestLapMs !== null &&
        (prev.personalBestLapMs === null || results.bestLapMs < prev.personalBestLapMs)
          ? results.bestLapMs
          : prev.personalBestLapMs;
      const bestRace =
        prev.personalBestRaceMs === null || results.totalTimeMs < prev.personalBestRaceMs
          ? results.totalTimeMs
          : prev.personalBestRaceMs;
      const mergedMilestones = Array.from(
        new Set([...prev.unlockedMilestones, ...results.earnedMilestones]),
      );
      const next: StoredProgress = {
        ...prev,
        personalBestLapMs: bestLap,
        personalBestRaceMs: bestRace,
        racesCompleted: prev.racesCompleted + 1,
        totalTurboGatesHit: prev.totalTurboGatesHit + results.turboGatesHit,
        unlockedMilestones: mergedMilestones,
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleSchoolComplete = useCallback(() => {
    setProgress((prev) => {
      const next: StoredProgress = { ...prev, drivingSchoolComplete: true };
      saveProgress(next);
      return next;
    });
  }, []);

  const handlePhaseChange = useCallback((phase: RacePhase) => {
    if (phase === 'paused') document.body.dataset.state = 'paused';
    else if (phase === 'finished') document.body.dataset.state = 'gameover';
    else document.body.dataset.state = 'playing';
  }, []);

  const showTouchControls = useMemo(() => {
    if (progress.settings.touchControls === 'on') return true;
    if (progress.settings.touchControls === 'off') return false;
    return typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, [progress.settings.touchControls]);

  const rootClasses = `${progress.settings.reducedMotion ? 'reduced-motion' : ''} relative h-full w-full overflow-hidden bg-[#14213D]`;

  if (webglError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#14213D] p-6 text-center">
        <TitleEmblem className="mb-6 w-72 max-w-full" />
        <div className="toy-shadow max-w-md rounded-3xl border-4 border-[#FFD447] bg-[#0F172A] p-6">
          <h1 className="font-display text-2xl font-bold text-[#FFD447]">3D Graphics Needed</h1>
          <p className="mt-2 text-sm text-slate-200">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={rootClasses}>
      {/* Live 3D World Canvas (stays mounted across title & racing for instant transitions) */}
      {screen !== 'garage' && (
        <RaceViewport
          activeScreen={screen === 'title' ? 'title' : 'racing'}
          mode={mode}
          raceInstanceKey={raceInstanceKey}
          customization={progress.customization}
          settings={progress.settings}
          progress={progress}
          soundEngine={soundEngine}
          touchInputRef={touchInputRef}
          controllerRef={controllerRef}
          onHudUpdate={setHud}
          onRaceFinish={handleRaceFinish}
          onSchoolComplete={handleSchoolComplete}
          onPhaseChange={handlePhaseChange}
          onWebglError={setWebglError}
        />
      )}

      {/* Title Screen Overlay — Left asymmetric third over calm sky negative space */}
      {screen === 'title' && (
        <main className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-8 lg:p-10">
          <div className="flex w-full max-w-[420px] flex-col items-start gap-4">
            <TitleEmblem className="w-[310px] drop-shadow-xl sm:w-[390px]" />

            <p className="font-display text-stroke-navy text-lg font-semibold text-[#F8FAFC] sm:text-xl">
              Build your racer. Buckle up. Rule the track.
            </p>

            {/* Primary navigation buttons (all real, working MVP actions) */}
            <nav
              aria-label="Main game menu"
              className="pointer-events-auto mt-1 flex w-full max-w-[320px] flex-col gap-2.5"
            >
              <button
                type="button"
                data-start="true"
                onClick={() => startRace('quick_race')}
                className="toy-shadow toy-press flex h-14 items-center justify-center gap-2.5 rounded-2xl border-3 border-[#FFD447] bg-[#FF6B00] px-6 font-display text-2xl font-bold text-white hover:brightness-110"
              >
                <Flag className="h-6 w-6" />
                Quick Race
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => startRace('time_attack')}
                  className="toy-shadow-sm toy-press flex h-12 items-center justify-center gap-1.5 rounded-2xl border-2 border-white/30 bg-[#2563EB] px-3 font-display text-base font-bold text-white hover:brightness-110"
                >
                  <Timer className="h-4 w-4" />
                  Time Attack
                </button>
                <button
                  type="button"
                  onClick={() => startRace('driving_school')}
                  className="toy-shadow-sm toy-press flex h-12 items-center justify-center gap-1.5 rounded-2xl border-2 border-white/30 bg-[#36D9A3] px-3 font-display text-base font-bold text-[#14213D] hover:brightness-105"
                >
                  <GraduationCap className="h-4 w-4" />
                  School
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    setScreen('garage');
                  }}
                  className="toy-shadow-sm toy-press flex h-12 items-center justify-center gap-1.5 rounded-2xl border-2 border-white/30 bg-[#8358DB] px-3 font-display text-base font-bold text-white hover:brightness-110"
                >
                  <Wrench className="h-4 w-4" />
                  Turbo Garage
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    setSettingsOpen(true);
                  }}
                  className="toy-shadow-sm toy-press flex h-12 items-center justify-center gap-1.5 rounded-2xl border-2 border-white/30 bg-[#14213D]/95 px-3 font-display text-base font-bold text-[#F8FAFC] hover:bg-[#1E293B]"
                >
                  <SettingsIcon className="h-4 w-4" />
                  Settings
                </button>
              </div>
            </nav>

            {/* Quiet unboxed racer metadata & personal best */}
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#F8FAFC] text-stroke-navy">
              <span>{progress.customization.nickname}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{progress.settings.difficulty}</span>
              {progress.personalBestLapMs !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">
                    Best Lap {formatRaceTime(progress.personalBestLapMs)}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Flat borderless bottom safe-margin control hint */}
          <div className="text-center text-xs font-bold tracking-wide text-[#F8FAFC] text-stroke-navy sm:text-sm">
            W/↑ Accelerate · A/D Steer · Space Drift · E Power-Up · Q Turbo Surge · Esc Pause
          </div>
        </main>
      )}

      {/* Active Racing HUD */}
      {screen === 'racing' && (
        <RaceHud
          hud={hud}
          settings={progress.settings}
          showTouchControls={showTouchControls}
          touchInputRef={touchInputRef}
          onPause={() => controllerRef.current?.togglePause()}
          onResume={() => controllerRef.current?.resume()}
          onRestart={() => controllerRef.current?.restart()}
          onResetKart={() => controllerRef.current?.resetKart()}
          onToggleMute={() =>
            handleUpdateSettings({ ...progress.settings, muted: !progress.settings.muted })
          }
          onOpenSettings={() => setSettingsOpen(true)}
          onGoGarage={() => {
            soundEngine.playClick();
            setScreen('garage');
          }}
          onGoHome={() => {
            soundEngine.playClick();
            soundEngine.stopEngineLoop();
            setScreen('title');
          }}
          onTriggerAction={() => controllerRef.current?.triggerAction()}
          onTriggerTurboSurge={() => controllerRef.current?.triggerTurboSurge()}
        />
      )}

      {/* Interactive 3D Turbo Garage */}
      {screen === 'garage' && (
        <TurboGarage
          customization={progress.customization}
          reducedMotion={progress.settings.reducedMotion}
          onSave={handleSaveCustomization}
          onBack={() => {
            soundEngine.playClick();
            setScreen('title');
          }}
          onRaceNow={(nextCust) => {
            handleSaveCustomization(nextCust);
            startRace('quick_race');
          }}
          onClickSound={() => soundEngine.playClick()}
        />
      )}

      {/* Accessible Settings Modal */}
      {settingsOpen && (
        <SettingsDialog
          settings={progress.settings}
          onChange={handleUpdateSettings}
          onClose={() => {
            soundEngine.playClick();
            setSettingsOpen(false);
          }}
        />
      )}
    </div>
  );
}
