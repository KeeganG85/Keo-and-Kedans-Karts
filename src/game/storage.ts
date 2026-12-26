import { DEFAULT_CUSTOMIZATION, DEFAULT_PROGRESS, DEFAULT_SETTINGS } from './catalog';
import { MilestoneId, PlayerCustomization, StoredProgress } from './types';

const STORAGE_KEY = 'kedan_keos_karts_v1';

export function loadProgress(): StoredProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PROGRESS);
    const parsed = JSON.parse(raw) as Partial<StoredProgress>;
    return {
      customization: {
        ...DEFAULT_CUSTOMIZATION,
        ...(parsed.customization ?? {}),
      },
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
      personalBestLapMs:
        typeof parsed.personalBestLapMs === 'number' && Number.isFinite(parsed.personalBestLapMs)
          ? parsed.personalBestLapMs
          : null,
      personalBestRaceMs:
        typeof parsed.personalBestRaceMs === 'number' && Number.isFinite(parsed.personalBestRaceMs)
          ? parsed.personalBestRaceMs
          : null,
      racesCompleted: typeof parsed.racesCompleted === 'number' ? parsed.racesCompleted : 0,
      drivingSchoolComplete: Boolean(parsed.drivingSchoolComplete),
      totalTurboGatesHit:
        typeof parsed.totalTurboGatesHit === 'number' ? parsed.totalTurboGatesHit : 0,
      unlockedMilestones: Array.isArray(parsed.unlockedMilestones)
        ? (parsed.unlockedMilestones as MilestoneId[])
        : [],
    };
  } catch {
    return structuredClone(DEFAULT_PROGRESS);
  }
}

export function saveProgress(progress: StoredProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota or private mode storage errors safely
  }
}

export function updateStoredCustomization(
  current: StoredProgress,
  customization: PlayerCustomization,
): StoredProgress {
  const next = { ...current, customization: { ...customization } };
  saveProgress(next);
  return next;
}
