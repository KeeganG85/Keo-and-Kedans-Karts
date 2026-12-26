import {
  AccessoryId,
  CharacterId,
  DecalId,
  ExhaustId,
  ExpressionId,
  GameSettings,
  HairstyleId,
  HelmetId,
  KartStyleId,
  MilestoneId,
  PlayerCustomization,
  PoseId,
  PowerUpType,
  SpoilerId,
  StoredProgress,
  SuitId,
  WheelStyleId,
} from './types';

export const PALETTE = {
  electricBlue: '#2563EB',
  turboOrange: '#FF6B00',
  sunshineYellow: '#FFD447',
  mintGreen: '#36D9A3',
  cosmicPurple: '#8358DB',
  deepNavy: '#14213D',
  softWhite: '#F8FAFC',
  coralRed: '#F43F5E',
  skyCyan: '#38BDF8',
} as const;

export const PAINT_SWATCHES = [
  { id: 'blue', name: 'Electric Blue', hex: '#2563EB' },
  { id: 'orange', name: 'Turbo Orange', hex: '#FF6B00' },
  { id: 'yellow', name: 'Sunshine Yellow', hex: '#FFD447' },
  { id: 'mint', name: 'Mint Green', hex: '#36D9A3' },
  { id: 'purple', name: 'Cosmic Purple', hex: '#8358DB' },
  { id: 'coral', name: 'Berry Coral', hex: '#F43F5E' },
  { id: 'sky', name: 'Sky Cyan', hex: '#38BDF8' },
  { id: 'white', name: 'Cloud White', hex: '#F8FAFC' },
  { id: 'navy', name: 'Deep Navy', hex: '#14213D' },
  { id: 'lime', name: 'Zesty Lime', hex: '#84CC16' },
] as const;

export const SKIN_TONES = [
  { id: 's1', name: 'Warm Ivory', hex: '#FAD6BE' },
  { id: 's2', name: 'Golden Sand', hex: '#E8B892' },
  { id: 's3', name: 'Honey Bronze', hex: '#C68658' },
  { id: 's4', name: 'Rich Caramel', hex: '#9D6038' },
  { id: 's5', name: 'Deep Cocoa', hex: '#683D24' },
  { id: 's6', name: 'Bot Silver', hex: '#CBD5E1' },
] as const;

export const HAIR_COLORS = [
  { id: 'h1', name: 'Espresso', hex: '#2A1B14' },
  { id: 'h2', name: 'Chestnut', hex: '#6B3E26' },
  { id: 'h3', name: 'Gold', hex: '#EAB308' },
  { id: 'h4', name: 'Turbo Orange', hex: '#FF6B00' },
  { id: 'h5', name: 'Cosmic Purple', hex: '#8358DB' },
  { id: 'h6', name: 'Mint Spark', hex: '#36D9A3' },
  { id: 'h7', name: 'Electric Blue', hex: '#2563EB' },
] as const;

export interface CharacterPreset {
  id: CharacterId;
  name: string;
  personality: string;
  accent: string;
  defaults: Partial<PlayerCustomization>;
}

export const CHARACTER_PRESETS: CharacterPreset[] = [
  {
    id: 'rocket',
    name: 'Rocket',
    personality: 'Energetic street racer',
    accent: PALETTE.turboOrange,
    defaults: {
      characterId: 'rocket',
      skinTone: '#E8B892',
      hairstyle: 'spiky',
      hairColor: '#2A1B14',
      expression: 'excited',
      helmet: 'sport',
      suit: 'stripe',
      suitColor: '#FF6B00',
      shoeColor: '#2563EB',
      accessory: 'goggles',
      pose: 'ready',
    },
  },
  {
    id: 'nova',
    name: 'Nova',
    personality: 'Fearless space explorer',
    accent: PALETTE.cosmicPurple,
    defaults: {
      characterId: 'nova',
      skinTone: '#9D6038',
      hairstyle: 'puffs',
      hairColor: '#2A1B14',
      expression: 'determined',
      helmet: 'astro',
      suit: 'stars',
      suitColor: '#8358DB',
      shoeColor: '#FFD447',
      accessory: 'backpack',
      pose: 'wave',
    },
  },
  {
    id: 'bolt',
    name: 'Bolt',
    personality: 'Playful robot engineer',
    accent: PALETTE.mintGreen,
    defaults: {
      characterId: 'bolt',
      skinTone: '#CBD5E1',
      hairstyle: 'antenna',
      hairColor: '#36D9A3',
      expression: 'happy',
      helmet: 'visor',
      suit: 'bolt',
      suitColor: '#36D9A3',
      shoeColor: '#14213D',
      accessory: 'wings',
      pose: 'cheer',
    },
  },
  {
    id: 'dash',
    name: 'Dash',
    personality: 'Adventurous off-road racer',
    accent: PALETTE.electricBlue,
    defaults: {
      characterId: 'dash',
      skinTone: '#683D24',
      hairstyle: 'curly',
      hairColor: '#2A1B14',
      expression: 'chill',
      helmet: 'cap',
      suit: 'checker',
      suitColor: '#2563EB',
      shoeColor: '#FF6B00',
      accessory: 'cape',
      pose: 'flex',
    },
  },
];

export interface KartStylePreset {
  id: KartStyleId;
  name: string;
  description: string;
}

export const KART_STYLES: KartStylePreset[] = [
  { id: 'turbo_buggy', name: 'Turbo Buggy', description: 'Bouncy wide-stance toy racer' },
  { id: 'cosmic_cruiser', name: 'Cosmic Cruiser', description: 'Sleek rounded space pod' },
  { id: 'street_sprinter', name: 'Street Sprinter', description: 'Low sporty track kart' },
  { id: 'jungle_hopper', name: 'Jungle Hopper', description: 'Chunky adventure crawler' },
];

export const HAIRSTYLES: Array<{ id: HairstyleId; name: string }> = [
  { id: 'spiky', name: 'Spiky' },
  { id: 'swoop', name: 'Swoop' },
  { id: 'puffs', name: 'Puffs' },
  { id: 'bob', name: 'Classic Bob' },
  { id: 'curly', name: 'Curly Top' },
  { id: 'antenna', name: 'Bot Antenna' },
];

export const EXPRESSIONS: Array<{ id: ExpressionId; name: string }> = [
  { id: 'happy', name: 'Happy' },
  { id: 'excited', name: 'Excited' },
  { id: 'determined', name: 'Focused' },
  { id: 'chill', name: 'Chill' },
];

export const HELMETS: Array<{ id: HelmetId; name: string }> = [
  { id: 'sport', name: 'Sport' },
  { id: 'astro', name: 'Astro' },
  { id: 'visor', name: 'Visor' },
  { id: 'cap', name: 'Cap' },
  { id: 'none', name: 'No Helmet' },
];

export const SUITS: Array<{ id: SuitId; name: string }> = [
  { id: 'stripe', name: 'Speed Stripe' },
  { id: 'checker', name: 'Checker' },
  { id: 'stars', name: 'Star Suit' },
  { id: 'bolt', name: 'Bolt Core' },
];

export const ACCESSORIES: Array<{ id: AccessoryId; name: string }> = [
  { id: 'none', name: 'None' },
  { id: 'goggles', name: 'Goggles' },
  { id: 'cape', name: 'Hero Cape' },
  { id: 'backpack', name: 'Jet Pack' },
  { id: 'wings', name: 'Toy Wings' },
];

export const POSES: Array<{ id: PoseId; name: string }> = [
  { id: 'ready', name: 'Ready' },
  { id: 'wave', name: 'Wave' },
  { id: 'cheer', name: 'Cheer' },
  { id: 'flex', name: 'Champion' },
];

export const WHEEL_STYLES: Array<{ id: WheelStyleId; name: string }> = [
  { id: 'classic', name: 'Classic' },
  { id: 'chunky', name: 'Chunky' },
  { id: 'turbo_rim', name: 'Turbo Rim' },
  { id: 'star_hub', name: 'Star Hub' },
];

export const DECALS: Array<{ id: DecalId; name: string }> = [
  { id: 'none', name: 'Clean' },
  { id: 'stripes', name: 'Twin Stripes' },
  { id: 'lightning', name: 'Lightning' },
  { id: 'stars', name: 'Stars' },
  { id: 'number_01', name: 'Number 01' },
  { id: 'checker', name: 'Checkers' },
];

export const SPOILERS: Array<{ id: SpoilerId; name: string }> = [
  { id: 'wing', name: 'Pro Wing' },
  { id: 'twin', name: 'Twin Fins' },
  { id: 'loop', name: 'Toy Loop' },
  { id: 'none', name: 'Sleek' },
];

export const EXHAUST_STYLES: Array<{ id: ExhaustId; name: string; color: string }> = [
  { id: 'bubbles', name: 'Bubbles', color: '#38BDF8' },
  { id: 'sparks', name: 'Gold Sparks', color: '#FFD447' },
  { id: 'rainbow', name: 'Rainbow', color: '#FF6B00' },
  { id: 'stars', name: 'Mint Stars', color: '#36D9A3' },
];

export const POWER_UP_META: Record<
  PowerUpType,
  { name: string; shortDesc: string; color: string; bg: string }
> = {
  turbo_pop: {
    name: 'Turbo Pop',
    shortDesc: 'Speed burst',
    color: '#FF6B00',
    bg: '#431407',
  },
  bubble_guard: {
    name: 'Bubble Guard',
    shortDesc: 'Blocks 1 hazard',
    color: '#38BDF8',
    bg: '#0C2D48',
  },
  spark_trail: {
    name: 'Spark Trail',
    shortDesc: 'Slow zone behind',
    color: '#FFD447',
    bg: '#3B2500',
  },
};

export const MILESTONE_META: Record<MilestoneId, { title: string; desc: string; color: string }> = {
  first_race: {
    title: 'First Race',
    desc: 'Finished your first Toybox race!',
    color: PALETTE.mintGreen,
  },
  clean_lap: {
    title: 'Clean Lap',
    desc: 'Completed a lap with zero wall bumps!',
    color: PALETTE.skyCyan,
  },
  turbo_master: {
    title: 'Turbo Master',
    desc: 'Threaded 3+ Turbo Gates in one race!',
    color: PALETTE.turboOrange,
  },
  personal_best: {
    title: 'Personal Best',
    desc: 'Set a brand-new best lap time!',
    color: PALETTE.sunshineYellow,
  },
  track_explorer: {
    title: 'Track Explorer',
    desc: 'Discovered the shortcut lane!',
    color: PALETTE.cosmicPurple,
  },
  comeback_racer: {
    title: 'Comeback Racer',
    desc: 'Finished ahead of where you dropped!',
    color: PALETTE.electricBlue,
  },
};

export const DEFAULT_CUSTOMIZATION: PlayerCustomization = {
  nickname: 'RocketKid',
  characterId: 'rocket',
  skinTone: '#E8B892',
  hairstyle: 'spiky',
  hairColor: '#2A1B14',
  expression: 'excited',
  helmet: 'sport',
  suit: 'stripe',
  suitColor: '#FF6B00',
  shoeColor: '#2563EB',
  accessory: 'goggles',
  pose: 'ready',
  kartStyle: 'turbo_buggy',
  kartPrimary: '#2563EB',
  kartSecondary: '#FFD447',
  wheelStyle: 'turbo_rim',
  decal: 'stripes',
  spoiler: 'wing',
  exhaust: 'sparks',
};

export const DEFAULT_SETTINGS: GameSettings = {
  difficulty: 'racer',
  sfxVolume: 0.75,
  musicVolume: 0.35,
  muted: false,
  autoAccelerate: false,
  steeringAssist: false,
  highContrastHud: false,
  reducedMotion: false,
  touchControls: 'auto',
  graphicsQuality: 'auto',
};

export const DEFAULT_PROGRESS: StoredProgress = {
  customization: DEFAULT_CUSTOMIZATION,
  settings: DEFAULT_SETTINGS,
  personalBestLapMs: null,
  personalBestRaceMs: null,
  racesCompleted: 0,
  drivingSchoolComplete: false,
  totalTurboGatesHit: 0,
  unlockedMilestones: [],
};

export function createAiCustomizations(excludeCharId: CharacterId): Array<{
  name: string;
  customization: PlayerCustomization;
}> {
  const pool: Array<{
    charId: CharacterId;
    name: string;
    customization: PlayerCustomization;
  }> = [
    {
      charId: 'rocket',
      name: 'Rocket',
      customization: {
        ...DEFAULT_CUSTOMIZATION,
        nickname: 'Rocket',
        characterId: 'rocket',
        skinTone: '#E8B892',
        hairstyle: 'spiky',
        hairColor: '#2A1B14',
        helmet: 'sport',
        suitColor: '#FF6B00',
        kartStyle: 'street_sprinter',
        kartPrimary: '#FF6B00',
        kartSecondary: '#FFD447',
        decal: 'lightning',
        spoiler: 'wing',
      },
    },
    {
      charId: 'nova',
      name: 'Nova',
      customization: {
        ...DEFAULT_CUSTOMIZATION,
        nickname: 'Nova',
        characterId: 'nova',
        skinTone: '#9D6038',
        hairstyle: 'puffs',
        hairColor: '#2A1B14',
        helmet: 'astro',
        suit: 'stars',
        suitColor: '#8358DB',
        accessory: 'backpack',
        kartStyle: 'cosmic_cruiser',
        kartPrimary: '#8358DB',
        kartSecondary: '#38BDF8',
        decal: 'stars',
        spoiler: 'loop',
      },
    },
    {
      charId: 'bolt',
      name: 'Bolt',
      customization: {
        ...DEFAULT_CUSTOMIZATION,
        nickname: 'Bolt',
        characterId: 'bolt',
        skinTone: '#CBD5E1',
        hairstyle: 'antenna',
        hairColor: '#36D9A3',
        helmet: 'visor',
        suit: 'bolt',
        suitColor: '#36D9A3',
        accessory: 'wings',
        kartStyle: 'turbo_buggy',
        kartPrimary: '#36D9A3',
        kartSecondary: '#F8FAFC',
        wheelStyle: 'star_hub',
        decal: 'checker',
        spoiler: 'twin',
      },
    },
    {
      charId: 'dash',
      name: 'Dash',
      customization: {
        ...DEFAULT_CUSTOMIZATION,
        nickname: 'Dash',
        characterId: 'dash',
        skinTone: '#683D24',
        hairstyle: 'curly',
        hairColor: '#2A1B14',
        helmet: 'cap',
        suit: 'checker',
        suitColor: '#F43F5E',
        accessory: 'cape',
        kartStyle: 'jungle_hopper',
        kartPrimary: '#F43F5E',
        kartSecondary: '#FFD447',
        wheelStyle: 'chunky',
        decal: 'number_01',
        spoiler: 'twin',
      },
    },
  ];
  return pool
    .filter((entry) => entry.charId !== excludeCharId)
    .slice(0, 3)
    .map(({ name, customization }) => ({ name, customization }));
}
