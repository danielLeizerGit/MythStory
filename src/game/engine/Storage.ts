import { expRequiredForLevel } from '../constants';
import { FAITHS, getSkillById, getStarterFaithSkillId } from '../faiths';
import { addItemToInventory } from '../items';
import { CharacterSave } from '../types';

const STORAGE_KEY = 'aethelia_mythic_characters_v1';

/**
 * Ensures older saved characters smoothly migrate to the new
 * Faith + Open Skill Tree + Copper/Silver/Gold + Inventory + Equipment schema.
 */
export function migrateCharacterSave(raw: CharacterSave): CharacterSave {
  const c: CharacterSave = { ...raw };
  if (!c.faith || !FAITHS[c.faith]) {
    c.faith = c.appearance?.faith && FAITHS[c.appearance.faith] ? c.appearance.faith : 'greek';
  }
  c.appearance = { ...c.appearance, faith: c.faith };

  const starterSkill = getStarterFaithSkillId(c.faith);
  if (!c.skillLevels) c.skillLevels = { basic_strike: 1 };
  if (!c.skillLevels[starterSkill]) {
    c.skillLevels[starterSkill] = 1;
  }
  if (!c.skillExp || typeof c.skillExp !== 'object') {
    c.skillExp = {};
  }
  if (!Array.isArray(c.hotbarSkills) || c.hotbarSkills.length !== 4) {
    c.hotbarSkills = [starterSkill, null, null, null];
    c.skillPoints = Math.max(1, c.skillPoints ?? 0);
  } else {
    // Clear any legacy skill IDs removed when transitioning to Weapon Mastery & Grimoires
    c.hotbarSkills = c.hotbarSkills.map((sid) => (sid && getSkillById(sid) ? sid : null));
  }
  if (typeof c.copper !== 'number') {
    c.copper = typeof c.drachma === 'number' ? c.drachma : 150;
  }
  if (!Array.isArray(c.inventory)) {
    c.inventory = [];
    const hp = typeof c.hpPotions === 'number' ? c.hpPotions : 6;
    const mp = typeof c.mpPotions === 'number' ? c.mpPotions : 4;
    if (hp > 0) addItemToInventory(c.inventory, 'use_hp_nectar', hp);
    if (mp > 0) addItemToInventory(c.inventory, 'use_mp_ambrosia', mp);
    addItemToInventory(c.inventory, 'etc_kythera_seal', 1);
  }
  // Sync EXP curve so existing characters immediately use the updated progression requirements
  c.maxExp = expRequiredForLevel(c.level);
  if (c.exp >= c.maxExp) {
    c.exp = Math.max(0, c.maxExp - 1);
  }
  if (!c.equipment || typeof c.equipment !== 'object') {
    c.equipment = { ...(FAITHS[c.faith]?.starterEquipment ?? { overall: 'ov_hellenic_chiton', shoes: 'sh_traveler_sandals', weapon: 'wp_olive_club' }) };
  }
  if (!c.cosmetics) {
    c.cosmetics = {};
  }
  if (!Array.isArray(c.storyEventsCompleted)) {
    c.storyEventsCompleted = [];
  }
  if (typeof c.floodStageUnlocked !== 'number' || c.floodStageUnlocked < 1) {
    c.floodStageUnlocked = 1;
  }
  return c;
}

export function loadCharacters(): CharacterSave[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(migrateCharacterSave) : [];
  } catch {
    return [];
  }
}

export function saveCharacters(list: CharacterSave[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

export function upsertCharacter(character: CharacterSave): CharacterSave[] {
  const list = loadCharacters();
  const idx = list.findIndex((c) => c.id === character.id);
  if (idx >= 0) {
    list[idx] = character;
  } else {
    list.push(character);
  }
  saveCharacters(list);
  return list;
}

export function deleteCharacter(id: string): CharacterSave[] {
  const list = loadCharacters().filter((c) => c.id !== id);
  saveCharacters(list);
  return list;
}
