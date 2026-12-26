import { useState } from 'react';
import { ArrowLeft, Check, Play, RotateCw, Sparkles } from 'lucide-react';
import {
  ACCESSORIES,
  CHARACTER_PRESETS,
  DECALS,
  EXHAUST_STYLES,
  EXPRESSIONS,
  HAIR_COLORS,
  HAIRSTYLES,
  HELMETS,
  KART_STYLES,
  PAINT_SWATCHES,
  POSES,
  SKIN_TONES,
  SPOILERS,
  SUITS,
  WHEEL_STYLES,
} from '../game/catalog';
import { validateNickname } from '../game/raceRules';
import { PlayerCustomization } from '../game/types';
import { GarageViewport } from './GarageViewport';

interface TurboGarageProps {
  customization: PlayerCustomization;
  reducedMotion: boolean;
  onSave: (next: PlayerCustomization) => void;
  onBack: () => void;
  onRaceNow: (next: PlayerCustomization) => void;
  onClickSound: () => void;
}

export function TurboGarage({
  customization,
  reducedMotion,
  onSave,
  onBack,
  onRaceNow,
  onClickSound,
}: TurboGarageProps) {
  const [draft, setDraft] = useState<PlayerCustomization>({ ...customization });
  const [tab, setTab] = useState<'racer' | 'kart'>('racer');
  const [celebrateSignal, setCelebrateSignal] = useState(0);
  const [savedNotice, setSavedNotice] = useState(false);

  const nickCheck = validateNickname(draft.nickname);

  const update = <K extends keyof PlayerCustomization>(key: K, value: PlayerCustomization[K]) => {
    onClickSound();
    setDraft((prev) => ({ ...prev, [key]: value }));
    setSavedNotice(false);
  };

  const applyPreset = (id: PlayerCustomization['characterId']) => {
    const preset = CHARACTER_PRESETS.find((c) => c.id === id);
    if (!preset) return;
    onClickSound();
    setDraft((prev) => ({ ...prev, ...preset.defaults }));
    setSavedNotice(false);
  };

  const handleConfirm = () => {
    if (!nickCheck.valid) return;
    const clean = { ...draft, nickname: nickCheck.sanitized };
    setDraft(clean);
    onSave(clean);
    setCelebrateSignal((s) => s + 1);
    setSavedNotice(true);
  };

  const handleRace = () => {
    if (!nickCheck.valid) return;
    const clean = { ...draft, nickname: nickCheck.sanitized };
    onSave(clean);
    onRaceNow(clean);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-[#14213D] lg:flex-row">
      {/* Left / Top: Interactive 3D Rotating Showcase */}
      <div className="relative flex min-h-[38vh] flex-1 flex-col overflow-hidden lg:min-h-0">
        <div className="absolute inset-0">
          <GarageViewport
            customization={draft}
            reducedMotion={reducedMotion}
            celebrateSignal={celebrateSignal}
          />
        </div>

        {/* Minimal top bar over garage viewport */}
        <div className="pointer-events-none relative z-10 flex items-center justify-between p-4">
          <button
            type="button"
            onClick={onBack}
            className="pointer-events-auto toy-shadow-sm flex h-11 items-center gap-2 rounded-2xl border-2 border-white/25 bg-[#14213D]/95 px-4 font-display text-base font-bold text-white hover:bg-[#1E293B]"
          >
            <ArrowLeft className="h-5 w-5" />
            Home
          </button>

          <div className="rounded-2xl border-2 border-[#FFD447]/70 bg-[#14213D]/95 px-4 py-1.5 text-center">
            <h1 className="font-display text-xl font-bold text-[#FFD447] sm:text-2xl">
              Turbo Garage
            </h1>
          </div>
        </div>

        {/* Bottom drag hint & live racer nameplate */}
        <div className="pointer-events-none relative z-10 mt-auto flex items-end justify-between p-4">
          <div className="rounded-2xl border-2 border-white/20 bg-[#14213D]/90 px-4 py-2">
            <div className="font-display text-xl font-bold text-white">{draft.nickname || 'Racer'}</div>
            <div className="text-xs font-semibold text-[#36D9A3]">
              {KART_STYLES.find((k) => k.id === draft.kartStyle)?.name} · Balanced Specs
            </div>
          </div>

          <div className="hidden items-center gap-1.5 rounded-xl bg-[#14213D]/85 px-3 py-1.5 text-xs font-bold text-slate-200 sm:flex">
            <RotateCw className="h-3.5 w-3.5 text-[#FFD447]" />
            Drag to rotate
          </div>
        </div>
      </div>

      {/* Right / Bottom: Customization Panel */}
      <div className="flex w-full flex-col border-t-4 border-[#FFD447] bg-[#0F1A33] lg:w-[440px] lg:border-t-0 lg:border-l-4">
        {/* Racer vs Kart tabs */}
        <div className="flex gap-2 border-b border-white/15 p-3">
          <button
            type="button"
            onClick={() => {
              onClickSound();
              setTab('racer');
            }}
            className={`flex-1 rounded-xl py-2.5 font-display text-base font-bold transition-colors ${
              tab === 'racer'
                ? 'bg-[#FFD447] text-[#14213D]'
                : 'bg-[#1E293B] text-slate-200 hover:bg-[#334155]'
            }`}
          >
            Racer
          </button>
          <button
            type="button"
            onClick={() => {
              onClickSound();
              setTab('kart');
            }}
            className={`flex-1 rounded-xl py-2.5 font-display text-base font-bold transition-colors ${
              tab === 'kart'
                ? 'bg-[#36D9A3] text-[#14213D]'
                : 'bg-[#1E293B] text-slate-200 hover:bg-[#334155]'
            }`}
          >
            Kart
          </button>
        </div>

        {/* Scrollable options area */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {tab === 'racer' ? (
            <>
              {/* Nickname input */}
              <div>
                <label
                  htmlFor="racer-nickname"
                  className="mb-1.5 block text-xs font-bold tracking-wider text-slate-300 uppercase"
                >
                  Nickname
                </label>
                <input
                  id="racer-nickname"
                  type="text"
                  maxLength={16}
                  value={draft.nickname}
                  onChange={(e) => update('nickname', e.target.value)}
                  className={`w-full rounded-xl border-2 bg-[#14213D] px-3.5 py-2.5 font-display text-lg font-bold text-white outline-none ${
                    nickCheck.valid ? 'border-white/25 focus:border-[#FFD447]' : 'border-rose-400'
                  }`}
                  placeholder="RocketKid"
                />
                {!nickCheck.valid && (
                  <p className="mt-1 text-xs font-bold text-rose-300">{nickCheck.error}</p>
                )}
              </div>

              {/* Starter Characters */}
              <div>
                <div className="mb-1.5 text-xs font-bold tracking-wider text-slate-300 uppercase">
                  Starter Racer
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {CHARACTER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className={`rounded-xl border-2 px-3 py-2 text-left transition-colors ${
                        draft.characterId === preset.id
                          ? 'border-[#FFD447] bg-[#1E293B]'
                          : 'border-white/15 bg-[#14213D] hover:bg-[#1E293B]'
                      }`}
                    >
                      <div className="font-display text-base font-bold text-white">
                        {preset.name}
                      </div>
                      <div className="text-[11px] text-slate-300">{preset.personality}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Skin Tone */}
              <SwatchRow
                label="Skin Tone"
                options={SKIN_TONES}
                value={draft.skinTone}
                onSelect={(hex) => update('skinTone', hex)}
              />

              {/* Hairstyle */}
              <ChipRow
                label="Hairstyle"
                options={HAIRSTYLES}
                value={draft.hairstyle}
                onSelect={(id) => update('hairstyle', id)}
              />

              {/* Hair Color */}
              <SwatchRow
                label="Hair Color"
                options={HAIR_COLORS}
                value={draft.hairColor}
                onSelect={(hex) => update('hairColor', hex)}
              />

              {/* Expression */}
              <ChipRow
                label="Expression"
                options={EXPRESSIONS}
                value={draft.expression}
                onSelect={(id) => update('expression', id)}
              />

              {/* Helmet */}
              <ChipRow
                label="Helmet"
                options={HELMETS}
                value={draft.helmet}
                onSelect={(id) => update('helmet', id)}
              />

              {/* Suit Pattern & Color */}
              <ChipRow
                label="Racing Suit"
                options={SUITS}
                value={draft.suit}
                onSelect={(id) => update('suit', id)}
              />
              <SwatchRow
                label="Suit Color"
                options={PAINT_SWATCHES}
                value={draft.suitColor}
                onSelect={(hex) => update('suitColor', hex)}
              />

              {/* Shoe Color */}
              <SwatchRow
                label="Shoe Color"
                options={PAINT_SWATCHES}
                value={draft.shoeColor}
                onSelect={(hex) => update('shoeColor', hex)}
              />

              {/* Accessories */}
              <ChipRow
                label="Accessory"
                options={ACCESSORIES}
                value={draft.accessory}
                onSelect={(id) => update('accessory', id)}
              />

              {/* Pose */}
              <ChipRow
                label="Pose"
                options={POSES}
                value={draft.pose}
                onSelect={(id) => update('pose', id)}
              />
            </>
          ) : (
            <>
              {/* Kart Style */}
              <div>
                <div className="mb-1.5 text-xs font-bold tracking-wider text-slate-300 uppercase">
                  Kart Style
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {KART_STYLES.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => update('kartStyle', k.id)}
                      className={`rounded-xl border-2 px-3 py-2.5 text-left transition-colors ${
                        draft.kartStyle === k.id
                          ? 'border-[#36D9A3] bg-[#1E293B]'
                          : 'border-white/15 bg-[#14213D] hover:bg-[#1E293B]'
                      }`}
                    >
                      <div className="font-display text-sm font-bold text-white">{k.name}</div>
                      <div className="text-[11px] text-slate-300">{k.description}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Colors */}
              <SwatchRow
                label="Body Color"
                options={PAINT_SWATCHES}
                value={draft.kartPrimary}
                onSelect={(hex) => update('kartPrimary', hex)}
              />
              <SwatchRow
                label="Trim Color"
                options={PAINT_SWATCHES}
                value={draft.kartSecondary}
                onSelect={(hex) => update('kartSecondary', hex)}
              />

              {/* Wheels */}
              <ChipRow
                label="Wheels"
                options={WHEEL_STYLES}
                value={draft.wheelStyle}
                onSelect={(id) => update('wheelStyle', id)}
              />

              {/* Decals */}
              <ChipRow
                label="Hood Decal"
                options={DECALS}
                value={draft.decal}
                onSelect={(id) => update('decal', id)}
              />

              {/* Spoiler */}
              <ChipRow
                label="Spoiler"
                options={SPOILERS}
                value={draft.spoiler}
                onSelect={(id) => update('spoiler', id)}
              />

              {/* Exhaust Effect */}
              <div>
                <div className="mb-1.5 text-xs font-bold tracking-wider text-slate-300 uppercase">
                  Exhaust Trail
                </div>
                <div className="flex flex-wrap gap-2">
                  {EXHAUST_STYLES.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => update('exhaust', ex.id)}
                      className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-xs font-bold ${
                        draft.exhaust === ex.id
                          ? 'border-[#FFD447] bg-[#1E293B] text-white'
                          : 'border-white/15 bg-[#14213D] text-slate-300 hover:bg-[#1E293B]'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: ex.color }}
                      />
                      {ex.name}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Bottom Sticky Actions */}
        <div className="flex flex-col gap-2 border-t border-white/15 bg-[#14213D] p-3">
          {savedNotice && (
            <div className="flex items-center justify-center gap-1.5 rounded-xl bg-[#36D9A3]/20 py-1.5 text-xs font-bold text-[#36D9A3]">
              <Sparkles className="h-3.5 w-3.5" />
              Saved! Your racer is ready!
            </div>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleConfirm}
              disabled={!nickCheck.valid}
              className="toy-shadow-sm toy-press flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#2563EB] font-display text-base font-bold text-white disabled:opacity-50"
            >
              <Check className="h-5 w-5" />
              Save Look
            </button>
            <button
              type="button"
              onClick={handleRace}
              disabled={!nickCheck.valid}
              className="toy-shadow-sm toy-press flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#FF6B00] font-display text-base font-bold text-white disabled:opacity-50"
            >
              <Play className="h-5 w-5" />
              Race Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SwatchRow({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: ReadonlyArray<{ id: string; name: string; hex: string }>;
  value: string;
  onSelect: (hex: string) => void;
}) {
  return (
    <div>
      <div className="mb-1.5 text-xs font-bold tracking-wider text-slate-300 uppercase">
        {label}
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.hex)}
            title={opt.name}
            aria-label={`${label}: ${opt.name}`}
            className={`h-9 w-9 rounded-xl border-3 transition-transform ${
              value.toLowerCase() === opt.hex.toLowerCase()
                ? 'scale-110 border-[#FFD447]'
                : 'border-white/30 hover:scale-105'
            }`}
            style={{ backgroundColor: opt.hex }}
          />
        ))}
      </div>
    </div>
  );
}

function ChipRow<T extends string>({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: ReadonlyArray<{ id: T; name: string }>;
  value: T;
  onSelect: (id: T) => void;
}) {
  return (
    <div>
      <div className="mb-1.5 text-xs font-bold tracking-wider text-slate-300 uppercase">
        {label}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            className={`rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition-colors ${
              value === opt.id
                ? 'border-[#FFD447] bg-[#2563EB] text-white'
                : 'border-white/15 bg-[#14213D] text-slate-200 hover:bg-[#1E293B]'
            }`}
          >
            {opt.name}
          </button>
        ))}
      </div>
    </div>
  );
}
