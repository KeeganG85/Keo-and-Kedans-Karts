import { X, Volume2, VolumeX } from 'lucide-react';
import { Difficulty, GameSettings, GraphicsQuality, TouchControlsMode } from '../game/types';

interface SettingsDialogProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsDialog({ settings, onChange, onClose }: SettingsDialogProps) {
  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const difficulties: Array<{ id: Difficulty; label: string; desc: string }> = [
    { id: 'rookie', label: 'Rookie', desc: 'Forgiving & friendly' },
    { id: 'racer', label: 'Racer', desc: 'Balanced fun' },
    { id: 'champion', label: 'Champion', desc: 'Fast & challenging' },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0B1324]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
    >
      <div className="toy-shadow max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border-4 border-[#FFD447] bg-[#14213D] p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-white/15 pb-3">
          <h2 className="font-display text-2xl font-bold text-[#FFD447] sm:text-3xl">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-white/20 bg-[#1E293B] text-white hover:bg-[#334155]"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* Difficulty */}
          <div>
            <div className="mb-2 text-xs font-bold tracking-wider text-slate-300 uppercase">
              Race Difficulty
            </div>
            <div className="grid grid-cols-3 gap-2">
              {difficulties.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => update('difficulty', d.id)}
                  className={`rounded-xl border-2 px-2 py-2.5 text-center ${
                    settings.difficulty === d.id
                      ? 'border-[#FFD447] bg-[#2563EB] text-white'
                      : 'border-white/15 bg-[#0F172A] text-slate-200 hover:bg-[#1E293B]'
                  }`}
                >
                  <div className="font-display text-sm font-bold">{d.label}</div>
                  <div className="text-[10px] opacity-85">{d.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Audio */}
          <div className="space-y-3 rounded-2xl border border-white/15 bg-[#0F172A] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-slate-300 uppercase">
                Sound & Music
              </span>
              <button
                type="button"
                onClick={() => update('muted', !settings.muted)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
                  settings.muted ? 'bg-rose-500 text-white' : 'bg-[#36D9A3] text-[#14213D]'
                }`}
              >
                {settings.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {settings.muted ? 'Muted' : 'Sound On'}
              </button>
            </div>

            <label className="block">
              <div className="mb-1 flex justify-between text-xs font-bold text-slate-200">
                <span>Sound Effects</span>
                <span className="font-mono-num">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => update('sfxVolume', Number(e.target.value))}
                className="w-full accent-[#FFD447]"
              />
            </label>

            <label className="block">
              <div className="mb-1 flex justify-between text-xs font-bold text-slate-200">
                <span>Background Music</span>
                <span className="font-mono-num">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => update('musicVolume', Number(e.target.value))}
                className="w-full accent-[#36D9A3]"
              />
            </label>
          </div>

          {/* Driving & Accessibility */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold tracking-wider text-slate-300 uppercase">
              Driving & Accessibility
            </div>
            <ToggleRow
              label="Auto-Accelerate"
              desc="Kart drives forward automatically so you only steer"
              checked={settings.autoAccelerate}
              onChange={(v) => update('autoAccelerate', v)}
            />
            <ToggleRow
              label="Steering Assist"
              desc="Gently helps keep your kart centered on corners"
              checked={settings.steeringAssist}
              onChange={(v) => update('steeringAssist', v)}
            />
            <ToggleRow
              label="High-Contrast HUD"
              desc="Stronger borders and darker backing behind race text"
              checked={settings.highContrastHud}
              onChange={(v) => update('highContrastHud', v)}
            />
            <ToggleRow
              label="Reduced Motion"
              desc="Calmer camera movement and fewer flashes"
              checked={settings.reducedMotion}
              onChange={(v) => update('reducedMotion', v)}
            />
          </div>

          {/* Touch Controls & Graphics */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 text-xs font-bold tracking-wider text-slate-300 uppercase">
                Touch Controls
              </div>
              <div className="flex gap-1">
                {(['auto', 'on', 'off'] as TouchControlsMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => update('touchControls', m)}
                    className={`flex-1 rounded-lg border-2 py-1.5 text-xs font-bold capitalize ${
                      settings.touchControls === m
                        ? 'border-[#FFD447] bg-[#2563EB] text-white'
                        : 'border-white/15 bg-[#0F172A] text-slate-300'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold tracking-wider text-slate-300 uppercase">
                Graphics Quality
              </div>
              <div className="flex gap-1">
                {(['auto', 'balanced', 'high'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => update('graphicsQuality', q)}
                    className={`flex-1 rounded-lg border-2 py-1.5 text-xs font-bold capitalize ${
                      settings.graphicsQuality === q
                        ? 'border-[#36D9A3] bg-[#2563EB] text-white'
                        : 'border-white/15 bg-[#0F172A] text-slate-300'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="toy-shadow-sm toy-press h-11 rounded-2xl bg-[#36D9A3] px-6 font-display text-base font-bold text-[#14213D]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  desc,
  checked,
  onChange,
}: {
  label: string;
  desc: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#0F172A] px-3.5 py-2.5 text-left hover:bg-[#1E293B]"
    >
      <div>
        <div className="text-sm font-bold text-white">{label}</div>
        <div className="text-[11px] text-slate-300">{desc}</div>
      </div>
      <div
        className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${
          checked ? 'bg-[#36D9A3] justify-end' : 'bg-slate-600 justify-start'
        }`}
      >
        <div className="h-5 w-5 rounded-full bg-white shadow" />
      </div>
    </button>
  );
}
