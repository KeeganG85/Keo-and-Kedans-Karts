import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
  Zap,
  Home,
  Wrench,
  Trophy,
} from 'lucide-react';
import { MILESTONE_META, POWER_UP_META } from '../game/catalog';
import { formatRaceTime, getOrdinal } from '../game/trackMath';
import { GameSettings, HudSnapshot } from '../game/types';
import { MiniMap } from './MiniMap';
import { TouchInputState } from './RaceViewport';
import { PowerUpIcon } from './TitleEmblem';

interface RaceHudProps {
  hud: HudSnapshot;
  settings: GameSettings;
  showTouchControls: boolean;
  touchInputRef: React.MutableRefObject<TouchInputState>;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onResetKart: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onGoGarage: () => void;
  onGoHome: () => void;
  onTriggerAction: () => void;
  onTriggerTurboSurge: () => void;
}

export function RaceHud({
  hud,
  settings,
  showTouchControls,
  touchInputRef,
  onPause,
  onResume,
  onRestart,
  onResetKart,
  onToggleMute,
  onOpenSettings,
  onGoGarage,
  onGoHome,
  onTriggerAction,
  onTriggerTurboSurge,
}: RaceHudProps) {
  const isPlaying = hud.phase === 'playing' || hud.phase === 'countdown';
  const powerMeta = hud.heldPowerUp ? POWER_UP_META[hud.heldPowerUp] : null;

  const bindTouch = (key: 'left' | 'right' | 'accel' | 'brake' | 'drift') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      touchInputRef.current[key] = true;
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      touchInputRef.current[key] = false;
    },
    onPointerCancel: () => {
      touchInputRef.current[key] = false;
    },
    onPointerLeave: () => {
      touchInputRef.current[key] = false;
    },
  });

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4 ${
        settings.highContrastHud ? 'high-contrast-hud' : ''
      }`}
    >
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Position, Lap & Timer */}
        <div className="hc-surface flex items-center gap-3 rounded-2xl border-2 border-[#FFD447]/65 bg-[#14213D]/90 px-3.5 py-2 shadow-lg sm:gap-4 sm:px-4">
          {hud.mode === 'quick_race' && (
            <div className="flex flex-col leading-none">
              <span className="text-[10px] font-bold tracking-wider text-[#FFD447] uppercase">
                Pos
              </span>
              <span
                className="font-display text-2xl font-bold text-[#F8FAFC] sm:text-3xl"
                data-testid="hud-position"
              >
                {getOrdinal(hud.position)}
                <span className="text-sm font-semibold text-slate-300">/{hud.totalRacers}</span>
              </span>
            </div>
          )}

          <div className="flex flex-col leading-none">
            <span className="text-[10px] font-bold tracking-wider text-[#36D9A3] uppercase">
              Lap
            </span>
            <span
              className="font-display text-2xl font-bold text-[#F8FAFC] sm:text-3xl"
              data-testid="hud-lap"
            >
              {hud.lap}
              <span className="text-sm font-semibold text-slate-300">/{hud.totalLaps}</span>
            </span>
          </div>

          <div className="hidden h-8 w-px bg-white/15 sm:block" />

          <div className="flex flex-col leading-none">
            <span className="text-[10px] font-bold tracking-wider text-sky-300 uppercase">
              Time
            </span>
            <span
              className="font-mono-num text-lg font-bold text-[#F8FAFC] sm:text-xl"
              data-testid="hud-timer"
            >
              {formatRaceTime(hud.raceTimeMs)}
            </span>
          </div>
        </div>

        {/* Top-Center: Power-Up Slot & Driving School Step Card */}
        <div className="flex flex-col items-center gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerAction();
              }}
              disabled={!hud.heldPowerUp && !hud.turboSurgeReady}
              className={`hc-surface toy-shadow-sm flex h-14 min-w-[136px] items-center gap-2.5 rounded-2xl border-2 px-3 transition-transform sm:h-16 ${
                hud.heldPowerUp
                  ? 'border-[#FFD447] bg-[#14213D]/95 hover:scale-105'
                  : 'border-white/25 bg-[#14213D]/80 opacity-85'
              }`}
              aria-label={
                powerMeta ? `Use ${powerMeta.name} power-up` : 'Power-up slot empty'
              }
              tabIndex={-1}
            >
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-white/20"
                style={{ backgroundColor: powerMeta ? powerMeta.bg : '#0F172A' }}
              >
                {hud.heldPowerUp ? (
                  <PowerUpIcon type={hud.heldPowerUp} size={26} />
                ) : (
                  <span className="font-display text-lg font-bold text-slate-400">?</span>
                )}
              </div>
              <div className="flex flex-col text-left leading-tight">
                <span className="text-[10px] font-bold tracking-wider text-[#FFD447] uppercase">
                  {hud.heldPowerUp ? 'Press E' : 'Power-Up'}
                </span>
                <span className="font-display text-sm font-bold text-[#F8FAFC]">
                  {powerMeta ? powerMeta.name : 'Empty'}
                </span>
              </div>
            </button>

            {hud.bubbleGuard && (
              <div className="flex items-center gap-1.5 rounded-xl border-2 border-sky-400 bg-[#0C2D48] px-2.5 py-1.5 text-xs font-bold text-sky-100">
                <PowerUpIcon type="bubble_guard" size={18} />
                <span>Shield On</span>
              </div>
            )}
          </div>

          {/* Driving School compact lesson guide */}
          {hud.mode === 'driving_school' && hud.phase !== 'finished' && (
            <div className="hc-surface max-w-md rounded-2xl border-2 border-[#36D9A3] bg-[#14213D]/95 px-4 py-2 text-center shadow-lg">
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#36D9A3]">
                <span>
                  Lesson {hud.schoolStepIndex + 1} of {hud.schoolSteps.length}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#FFD447]">
                  {hud.schoolSteps[hud.schoolStepIndex]?.keyHint}
                </span>
              </div>
              <div className="font-display text-base font-bold text-white">
                {hud.schoolSteps[hud.schoolStepIndex]?.title}
              </div>
              <p className="text-xs text-slate-200">
                {hud.schoolSteps[hud.schoolStepIndex]?.instruction}
              </p>
            </div>
          )}
        </div>

        {/* Top-Right: Compact utility square buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onResetKart();
            }}
            className="hc-surface toy-shadow-sm flex h-11 w-11 items-center justify-center rounded-xl border-2 border-white/25 bg-[#14213D]/90 text-[#F8FAFC] hover:bg-[#1E293B]"
            aria-label="Reset kart to track"
            title="Reset Kart (R)"
          >
            <RotateCcw className="h-5 w-5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="hc-surface toy-shadow-sm flex h-11 w-11 items-center justify-center rounded-xl border-2 border-white/25 bg-[#14213D]/90 text-[#F8FAFC] hover:bg-[#1E293B]"
            aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
            title="Mute (M)"
          >
            {settings.muted ? <VolumeX className="h-5 w-5 text-rose-400" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="hc-surface toy-shadow-sm flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#FFD447]/70 bg-[#14213D]/90 text-[#FFD447] hover:bg-[#1E293B]"
            aria-label="Pause race"
            title="Pause (Esc)"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Center Action Banners (Countdown / Wrong Way / Boost Callout) */}
      <div className="flex flex-col items-center justify-center gap-2">
        {hud.phase === 'countdown' && hud.countdownValue > 0 && (
          <div className="font-display text-stroke-navy text-8xl font-bold text-[#FFD447] sm:text-9xl">
            {hud.countdownValue}
          </div>
        )}
        {hud.wrongWay && isPlaying && (
          <div className="rounded-2xl border-3 border-[#FFD447] bg-[#F43F5E] px-5 py-2 font-display text-2xl font-bold text-white shadow-lg">
            Wrong Way! Turn Around
          </div>
        )}
        {hud.bannerText && isPlaying && !hud.wrongWay && (
          <div
            className={`font-display text-stroke-navy rounded-2xl px-4 py-1 text-3xl font-bold sm:text-4xl ${
              hud.bannerTone === 'boost'
                ? 'text-[#36D9A3]'
                : hud.bannerTone === 'lap'
                  ? 'text-[#FFD447]'
                  : hud.bannerTone === 'warn'
                    ? 'text-[#FF6B00]'
                    : 'text-[#F8FAFC]'
            }`}
          >
            {hud.bannerText}
          </div>
        )}
      </div>

      {/* Bottom Perimeter Row: Minimap (left) + Speed & Turbo Meter (right) */}
      <div className="flex items-end justify-between gap-2">
        <div className="hidden sm:block">
          <MiniMap racers={hud.minimapRacers} hazards={hud.minimapHazards} />
        </div>

        {/* Mobile/Tablet Touch Controls */}
        {showTouchControls && isPlaying && (
          <div className="pointer-events-auto flex w-full items-end justify-between gap-2 sm:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                {...bindTouch('left')}
                className="flex h-14 w-14 touch-none items-center justify-center rounded-2xl border-2 border-white/40 bg-[#14213D]/90 text-white active:bg-[#2563EB]"
                aria-label="Steer left"
              >
                <ArrowLeft className="h-7 w-7" />
              </button>
              <button
                type="button"
                {...bindTouch('right')}
                className="flex h-14 w-14 touch-none items-center justify-center rounded-2xl border-2 border-white/40 bg-[#14213D]/90 text-white active:bg-[#2563EB]"
                aria-label="Steer right"
              >
                <ArrowRight className="h-7 w-7" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                {...bindTouch('drift')}
                className="flex h-12 touch-none items-center justify-center rounded-xl border-2 border-sky-400 bg-[#14213D]/90 px-3 font-display text-sm font-bold text-sky-300 active:bg-sky-600 active:text-white"
                aria-label="Drift"
              >
                Drift
              </button>
              <button
                type="button"
                {...bindTouch('brake')}
                className="flex h-12 touch-none items-center justify-center rounded-xl border-2 border-rose-400 bg-[#14213D]/90 px-3 font-display text-sm font-bold text-rose-200 active:bg-rose-600 active:text-white"
                aria-label="Brake"
              >
                Brake
              </button>
              <button
                type="button"
                {...bindTouch('accel')}
                className="flex h-14 w-16 touch-none items-center justify-center rounded-2xl border-2 border-[#FFD447] bg-[#36D9A3] font-display text-base font-bold text-[#14213D] active:bg-[#FFD447]"
                aria-label="Accelerate"
              >
                Go
              </button>
            </div>
          </div>
        )}

        {/* Speedometer & Signature Turbo Meter */}
        <div className="hc-surface hidden flex-col gap-2 rounded-2xl border-2 border-[#FFD447]/65 bg-[#14213D]/90 px-4 py-2.5 shadow-lg sm:flex">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
              Speed
            </span>
            <span className="font-mono-num text-3xl font-bold text-[#F8FAFC]" data-testid="hud-speed">
              {hud.speedKmh}
              <span className="ml-1 text-xs font-semibold text-[#FFD447]">km/h</span>
            </span>
          </div>

          {/* Turbo Gate Meter */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase">
              <span className="flex items-center gap-1 text-[#36D9A3]">
                <Zap className="h-3.5 w-3.5" />
                Turbo Meter
              </span>
              <span className="font-mono-num text-[#FFD447]">{hud.turboEnergy}%</span>
            </div>
            <div className="h-3 w-44 overflow-hidden rounded-full border border-white/25 bg-[#0F172A]">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${hud.turboEnergy}%`,
                  backgroundColor: hud.turboSurgeReady ? '#FFD447' : '#36D9A3',
                }}
              />
            </div>
            {hud.turboSurgeReady && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTriggerTurboSurge();
                }}
                className="pointer-events-auto toy-press mt-0.5 rounded-lg bg-[#FFD447] px-2.5 py-1 font-display text-xs font-bold text-[#14213D] hover:bg-[#FF6B00] hover:text-white"
              >
                Turbo Surge Ready! [Q]
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#0B1324]/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Race paused"
        >
          <div className="toy-shadow w-full max-w-sm rounded-3xl border-4 border-[#FFD447] bg-[#14213D] p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-[#FFD447]">Race Paused</h2>
            <p className="mt-1 text-sm text-slate-300">
              Take a quick breather! Your kart is waiting.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="toy-shadow-sm toy-press flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#36D9A3] font-display text-lg font-bold text-[#14213D] hover:brightness-105"
              >
                <Play className="h-5 w-5" />
                Resume Race
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="toy-shadow-sm toy-press flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#2563EB] font-display text-lg font-bold text-white hover:brightness-110"
              >
                <RotateCcw className="h-5 w-5" />
                Restart Race
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="toy-shadow-sm toy-press flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#1E293B] font-display text-base font-bold text-white hover:bg-[#334155]"
              >
                <Settings className="h-4 w-4" />
                Settings
              </button>
              <button
                type="button"
                onClick={onGoHome}
                className="flex h-11 items-center justify-center gap-2 rounded-2xl border-2 border-white/20 font-display text-base font-bold text-slate-200 hover:bg-white/10"
              >
                <Home className="h-4 w-4" />
                Back to Home
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Celebratory Race Results Modal */}
      {hud.phase === 'finished' && hud.results && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#0B1324]/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Race results"
        >
          <div className="toy-shadow w-full max-w-xl rounded-3xl border-4 border-[#FFD447] bg-[#14213D] p-5 sm:p-7">
            <div className="flex flex-col items-center text-center">
              <div className="mb-1 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFD447] text-[#14213D] shadow-md">
                <Trophy className="h-8 w-8" />
              </div>
              <h2 className="font-display text-3xl font-bold text-[#FFD447] sm:text-4xl">
                {hud.mode === 'driving_school'
                  ? 'Driving School Complete!'
                  : hud.results.playerPosition === 1
                    ? 'Awesome Finish! 1st Place!'
                    : `Finished ${getOrdinal(hud.results.playerPosition)}!`}
              </h2>
              <p className="mt-1 text-sm font-semibold text-slate-200">
                Toybox Speedway · {hud.results.turboGatesHit} Turbo Gates Hit
              </p>
            </div>

            {/* Key stats strip */}
            <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl border-2 border-white/15 bg-[#0F172A] p-3">
                <div className="text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                  Total Time
                </div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-white sm:text-lg">
                  {formatRaceTime(hud.results.totalTimeMs)}
                </div>
              </div>
              <div className="rounded-2xl border-2 border-white/15 bg-[#0F172A] p-3">
                <div className="text-[10px] font-bold tracking-wider text-[#36D9A3] uppercase">
                  Best Lap
                </div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-white sm:text-lg">
                  {formatRaceTime(hud.results.bestLapMs)}
                </div>
              </div>
              <div className="rounded-2xl border-2 border-white/15 bg-[#0F172A] p-3">
                <div className="text-[10px] font-bold tracking-wider text-[#FFD447] uppercase">
                  Record
                </div>
                <div className="font-display mt-0.5 text-base font-bold text-[#FFD447] sm:text-lg">
                  {hud.results.isNewPersonalBestLap ? 'New Best!' : 'Great Run!'}
                </div>
              </div>
            </div>

            {/* Standings */}
            {hud.results.standings.length > 1 && (
              <div className="mt-4 overflow-hidden rounded-2xl border-2 border-white/15 bg-[#0F172A]">
                {hud.results.standings.map((row) => (
                  <div
                    key={row.id}
                    className={`flex items-center justify-between px-4 py-2 text-sm ${
                      row.isPlayer ? 'bg-[#2563EB]/35 font-bold text-white' : 'text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-display w-8 text-[#FFD447]">
                        {getOrdinal(row.position)}
                      </span>
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/60"
                        style={{ backgroundColor: row.kartPrimary }}
                      />
                      <span>{row.name}</span>
                    </div>
                    <span className="font-mono-num text-xs sm:text-sm">
                      {row.totalTimeMs ? formatRaceTime(row.totalTimeMs) : 'Racing...'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Earned Milestones */}
            {hud.results.earnedMilestones.length > 0 && (
              <div className="mt-4">
                <div className="mb-2 text-xs font-bold tracking-wider text-slate-300 uppercase">
                  Milestones Earned
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {hud.results.earnedMilestones.map((m) => {
                    const meta = MILESTONE_META[m];
                    return (
                      <div
                        key={m}
                        className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#1E293B] px-3 py-2 text-left"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: meta.color }} />
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold text-white">{meta.title}</div>
                          <div className="truncate text-[11px] text-slate-300">{meta.desc}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Action buttons */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={onRestart}
                className="toy-shadow-sm toy-press flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#FF6B00] px-5 font-display text-lg font-bold text-white hover:brightness-110"
              >
                <RotateCcw className="h-5 w-5" />
                Race Again
              </button>
              <button
                type="button"
                onClick={onGoGarage}
                className="toy-shadow-sm toy-press flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#8358DB] px-5 font-display text-base font-bold text-white hover:brightness-110"
              >
                <Wrench className="h-4 w-4" />
                Turbo Garage
              </button>
              <button
                type="button"
                onClick={onGoHome}
                className="flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-white/25 px-4 font-display text-base font-bold text-white hover:bg-white/10"
              >
                <Home className="h-4 w-4" />
                Home
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
