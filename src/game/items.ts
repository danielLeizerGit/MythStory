import {
  EquipmentLoadout,
  EquipSlot,
  InventoryItem,
  ItemDef,
  MonsterKind,
  QuestDef,
  WeaponHandedness,
} from './types';

// ================= CURRENCY SYSTEM: 100 Copper = 1 Silver, 100 Silver = 1 Gold =================

export interface SplitCurrency {
  gold: number;
  silver: number;
  copper: number;
}

export function splitCurrency(totalCopper: number): SplitCurrency {
  const safe = Math.max(0, Math.floor(totalCopper));
  const gold = Math.floor(safe / 10000);
  const silver = Math.floor((safe % 10000) / 100);
  const copper = safe % 100;
  return { gold, silver, copper };
}

export function formatCurrencyText(totalCopper: number): string {
  const { gold, silver, copper } = splitCurrency(totalCopper);
  const parts: string[] = [];
  if (gold > 0) parts.push(`${gold}g`);
  if (silver > 0 || gold > 0) parts.push(`${silver}s`);
  parts.push(`${copper}c`);
  return parts.join(' ');
}

export function formatCurrencyHtml(totalCopper: number): string {
  const { gold, silver, copper } = splitCurrency(totalCopper);
  const segs: string[] = [];
  if (gold > 0) {
    segs.push(`<span class="coin-g">● ${gold}g</span>`);
  }
  if (silver > 0 || gold > 0) {
    segs.push(`<span class="coin-s">● ${silver}s</span>`);
  }
  segs.push(`<span class="coin-c">● ${copper}c</span>`);
  return segs.join(' ');
}

// ================= ITEM CATALOG (EQUIP, USE / SPECIAL, ETC) =================

export const ITEMS: Record<string, ItemDef> = {
  // ---------- WEAPONS (1H & 2H) ----------
  wp_olive_club: {
    id: 'wp_olive_club',
    name: 'Olive-Wood Club',
    category: 'equip',
    slot: 'weapon',
    handedness: '1H',
    rarity: 'common',
    icon: '🏏',
    description: 'A humble beginner branch club. Hits lightly until you forge or loot a real blade.',
    stats: { atk: 2 },
    priceCopper: 35,
    visualKey: 'club',
    visualColor: '#9c6638',
    visualAccent: '#d4a648',
  },
  wp_copper_dagger: {
    id: 'wp_copper_dagger',
    name: 'Copper Practice Blade',
    category: 'equip',
    slot: 'weapon',
    handedness: '1H',
    rarity: 'common',
    icon: '🗡️',
    description: 'A sturdy hammered copper shortsword — a strong first upgrade over a wooden club.',
    stats: { atk: 5, str: 1 },
    priceCopper: 110, // 1s 10c
    visualKey: 'dagger_1h',
    visualColor: '#cf7d46',
    visualAccent: '#ffe2b8',
  },
  wp_bronze_gladius: {
    id: 'wp_bronze_gladius',
    name: 'Bronze Gladius',
    category: 'equip',
    slot: 'weapon',
    handedness: '1H',
    rarity: 'uncommon',
    icon: '🗡️',
    description: 'Balanced one-handed Hellenic shortsword forged in bronze.',
    stats: { atk: 11, str: 2 },
    priceCopper: 220, // 2s 20c
    visualKey: 'sword_1h',
    visualColor: '#e0a94f',
    visualAccent: '#fff0b3',
  },
  wp_shadow_kukri: {
    id: 'wp_shadow_kukri',
    name: 'Obsidian Nightblade',
    category: 'equip',
    slot: 'weapon',
    handedness: '1H',
    rarity: 'rare',
    icon: '🔪',
    description: 'Razor-light curved blade favored by Hermes’ tricksters.',
    stats: { atk: 15, luk: 4, speed: 8 },
    priceCopper: 540, // 5s 40c
    visualKey: 'dagger_1h',
    visualColor: '#9b5ce6',
    visualAccent: '#ffe066',
  },
  wp_phalanx_spear: {
    id: 'wp_phalanx_spear',
    name: 'Phalanx Long Spear',
    category: 'equip',
    slot: 'weapon',
    handedness: '2H',
    rarity: 'rare',
    icon: '🔱',
    description: 'Two-handed bronze dory spear with crimson Spartan tassel.',
    stats: { atk: 20, str: 5, maxHp: 25 },
    priceCopper: 680,
    visualKey: 'spear_2h',
    visualColor: '#f2c14e',
    visualAccent: '#d63e38',
  },
  wp_helios_staff: {
    id: 'wp_helios_staff',
    name: 'Helios Sun Greatstaff',
    category: 'equip',
    slot: 'weapon',
    handedness: '2H',
    rarity: 'rare',
    icon: '🪄',
    description: 'Two-handed golden staff crowned with an azure solar orb.',
    stats: { atk: 18, int: 6, maxMp: 35 },
    priceCopper: 680,
    visualKey: 'staff_2h',
    visualColor: '#d9b56c',
    visualAccent: '#5ee1ff',
  },
  wp_artemis_bow: {
    id: 'wp_artemis_bow',
    name: 'Artemis Crescent Bow',
    category: 'equip',
    slot: 'weapon',
    handedness: '2H',
    rarity: 'rare',
    icon: '🏹',
    description: 'Two-handed silver hunting bow blessed by moonlight.',
    stats: { atk: 18, dex: 6 },
    priceCopper: 680,
    visualKey: 'bow_2h',
    visualColor: '#e8f1fa',
    visualAccent: '#ffe885',
  },
  wp_minotaur_labrys: {
    id: 'wp_minotaur_labrys',
    name: 'Labyrinth Labrys Axe',
    category: 'equip',
    slot: 'weapon',
    handedness: '2H',
    rarity: 'mythic',
    icon: '🪓',
    description: 'Colossal two-handed Minoan double-axe radiating golden might.',
    stats: { atk: 32, str: 9, maxHp: 50 },
    priceCopper: 2500, // 25s
    visualKey: 'axe_2h',
    visualColor: '#e8c468',
    visualAccent: '#ff6b4a',
  },

  // ---------- HEAD ----------
  hd_laurel_wreath: {
    id: 'hd_laurel_wreath',
    name: 'Golden Laurel Wreath',
    category: 'equip',
    slot: 'head',
    rarity: 'uncommon',
    icon: '🌿',
    description: 'Woven golden olive leaves worn by champions of Aethelia.',
    stats: { def: 3, luk: 2, maxHp: 12 },
    priceCopper: 150,
    visualKey: 'laurel',
    visualColor: '#f2c14e',
    visualAccent: '#6bd452',
  },
  hd_spartan_helm: {
    id: 'hd_spartan_helm',
    name: 'Corinthian Plumed Helm',
    category: 'equip',
    slot: 'head',
    rarity: 'rare',
    icon: '🪖',
    description: 'Gleaming bronze war helm topped with a crimson horsehair crest.',
    stats: { def: 8, str: 3, maxHp: 30 },
    priceCopper: 480,
    visualKey: 'spartan_helm',
    visualColor: '#d99e43',
    visualAccent: '#d63939',
  },
  hd_oracle_circlet: {
    id: 'hd_oracle_circlet',
    name: 'Oracle Star Circlet',
    category: 'equip',
    slot: 'head',
    rarity: 'rare',
    icon: '👑',
    description: 'Silver celestial tiara set with a luminous sapphire gem.',
    stats: { def: 5, int: 4, maxMp: 30 },
    priceCopper: 450,
    visualKey: 'circlet',
    visualColor: '#dfe8f5',
    visualAccent: '#58c7ff',
  },
  hd_ranger_hood: {
    id: 'hd_ranger_hood',
    name: 'Dodona Leaf Hood',
    category: 'equip',
    slot: 'head',
    rarity: 'uncommon',
    icon: '🧢',
    description: 'Soft emerald hood stitched with ancient woodland runes.',
    stats: { def: 4, dex: 3 },
    priceCopper: 310,
    visualKey: 'hood',
    visualColor: '#2f8254',
    visualAccent: '#d9b45b',
  },
  hd_oracle_hat: {
    id: 'hd_oracle_hat',
    name: 'Starlight Sage Hat',
    category: 'equip',
    slot: 'head',
    rarity: 'rare',
    icon: '🧙',
    description: 'Tall pointed indigo mythic wizard hat banded in Olympian gold.',
    stats: { def: 5, int: 4, maxMp: 25 },
    priceCopper: 390,
    visualKey: 'wizard_hat',
    visualColor: '#36448c',
    visualAccent: '#ffd147',
  },
  hd_hermes_cap: {
    id: 'hd_hermes_cap',
    name: 'Winged Cap of Hermes',
    category: 'equip',
    slot: 'head',
    rarity: 'rare',
    icon: '⛑️',
    description: 'Gleaming bronze traveler helm adorned with twin white wings.',
    stats: { def: 5, luk: 3, speed: 12 },
    priceCopper: 440,
    visualKey: 'hermes_cap',
    visualColor: '#d99e43',
    visualAccent: '#ffffff',
  },
  // Faith-Specific Starter Headgear
  hd_kippah_wrap: {
    id: 'hd_kippah_wrap',
    name: 'Tekhelet Woven Cap',
    category: 'equip',
    slot: 'head',
    rarity: 'common',
    icon: '🧢',
    description: 'Deep sapphire-blue & gold embroidered Judean cap worn in Jerusalem.',
    stats: { def: 2, int: 1 },
    priceCopper: 65,
    visualKey: 'kippah',
    visualColor: '#2a5db0',
    visualAccent: '#f2c14e',
  },
  hd_desert_keffiyeh: {
    id: 'hd_desert_keffiyeh',
    name: 'Hijaz Silk Headwrap',
    category: 'equip',
    slot: 'head',
    rarity: 'common',
    icon: '🧕',
    description: 'Flowing ivory desert cloth held neatly by a dark-gold Hijaz agal band.',
    stats: { def: 2, str: 1 },
    priceCopper: 65,
    visualKey: 'keffiyeh',
    visualColor: '#f7f3e8',
    visualAccent: '#c9972e',
  },
  hd_egypt_nemes: {
    id: 'hd_egypt_nemes',
    name: 'Memphis Nemes Cloth',
    category: 'equip',
    slot: 'head',
    rarity: 'common',
    icon: '👑',
    description: 'Classic lapis-blue & gold striped Egyptian linen headdress.',
    stats: { def: 2, luk: 1 },
    priceCopper: 70,
    visualKey: 'nemes',
    visualColor: '#e8b943',
    visualAccent: '#2558a8',
  },

  // ---------- CAPE ----------
  cp_spartan_cloak: {
    id: 'cp_spartan_cloak',
    name: 'Crimson Spartan Cloak',
    category: 'equip',
    slot: 'cape',
    rarity: 'uncommon',
    icon: '🧣',
    description: 'Flowing scarlet war cloak clasped with a golden sun pin.',
    stats: { def: 4, str: 2 },
    priceCopper: 260,
    visualKey: 'cloak',
    visualColor: '#b93838',
    visualAccent: '#f2c14e',
  },
  cp_dodona_mantle: {
    id: 'cp_dodona_mantle',
    name: 'Sylvan Leaf Mantle',
    category: 'equip',
    slot: 'cape',
    rarity: 'uncommon',
    icon: '🍃',
    description: 'Moss-green traveler cloak woven from World Tree fibers.',
    stats: { def: 4, dex: 2, speed: 6 },
    priceCopper: 280,
    visualKey: 'cloak',
    visualColor: '#2f8254',
    visualAccent: '#9ce86b',
  },
  cp_shadow_shroud: {
    id: 'cp_shadow_shroud',
    name: 'Nyx Dusk Shroud',
    category: 'equip',
    slot: 'cape',
    rarity: 'rare',
    icon: '🦇',
    description: 'Tattered twilight cape shimmering with faint starlight.',
    stats: { def: 5, luk: 4, speed: 10 },
    priceCopper: 520,
    visualKey: 'cloak',
    visualColor: '#2e2b45',
    visualAccent: '#9e63ff',
  },
  cp_aether_wings: {
    id: 'cp_aether_wings',
    name: 'Wings of Pegasus',
    category: 'equip',
    slot: 'cape',
    rarity: 'mythic',
    icon: '🪽',
    description: 'Radiant feathered celestial wings that lighten every stride.',
    stats: { def: 7, int: 4, luk: 4, speed: 18 },
    priceCopper: 1800,
    visualKey: 'wings',
    visualColor: '#ffffff',
    visualAccent: '#ffe078',
  },
  cp_shepherd_shawl: {
    id: 'cp_shepherd_shawl',
    name: 'Bethlehem Shepherd Mantle',
    category: 'equip',
    slot: 'cape',
    rarity: 'common',
    icon: '🧣',
    description: 'Warm woven hillside wool cloak worn by travelers of Beit Lechem.',
    stats: { def: 2, maxHp: 10 },
    priceCopper: 65,
    visualKey: 'cloak',
    visualColor: '#8c5338',
    visualAccent: '#f0d8a8',
  },
  cp_covenant_rainbow: {
    id: 'cp_covenant_rainbow',
    name: 'Covenant Rainbow Mantle',
    category: 'equip',
    slot: 'cape',
    rarity: 'mythic',
    icon: '🌈',
    description: 'Woven beneath the First Rainbow atop Mount Ararat. Shimmers with timeless promise.',
    stats: { def: 8, str: 3, dex: 3, int: 3, luk: 3, maxHp: 45, speed: 14 },
    priceCopper: 2200,
    visualKey: 'cloak',
    visualColor: '#3695e8',
    visualAccent: '#ffe066',
  },

  // ---------- BODY: OVERALL (occupies both Top & Bottom!) ----------
  ov_hellenic_chiton: {
    id: 'ov_hellenic_chiton',
    name: 'Ivory Hellenic Chiton',
    category: 'equip',
    slot: 'overall',
    rarity: 'common',
    icon: '👘',
    description: 'Classic draped white Greek tunic belted in gold. (Overall)',
    stats: { def: 4 },
    priceCopper: 90,
    visualKey: 'chiton',
    visualColor: '#f4efe6',
    visualAccent: '#d8a63c',
  },
  ov_judaism_tallit: {
    id: 'ov_judaism_tallit',
    name: 'Judean Tallit Tunic',
    category: 'equip',
    slot: 'overall',
    rarity: 'common',
    icon: '👘',
    description: 'Ivory Jerusalem linen tunic draped with a tekhelet-blue striped tallit shawl. (Overall)',
    stats: { def: 4, int: 1 },
    priceCopper: 90,
    visualKey: 'tallit',
    visualColor: '#f7f4eb',
    visualAccent: '#2864c4',
  },
  ov_christian_tunic: {
    id: 'ov_christian_tunic',
    name: 'Bethlehem Pilgrim Robe',
    category: 'equip',
    slot: 'overall',
    rarity: 'common',
    icon: '👘',
    description: 'Sunlit cream-and-gold linen robe with a wooden cross cord from Beit Lechem. (Overall)',
    stats: { def: 4, maxHp: 12 },
    priceCopper: 90,
    visualKey: 'shepherd_robe',
    visualColor: '#f2e8d2',
    visualAccent: '#c98a2c',
  },
  ov_islam_thobe: {
    id: 'ov_islam_thobe',
    name: 'Hijaz Emerald Thobe',
    category: 'equip',
    slot: 'overall',
    rarity: 'common',
    icon: '👘',
    description: 'Flowing ancient Arabian emerald-and-gold desert tunic with woven sash. (Overall)',
    stats: { def: 4, str: 1 },
    priceCopper: 90,
    visualKey: 'thobe',
    visualColor: '#257a52',
    visualAccent: '#f2c14e',
  },
  ov_nordic_tunic: {
    id: 'ov_nordic_tunic',
    name: 'Midgard Fur-Trimmed Tunic',
    category: 'equip',
    slot: 'overall',
    rarity: 'common',
    icon: '🧥',
    description: 'Heavy fjord-blue Viking wool tunic lined with thick snow-white fur. (Overall)',
    stats: { def: 5, maxHp: 12 },
    priceCopper: 90,
    visualKey: 'nordic_fur',
    visualColor: '#315c96',
    visualAccent: '#eef5ff',
  },
  ov_egypt_kalasiris: {
    id: 'ov_egypt_kalasiris',
    name: 'Memphis Linen Kalasiris',
    category: 'equip',
    slot: 'overall',
    rarity: 'common',
    icon: '👘',
    description: 'Pleated white Nile linen crowned with a turquoise-and-gold Usekh collar. (Overall)',
    stats: { def: 4, luk: 1 },
    priceCopper: 90,
    visualKey: 'kalasiris',
    visualColor: '#f7f2e4',
    visualAccent: '#25b5c4',
  },
  ov_hindu_kurta: {
    id: 'ov_hindu_kurta',
    name: 'Varanasi Saffron Angavastra',
    category: 'equip',
    slot: 'overall',
    rarity: 'common',
    icon: '👘',
    description: 'Radiant saffron-gold ancient Indian tunic draped with a ceremonial crimson shawl. (Overall)',
    stats: { def: 4, int: 1 },
    priceCopper: 90,
    visualKey: 'saffron_kurta',
    visualColor: '#eb8328',
    visualAccent: '#ffd147',
  },
  ov_celtic_tunic: {
    id: 'ov_celtic_tunic',
    name: 'Tara Emerald Tunic',
    category: 'equip',
    slot: 'overall',
    rarity: 'common',
    icon: '👘',
    description: 'Forest-emerald wool tunic fastened with a bronze Celtic knot belt. (Overall)',
    stats: { def: 4, dex: 1 },
    priceCopper: 90,
    visualKey: 'celtic_tunic',
    visualColor: '#2c7d48',
    visualAccent: '#d9ad48',
  },
  ov_shinto_hakama: {
    id: 'ov_shinto_hakama',
    name: 'Yamato Shrine Hakama',
    category: 'equip',
    slot: 'overall',
    rarity: 'common',
    icon: '👘',
    description: 'Crisp white kimono top paired with iconic vermilion-red ceremonial Hakama. (Overall)',
    stats: { def: 4, dex: 1 },
    priceCopper: 90,
    visualKey: 'shinto_hakama',
    visualColor: '#ffffff',
    visualAccent: '#d93829',
  },
  ov_oracle_robe: {
    id: 'ov_oracle_robe',
    name: 'Pythia Celestial Robe',
    category: 'equip',
    slot: 'overall',
    rarity: 'rare',
    icon: '🥻',
    description: 'Royal Tyrian full-length robe adorned with Helios sun embroidery. (Overall)',
    stats: { def: 10, int: 5, maxMp: 40 },
    priceCopper: 620,
    visualKey: 'robe',
    visualColor: '#6b3fa0',
    visualAccent: '#f2c96b',
  },

  // ---------- BODY: TOP (pairs with Bottom!) ----------
  tp_bronze_cuirass: {
    id: 'tp_bronze_cuirass',
    name: 'Bronze Hoplite Cuirass',
    category: 'equip',
    slot: 'top',
    rarity: 'uncommon',
    icon: '🦺',
    description: 'Sculpted bronze chestplate of the Athenian guard. (Top)',
    stats: { def: 7, str: 2, maxHp: 20 },
    priceCopper: 340,
    visualKey: 'cuirass',
    visualColor: '#d49a45',
    visualAccent: '#b93838',
  },
  tp_ranger_jerkin: {
    id: 'tp_ranger_jerkin',
    name: 'Artemis Ranger Jerkin',
    category: 'equip',
    slot: 'top',
    rarity: 'uncommon',
    icon: '👕',
    description: 'Supple forest-green leather vest with cross-belt. (Top)',
    stats: { def: 6, dex: 3 },
    priceCopper: 320,
    visualKey: 'jerkin',
    visualColor: '#2f8254',
    visualAccent: '#d9b45b',
  },
  tp_shadow_vest: {
    id: 'tp_shadow_vest',
    name: 'Obsidian Trickster Vest',
    category: 'equip',
    slot: 'top',
    rarity: 'rare',
    icon: '🥋',
    description: 'Midnight-silk tunic lined with turquoise runes. (Top)',
    stats: { def: 7, luk: 4 },
    priceCopper: 440,
    visualKey: 'vest',
    visualColor: '#323442',
    visualAccent: '#56c2c9',
  },

  // ---------- BODY: BOTTOM (pairs with Top!) ----------
  bt_pteruges_kilt: {
    id: 'bt_pteruges_kilt',
    name: 'Pteruges Battle Kilt',
    category: 'equip',
    slot: 'bottom',
    rarity: 'uncommon',
    icon: '🩳',
    description: 'Layered crimson & leather battle skirt worn under a cuirass. (Bottom)',
    stats: { def: 5, str: 1, maxHp: 15 },
    priceCopper: 250,
    visualKey: 'kilt',
    visualColor: '#b93838',
    visualAccent: '#e7b848',
  },
  bt_ranger_trousers: {
    id: 'bt_ranger_trousers',
    name: 'Woodland Breeches',
    category: 'equip',
    slot: 'bottom',
    rarity: 'uncommon',
    icon: '👖',
    description: 'Nimble woven hunting trousers built for canopy climbing. (Bottom)',
    stats: { def: 4, dex: 2, speed: 5 },
    priceCopper: 240,
    visualKey: 'trousers',
    visualColor: '#5c432b',
    visualAccent: '#78c957',
  },

  // ---------- GLOVES ----------
  gl_leather_wraps: {
    id: 'gl_leather_wraps',
    name: 'Traveler Handwraps',
    category: 'equip',
    slot: 'gloves',
    rarity: 'common',
    icon: '🧤',
    description: 'Simple linen-and-leather wrist bindings for steady swings.',
    stats: { atk: 2, def: 1 },
    priceCopper: 95,
    visualKey: 'wraps',
    visualColor: '#8f623d',
    visualAccent: '#e5c17b',
  },
  gl_bronze_bracers: {
    id: 'gl_bronze_bracers',
    name: 'Vanguard Bronze Bracers',
    category: 'equip',
    slot: 'gloves',
    rarity: 'rare',
    icon: '🥊',
    description: 'Engraved bronze gauntlets forged in Hephaestus’s embers.',
    stats: { atk: 5, def: 4, str: 2 },
    priceCopper: 420,
    visualKey: 'bracers',
    visualColor: '#d99e43',
    visualAccent: '#ff7043',
  },
  gl_storm_gauntlets: {
    id: 'gl_storm_gauntlets',
    name: 'Tempest Rune Gloves',
    category: 'equip',
    slot: 'gloves',
    rarity: 'mythic',
    icon: '⚡',
    description: 'Crackling azure gauntlets pulsing with sky-lightning.',
    stats: { atk: 8, def: 4, dex: 3, int: 3 },
    priceCopper: 1150,
    visualKey: 'bracers',
    visualColor: '#3674d6',
    visualAccent: '#ffe45e',
  },

  // ---------- SHOES ----------
  sh_traveler_sandals: {
    id: 'sh_traveler_sandals',
    name: 'Aegean Leather Sandals',
    category: 'equip',
    slot: 'shoes',
    rarity: 'common',
    icon: ' Sandal',
    description: 'Sturdy strapped Greek sandals built for long cobblestone roads.',
    stats: { def: 2, speed: 4 },
    priceCopper: 85,
    visualKey: 'sandals',
    visualColor: '#7a4f2e',
    visualAccent: '#e0b863',
  },
  sh_bronze_greaves: {
    id: 'sh_bronze_greaves',
    name: 'Hoplite Bronze Greaves',
    category: 'equip',
    slot: 'shoes',
    rarity: 'uncommon',
    icon: '🥾',
    description: 'Polished bronze shin-guards and war boots.',
    stats: { def: 6, str: 2, maxHp: 15 },
    priceCopper: 340,
    visualKey: 'greaves',
    visualColor: '#cf963c',
    visualAccent: '#b93838',
  },
  sh_hermes_boots: {
    id: 'sh_hermes_boots',
    name: 'Winged Boots of Hermes',
    category: 'equip',
    slot: 'shoes',
    rarity: 'mythic',
    icon: '🪽',
    description: 'Golden-winged mythic boots granting swift legendary movement!',
    stats: { def: 5, dex: 3, luk: 3, speed: 24 },
    priceCopper: 1450,
    visualKey: 'winged_boots',
    visualColor: '#f2c14e',
    visualAccent: '#ffffff',
  },
  sh_nordic_boots: {
    id: 'sh_nordic_boots',
    name: 'Fur-Lined Fjord Boots',
    category: 'equip',
    slot: 'shoes',
    rarity: 'common',
    icon: '🥾',
    description: 'Warm leather winter boots cuffed with thick white Nordic fur.',
    stats: { def: 3, speed: 4 },
    priceCopper: 85,
    visualKey: 'fur_boots',
    visualColor: '#5c3b24',
    visualAccent: '#f0f6ff',
  },
  sh_shinto_geta: {
    id: 'sh_shinto_geta',
    name: 'Tabi & Shrine Geta',
    category: 'equip',
    slot: 'shoes',
    rarity: 'common',
    icon: '🩴',
    description: 'Crisp white tabi socks worn with lacquered vermilion wooden sandals.',
    stats: { def: 2, speed: 6 },
    priceCopper: 85,
    visualKey: 'geta',
    visualColor: '#ffffff',
    visualAccent: '#d93829',
  },

  // ---------- USE / SPECIAL ITEMS (POTIONS & CONSUMABLES) ----------
  use_hp_nectar: {
    id: 'use_hp_nectar',
    name: 'Crimson Nectar',
    category: 'use',
    rarity: 'common',
    icon: '🧪',
    description: 'Sweet pomegranate nectar restoring 45% + 35 HP.',
    priceCopper: 25,
    stackable: true,
    useEffect: { hpRestorePct: 0.45, hpFlat: 35 },
  },
  use_mp_ambrosia: {
    id: 'use_mp_ambrosia',
    name: 'Azure Ambrosia',
    category: 'use',
    rarity: 'common',
    icon: '💧',
    description: 'Sparkling spring water restoring 50% + 25 MP.',
    priceCopper: 25,
    stackable: true,
    useEffect: { mpRestorePct: 0.5, mpFlat: 25 },
  },
  use_olympian_elixir: {
    id: 'use_olympian_elixir',
    name: 'Olympian Elixir',
    category: 'use',
    rarity: 'rare',
    icon: '🏺',
    description: 'Golden amphora elixir restoring 100% HP & MP instantly!',
    priceCopper: 120,
    stackable: true,
    useEffect: { hpRestorePct: 1.0, mpRestorePct: 1.0 },
  },
  use_hermes_draught: {
    id: 'use_hermes_draught',
    name: 'Hermes Wind Draught',
    category: 'use',
    rarity: 'uncommon',
    icon: '🌬️',
    description: 'Grants +35% Movement Speed for 12 seconds.',
    priceCopper: 65,
    stackable: true,
    useEffect: { speedBuffSeconds: 12 },
  },

  // ---------- GRIMOIRE SPELL BOOKS (DROPS & QUEST REWARDS) ----------
  bk_solar_bolt: {
    id: 'bk_solar_bolt',
    name: 'Grimoire: Solar Bolt',
    category: 'use',
    rarity: 'uncommon',
    icon: '📙',
    description: 'Ancient sun-bound tome. Read to discover the Solar Bolt spell (duplicate copies grant bonus Skill EXP!).',
    priceCopper: 180,
    stackable: true,
    useEffect: { teachesSpellId: 'sp_solar_bolt' },
  },
  bk_sacred_mend: {
    id: 'bk_sacred_mend',
    name: 'Grimoire: Sacred Mend',
    category: 'use',
    rarity: 'uncommon',
    icon: '📗',
    description: 'Luminous healing codex. Read to discover Sacred Mend (duplicate copies grant bonus Skill EXP!).',
    priceCopper: 200,
    stackable: true,
    useEffect: { teachesSpellId: 'sp_sacred_mend' },
  },
  bk_frost_nova: {
    id: 'bk_frost_nova',
    name: 'Grimoire: Frost Nova',
    category: 'use',
    rarity: 'rare',
    icon: '📘',
    description: 'Frost-rimmed scroll-book. Read to discover Frost Nova (duplicate copies grant bonus Skill EXP!).',
    priceCopper: 320,
    stackable: true,
    useEffect: { teachesSpellId: 'sp_frost_nova' },
  },
  bk_verdant_thorns: {
    id: 'bk_verdant_thorns',
    name: 'Grimoire: Verdant Thorns',
    category: 'use',
    rarity: 'rare',
    icon: '📗',
    description: 'World Tree druid folio. Read to discover Verdant Thorns (duplicate copies grant bonus Skill EXP!).',
    priceCopper: 340,
    stackable: true,
    useEffect: { teachesSpellId: 'sp_verdant_thorns' },
  },
  bk_shadow_blink: {
    id: 'bk_shadow_blink',
    name: 'Grimoire: Shadow Blink',
    category: 'use',
    rarity: 'rare',
    icon: '📕',
    description: 'Nocturnal ink grimoire. Read to discover Shadow Blink (duplicate copies grant bonus Skill EXP!).',
    priceCopper: 380,
    stackable: true,
    useEffect: { teachesSpellId: 'sp_shadow_blink' },
  },
  bk_chain_lightning: {
    id: 'bk_chain_lightning',
    name: 'Grimoire: Chain Lightning',
    category: 'use',
    rarity: 'rare',
    icon: '📘',
    description: 'Crackling storm-bound codex. Read to discover Chain Lightning (duplicate copies grant bonus Skill EXP!).',
    priceCopper: 480,
    stackable: true,
    useEffect: { teachesSpellId: 'sp_chain_lightning' },
  },
  bk_ember_storm: {
    id: 'bk_ember_storm',
    name: 'Grimoire: Ember Storm',
    category: 'use',
    rarity: 'rare',
    icon: '📕',
    description: 'Charred volcanic grimoire. Read to discover Ember Storm (duplicate copies grant bonus Skill EXP!).',
    priceCopper: 520,
    stackable: true,
    useEffect: { teachesSpellId: 'sp_ember_storm' },
  },
  bk_titan_quake: {
    id: 'bk_titan_quake',
    name: 'Grimoire: Titan Quake',
    category: 'use',
    rarity: 'mythic',
    icon: '📖',
    description: 'Primordial golden tablet-book. Read to discover Titan Quake (duplicate copies grant bonus Skill EXP!).',
    priceCopper: 850,
    stackable: true,
    useEffect: { teachesSpellId: 'sp_titan_quake' },
  },
  bk_deluge_wave: {
    id: 'bk_deluge_wave',
    name: 'Grimoire: Deluge Tide',
    category: 'use',
    rarity: 'mythic',
    icon: '📘',
    description: 'Sea-worn ancient flood scroll-book. Read to discover Deluge Tide (duplicate copies grant bonus Skill EXP!).',
    priceCopper: 900,
    stackable: true,
    useEffect: { teachesSpellId: 'sp_deluge_wave' },
  },

  // ---------- ETC ITEMS (MONSTER DROPS & RELICS) ----------
  etc_kythera_seal: {
    id: 'etc_kythera_seal',
    name: 'Kythera Welcome Seal',
    category: 'etc',
    rarity: 'common',
    icon: '📜',
    description: 'Clay traveler token stamped in Port Kythera.',
    priceCopper: 15,
    stackable: true,
  },
  etc_spiral_shell: {
    id: 'etc_spiral_shell',
    name: 'Terracotta Spiral Shell',
    category: 'etc',
    rarity: 'common',
    icon: '🐚',
    description: 'Painted shell dropped by an Aegean Shellback.',
    priceCopper: 14,
    stackable: true,
  },
  etc_acorn_cap: {
    id: 'etc_acorn_cap',
    name: 'Golden Acorn Cap',
    category: 'etc',
    rarity: 'common',
    icon: '🌰',
    description: 'Plump golden cap dropped by a Golden Acorn Cap.',
    priceCopper: 22,
    stackable: true,
  },
  etc_ambrosia_jelly: {
    id: 'etc_ambrosia_jelly',
    name: 'Ambrosia Dewdrop',
    category: 'etc',
    rarity: 'common',
    icon: '🟢',
    description: 'Sweet emerald slime jelly prized by apothecaries.',
    priceCopper: 30,
    stackable: true,
  },
  etc_dryad_bark: {
    id: 'etc_dryad_bark',
    name: 'Runic Dryad Bark',
    category: 'etc',
    rarity: 'uncommon',
    icon: '🪵',
    description: 'Mossy fragment of ancient World Tree wood.',
    priceCopper: 44,
    stackable: true,
  },
  etc_wisp_spark: {
    id: 'etc_wisp_spark',
    name: 'Dodona Spirit Essence',
    category: 'etc',
    rarity: 'uncommon',
    icon: '✨',
    description: 'Crystallized forest lantern light.',
    priceCopper: 58,
    stackable: true,
  },
  etc_satyr_flute: {
    id: 'etc_satyr_flute',
    name: 'Reed Panpipe',
    category: 'etc',
    rarity: 'uncommon',
    icon: '🪈',
    description: 'Carved woodland reed pipe dropped by Satyr Tricksters.',
    priceCopper: 68,
    stackable: true,
  },
  etc_terracotta_core: {
    id: 'etc_terracotta_core',
    name: 'Cyan Rune Core',
    category: 'etc',
    rarity: 'rare',
    icon: '💠',
    description: 'Glowing automaton heart from Titan’s Pass.',
    priceCopper: 95,
    stackable: true,
  },
  etc_harpy_plume: {
    id: 'etc_harpy_plume',
    name: 'Golden Harpy Plume',
    category: 'etc',
    rarity: 'rare',
    icon: '🪶',
    description: 'Sun-bleached wing feather of an Aegean Harpy.',
    priceCopper: 110,
    stackable: true,
  },
  etc_minotaur_horn: {
    id: 'etc_minotaur_horn',
    name: 'Labyrinth Minotaur Horn',
    category: 'etc',
    rarity: 'mythic',
    icon: '🦴',
    description: 'Trophy horn from the fearsome Labyrinth Minotaur.',
    priceCopper: 320,
    stackable: true,
  },
  etc_lunar_dust: {
    id: 'etc_lunar_dust',
    name: 'Moonlit Moth Dust',
    category: 'etc',
    rarity: 'uncommon',
    icon: '🌙',
    description: 'Silvery nocturnal dust dropped only under Nyx’s Veil.',
    priceCopper: 62,
    stackable: true,
  },
  etc_naiad_pearl: {
    id: 'etc_naiad_pearl',
    name: 'Raindrop Naiad Pearl',
    category: 'etc',
    rarity: 'uncommon',
    icon: '🫧',
    description: 'Luminous blue rain pearl harvested during showers.',
    priceCopper: 74,
    stackable: true,
  },
  etc_solar_antler: {
    id: 'etc_solar_antler',
    name: 'Apollo Sun-Crystal',
    category: 'etc',
    rarity: 'rare',
    icon: '☀️',
    description: 'Warm golden crystal dropped during Apollo’s Sunbloom.',
    priceCopper: 140,
    stackable: true,
  },
  etc_stygian_shard: {
    id: 'etc_stygian_shard',
    name: 'Stygian Lantern Shard',
    category: 'etc',
    rarity: 'rare',
    icon: '🔮',
    description: 'Cold underworld crystal from a Stygian Shade.',
    priceCopper: 125,
    stackable: true,
  },
  etc_storm_feather: {
    id: 'etc_storm_feather',
    name: 'Zeus Lightning Feather',
    category: 'etc',
    rarity: 'mythic',
    icon: '⚡',
    description: 'Crackling pinion feather dropped by Zeus’s Storm Eagle.',
    priceCopper: 260,
    stackable: true,
  },
  etc_hellhound_ember: {
    id: 'etc_hellhound_ember',
    name: 'Cerberus Ember Fang',
    category: 'etc',
    rarity: 'rare',
    icon: '🔥',
    description: 'Warm smoking fang from a nocturnal Underworld Hound.',
    priceCopper: 220,
    stackable: true,
  },
};

// Fix sandal icon cleanly
ITEMS.sh_traveler_sandals.icon = '🩴';

export interface MonsterDropEntry {
  itemId: string;
  chance: number; // 0..1
}

export const MONSTER_DROP_TABLES: Record<MonsterKind, MonsterDropEntry[]> = {
  aegean_shellback: [
    { itemId: 'etc_spiral_shell', chance: 0.68 },
    { itemId: 'use_hp_nectar', chance: 0.18 },
    { itemId: 'wp_copper_dagger', chance: 0.02 },
    { itemId: 'hd_laurel_wreath', chance: 0.015 },
    { itemId: 'gl_leather_wraps', chance: 0.025 },
  ],
  acorn_sprite: [
    { itemId: 'etc_acorn_cap', chance: 0.68 },
    { itemId: 'use_hp_nectar', chance: 0.2 },
    { itemId: 'bk_solar_bolt', chance: 0.028 },
    { itemId: 'wp_copper_dagger', chance: 0.025 },
    { itemId: 'wp_bronze_gladius', chance: 0.012 },
    { itemId: 'cp_spartan_cloak', chance: 0.015 },
  ],
  olive_slime: [
    { itemId: 'etc_ambrosia_jelly', chance: 0.68 },
    { itemId: 'use_mp_ambrosia', chance: 0.2 },
    { itemId: 'bk_frost_nova', chance: 0.03 },
    { itemId: 'wp_bronze_gladius', chance: 0.018 },
    { itemId: 'tp_ranger_jerkin', chance: 0.016 },
    { itemId: 'bt_ranger_trousers', chance: 0.016 },
  ],
  dryad_sapling: [
    { itemId: 'etc_dryad_bark', chance: 0.68 },
    { itemId: 'bk_verdant_thorns', chance: 0.03 },
    { itemId: 'hd_ranger_hood', chance: 0.018 },
    { itemId: 'cp_dodona_mantle', chance: 0.018 },
  ],
  sylvan_wisp: [
    { itemId: 'etc_wisp_spark', chance: 0.68 },
    { itemId: 'use_mp_ambrosia', chance: 0.22 },
    { itemId: 'bk_chain_lightning', chance: 0.03 },
    { itemId: 'hd_oracle_circlet', chance: 0.016 },
    { itemId: 'wp_helios_staff', chance: 0.012 },
  ],
  fawn_satyr: [
    { itemId: 'etc_satyr_flute', chance: 0.68 },
    { itemId: 'use_hermes_draught', chance: 0.18 },
    { itemId: 'bk_verdant_thorns', chance: 0.032 },
    { itemId: 'wp_artemis_bow', chance: 0.014 },
    { itemId: 'sh_hermes_boots', chance: 0.008 },
  ],
  clay_automaton: [
    { itemId: 'etc_terracotta_core', chance: 0.7 },
    { itemId: 'bk_ember_storm', chance: 0.03 },
    { itemId: 'hd_spartan_helm', chance: 0.015 },
    { itemId: 'sh_bronze_greaves', chance: 0.018 },
    { itemId: 'gl_bronze_bracers', chance: 0.016 },
  ],
  harpy_fledgling: [
    { itemId: 'etc_harpy_plume', chance: 0.7 },
    { itemId: 'use_olympian_elixir', chance: 0.14 },
    { itemId: 'bk_chain_lightning', chance: 0.032 },
    { itemId: 'cp_aether_wings', chance: 0.009 },
  ],
  mini_minotaur: [
    { itemId: 'etc_minotaur_horn', chance: 0.92 },
    { itemId: 'use_olympian_elixir', chance: 0.45 },
    { itemId: 'bk_titan_quake', chance: 0.14 },
    { itemId: 'wp_minotaur_labrys', chance: 0.08 },
    { itemId: 'ov_oracle_robe', chance: 0.06 },
  ],
  lunar_moth: [
    { itemId: 'etc_lunar_dust', chance: 0.75 },
    { itemId: 'use_mp_ambrosia', chance: 0.28 },
    { itemId: 'bk_shadow_blink', chance: 0.05 },
    { itemId: 'cp_shadow_shroud', chance: 0.025 },
  ],
  naiad_slime: [
    { itemId: 'etc_naiad_pearl', chance: 0.75 },
    { itemId: 'use_mp_ambrosia', chance: 0.26 },
    { itemId: 'bk_frost_nova', chance: 0.055 },
    { itemId: 'hd_oracle_circlet', chance: 0.022 },
  ],
  sun_sprite: [
    { itemId: 'etc_solar_antler', chance: 0.8 },
    { itemId: 'use_olympian_elixir', chance: 0.25 },
    { itemId: 'bk_sacred_mend', chance: 0.055 },
    { itemId: 'sh_hermes_boots', chance: 0.02 },
  ],
  stygian_shade: [
    { itemId: 'etc_stygian_shard', chance: 0.75 },
    { itemId: 'bk_shadow_blink', chance: 0.055 },
    { itemId: 'tp_shadow_vest', chance: 0.024 },
    { itemId: 'wp_shadow_kukri', chance: 0.02 },
  ],
  storm_eagle: [
    { itemId: 'etc_storm_feather', chance: 0.8 },
    { itemId: 'bk_chain_lightning', chance: 0.06 },
    { itemId: 'gl_storm_gauntlets', chance: 0.028 },
    { itemId: 'cp_aether_wings', chance: 0.015 },
  ],
  cerberus_pup: [
    { itemId: 'etc_hellhound_ember', chance: 0.8 },
    { itemId: 'bk_ember_storm', chance: 0.06 },
    { itemId: 'wp_phalanx_spear', chance: 0.024 },
    { itemId: 'hd_spartan_helm', chance: 0.024 },
  ],
  tide_crab: [
    { itemId: 'etc_spiral_shell', chance: 0.7 },
    { itemId: 'use_hp_nectar', chance: 0.2 },
    { itemId: 'wp_copper_dagger', chance: 0.022 },
    { itemId: 'gl_leather_wraps', chance: 0.02 },
  ],
  coral_puffer: [
    { itemId: 'etc_naiad_pearl', chance: 0.68 },
    { itemId: 'use_hp_nectar', chance: 0.2 },
    { itemId: 'bk_frost_nova', chance: 0.03 },
    { itemId: 'wp_bronze_gladius', chance: 0.015 },
  ],
  tide_serpent: [
    { itemId: 'etc_naiad_pearl', chance: 0.65 },
    { itemId: 'use_hp_nectar', chance: 0.2 },
    { itemId: 'bk_frost_nova', chance: 0.032 },
    { itemId: 'wp_bronze_gladius', chance: 0.016 },
  ],
  siren_seahorse: [
    { itemId: 'etc_naiad_pearl', chance: 0.72 },
    { itemId: 'use_mp_ambrosia', chance: 0.25 },
    { itemId: 'bk_sacred_mend', chance: 0.03 },
    { itemId: 'hd_oracle_circlet', chance: 0.016 },
  ],
  abyssal_jelly: [
    { itemId: 'etc_naiad_pearl', chance: 0.72 },
    { itemId: 'use_mp_ambrosia', chance: 0.24 },
    { itemId: 'bk_chain_lightning', chance: 0.035 },
    { itemId: 'hd_oracle_circlet', chance: 0.018 },
  ],
  deep_angler: [
    { itemId: 'etc_stygian_shard', chance: 0.75 },
    { itemId: 'use_olympian_elixir', chance: 0.18 },
    { itemId: 'bk_shadow_blink', chance: 0.035 },
    { itemId: 'wp_helios_staff', chance: 0.016 },
  ],
  leviathan_spawn: [
    { itemId: 'etc_naiad_pearl', chance: 0.92 },
    { itemId: 'use_olympian_elixir', chance: 0.45 },
    { itemId: 'bk_deluge_wave', chance: 0.14 },
    { itemId: 'cp_aether_wings', chance: 0.06 },
  ],
  leviathan_whale: [
    { itemId: 'etc_naiad_pearl', chance: 1.0 },
    { itemId: 'use_olympian_elixir', chance: 0.85 },
    { itemId: 'bk_deluge_wave', chance: 0.35 },
    { itemId: 'wp_minotaur_labrys', chance: 0.12 },
    { itemId: 'cp_covenant_rainbow', chance: 0.1 },
  ],
};

// ================= GRIMOIRE SPELL QUESTS (AVAILABLE FROM MENTORS & SAGES) =================
export const GRIMOIRE_QUESTS: QuestDef[] = [
  {
    id: 'q_grimoire_solar_bolt',
    title: 'Elder’s First Hunt',
    description: 'Defeat 5 monsters to prove your courage and receive the ancient Grimoire of Solar Bolt.',
    reqMonstersDefeated: 5,
    rewardItemId: 'bk_solar_bolt',
    rewardCopper: 40,
    rewardExp: 30,
  },
  {
    id: 'q_grimoire_sacred_mend',
    title: 'Shells of the Ancient Shore',
    description: 'Reach Level 2 and bring 3 Terracotta Spiral Shells (loot with [Z]) to earn the Grimoire of Sacred Mend.',
    reqLevel: 2,
    reqItemId: 'etc_spiral_shell',
    reqItemQty: 3,
    rewardItemId: 'bk_sacred_mend',
    rewardCopper: 65,
    rewardExp: 60,
  },
  {
    id: 'q_grimoire_titan_quake',
    title: 'Trial of the Ancient Hero',
    description: 'Reach Level 4 and defeat 20 monsters across the ancient lands to unlock the mythic Grimoire of Titan Quake.',
    reqLevel: 4,
    reqMonstersDefeated: 20,
    rewardItemId: 'bk_titan_quake',
    rewardCopper: 150,
    rewardExp: 140,
  },
];

export const SHOP_CATALOG_IDS: string[] = [
  'use_hp_nectar',
  'use_mp_ambrosia',
  'use_hermes_draught',
  'use_olympian_elixir',
  'wp_copper_dagger',
  'wp_bronze_gladius',
  'wp_phalanx_spear',
  'wp_helios_staff',
  'wp_artemis_bow',
  'wp_shadow_kukri',
  'hd_laurel_wreath',
  'hd_spartan_helm',
  'hd_oracle_hat',
  'hd_hermes_cap',
  'hd_oracle_circlet',
  'cp_spartan_cloak',
  'cp_aether_wings',
  'tp_bronze_cuirass',
  'bt_pteruges_kilt',
  'ov_oracle_robe',
  'gl_bronze_bracers',
  'sh_bronze_greaves',
  'sh_hermes_boots',
];

export interface EquipmentBonuses {
  atk: number;
  def: number;
  str: number;
  dex: number;
  int: number;
  luk: number;
  maxHp: number;
  maxMp: number;
  speed: number;
}

export function computeEquipmentBonuses(equipment?: EquipmentLoadout): EquipmentBonuses {
  const totals: EquipmentBonuses = {
    atk: 0,
    def: 0,
    str: 0,
    dex: 0,
    int: 0,
    luk: 0,
    maxHp: 0,
    maxMp: 0,
    speed: 0,
  };
  if (!equipment) return totals;

  const slots: EquipSlot[] = ['head', 'cape', 'overall', 'top', 'bottom', 'gloves', 'shoes', 'weapon'];
  for (const s of slots) {
    const id = equipment[s];
    if (!id) continue;
    const def = ITEMS[id];
    if (!def?.stats) continue;
    totals.atk += def.stats.atk ?? 0;
    totals.def += def.stats.def ?? 0;
    totals.str += def.stats.str ?? 0;
    totals.dex += def.stats.dex ?? 0;
    totals.int += def.stats.int ?? 0;
    totals.luk += def.stats.luk ?? 0;
    totals.maxHp += def.stats.maxHp ?? 0;
    totals.maxMp += def.stats.maxMp ?? 0;
    totals.speed += def.stats.speed ?? 0;
  }
  return totals;
}

/**
 * Future Cosmetic Look System Seam:
 * Resolves the final visible equipment per slot by letting any equipped cosmetic
 * override the underlying stat equipment without changing combat stats!
 */
export function resolveVisualEquipment(
  equipment?: EquipmentLoadout,
  cosmetics?: EquipmentLoadout
): EquipmentLoadout {
  const result: EquipmentLoadout = { ...(equipment ?? {}) };
  if (!cosmetics) return result;

  // Cosmetic overall visually masks top & bottom too
  if (cosmetics.overall) {
    result.overall = cosmetics.overall;
    delete result.top;
    delete result.bottom;
  } else if (cosmetics.top || cosmetics.bottom) {
    delete result.overall;
    if (cosmetics.top) result.top = cosmetics.top;
    if (cosmetics.bottom) result.bottom = cosmetics.bottom;
  }

  for (const slot of ['head', 'cape', 'gloves', 'shoes', 'weapon'] as EquipSlot[]) {
    if (cosmetics[slot]) result[slot] = cosmetics[slot];
  }
  return result;
}

export function createInventoryItem(itemId: string, quantity = 1): InventoryItem {
  return {
    uid: `it_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    itemId,
    quantity,
  };
}

export function addItemToInventory(
  inventory: InventoryItem[],
  itemId: string,
  quantity = 1
): void {
  const def = ITEMS[itemId];
  if (!def) return;
  if (def.stackable) {
    const existing = inventory.find((i) => i.itemId === itemId);
    if (existing) {
      existing.quantity += quantity;
      return;
    }
  }
  if (def.stackable) {
    inventory.push(createInventoryItem(itemId, quantity));
  } else {
    for (let i = 0; i < quantity; i++) {
      inventory.push(createInventoryItem(itemId, 1));
    }
  }
}

export function countInventoryItem(inventory: InventoryItem[], itemId: string): number {
  return inventory
    .filter((i) => i.itemId === itemId)
    .reduce((sum, i) => sum + i.quantity, 0);
}

export function consumeInventoryItem(inventory: InventoryItem[], itemId: string, amount = 1): boolean {
  const idx = inventory.findIndex((i) => i.itemId === itemId && i.quantity > 0);
  if (idx < 0) return false;
  inventory[idx].quantity -= amount;
  if (inventory[idx].quantity <= 0) {
    inventory.splice(idx, 1);
  }
  return true;
}

export function getWeaponHandedness(equipment?: EquipmentLoadout): WeaponHandedness {
  const id = equipment?.weapon;
  if (!id) return '1H';
  return ITEMS[id]?.handedness ?? '1H';
}
