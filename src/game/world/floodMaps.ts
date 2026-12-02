import {
  CharacterAppearance,
  Ladder,
  MapProp,
  MonsterKind,
  MonsterSpawnZone,
  NpcDef,
  Platform,
  PlatformStyle,
  Portal,
  WorldEventTrigger,
  WorldMapDef,
} from '../types';

function makeBiblicalAppearance(
  name: string,
  hairStyle: number,
  hairColor: string,
  outfitColor: string,
  outfitAccent: string,
  skinColor = '#e3b286'
): CharacterAppearance {
  return {
    name,
    gender: 'male',
    race: 'hellenian',
    faith: 'judaism',
    skinColor,
    hairStyle,
    hairColor,
    eyeStyle: 3,
    eyeColor: '#4a3219',
    outfitStyle: 2,
    outfitColor,
    outfitAccent,
  };
}

interface StageBlueprint {
  stage: number;
  name: string;
  subtitle: string;
  width: number;
  safeZone?: boolean;
  isUnderwater?: boolean;
  theme: 'flood_valley' | 'flood_ocean' | 'flood_underwater' | 'flood_ararat';
  bgImage: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  groundStyle: PlatformStyle;
  ledgeStyle: PlatformStyle;
  ladderStyle: Ladder['style'];
  waterSurfaceY?: number;
  hasRainbow?: boolean;
  hasSunbeams?: boolean;
  levelRange: string;
  monsters: { kind: MonsterKind; count: number; elevated?: boolean }[];
  extraProps?: MapProp[];
  npcs?: NpcDef[];
  eventTriggers?: WorldEventTrigger[];
  variantSeed: number;
}

const STAGE_BLUEPRINTS: StageBlueprint[] = [
  // STAGE 1: Valley of Gopher Wood (Safe Chronicle Opening)
  {
    stage: 1,
    name: 'Deluge I: Valley of Gopher Wood',
    subtitle: 'First Dark Clouds — Noah’s Ancient Shipyard',
    width: 2800,
    safeZone: true,
    theme: 'flood_valley',
    bgImage: './assets/bg_flood_valley.jpg',
    skyTop: '#2c4c7a',
    skyBottom: '#7ea3bf',
    fogColor: 'rgba(130, 165, 195, 0.22)',
    groundStyle: 'grass_earth',
    ledgeStyle: 'ark_timber',
    ladderStyle: 'rope_ladder',
    levelRange: 'Chronicle Ch.1 (Safe)',
    monsters: [],
    extraProps: [
      { kind: 'noah_ark_hull', x: 1420, y: 1020, scale: 1.25, layer: 'back' },
      { kind: 'olive_branch_tree', x: 420, y: 1020, scale: 1.15, layer: 'back' },
      { kind: 'olive_branch_tree', x: 2150, y: 1020, scale: 1.1, layer: 'back' },
      { kind: 'brazier', x: 960, y: 1020, scale: 1.0, layer: 'mid' },
      { kind: 'brazier', x: 1850, y: 1020, scale: 1.0, layer: 'mid' },
      { kind: 'signpost', x: 2420, y: 1020, scale: 1.0, layer: 'mid' },
    ],
    npcs: [
      {
        id: 'npc_noah_valley',
        name: 'Noah',
        title: 'Builder of the Great Ark',
        role: 'chronicle',
        x: 1120,
        y: 1020,
        facing: -1,
        bubbleText: 'The skies darken… the Great Deluge is near!',
        dialogLines: [
          'Peace be with you, traveler. Look up at the darkening horizon — the fountains of the great deep are about to break open!',
          'We have built this Ark of gopher wood and sealed it with pitch, yet stragglers still linger down the Gathering Road to the east.',
          'Venture onward into Deluge II and sound the Ancient Valley Bell to warn the valley, then help us seal the Ark’s lower hatch before the forty days of rain begin!',
        ],
        appearance: makeBiblicalAppearance('Noah', 4, '#d8e0ec', '#f2e8d2', '#8c5a2b'),
      },
    ],
    variantSeed: 1,
  },

  // STAGE 2: The Gathering Road (World Event: Ancient Valley Bell)
  {
    stage: 2,
    name: 'Deluge II: The Gathering Road',
    subtitle: 'Distant Thunder — Terraced Valley Approach',
    width: 3000,
    theme: 'flood_valley',
    bgImage: './assets/bg_flood_valley.jpg',
    skyTop: '#26436e',
    skyBottom: '#7195b5',
    fogColor: 'rgba(120, 150, 185, 0.24)',
    groundStyle: 'grass_earth',
    ledgeStyle: 'grass_earth',
    ladderStyle: 'rope_ladder',
    levelRange: 'Lv. 2 – 4 (Water)',
    monsters: [
      { kind: 'tide_crab', count: 5 },
      { kind: 'naiad_slime', count: 4, elevated: true },
    ],
    extraProps: [
      { kind: 'olive_branch_tree', x: 520, y: 1020, scale: 1.1, layer: 'back' },
      { kind: 'olive_branch_tree', x: 1860, y: 1020, scale: 1.15, layer: 'back' },
      { kind: 'signpost', x: 1020, y: 1020, scale: 1.0, layer: 'mid' },
    ],
    eventTriggers: [
      {
        id: 'trig_valley_bell',
        eventKey: 'ev_valley_bell',
        x: 1500,
        y: 800,
        propKind: 'valley_bell',
        promptLabel: '[F] Sound the Ancient Valley Bell',
        completedLabel: '✓ Valley Warning Sounded',
        bannerTitle: '🔔 THE VALLEY BELL RINGS!',
        narrativeText: 'Deep bronze resonance echoes across the hills — travelers and creatures rush toward the shelter of Noah’s Ark as the first drops begin to fall!',
        rewardExp: 55,
        rewardCopper: 55,
        vfxKind: 'bell',
      },
    ],
    variantSeed: 2,
  },

  // STAGE 3: The Ark's Timber Ramp (World Event: Pitch-Caulked Ark Hatch)
  {
    stage: 3,
    name: 'Deluge III: The Ark’s Timber Ramp',
    subtitle: 'First Heavy Rains — Cedar Scaffolding & Hull',
    width: 3000,
    theme: 'flood_valley',
    bgImage: './assets/bg_flood_valley.jpg',
    skyTop: '#1e385c',
    skyBottom: '#5a7e9e',
    fogColor: 'rgba(95, 130, 165, 0.28)',
    groundStyle: 'ark_timber',
    ledgeStyle: 'ark_timber',
    ladderStyle: 'rope_ladder',
    waterSurfaceY: 1110,
    levelRange: 'Lv. 3 – 5 (Water)',
    monsters: [
      { kind: 'tide_crab', count: 4 },
      { kind: 'naiad_slime', count: 5, elevated: true },
    ],
    extraProps: [
      { kind: 'noah_ark_hull', x: 1520, y: 1020, scale: 1.35, layer: 'back' },
      { kind: 'brazier', x: 860, y: 1020, scale: 1.0, layer: 'mid' },
      { kind: 'brazier', x: 2140, y: 1020, scale: 1.0, layer: 'mid' },
    ],
    eventTriggers: [
      {
        id: 'trig_ark_hatch',
        eventKey: 'ev_ark_hatch',
        x: 1620,
        y: 660,
        propKind: 'ark_hatch',
        promptLabel: '[F] Seal the Pitch-Caulked Ark Hatch',
        completedLabel: '✓ Ark Hatch Sealed Tight',
        bannerTitle: '🪵 ARK HATCH SEALED!',
        narrativeText: 'With iron bolts and hot cedar pitch, the lower hatch locks shut just as the fountains of the deep burst open beneath the valley!',
        rewardExp: 75,
        rewardCopper: 75,
        vfxKind: 'seal',
      },
    ],
    variantSeed: 3,
  },

  // STAGE 4: Fountains of the Deep
  {
    stage: 4,
    name: 'Deluge IV: Fountains of the Deep',
    subtitle: 'Day 1 of 40 — Rising Geysers & Sunken Terraces',
    width: 3200,
    theme: 'flood_valley',
    bgImage: './assets/bg_flood_valley.jpg',
    skyTop: '#1a3254',
    skyBottom: '#497396',
    fogColor: 'rgba(72, 130, 168, 0.28)',
    groundStyle: 'flood_stone',
    ledgeStyle: 'ark_timber',
    ladderStyle: 'rope',
    waterSurfaceY: 1065,
    levelRange: 'Lv. 4 – 5 (Water)',
    monsters: [
      { kind: 'naiad_slime', count: 5 },
      { kind: 'coral_puffer', count: 4, elevated: true },
    ],
    extraProps: [
      { kind: 'waterfall', x: 920, y: 1040, scale: 1.0, layer: 'back' },
      { kind: 'waterfall', x: 2240, y: 1040, scale: 1.1, layer: 'back' },
      { kind: 'sunken_column', x: 1580, y: 1020, scale: 1.05, layer: 'back' },
    ],
    variantSeed: 4,
  },

  // STAGE 5: The Drowned Outskirts (Full Water World begins!)
  {
    stage: 5,
    name: 'Deluge V: The Drowned Outskirts',
    subtitle: 'Submerged Rooftops & Drifting Cedar Rafts',
    width: 3200,
    theme: 'flood_ocean',
    bgImage: './assets/bg_flood_ocean.jpg',
    skyTop: '#163554',
    skyBottom: '#3e7f9e',
    fogColor: 'rgba(60, 148, 178, 0.28)',
    groundStyle: 'ark_timber',
    ledgeStyle: 'flood_stone',
    ladderStyle: 'rope_ladder',
    waterSurfaceY: 1042,
    levelRange: 'Lv. 4 – 6',
    monsters: [
      { kind: 'naiad_slime', count: 5 },
      { kind: 'tide_serpent', count: 4, elevated: true },
    ],
    extraProps: [
      { kind: 'sunken_column', x: 760, y: 1040, scale: 1.2, layer: 'back' },
      { kind: 'sunken_column', x: 1740, y: 1040, scale: 1.35, layer: 'back' },
      { kind: 'sunken_column', x: 2560, y: 1040, scale: 1.1, layer: 'back' },
    ],
    variantSeed: 5,
  },

  // STAGE 6: Forty Days of Rain
  {
    stage: 6,
    name: 'Deluge VI: Forty Days of Rain',
    subtitle: 'Open Floodwaters — Drifting Timber Bridges',
    width: 3400,
    theme: 'flood_ocean',
    bgImage: './assets/bg_flood_ocean.jpg',
    skyTop: '#142f4d',
    skyBottom: '#347091',
    fogColor: 'rgba(54, 134, 168, 0.3)',
    groundStyle: 'ark_timber',
    ledgeStyle: 'wood_bridge',
    ladderStyle: 'rope',
    waterSurfaceY: 1036,
    levelRange: 'Lv. 5 – 7',
    monsters: [
      { kind: 'tide_serpent', count: 6 },
      { kind: 'abyssal_jelly', count: 4, elevated: true },
    ],
    extraProps: [
      { kind: 'sunken_column', x: 1120, y: 1040, scale: 1.3, layer: 'back' },
      { kind: 'waterfall', x: 2100, y: 1040, scale: 1.0, layer: 'back' },
    ],
    variantSeed: 6,
  },

  // STAGE 7: Deck of the Great Ark (Safe Mid-Journey Sanctuary!)
  {
    stage: 7,
    name: 'Deluge VII: Deck of the Great Ark',
    subtitle: 'Floating Sanctuary Amid the Endless Sea',
    width: 2600,
    safeZone: true,
    theme: 'flood_ocean',
    bgImage: './assets/bg_flood_ocean.jpg',
    skyTop: '#183657',
    skyBottom: '#427d9c',
    fogColor: 'rgba(72, 138, 172, 0.22)',
    groundStyle: 'ark_timber',
    ledgeStyle: 'ark_timber',
    ladderStyle: 'rope_ladder',
    waterSurfaceY: 1068,
    levelRange: 'Mid-Journey Sanctuary (Safe)',
    monsters: [],
    extraProps: [
      { kind: 'noah_ark_hull', x: 1300, y: 1020, scale: 1.45, layer: 'back' },
      { kind: 'brazier', x: 760, y: 1020, scale: 1.05, layer: 'mid' },
      { kind: 'brazier', x: 1840, y: 1020, scale: 1.05, layer: 'mid' },
      { kind: 'market_stall', x: 1640, y: 1020, scale: 1.0, layer: 'mid' },
    ],
    npcs: [
      {
        id: 'npc_noah_ark_deck',
        name: 'Noah',
        title: 'Keeper of the Ark at Sea',
        role: 'chronicle',
        x: 1120,
        y: 1020,
        facing: 1,
        bubbleText: 'Forty days of waves… look beyond the bow!',
        dialogLines: [
          'You made it aboard the Great Ark through the rising flood! Rest here as long as you need, brave soul.',
          'Ahead to the east lie the Sunken Pillars of the Old World and a violent Maelstrom churning above the abyss.',
          'Cross into Deluge IX and light the ancient Storm Beacon Brazier — its fire will guide us past Leviathan’s depths toward calmer waters!',
        ],
        appearance: makeBiblicalAppearance('Noah', 4, '#d8e0ec', '#f2e8d2', '#8c5a2b'),
      },
      {
        id: 'npc_shem_quartermaster',
        name: 'Shem',
        title: 'Ark Quartermaster',
        role: 'merchant',
        x: 1640,
        y: 1020,
        facing: -1,
        bubbleText: 'Restock Nectar & gear before the Maelstrom!',
        dialogLines: [
          'The waters ahead grow deeper and colder. Stock up on Crimson Nectar, Azure Ambrosia, or sturdier weapons before venturing past Stage VII!',
        ],
        appearance: makeBiblicalAppearance('Shem', 2, '#4a321f', '#386d8c', '#e6b84c'),
      },
    ],
    variantSeed: 7,
  },

  // STAGE 8: UNDERGROUND UNDERWATER CAVERN I (Free Aqua-Road Swimming!)
  {
    stage: 8,
    name: 'Deluge VIII: Sunken Aqueduct Cavern',
    subtitle: '🫧 Underground Underwater — Swim Freely Through Flooded Arches!',
    width: 3400,
    isUnderwater: true,
    theme: 'flood_underwater',
    bgImage: './assets/bg_flood_ocean.jpg',
    skyTop: '#072b47',
    skyBottom: '#166080',
    fogColor: 'rgba(18, 92, 128, 0.36)',
    groundStyle: 'flood_stone',
    ledgeStyle: 'flood_stone',
    ladderStyle: 'marble_chain',
    levelRange: 'Lv. 6 – 8 (🫧 Underwater)',
    monsters: [
      { kind: 'coral_puffer', count: 5 },
      { kind: 'siren_seahorse', count: 5, elevated: true },
      { kind: 'abyssal_jelly', count: 3, elevated: true },
    ],
    extraProps: [
      { kind: 'coral_arch', x: 740, y: 1020, scale: 1.25, layer: 'back' },
      { kind: 'coral_arch', x: 1740, y: 1020, scale: 1.35, layer: 'back' },
      { kind: 'coral_arch', x: 2680, y: 1020, scale: 1.2, layer: 'back' },
      { kind: 'sea_kelp', x: 460, y: 1020, scale: 1.25, variant: 0, layer: 'mid' },
      { kind: 'sea_kelp', x: 1240, y: 1020, scale: 1.35, variant: 1, layer: 'mid' },
      { kind: 'sea_kelp', x: 2220, y: 1020, scale: 1.3, variant: 2, layer: 'mid' },
      { kind: 'sea_kelp', x: 2980, y: 1020, scale: 1.2, variant: 3, layer: 'mid' },
    ],
    variantSeed: 8,
  },

  // STAGE 9: UNDERGROUND UNDERWATER CAVERN II (World Event: Submerged Storm Beacon)
  {
    stage: 9,
    name: 'Deluge IX: The Submerged Grotto',
    subtitle: '🫧 Underground Underwater — Sunken Maelstrom Shrine',
    width: 3400,
    isUnderwater: true,
    theme: 'flood_underwater',
    bgImage: './assets/bg_flood_ocean.jpg',
    skyTop: '#06243d',
    skyBottom: '#135270',
    fogColor: 'rgba(15, 78, 114, 0.38)',
    groundStyle: 'flood_stone',
    ledgeStyle: 'flood_stone',
    ladderStyle: 'marble_chain',
    levelRange: 'Lv. 7 – 9 (🫧 Underwater)',
    monsters: [
      { kind: 'tide_serpent', count: 4 },
      { kind: 'abyssal_jelly', count: 5, elevated: true },
      { kind: 'deep_angler', count: 3, elevated: true },
    ],
    extraProps: [
      { kind: 'coral_arch', x: 960, y: 1020, scale: 1.3, layer: 'back' },
      { kind: 'coral_arch', x: 2460, y: 1020, scale: 1.3, layer: 'back' },
      { kind: 'sea_kelp', x: 540, y: 1020, scale: 1.3, variant: 1, layer: 'mid' },
      { kind: 'sea_kelp', x: 1460, y: 1020, scale: 1.4, variant: 2, layer: 'mid' },
      { kind: 'sea_kelp', x: 2860, y: 1020, scale: 1.25, variant: 0, layer: 'mid' },
    ],
    eventTriggers: [
      {
        id: 'trig_storm_beacon',
        eventKey: 'ev_storm_beacon',
        x: 1750,
        y: 650,
        propKind: 'storm_beacon',
        promptLabel: '[F] Ignite the Submerged Sea-Beacon',
        completedLabel: '✓ Sea-Beacon Blazing Beneath the Waves',
        bannerTitle: '🔥 THE SUBMERGED BEACON IGNITES!',
        narrativeText: 'An eternal golden flame erupts beneath the ocean depths, piercing the underground darkness and illuminating the tunnel to the Great Leviathan’s Lair!',
        rewardExp: 180,
        rewardCopper: 150,
        vfxKind: 'beacon',
      },
    ],
    variantSeed: 9,
  },

  // STAGE 10: UNDERGROUND UNDERWATER CAVERN III (Cavern of the Deep Fountains)
  {
    stage: 10,
    name: 'Deluge X: Cavern of the Deep Fountains',
    subtitle: '🫧 Underground Underwater — Primordial Coral Reef & Reef Arches',
    width: 3600,
    isUnderwater: true,
    theme: 'flood_underwater',
    bgImage: './assets/bg_flood_ocean.jpg',
    skyTop: '#051f36',
    skyBottom: '#104966',
    fogColor: 'rgba(12, 70, 102, 0.4)',
    groundStyle: 'flood_stone',
    ledgeStyle: 'flood_stone',
    ladderStyle: 'marble_chain',
    levelRange: 'Lv. 8 – 10 (🫧 Underwater)',
    monsters: [
      { kind: 'siren_seahorse', count: 5 },
      { kind: 'abyssal_jelly', count: 5, elevated: true },
      { kind: 'deep_angler', count: 4, elevated: true },
    ],
    extraProps: [
      { kind: 'coral_arch', x: 820, y: 1020, scale: 1.4, layer: 'back' },
      { kind: 'rune_obelisk', x: 1820, y: 1020, scale: 1.2, layer: 'back' },
      { kind: 'coral_arch', x: 2820, y: 1020, scale: 1.4, layer: 'back' },
      { kind: 'sea_kelp', x: 520, y: 1020, scale: 1.4, variant: 0, layer: 'mid' },
      { kind: 'sea_kelp', x: 1380, y: 1020, scale: 1.35, variant: 3, layer: 'mid' },
      { kind: 'sea_kelp', x: 2340, y: 1020, scale: 1.4, variant: 1, layer: 'mid' },
    ],
    variantSeed: 10,
  },

  // STAGE 11: UNDERGROUND UNDERWATER CAVERN IV (Trench of the Abyss)
  {
    stage: 11,
    name: 'Deluge XI: Trench of the Abyss',
    subtitle: '🫧 Underground Underwater — Deepest Sea-Chasm Before the Leviathan',
    width: 3600,
    isUnderwater: true,
    theme: 'flood_underwater',
    bgImage: './assets/bg_flood_ocean.jpg',
    skyTop: '#04182b',
    skyBottom: '#0d3f59',
    fogColor: 'rgba(10, 58, 88, 0.42)',
    groundStyle: 'flood_stone',
    ledgeStyle: 'flood_stone',
    ladderStyle: 'marble_chain',
    levelRange: 'Lv. 9 – 11 (🫧 Underwater)',
    monsters: [
      { kind: 'deep_angler', count: 5 },
      { kind: 'tide_serpent', count: 5, elevated: true },
      { kind: 'leviathan_spawn', count: 1 },
    ],
    extraProps: [
      { kind: 'coral_arch', x: 1040, y: 1020, scale: 1.45, layer: 'back' },
      { kind: 'rune_obelisk', x: 1840, y: 1020, scale: 1.25, layer: 'back' },
      { kind: 'coral_arch', x: 2660, y: 1020, scale: 1.45, layer: 'back' },
      { kind: 'sea_kelp', x: 640, y: 1020, scale: 1.4, variant: 2, layer: 'mid' },
      { kind: 'sea_kelp', x: 2220, y: 1020, scale: 1.45, variant: 0, layer: 'mid' },
    ],
    variantSeed: 11,
  },

  // STAGE 12: UNDERGROUND UNDERWATER FINAL BOSS LAIR — COLOSSAL GREAT LEVIATHAN WHALE!
  {
    stage: 12,
    name: 'Deluge XII: Lair of the Great Leviathan',
    subtitle: '🐋 Underground Underwater Boss Arena — Colossal Leviathan Whale!',
    width: 3400,
    isUnderwater: true,
    theme: 'flood_underwater',
    bgImage: './assets/bg_flood_ocean.jpg',
    skyTop: '#031426',
    skyBottom: '#0d4666',
    fogColor: 'rgba(10, 62, 96, 0.42)',
    groundStyle: 'flood_stone',
    ledgeStyle: 'flood_stone',
    ladderStyle: 'marble_chain',
    levelRange: '🐋 Lv. 14 FINAL BOSS (Underwater)',
    monsters: [
      { kind: 'leviathan_whale', count: 1, elevated: true },
      { kind: 'abyssal_jelly', count: 4 },
      { kind: 'deep_angler', count: 3, elevated: true },
    ],
    extraProps: [
      { kind: 'coral_arch', x: 760, y: 1020, scale: 1.5, layer: 'back' },
      { kind: 'rune_obelisk', x: 1700, y: 1020, scale: 1.35, layer: 'back' },
      { kind: 'coral_arch', x: 2640, y: 1020, scale: 1.5, layer: 'back' },
      { kind: 'sea_kelp', x: 460, y: 1020, scale: 1.5, variant: 0, layer: 'mid' },
      { kind: 'sea_kelp', x: 1220, y: 1020, scale: 1.45, variant: 1, layer: 'mid' },
      { kind: 'sea_kelp', x: 2180, y: 1020, scale: 1.45, variant: 2, layer: 'mid' },
      { kind: 'sea_kelp', x: 2940, y: 1020, scale: 1.5, variant: 3, layer: 'mid' },
    ],
    variantSeed: 12,
  },

  // STAGE 13: Flight of the Raven & Dove (Resurfacing! 100% Water Monsters)
  {
    stage: 13,
    name: 'Deluge XIII: Flight of the Raven & Dove',
    subtitle: 'Emerging Sea-Spires — Search for Dry Land',
    width: 3200,
    theme: 'flood_ararat',
    bgImage: './assets/bg_flood_ararat.jpg',
    skyTop: '#3384d4',
    skyBottom: '#b0e6fa',
    fogColor: 'rgba(185, 240, 255, 0.18)',
    groundStyle: 'grass_earth',
    ledgeStyle: 'limestone',
    ladderStyle: 'rope_ladder',
    waterSurfaceY: 1072,
    hasSunbeams: true,
    levelRange: 'Lv. 8 – 10 (Water)',
    monsters: [
      { kind: 'siren_seahorse', count: 4, elevated: true },
      { kind: 'tide_serpent', count: 5 },
    ],
    extraProps: [
      { kind: 'olive_branch_tree', x: 740, y: 1020, scale: 1.05, layer: 'back' },
      { kind: 'olive_branch_tree', x: 2380, y: 1020, scale: 1.1, layer: 'back' },
    ],
    eventTriggers: [
      {
        id: 'trig_dove_shrine',
        eventKey: 'ev_dove_release',
        x: 1640,
        y: 650,
        propKind: 'dove_shrine',
        promptLabel: '[F] Release the White Dove',
        completedLabel: '✓ White Dove Returned with Olive Leaf',
        bannerTitle: '🕊️ THE WHITE DOVE TAKES FLIGHT!',
        narrativeText: 'The White Dove soars across the sparkling turquoise sea and returns carrying a freshly plucked olive leaf — dry land awaits ahead on Mount Ararat!',
        rewardExp: 250,
        rewardCopper: 200,
        vfxKind: 'dove',
      },
    ],
    variantSeed: 13,
  },

  // STAGE 14: The Olive Leaf Crags (Waterfalls & Tide-Pools — 100% Water Monsters!)
  {
    stage: 14,
    name: 'Deluge XIV: The Olive Leaf Crags',
    subtitle: 'Lush Emerging Cliffs — Tide-Pools & Waterfalls Toward Ararat',
    width: 3400,
    theme: 'flood_ararat',
    bgImage: './assets/bg_flood_ararat.jpg',
    skyTop: '#388ee0',
    skyBottom: '#c0eeff',
    fogColor: 'rgba(200, 245, 255, 0.16)',
    groundStyle: 'grass_earth',
    ledgeStyle: 'world_tree',
    ladderStyle: 'vine',
    waterSurfaceY: 1096,
    hasSunbeams: true,
    levelRange: 'Lv. 9 – 11 (Water)',
    monsters: [
      { kind: 'coral_puffer', count: 4, elevated: true },
      { kind: 'tide_serpent', count: 5 },
      { kind: 'deep_angler', count: 3, elevated: true },
    ],
    extraProps: [
      { kind: 'waterfall', x: 1020, y: 1030, scale: 1.15, layer: 'back' },
      { kind: 'olive_branch_tree', x: 1580, y: 1020, scale: 1.2, layer: 'back' },
      { kind: 'olive_branch_tree', x: 2480, y: 1020, scale: 1.15, layer: 'back' },
    ],
    variantSeed: 14,
  },

  // STAGE 15: Summit of Mount Ararat (Cinematic Finale under the Covenant Rainbow!)
  {
    stage: 15,
    name: 'Deluge XV: Summit of Mount Ararat',
    subtitle: 'The First Covenant Rainbow — Resting Place of the Ark',
    width: 2800,
    safeZone: true,
    theme: 'flood_ararat',
    bgImage: './assets/bg_flood_ararat.jpg',
    skyTop: '#3b95e8',
    skyBottom: '#d4f3ff',
    fogColor: 'rgba(220, 248, 255, 0.14)',
    groundStyle: 'grass_earth',
    ledgeStyle: 'marble',
    ladderStyle: 'rope_ladder',
    hasSunbeams: true,
    hasRainbow: true,
    levelRange: 'Chronicle Finale (Safe)',
    monsters: [],
    extraProps: [
      { kind: 'noah_ark_hull', x: 1960, y: 1020, scale: 1.25, layer: 'back' },
      { kind: 'olive_branch_tree', x: 620, y: 1020, scale: 1.25, layer: 'back' },
      { kind: 'olive_branch_tree', x: 1060, y: 1020, scale: 1.1, layer: 'back' },
      { kind: 'flower_patch', x: 860, y: 1020, scale: 1.15, layer: 'front' },
      { kind: 'flower_patch', x: 1620, y: 1020, scale: 1.15, layer: 'front' },
    ],
    npcs: [
      {
        id: 'npc_noah_ararat',
        name: 'Noah',
        title: 'Witness of the Covenant',
        role: 'chronicle',
        x: 1180,
        y: 1020,
        facing: 1,
        bubbleText: 'Behold the Rainbow Covenant above Mount Ararat!',
        dialogLines: [
          'The waters have receded, the olive leaf is green again, and the Ark rests safely upon the crest of Mount Ararat.',
          'Look across the heavens — the Rainbow stands as an eternal Covenant that the earth shall never again be swept away by flood.',
          'Approach the Covenant Altar beside me and press [F] to receive the ancient Covenant Rainbow Mantle and the mythic Grimoire of Deluge Tide!',
        ],
        appearance: makeBiblicalAppearance('Noah', 4, '#d8e0ec', '#f2e8d2', '#d99e32'),
      },
    ],
    eventTriggers: [
      {
        id: 'trig_covenant_altar',
        eventKey: 'ev_covenant_rainbow',
        x: 1460,
        y: 1020,
        propKind: 'covenant_altar',
        promptLabel: '[F] Witness the Covenant Altar',
        completedLabel: '✓ Covenant of the Rainbow Sealed',
        bannerTitle: '🌈 COVENANT OF MOUNT ARARAT COMPLETE!',
        narrativeText: 'A radiant rainbow crowns the summit! You receive the mythic Covenant Rainbow Mantle and the hidden Grimoire: Deluge Tide!',
        rewardExp: 450,
        rewardCopper: 300,
        vfxKind: 'rainbow',
      },
    ],
    variantSeed: 15,
  },
];

function buildFloodStageMap(bp: StageBlueprint): WorldMapDef {
  const mapId = `flood_stage_${bp.stage}`;
  const W = bp.width;
  const groundY = 1020;

  // Main continuous floor (safe stages) or classic MapleStory multi-island water-world platforms!
  const platforms: Platform[] = [];
  const ladders: Ladder[] = [];

  if (bp.safeZone || bp.stage <= 2 || bp.stage === 15) {
    // Broad solid valley / Ark deck / Ararat summit ground
    platforms.push({
      x: 0,
      y: groundY,
      width: W,
      height: 360,
      style: bp.groundStyle,
      hasWalls: true,
      depth: 380,
    });
    // Scenic upper overlooks
    platforms.push({
      x: 680,
      y: 820,
      width: 440,
      height: 28,
      oneWay: true,
      style: bp.ledgeStyle,
    });
    platforms.push({
      x: 1280,
      y: 800,
      width: 460,
      height: 28,
      oneWay: true,
      style: bp.ledgeStyle,
    });
    platforms.push({
      x: W - 960,
      y: 840,
      width: 420,
      height: 28,
      oneWay: true,
      style: bp.ledgeStyle,
    });
    ladders.push(
      { x: 860, topY: 820, bottomY: groundY, style: bp.ladderStyle },
      { x: 1480, topY: 800, bottomY: groundY, style: bp.ladderStyle },
      { x: W - 760, topY: 840, bottomY: groundY, style: bp.ladderStyle }
    );
  } else {
    // Authentic MapleStory multi-tier Water-World stage with causeways, floating timber islands, and elevated spires!
    platforms.push({
      x: 0,
      y: groundY,
      width: W,
      height: 360,
      style: bp.groundStyle,
      hasWalls: true,
      depth: 380,
    });

    // Tier 1 mid-platforms across the stage (varied slightly per stage seed!)
    const segCount = 4;
    const usableW = W - 620;
    const step = Math.floor(usableW / segCount);
    for (let i = 0; i < segCount; i++) {
      const px = 310 + i * step + ((bp.variantSeed * 37 + i * 53) % 70);
      const pw = 360 + ((bp.variantSeed + i) % 3) * 45;
      const py = 825 - ((i + bp.variantSeed) % 2) * 35;
      platforms.push({
        x: px,
        y: py,
        width: pw,
        height: 28,
        oneWay: true,
        style: bp.ledgeStyle,
      });
      ladders.push({
        x: px + Math.floor(pw * 0.35),
        topY: py,
        bottomY: groundY,
        style: bp.ladderStyle,
      });
    }

    // Tier 2 high overlook platforms (ideal for Storm Beacon / Ark Hatch / Dove Shrine!)
    const highCenterX = Math.floor(W * 0.44);
    platforms.push({
      x: highCenterX,
      y: 650,
      width: 520,
      height: 28,
      oneWay: true,
      style: bp.ledgeStyle,
    });
    ladders.push({
      x: highCenterX + 110,
      topY: 650,
      bottomY: 825,
      style: bp.ladderStyle,
    });
    ladders.push({
      x: highCenterX + 410,
      topY: 650,
      bottomY: groundY,
      style: bp.ladderStyle,
    });

    // Extra side high ledge
    platforms.push({
      x: 620,
      y: 675,
      width: 340,
      height: 26,
      oneWay: true,
      style: bp.ledgeStyle,
    });
    ladders.push({
      x: 780,
      topY: 675,
      bottomY: 825,
      style: bp.ladderStyle,
    });
  }

  // Ensure any interactive eventTrigger sits firmly on a platform!
  if (bp.eventTriggers) {
    for (const trig of bp.eventTriggers) {
      const hasFloor = platforms.some(
        (p) => Math.abs(p.y - trig.y) < 10 && trig.x >= p.x + 25 && trig.x <= p.x + p.width - 25
      );
      if (!hasFloor) {
        platforms.push({
          x: trig.x - 210,
          y: trig.y,
          width: 420,
          height: 28,
          oneWay: true,
          style: bp.ledgeStyle,
        });
        ladders.push({
          x: trig.x - 140,
          topY: trig.y,
          bottomY: groundY,
          style: bp.ladderStyle,
        });
      }
    }
  }

  // Sequential MapleStory Portals: Stage N-1 ⇄ Stage N ⇄ Stage N+1!
  const portals: Portal[] = [];
  if (bp.stage === 1) {
    portals.push({
      id: 'p_flood_1_to_helios',
      x: 165,
      y: groundY,
      targetMapId: 'sanctum_of_helios',
      targetX: 3520,
      targetY: 1080,
      label: 'Return to Sanctum of Helios',
    });
  } else {
    const prevStage = bp.stage - 1;
    const prevWidth = STAGE_BLUEPRINTS[prevStage - 1].width;
    portals.push({
      id: `p_flood_${bp.stage}_prev`,
      x: 165,
      y: groundY,
      targetMapId: `flood_stage_${prevStage}`,
      targetX: prevWidth - 260,
      targetY: groundY,
      label: `← Deluge ${toRoman(prevStage)}`,
    });
  }

  if (bp.stage < 15) {
    const nextStage = bp.stage + 1;
    portals.push({
      id: `p_flood_${bp.stage}_next`,
      x: W - 165,
      y: groundY,
      targetMapId: `flood_stage_${nextStage}`,
      targetX: 255,
      targetY: groundY,
      label: `Deluge ${toRoman(nextStage)} →`,
    });
  } else {
    portals.push({
      id: 'p_flood_15_to_helios',
      x: W - 165,
      y: groundY,
      targetMapId: 'sanctum_of_helios',
      targetX: 3520,
      targetY: 1080,
      label: 'Return to Sanctum of Helios',
    });
  }

  // Monster Spawn Zones distributed across ground & upper ledges
  const spawns: MonsterSpawnZone[] = [];
  for (const m of bp.monsters) {
    if (m.elevated) {
      spawns.push({
        kind: m.kind,
        minX: 460,
        maxX: W - 460,
        y: 800,
        count: m.count,
      });
    } else {
      spawns.push({
        kind: m.kind,
        minX: 420,
        maxX: W - 420,
        y: groundY,
        count: m.count,
      });
    }
  }

  return {
    id: mapId,
    name: bp.name,
    subtitle: bp.subtitle,
    region: 'The Great Deluge (Water World)',
    width: W,
    height: 1380,
    safeZone: Boolean(bp.safeZone),
    theme: bp.theme,
    bgImage: bp.bgImage,
    skyTop: bp.skyTop,
    skyBottom: bp.skyBottom,
    fogColor: bp.fogColor,
    ambientParticles: bp.isUnderwater
      ? 'underwater_bubbles'
      : bp.theme === 'flood_ararat'
      ? 'sunmotes'
      : 'rain_spray',
    hasSunbeams: bp.hasSunbeams,
    isUnderwater: bp.isUnderwater,
    waterSurfaceY: bp.waterSurfaceY,
    hasRainbow: bp.hasRainbow,
    stageNumber: bp.stage,
    eventTriggers: bp.eventTriggers,
    worldMapPos: {
      xPct: 12 + ((bp.stage - 1) / 14) * 76,
      yPct: 84,
    },
    levelRange: bp.levelRange,
    spawnX: 280,
    spawnY: groundY,
    platforms,
    ladders,
    portals,
    props: bp.extraProps ?? [],
    npcs: bp.npcs ?? [],
    spawns,
  };
}

function toRoman(n: number): string {
  const map: [number, string][] = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = n;
  let out = '';
  for (const [val, sym] of map) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

export const FLOOD_STAGE_LIST: WorldMapDef[] = STAGE_BLUEPRINTS.map(buildFloodStageMap);

export const FLOOD_WORLD_MAPS: Record<string, WorldMapDef> = Object.fromEntries(
  FLOOD_STAGE_LIST.map((m) => [m.id, m])
);
