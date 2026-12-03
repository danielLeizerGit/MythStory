export type Gender = 'male' | 'female';

export type RaceId = 'hellenian' | 'titanborn' | 'nymph' | 'sylvan' | 'aetherian';

export type FaithCategory = 'monotheism' | 'polytheism';

export type FaithId =
  | 'judaism'
  | 'christianity'
  | 'islam'
  | 'greek'
  | 'nordic'
  | 'egyptian'
  | 'hindu'
  | 'celtic'
  | 'shinto';

export type SkillBranchId = 'faith' | 'mastery' | 'grimoire';

export interface FaithBonusStats {
  str?: number;
  dex?: number;
  int?: number;
  luk?: number;
  atk?: number;
  def?: number;
  maxHp?: number;
  maxMp?: number;
  maxMpPct?: number;
  speed?: number;
  critBonus?: number;
  attackPowerMult?: number; // e.g. Islam +15% Attack Power
  magicPowerMult?: number; // e.g. Judaism +15% Arcane/Faith Power
  healingPowerMult?: number; // e.g. Christianity +40% Healing Power
  regenMult?: number;
  cooldownMult?: number;
  coinDropMult?: number;
}

export interface FaithDef {
  id: FaithId;
  category: FaithCategory;
  name: string;
  title: string;
  emblem: string;
  color: string;
  startMapId: string;
  homelandName: string;
  starterEquipment: EquipmentLoadout;
  summary: string;
  lore: string;
  bonuses: FaithBonusStats;
}

export type JobId = 'beginner' | 'hoplite' | 'oracle' | 'artemisian' | 'shadowblade';

export type TimePhase = 'dawn' | 'day' | 'dusk' | 'night';

export type WeatherType = 'clear' | 'rain' | 'storm' | 'fog' | 'sunbloom';

export type SkillElement = 'physical' | 'solar' | 'lunar' | 'storm' | 'shadow' | 'nature';

export interface SkillEnvSynergy {
  preferredTimes?: TimePhase[];
  preferredWeathers?: WeatherType[];
  damageMult?: number; // e.g. 1.25 for +25% damage
  mpCostMult?: number; // e.g. 0.75 for -25% MP cost
  cooldownMult?: number; // e.g. 0.85 for -15% cooldown
  label: string;
}

export interface WeatherWarning {
  targetWeather: WeatherType;
  secondsRemaining: number;
  totalSeconds: number;
  severity: 'info' | 'caution' | 'severe';
  title: string;
  detail: string;
}

export interface EnvironmentState {
  hour: number; // 0..24 floating mythic clock
  dayCount: number;
  phase: TimePhase;
  weather: WeatherType;
  weatherIntensity: number; // 0..1 smooth blend
  weatherTimer: number;
  lightningFlash: number; // 0..1 flash pulse during storms
  timeScale: number; // base mythic hours per real second
  speedMultiplier: number; // 0 = paused, 1 = normal, 5, 20, 60
  pendingWarning: WeatherWarning | null;
}

export type PoseState =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'climb'
  | 'prone'
  | 'sit'
  | 'attack'
  | 'hit';

export interface CharacterAppearance {
  name: string;
  gender: Gender;
  race: RaceId;
  faith: FaithId;
  skinColor: string;
  hairStyle: number;
  hairColor: string;
  eyeStyle: number;
  eyeColor: string;
  outfitStyle: number;
  outfitColor: string;
  outfitAccent: string;
}

export interface PlayerStats {
  str: number;
  dex: number;
  int: number;
  luk: number;
}

export type ItemCategory = 'equip' | 'use' | 'etc';

export type EquipSlot =
  | 'head'
  | 'cape'
  | 'overall'
  | 'top'
  | 'bottom'
  | 'gloves'
  | 'shoes'
  | 'weapon';

export type WeaponHandedness = '1H' | '2H';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'mythic';

export interface ItemStatBonus {
  atk?: number;
  def?: number;
  str?: number;
  dex?: number;
  int?: number;
  luk?: number;
  maxHp?: number;
  maxMp?: number;
  speed?: number;
}

export interface ItemUseEffect {
  hpRestorePct?: number;
  hpFlat?: number;
  mpRestorePct?: number;
  mpFlat?: number;
  speedBuffSeconds?: number;
  teachesSpellId?: string; // Grimoire book that unlocks a spell or grants Skill EXP!
}

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  slot?: EquipSlot;
  handedness?: WeaponHandedness;
  rarity: ItemRarity;
  icon: string;
  description: string;
  stats?: ItemStatBonus;
  priceCopper: number; // 100 copper = 1 silver, 100 silver = 1 gold
  stackable?: boolean;
  useEffect?: ItemUseEffect;
  visualKey?: string;
  visualColor?: string;
  visualAccent?: string;
}

export interface InventoryItem {
  uid: string;
  itemId: string;
  quantity: number;
}

export type EquipmentLoadout = Partial<Record<EquipSlot, string>>;

export interface CharacterSave {
  id: string;
  appearance: CharacterAppearance;
  /** Chosen religion / pantheon faith (replaces rigid normal classes!) */
  faith: FaithId;
  /** Optional Lv.10 Devotion Ascension title chosen from Oracle Pythia */
  devotionTitle?: string;
  /** Legacy job field kept for smooth save migration */
  job: JobId;
  level: number;
  exp: number;
  maxExp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  stats: PlayerStats;
  statPoints: number;
  skillPoints: number;
  skillLevels: Record<string, number>;
  /** Usage-based Skill Mastery EXP per skill — using any skill makes it grow stronger! */
  skillExp: Record<string, number>;
  /** 4 customizable active skill hotbar slots (keys 1, 2, 3, 4) — mix ANY unlocked skills! */
  hotbarSkills: (string | null)[];
  /** Total money stored in copper (100 copper = 1 silver, 100 silver = 1 gold) */
  copper: number;
  /** Legacy field preserved for backward save migration */
  drachma?: number;
  hpPotions?: number;
  mpPotions?: number;
  inventory: InventoryItem[];
  equipment: EquipmentLoadout;
  /** Future Cosmetic Look System override layer (renders visually over stat gear!) */
  cosmetics?: EquipmentLoadout;
  mapId: string;
  x: number;
  y: number;
  questsCompleted: string[];
  /** World-Event Story Chronicles completed (e.g. Biblical Great Deluge events) */
  storyEventsCompleted?: string[];
  /** Highest Great Deluge stage reached (1..15) */
  floodStageUnlocked?: number;
  monstersDefeated: number;
  tutorialStep?: number;
  tutorialKills?: number;
  createdAt: number;
}

export interface RaceDef {
  id: RaceId;
  name: string;
  title: string;
  description: string;
  defaultSkins: string[];
  earStyle: 'human' | 'pointed' | 'long_fae';
  hasHorns?: boolean;
  hasHalo?: boolean;
  hasRuneMark?: boolean;
  bonusText: string;
}

export interface SkillDef {
  id: string;
  name: string;
  branch: SkillBranchId;
  faithOnly?: FaithId;
  /** 'tree' = Religion & Weapon Mastery (unlock/rank via SP + usage EXP); 'grimoire' = learned ONLY from Grimoire books + usage EXP */
  unlockSource?: 'tree' | 'grimoire';
  mpCost: number;
  cooldown: number; // seconds
  damageMult: number;
  range: number;
  hits: number;
  kind: 'melee' | 'projectile' | 'aoe' | 'buff' | 'dash' | 'heal' | 'passive';
  healPct?: number;
  element: SkillElement;
  scalingStat?: 'str' | 'dex' | 'int' | 'luk' | 'best';
  weaponMatch?: string[]; // Equipped weapon visualKeys boosted by this Weapon Mastery passive
  passiveBonusPerLv?: {
    dmgPct?: number;
    critPct?: number;
    mpSavePct?: number;
  };
  grimoireHint?: string; // Where to drop or quest this Grimoire spell book
  maxLevel: number;
  reqLevel?: number;
  envSynergy?: SkillEnvSynergy;
  color: string;
  icon: string;
  description: string;
}

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  reqMonstersDefeated?: number;
  reqLevel?: number;
  reqItemId?: string;
  reqItemQty?: number;
  rewardItemId: string;
  rewardCopper: number;
  rewardExp: number;
}

export interface JobDef {
  id: JobId;
  name: string;
  mythicTitle: string;
  primaryStat: keyof PlayerStats;
  weaponType: 'club' | 'spear' | 'staff' | 'bow' | 'daggers';
  color: string;
  emblem: string;
  description: string;
  bonuses: string;
}

export type PlatformStyle =
  | 'grass_earth'
  | 'marble'
  | 'world_tree'
  | 'titan_stone'
  | 'wood_bridge'
  | 'limestone'
  | 'sandstone'
  | 'nordic_snow'
  | 'wood_shrine'
  | 'ark_timber'
  | 'flood_stone';

export interface Platform {
  x: number;
  y: number;
  width: number;
  height: number;
  oneWay?: boolean;
  style: PlatformStyle;
  hasWalls?: boolean;
  depth?: number;
}

export interface Ladder {
  x: number;
  topY: number;
  bottomY: number;
  style: 'rope_ladder' | 'vine' | 'rope' | 'marble_chain';
}

export interface Portal {
  id: string;
  x: number;
  y: number;
  targetMapId: string;
  targetX: number;
  targetY: number;
  label: string;
}

export type PropKind =
  | 'temple_helios'
  | 'market_stall'
  | 'olive_tree'
  | 'autumn_tree'
  | 'cypress_tree'
  | 'giant_tree_trunk'
  | 'doric_column'
  | 'broken_column'
  | 'griffin_statue'
  | 'titan_head'
  | 'brazier'
  | 'signpost'
  | 'waterfall'
  | 'amphora_cluster'
  | 'rune_obelisk'
  | 'fountain'
  | 'shrine_arch'
  | 'sky_chariot'
  | 'mailbox_shrine'
  | 'bush'
  | 'flower_patch'
  // Historical Ancient Homeland Architecture & Nature Props
  | 'judean_sanctuary'
  | 'judean_house'
  | 'desert_palm'
  | 'caravan_tent'
  | 'nordic_longhouse'
  | 'pine_tree'
  | 'egypt_obelisk'
  | 'egypt_pylon'
  | 'indian_temple'
  | 'celtic_dolmen'
  | 'torii_gate'
  | 'sakura_tree'
  | 'stone_lantern'
  // Great Deluge (Biblical Flood Water World) Architecture & Event Props
  | 'noah_ark_hull'
  | 'valley_bell'
  | 'ark_hatch'
  | 'storm_beacon'
  | 'dove_shrine'
  | 'covenant_altar'
  | 'sunken_column'
  | 'olive_branch_tree'
  | 'sea_kelp'
  | 'coral_arch';

export interface MapProp {
  kind: PropKind;
  x: number;
  y: number;
  scale?: number;
  flipX?: boolean;
  layer?: 'back' | 'mid' | 'front';
  variant?: number;
  label?: string;
}

export type NpcRole = 'job_master' | 'guide' | 'merchant' | 'stylist' | 'courier' | 'mentor' | 'chronicle';

export interface NpcDef {
  id: string;
  name: string;
  title: string;
  role: NpcRole;
  x: number;
  y: number;
  facing: 1 | -1;
  bubbleText: string;
  dialogLines: string[];
  appearance: CharacterAppearance;
}

export type MonsterKind =
  | 'aegean_shellback'
  | 'acorn_sprite'
  | 'olive_slime'
  | 'dryad_sapling'
  | 'sylvan_wisp'
  | 'fawn_satyr'
  | 'clay_automaton'
  | 'harpy_fledgling'
  | 'mini_minotaur'
  // Cycle-exclusive Mythic Monsters (Day/Night & Weather)
  | 'lunar_moth'
  | 'stygian_shade'
  | 'cerberus_pup'
  | 'naiad_slime'
  | 'storm_eagle'
  | 'sun_sprite'
  // Great Deluge Water-World Monsters
  | 'tide_crab'
  | 'coral_puffer'
  | 'tide_serpent'
  | 'siren_seahorse'
  | 'abyssal_jelly'
  | 'deep_angler'
  | 'leviathan_spawn'
  | 'leviathan_whale';

export interface MonsterSpecies {
  kind: MonsterKind;
  name: string;
  level: number;
  maxHp: number;
  exp: number;
  drachmaMin: number;
  drachmaMax: number;
  touchDamage: number;
  speed: number;
  width: number;
  height: number;
  primaryColor: string;
  secondaryColor: string;
  floating?: boolean;
  boss?: boolean;
  glowColor?: string;
  cycleTag?: string; // e.g. 'Night', 'Rain', 'Storm', 'Sunbloom'
}

export interface MonsterSpawnZone {
  kind: MonsterKind;
  minX: number;
  maxX: number;
  y: number;
  count: number;
  /** Optional Day/Night restriction: only active during these phases */
  timeFilter?: TimePhase[];
  /** Optional Weather restriction: only active during these weathers */
  weatherFilter?: WeatherType[];
}

export interface WorldEventTrigger {
  id: string;
  eventKey: string; // Stored in character.storyEventsCompleted when activated
  x: number;
  y: number;
  propKind: PropKind;
  promptLabel: string;
  completedLabel: string;
  bannerTitle: string;
  narrativeText: string;
  rewardExp?: number;
  rewardCopper?: number;
  vfxKind?: 'bell' | 'seal' | 'beacon' | 'dove' | 'rainbow';
}

export interface WorldMapDef {
  id: string;
  name: string;
  subtitle: string;
  region: string;
  width: number;
  height: number;
  safeZone: boolean;
  theme:
    | 'sanctum'
    | 'split_road'
    | 'world_tree'
    | 'titan_ruins'
    | 'judea'
    | 'arabia'
    | 'nordic'
    | 'egypt'
    | 'india'
    | 'celtic'
    | 'japan'
    | 'flood_valley'
    | 'flood_ocean'
    | 'flood_underwater'
    | 'flood_ararat';
  bgImage: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  ambientParticles: 'petals' | 'butterflies' | 'sunmotes' | 'embers' | 'rain_spray' | 'underwater_bubbles';
  hasSunbeams?: boolean;
  /** True for submerged underground Aqua-Road style stages with free 360° swimming physics! */
  isUnderwater?: boolean;
  /** Y coordinate of live animated rising floodwater surface across the stage */
  waterSurfaceY?: number;
  /** Draws a giant luminous Covenant Rainbow across the sky (Mount Ararat finale!) */
  hasRainbow?: boolean;
  /** World-event stage number (1..15) for The Great Deluge */
  stageNumber?: number;
  /** Interactive World-Event objects inside this map (activated with [F] or click) */
  eventTriggers?: WorldEventTrigger[];
  worldMapPos: { xPct: number; yPct: number };
  levelRange: string;
  spawnX: number;
  spawnY: number;
  platforms: Platform[];
  ladders: Ladder[];
  portals: Portal[];
  props: MapProp[];
  npcs: NpcDef[];
  spawns: MonsterSpawnZone[];
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  stroke: string;
  size: number;
  life: number;
  maxLife: number;
  isCrit?: boolean;
  isBanner?: boolean;
}

export interface DropItem {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 'money' auto-picks up on walkover; 'item' strictly requires pressing Z! */
  kind: 'money' | 'item';
  amount: number; // copper amount for money, or stack quantity for item
  itemId?: string;
  life: number;
  grounded: boolean;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  glow: string;
  damage: number;
  isCrit: boolean;
  pierce: number;
  hitIds: Set<number>;
  life: number;
  style: 'pebble' | 'sunbolt' | 'arrow' | 'chakram' | 'wave';
  skillId?: string;
  /** True for projectiles spawned from remote party allies (renders & sparks visually without double-dealing damage) */
  visualOnly?: boolean;
}

export interface SyncedProjectileSpawn {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  glow: string;
  pierce: number;
  life: number;
  style: Projectile['style'];
}

export interface VisualEffect {
  id: number;
  x: number;
  y: number;
  kind:
    | 'slash'
    | 'spear_thrust'
    | 'sun_nova'
    | 'arrow_burst'
    | 'shadow_cross'
    | 'level_up'
    | 'hit_spark'
    | 'portal_flash'
    | 'heal'
    | 'summon_mist';
  facing: 1 | -1;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface MonsterEntity {
  id: number;
  kind: MonsterKind;
  species: MonsterSpecies;
  zoneIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeMinX: number;
  homeMaxX: number;
  homeY: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  state: 'idle' | 'walk' | 'hurt' | 'dead';
  stateTimer: number;
  animTime: number;
  hurtFlash: number;
  respawnTimer: number;
  aggroTimer: number;
  timeFilter?: TimePhase[];
  weatherFilter?: WeatherType[];
  /** Smooth Guest-side interpolation targets from Party Host authoritative sync */
  syncTargetX?: number;
  syncTargetY?: number;
  syncTimer?: number;
}

export interface RemotePlayerSnapshot {
  id: string;
  appearance: CharacterAppearance;
  equipment?: EquipmentLoadout;
  cosmetics?: EquipmentLoadout;
  faith: FaithId;
  job: JobId;
  level: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  mapId: string;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  facing: 1 | -1;
  pose: PoseState;
  animTime: number;
  attackProgress?: number;
  attackSeq?: number;
  isHost?: boolean;
  chatText?: string;
  chatUntil?: number;
  lastSeen?: number;
}

export interface PartyChatMessage {
  id: string;
  senderName: string;
  senderEmblem: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface PartySettings {
  shareExp: boolean;
  shareMoney: boolean;
}

export interface PartyStateSnapshot {
  role: 'solo' | 'host' | 'guest';
  status: 'idle' | 'connecting' | 'connected' | 'error';
  roomCode: string;
  inviteUrl: string;
  transport: 'none' | 'webrtc' | 'local_tab';
  errorText?: string;
  settings: PartySettings;
  members: RemotePlayerSnapshot[];
  chat: PartyChatMessage[];
}

export interface SyncedMonsterSnapshot {
  kind: MonsterKind;
  zoneIndex: number;
  x: number;
  y: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  state: 'idle' | 'walk' | 'hurt' | 'dead';
}

export interface NetworkAdapter {
  mode: 'solo' | 'lan' | 'p2p';
  broadcastPlayerState(snapshot: RemotePlayerSnapshot, forceImmediate?: boolean): void;
  getRemotePlayers(mapId: string): RemotePlayerSnapshot[];
  getSameMapPartyCount(mapId: string): number;
  isPartyActive(): boolean;
  isPartyHost(): boolean;
  isPartyGuest(): boolean;
  getPartySettings(): PartySettings;
  broadcastPartyExp(mapId: string, amount: number, sourceName: string, monsterName: string): void;
  broadcastPartyMoney(mapId: string, copperAmount: number, sourceName: string): void;
  broadcastMonsterHit(
    mapId: string,
    zoneIndex: number,
    kind: MonsterKind,
    mx: number,
    my: number,
    dmg: number,
    isCrit: boolean
  ): void;
  broadcastSkillVfx(
    mapId: string,
    x: number,
    y: number,
    kind: VisualEffect['kind'],
    color: string,
    facing: 1 | -1,
    scale: number
  ): void;
  broadcastProjectileSpawn(mapId: string, projectiles: SyncedProjectileSpawn[]): void;
  broadcastStoryEvent(mapId: string, eventKey: string, triggeredBy: string): void;
  broadcastEnvSync(env: EnvironmentState): void;
  broadcastLightning(): void;
  broadcastMonstersSync(mapId: string, monsters: SyncedMonsterSnapshot[]): void;
  broadcastHostProgress(floodStageUnlocked: number): void;
}
