import { soundEngine } from '../audio/SoundEngine';
import {
  expRequiredForLevel,
  JOBS,
  MONSTER_SPECIES,
  PHYSICS,
} from '../constants';
import {
  FAITHS,
  getDuplicateGrimoireBonusExp,
  getMatchingWeaponMastery,
  getSkillById,
  skillExpRequiredForRank,
} from '../faiths';
import { drawChibiCharacter } from '../graphics/ChibiRenderer';
import { drawMonster } from '../graphics/MonsterRenderer';
import {
  drawCovenantRainbow,
  drawFloodWaters,
  drawLadder,
  drawMapProp,
  drawPlatform,
  drawPortal,
  drawUnderwaterAtmosphere,
} from '../graphics/TilesetAndProps';
import {
  addItemToInventory,
  computeEquipmentBonuses,
  consumeInventoryItem,
  countInventoryItem,
  formatCurrencyText,
  GRIMOIRE_QUESTS,
  ITEMS,
  MONSTER_DROP_TABLES,
} from '../items';
import {
  CharacterSave,
  DropItem,
  EnvironmentState,
  EquipSlot,
  FloatingText,
  JobId,
  MonsterEntity,
  MonsterKind,
  NetworkAdapter,
  NpcDef,
  PartySettings,
  Platform,
  PoseState,
  Projectile,
  RemotePlayerSnapshot,
  SkillDef,
  SyncedMonsterSnapshot,
  SyncedProjectileSpawn,
  TimePhase,
  VisualEffect,
  WeatherType,
  WorldEventTrigger,
  WorldMapDef,
} from '../types';
import {
  computeSkillEnvModifiers,
  EnvironmentSystem,
  getGlobalEnvModifiers,
  isSpawnActiveForEnv,
  TIME_PHASE_META,
  WEATHER_META,
} from '../world/EnvironmentSystem';
import { WORLD_MAPS } from '../world/maps';
import { upsertCharacter } from './Storage';
import {
  TUTORIAL_COMPLETE_STEP,
  TUTORIAL_STEPS,
  TutorialEvent,
} from './TutorialSystem';

class LocalSoloAdapter implements NetworkAdapter {
  mode: 'solo' = 'solo';
  broadcastPlayerState(_snapshot: RemotePlayerSnapshot): void {}
  getRemotePlayers(_mapId: string): RemotePlayerSnapshot[] {
    return [];
  }
  getSameMapPartyCount(_mapId: string): number {
    return 1;
  }
  isPartyActive(): boolean {
    return false;
  }
  isPartyHost(): boolean {
    return false;
  }
  isPartyGuest(): boolean {
    return false;
  }
  getPartySettings(): PartySettings {
    return { shareExp: true, shareMoney: true };
  }
  broadcastPartyExp(): void {}
  broadcastPartyMoney(): void {}
  broadcastMonsterHit(): void {}
  broadcastSkillVfx(): void {}
  broadcastProjectileSpawn(): void {}
  broadcastStoryEvent(): void {}
  broadcastEnvSync(): void {}
  broadcastLightning(): void {}
  broadcastMonstersSync(): void {}
  broadcastHostProgress(): void {}
}

interface InterpolatedRemotePlayer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  animTime: number;
  attackTimer: number;
  lastAttackSeq: number;
  facing: 1 | -1;
  pose: PoseState;
}

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  color: string;
}

export interface EngineCallbacks {
  onHudUpdate: (
    char: CharacterSave,
    map: WorldMapDef,
    cooldowns: Record<string, number>,
    env: EnvironmentState
  ) => void;
  onOpenNpc: (npc: NpcDef) => void;
  onLevelTenReady: () => void;
  onMapChanged: (map: WorldMapDef) => void;
  onWorldNotice: (message: string) => void;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

interface StarPoint {
  xFrac: number;
  yFrac: number;
  size: number;
  phase: number;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private network: NetworkAdapter = new LocalSoloAdapter();

  public character: CharacterSave;
  public currentMap: WorldMapDef;
  public envSystem = new EnvironmentSystem();
  private rainDrops: RainDrop[] = [];
  private stars: StarPoint[] = [];

  // Player runtime physics
  public px = 400;
  public py = 950;
  private vx = 0;
  private vy = 0;
  private facing: 1 | -1 = 1;
  private grounded = false;
  private climbing = false;
  private pose: PoseState = 'idle';
  private animTime = 0;
  private attackTimer = 0;
  private attackDuration = PHYSICS.ATTACK_LOCK_TIME;
  private invulnTimer = 0;
  private speedBuffTimer = 0;
  private dropThroughTimer = 0;
  private portalCooldown = 0;
  private levelUpBannerTimer = 0;
  private tutorialMoveDist = 0;
  private tutorialDidJump = false;
  private tutorialDidClimb = false;

  // Camera
  private camX = 0;
  private camY = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private fadeAlpha = 0;

  // World runtime entities
  private monsters: MonsterEntity[] = [];
  private projectiles: Projectile[] = [];
  private effects: VisualEffect[] = [];
  private drops: DropItem[] = [];
  private floatingTexts: FloatingText[] = [];
  private ambient: AmbientParticle[] = [];
  private cooldowns: Record<string, number> = {};
  private nextId = 1;

  // Input state
  private keys = new Set<string>();
  private running = false;
  private paused = false;
  private rafId = 0;
  private lastTime = 0;
  private worldTime = 0;
  private hudSyncAccum = 0;
  private hostEnvSyncAccum = 0;
  private hostMonstersSyncAccum = 0;
  private localChatText = '';
  private localChatUntil = 0;
  private attackSeq = 0;
  private remoteSmooth = new Map<string, InterpolatedRemotePlayer>();

  // Cached background images
  private bgCache = new Map<string, HTMLImageElement>();

  constructor(
    canvas: HTMLCanvasElement,
    character: CharacterSave,
    callbacks: EngineCallbacks,
    network?: NetworkAdapter
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.character = character;
    this.callbacks = callbacks;
    if (network) this.network = network;

    this.currentMap = WORLD_MAPS[character.mapId] || WORLD_MAPS.port_kythera;
    this.px = character.x;
    this.py = character.y;
    if (this.character.tutorialStep === undefined) {
      // Preserve clean default for any older saves
      this.character.tutorialStep = TUTORIAL_COMPLETE_STEP;
    }
    if (this.character.tutorialKills === undefined) {
      this.character.tutorialKills = 0;
    }

    this.preloadBackgrounds();
    this.initWeatherParticles();
    this.loadMap(this.currentMap.id, this.px, this.py, false);
    this.bindEvents();
  }

  private initWeatherParticles(): void {
    this.stars = [];
    for (let i = 0; i < 95; i++) {
      this.stars.push({
        xFrac: Math.random(),
        yFrac: Math.random() * 0.52,
        size: 1 + Math.random() * 1.9,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.rainDrops = [];
    for (let i = 0; i < 160; i++) {
      this.rainDrops.push({
        x: Math.random() * 1600,
        y: Math.random() * 900,
        len: 12 + Math.random() * 16,
        speed: 580 + Math.random() * 260,
      });
    }
  }

  public stepTimePhase(): void {
    this.envSystem.stepTimePhase(
      (phase) => this.handlePhaseChanged(phase),
      (weather) => this.handleWeatherChanged(weather)
    );
    this.pushHostWorldSyncNow();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public stepWeather(): void {
    this.envSystem.stepWeather((weather) => this.handleWeatherChanged(weather));
    this.pushHostWorldSyncNow();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  // === Clock & Weather Warning Debug Controls ===

  public setDebugHour(hour: number): void {
    this.envSystem.setHour(
      hour,
      (phase) => this.handlePhaseChanged(phase),
      (weather) => this.handleWeatherChanged(weather)
    );
    this.pushHostWorldSyncNow();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public setDebugClockSpeed(mult: number): void {
    this.envSystem.setSpeedMultiplier(mult);
    this.pushHostWorldSyncNow();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public setDebugWeather(weather: WeatherType): void {
    this.envSystem.setWeatherImmediate(weather, (w) => this.handleWeatherChanged(w));
    this.pushHostWorldSyncNow();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public triggerDebugWeatherWarning(weather: WeatherType, seconds = 8): void {
    this.envSystem.triggerWeatherWarning(weather, seconds, (warning) => {
      soundEngine.playWarningHorn(warning.severity === 'severe');
    });
    this.pushHostWorldSyncNow();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public clearDebugWeatherWarning(): void {
    this.envSystem.clearWeatherWarning();
    this.pushHostWorldSyncNow();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public triggerDebugLightning(): void {
    this.envSystem.triggerLightningNow(() => {
      soundEngine.playThunder();
      this.triggerShake(0.24, 4.2);
      this.network.broadcastLightning();
    });
  }

  public showLocalChatBubble(text: string): void {
    this.localChatText = text.trim().slice(0, 80);
    this.localChatUntil = Date.now() + 5500;
  }

  /** Pushes Host's authoritative Clock, Weather, Warning, Flood Stage & Map Monsters to all Party Guests! */
  public pushHostWorldSyncNow(): void {
    if (!this.network.isPartyHost()) return;
    this.network.broadcastEnvSync(this.envSystem.state);
    this.network.broadcastHostProgress(this.character.floodStageUnlocked ?? 1);
    if (this.network.getSameMapPartyCount(this.currentMap.id) >= 2) {
      this.broadcastCurrentMonstersToParty();
    }
  }

  private broadcastCurrentMonstersToParty(): void {
    const snaps: SyncedMonsterSnapshot[] = this.monsters.map((m) => ({
      kind: m.kind,
      zoneIndex: m.zoneIndex,
      x: Math.round(m.x),
      y: Math.round(m.y),
      facing: m.facing,
      hp: m.hp,
      maxHp: m.maxHp,
      state: m.state,
    }));
    this.network.broadcastMonstersSync(this.currentMap.id, snaps);
  }

  public receiveHostEnvSync(hostEnv: EnvironmentState): void {
    this.envSystem.applyHostSync(
      hostEnv,
      (phase) => this.handlePhaseChanged(phase),
      (weather) => this.handleWeatherChanged(weather),
      (warning) => soundEngine.playWarningHorn(warning.severity === 'severe')
    );
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public receiveHostLightning(): void {
    this.envSystem.triggerLightningNow(() => {
      soundEngine.playThunder();
      this.triggerShake(0.22, 3.8);
    });
  }

  public receiveHostMonstersSync(mapId: string, snaps: SyncedMonsterSnapshot[]): void {
    if (mapId !== this.currentMap.id) return;
    // Match each synced Host monster snapshot cleanly by zoneIndex + kind order
    const used = new Set<number>();
    for (const sn of snaps) {
      let matchIdx = -1;
      for (let i = 0; i < this.monsters.length; i++) {
        if (used.has(i)) continue;
        const m = this.monsters[i];
        if (m.zoneIndex === sn.zoneIndex && m.kind === sn.kind) {
          matchIdx = i;
          break;
        }
      }
      if (matchIdx >= 0) {
        used.add(matchIdx);
        const m = this.monsters[matchIdx];
        const wasDead = m.state === 'dead';
        // Snap immediately on respawn or very large teleport; otherwise feed smooth 60 FPS lerp targets!
        if (wasDead && sn.state !== 'dead') {
          m.x = sn.x;
          m.y = sn.y;
        } else if (Math.abs(sn.x - m.x) > 260 || Math.abs(sn.y - m.y) > 220) {
          m.x = sn.x;
          m.y = sn.y;
        }
        m.syncTargetX = sn.x;
        m.syncTargetY = sn.y;
        m.syncTimer = 1.2;
        m.facing = sn.facing;
        m.hp = sn.hp;
        m.maxHp = sn.maxHp;
        m.state = sn.state;
      }
    }
  }

  public receiveHostProgress(floodStageUnlocked: number): void {
    const cur = this.character.floodStageUnlocked ?? 1;
    if (floodStageUnlocked > cur) {
      this.character.floodStageUnlocked = floodStageUnlocked;
      this.saveProgress();
    }
  }

  public debugGrantLevel(): void {
    const needed = Math.max(1, this.character.maxExp - this.character.exp);
    this.gainExp(needed, this.px, this.py - 30);
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public debugDropRandomGrimoire(): void {
    const bookIds = Object.keys(ITEMS).filter((id) => Boolean(ITEMS[id]?.useEffect?.teachesSpellId));
    if (bookIds.length === 0) return;
    const pick = bookIds[Math.floor(Math.random() * bookIds.length)];
    this.spawnItemDrop(this.px + this.facing * 26, this.py - 34, pick, 1);
    const def = ITEMS[pick];
    this.spawnText(this.px, this.py - 84, `DEBUG DROP: ${def.name} (Press [Z])`, '#ffe66d', '#2b1804', 13.5);
  }

  // === Interactive Beginner Tutorial ===

  public notifyTutorialEvent(ev: TutorialEvent): void {
    const step = this.character.tutorialStep ?? TUTORIAL_COMPLETE_STEP;
    if (step >= TUTORIAL_COMPLETE_STEP) return;

    let advance = false;
    if (step === 0 && ev === 'moved') {
      advance = true;
    } else if (step === 1) {
      if (ev === 'jumped') this.tutorialDidJump = true;
      if (ev === 'climbed') this.tutorialDidClimb = true;
      if (this.tutorialDidJump && this.tutorialDidClimb) advance = true;
    } else if (step === 2 && ev === 'talked_npc') {
      advance = true;
    } else if (step === 3 && ev === 'killed_monster') {
      this.character.tutorialKills = (this.character.tutorialKills ?? 0) + 1;
      if (this.character.tutorialKills >= 2) advance = true;
    } else if (step === 4 && ev === 'loot_or_potion') {
      advance = true;
    } else if (step === 5 && ev === 'opened_map') {
      advance = true;
    }

    if (advance) {
      const completed = TUTORIAL_STEPS[step];
      this.character.tutorialStep = step + 1;
      soundEngine.playCoin();

      if (this.character.tutorialStep >= TUTORIAL_COMPLETE_STEP) {
        // Graduation reward: modest +35 EXP & +50 Copper so Lv.2 still requires real hunting!
        this.character.copper += 50;
        this.gainExp(35, this.px, this.py - 45);
        this.spawnText(this.px, this.py - 100, 'TUTORIAL COMPLETE! +35 EXP & +50c', '#ffe66d', '#332000', 17, false, true);
        this.callbacks.onWorldNotice(`🏛 ${this.currentMap.name} Tutorial Complete! Venture through the glowing portals to explore the ancient world!`);
      } else {
        this.spawnText(this.px, this.py - 86, `✓ ${completed.title}`, '#8dffb4', '#10381c', 15);
      }
      this.saveProgress();
      this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    }
  }

  public skipTutorial(): void {
    this.character.tutorialStep = TUTORIAL_COMPLETE_STEP;
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public restartTutorial(): void {
    this.character.tutorialStep = 0;
    this.character.tutorialKills = 0;
    this.tutorialMoveDist = 0;
    this.tutorialDidJump = false;
    this.tutorialDidClimb = false;
    const homeMapId = FAITHS[this.character.faith]?.startMapId ?? 'port_kythera';
    if (this.currentMap.id !== homeMapId) {
      this.loadMap(homeMapId, 420, 950, true);
    }
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public claimChironGift(): boolean {
    if (this.character.questsCompleted.includes('chiron_starter_gift')) return false;
    this.character.questsCompleted.push('chiron_starter_gift');
    this.character.copper += 50;
    addItemToInventory(this.character.inventory, 'use_hp_nectar', 2);
    soundEngine.playCoin();
    this.spawnText(this.px, this.py - 84, '+50c & +2 Crimson Nectar!', '#ffe66d', '#382000', 15);
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    return true;
  }

  // === Equipment, Inventory & Currency Operations ===

  public getEffectiveMaxHp(): number {
    return this.character.maxHp + computeEquipmentBonuses(this.character.equipment).maxHp;
  }

  public getEffectiveMaxMp(): number {
    return this.character.maxMp + computeEquipmentBonuses(this.character.equipment).maxMp;
  }

  public equipInventoryItem(uid: string): boolean {
    const idx = this.character.inventory.findIndex((i) => i.uid === uid);
    if (idx < 0) return false;
    const entry = this.character.inventory[idx];
    const def = ITEMS[entry.itemId];
    if (!def || def.category !== 'equip' || !def.slot) return false;

    const eq = this.character.equipment;
    const slot = def.slot;

    // Remove item from inventory first
    this.character.inventory.splice(idx, 1);

    // Classic MapleStory Overall ↔ Top/Bottom rule!
    if (slot === 'overall') {
      if (eq.top) {
        addItemToInventory(this.character.inventory, eq.top, 1);
        delete eq.top;
      }
      if (eq.bottom) {
        addItemToInventory(this.character.inventory, eq.bottom, 1);
        delete eq.bottom;
      }
    } else if (slot === 'top' || slot === 'bottom') {
      if (eq.overall) {
        addItemToInventory(this.character.inventory, eq.overall, 1);
        delete eq.overall;
      }
    }

    // Swap existing item in target slot back into bag
    const prevId = eq[slot];
    if (prevId) {
      addItemToInventory(this.character.inventory, prevId, 1);
    }
    eq[slot] = def.id;

    // Clamp HP/MP safely to new effective maxima
    this.character.hp = Math.min(this.getEffectiveMaxHp(), this.character.hp);
    this.character.mp = Math.min(this.getEffectiveMaxMp(), this.character.mp);

    soundEngine.playCoin();
    this.spawnText(this.px, this.py - 84, `Equipped ${def.name}`, '#9ff2ff', '#102d42', 14);
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    return true;
  }

  public unequipSlot(slot: EquipSlot): boolean {
    const prevId = this.character.equipment[slot];
    if (!prevId) return false;
    delete this.character.equipment[slot];
    addItemToInventory(this.character.inventory, prevId, 1);
    this.character.hp = Math.min(this.getEffectiveMaxHp(), this.character.hp);
    this.character.mp = Math.min(this.getEffectiveMaxMp(), this.character.mp);
    soundEngine.playCoin();
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    return true;
  }

  public useInventoryItemByUid(uid: string): boolean {
    const entry = this.character.inventory.find((i) => i.uid === uid);
    if (!entry) return false;
    return this.useConsumableItemId(entry.itemId);
  }

  public claimGrimoireQuest(questId: string): boolean {
    const q = GRIMOIRE_QUESTS.find((item) => item.id === questId);
    if (!q) return false;
    if (this.character.questsCompleted.includes(q.id)) return false;
    if (q.reqLevel && this.character.level < q.reqLevel) return false;
    if (q.reqMonstersDefeated && this.character.monstersDefeated < q.reqMonstersDefeated) return false;
    if (q.reqItemId && q.reqItemQty) {
      if (countInventoryItem(this.character.inventory, q.reqItemId) < q.reqItemQty) return false;
      consumeInventoryItem(this.character.inventory, q.reqItemId, q.reqItemQty);
    }

    this.character.questsCompleted.push(q.id);
    this.character.copper += q.rewardCopper;
    addItemToInventory(this.character.inventory, q.rewardItemId, 1);
    const rewardDef = ITEMS[q.rewardItemId];
    if (q.rewardExp > 0) {
      this.gainExp(q.rewardExp, this.px, this.py - 36);
    }
    soundEngine.playLevelUp();
    this.spawnEffect(this.px, this.py - 20, 'level_up', '#ffd24c', 1.15);
    this.spawnText(
      this.px,
      this.py - 92,
      `QUEST COMPLETE! +${rewardDef?.name ?? 'Grimoire'}`,
      '#ffe66d',
      '#332000',
      16,
      false,
      true
    );
    this.callbacks.onWorldNotice(
      `📖 Received ${rewardDef?.name ?? 'a Grimoire'}! Open Bag [I] → Use / Special to read and learn the spell!`
    );
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    return true;
  }

  public useConsumableItemId(itemId: string): boolean {
    const def = ITEMS[itemId];
    if (!def || def.category !== 'use' || !def.useEffect) return false;

    const eff = def.useEffect;

    // Grimoire Spell Book reading! (Infinite levels: duplicate books always grant bonus Skill EXP!)
    if (eff.teachesSpellId) {
      const sp = getSkillById(eff.teachesSpellId);
      if (!sp) return false;
      const curRank = this.character.skillLevels[sp.id] ?? 0;
      if (Number.isFinite(sp.maxLevel) && curRank >= sp.maxLevel) {
        this.spawnText(this.px, this.py - 78, `${sp.name} is already MAX Lv.${sp.maxLevel}!`, '#ffe66d', '#332000', 14);
        return false;
      }
      if (!consumeInventoryItem(this.character.inventory, itemId, 1)) return false;

      if (curRank === 0) {
        this.character.skillLevels[sp.id] = 1;
        this.character.skillExp[sp.id] = 0;
        if (!this.character.hotbarSkills.includes(sp.id)) {
          const freeIdx = this.character.hotbarSkills.findIndex((s) => s === null);
          if (freeIdx >= 0) this.character.hotbarSkills[freeIdx] = sp.id;
        }
        soundEngine.playLevelUp();
        this.spawnEffect(this.px, this.py - 28, 'level_up', sp.color, 1.25);
        this.spawnText(this.px, this.py - 94, `📖 DISCOVERED SPELL: ${sp.name}!`, '#ffe66d', '#2b1904', 17, false, true);
        this.callbacks.onWorldNotice(`📖 Grimoire Discovered: ${sp.name}! Added to your Skills [K] — cast it or read copies to level it up infinitely!`);
      } else {
        const bonusExp = getDuplicateGrimoireBonusExp(curRank);
        soundEngine.playCycleChime();
        this.spawnEffect(this.px, this.py - 28, 'heal', sp.color, 1.1);
        this.spawnText(this.px, this.py - 84, `📖 Studied ${sp.name}! +${bonusExp} Skill EXP`, '#98e5ff', '#102a45', 15);
        this.grantSkillExp(sp.id, bonusExp);
      }

      this.notifyTutorialEvent('loot_or_potion');
      this.saveProgress();
      this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
      return true;
    }

    if (!consumeInventoryItem(this.character.inventory, itemId, 1)) return false;

    const effMaxHp = this.getEffectiveMaxHp();
    const effMaxMp = this.getEffectiveMaxMp();

    if (eff.hpRestorePct || eff.hpFlat) {
      const healMult = FAITHS[this.character.faith]?.bonuses.healingPowerMult ?? 1;
      const rawHeal = Math.round(effMaxHp * (eff.hpRestorePct ?? 0)) + (eff.hpFlat ?? 0);
      const heal = Math.round(rawHeal * healMult);
      this.character.hp = Math.min(effMaxHp, this.character.hp + heal);
      const healNote = healMult > 1 ? `+${heal} HP (Faith)` : `+${heal} HP`;
      this.spawnText(this.px, this.py - 70, healNote, '#6eff8d', '#143d1f', 16);
      this.spawnEffect(this.px, this.py - 32, 'heal', '#6eff8d', 1);
    }
    if (eff.mpRestorePct || eff.mpFlat) {
      const gain = Math.round(effMaxMp * (eff.mpRestorePct ?? 0)) + (eff.mpFlat ?? 0);
      this.character.mp = Math.min(effMaxMp, this.character.mp + gain);
      this.spawnText(this.px, this.py - 88, `+${gain} MP`, '#6ed8ff', '#11304f', 16);
      this.spawnEffect(this.px, this.py - 32, 'heal', '#6ed8ff', 1);
    }
    if (eff.speedBuffSeconds) {
      this.speedBuffTimer = Math.max(this.speedBuffTimer, eff.speedBuffSeconds);
      this.spawnText(this.px, this.py - 84, `HERMES SPEED +35% (${eff.speedBuffSeconds}s)!`, '#8dffb4', '#164023', 14);
    }

    soundEngine.playPotion();
    this.notifyTutorialEvent('loot_or_potion');
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    return true;
  }

  public dropInventoryItem(uid: string): boolean {
    const idx = this.character.inventory.findIndex((i) => i.uid === uid);
    if (idx < 0) return false;
    const entry = this.character.inventory[idx];
    const itemId = entry.itemId;
    entry.quantity--;
    if (entry.quantity <= 0) this.character.inventory.splice(idx, 1);

    this.spawnItemDrop(this.px + this.facing * 26, this.py - 28, itemId, 1);
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    return true;
  }

  public buyShopItem(itemId: string): boolean {
    const def = ITEMS[itemId];
    if (!def || this.character.copper < def.priceCopper) return false;
    this.character.copper -= def.priceCopper;
    addItemToInventory(this.character.inventory, itemId, 1);
    soundEngine.playCoin();
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    return true;
  }

  public sellInventoryItem(uid: string, sellAll = false): boolean {
    const idx = this.character.inventory.findIndex((i) => i.uid === uid);
    if (idx < 0) return false;
    const entry = this.character.inventory[idx];
    const def = ITEMS[entry.itemId];
    if (!def) return false;
    const unitSell = Math.max(1, Math.floor(def.priceCopper * 0.5));
    const qty = sellAll ? entry.quantity : 1;
    this.character.copper += unitSell * qty;
    entry.quantity -= qty;
    if (entry.quantity <= 0) this.character.inventory.splice(idx, 1);
    soundEngine.playCoin();
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    return true;
  }

  public getActiveMonsterSummary(): { name: string; count: number; cycleTag?: string }[] {
    const map = new Map<string, { name: string; count: number; cycleTag?: string }>();
    for (const m of this.monsters) {
      if (m.state === 'dead') continue;
      const cur = map.get(m.kind);
      if (cur) cur.count++;
      else
        map.set(m.kind, {
          name: m.species.name,
          count: 1,
          cycleTag: m.species.cycleTag,
        });
    }
    return Array.from(map.values());
  }

  private handlePhaseChanged(phase: TimePhase): void {
    const meta = TIME_PHASE_META[phase];
    soundEngine.playCycleChime();
    const spawned = this.syncCycleMonsters(true);
    const extra = spawned.length > 0 ? ` — ${spawned.join(', ')} emerged!` : '';
    this.callbacks.onWorldNotice(`${meta.icon} ${meta.mythicTitle} (${meta.name})${extra}`);
  }

  private handleWeatherChanged(weather: WeatherType): void {
    const meta = WEATHER_META[weather];
    soundEngine.playCycleChime();
    const spawned = this.syncCycleMonsters(true);
    const extra = spawned.length > 0 ? ` — ${spawned.join(', ')} appeared!` : '';
    this.callbacks.onWorldNotice(`${meta.icon} Weather Shift: ${meta.mythicTitle}${extra}`);
  }

  private preloadBackgrounds(): void {
    const paths = [
      './assets/bg_olympus.jpg',
      './assets/bg_world_tree.jpg',
      './assets/bg_titan_ruins.jpg',
      './assets/bg_judea.jpg',
      './assets/bg_arabia.jpg',
      './assets/bg_nordic.jpg',
      './assets/bg_egypt.jpg',
      './assets/bg_varanasi.jpg',
      './assets/bg_kyoto.jpg',
      './assets/bg_flood_valley.jpg',
      './assets/bg_flood_ocean.jpg',
      './assets/bg_flood_ararat.jpg',
    ];
    for (const src of paths) {
      const img = new Image();
      img.src = src;
      this.bgCache.set(src, img);
    }
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.resize();
    soundEngine.startAmbientLyre();
    const loop = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.saveProgress();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('mousedown', this.handleCanvasClick);
  }

  public setPaused(val: boolean): void {
    this.paused = val;
    if (val) this.keys.clear();
  }

  public saveProgress(): void {
    this.character.mapId = this.currentMap.id;
    this.character.x = Math.round(this.px);
    this.character.y = Math.round(this.py);
    upsertCharacter(this.character);
  }

  public loadMap(mapId: string, spawnX?: number, spawnY?: number, withFade = true): void {
    const map = WORLD_MAPS[mapId];
    if (!map) return;

    this.currentMap = map;
    this.px = spawnX ?? map.spawnX;
    this.py = spawnY ?? map.spawnY;
    this.vx = 0;
    this.vy = 0;
    this.climbing = false;
    this.grounded = false;
    this.portalCooldown = 0.65;
    if (withFade) {
      this.fadeAlpha = 1;
      soundEngine.playPortal();
    }

    // Spawn monsters matching current Day/Night + Weather cycle!
    this.monsters = [];
    this.projectiles = [];
    this.drops = [];
    this.effects = [];
    this.floatingTexts = [];
    this.remoteSmooth.clear();
    this.syncCycleMonsters(false);

    // Populate ambient particles
    this.ambient = [];
    const count = map.ambientParticles === 'sunmotes' ? 55 : 36;
    for (let i = 0; i < count; i++) {
      this.ambient.push(this.createAmbientParticle(map));
    }

    // Track Great Deluge 15-stage Water World progress!
    if (map.stageNumber) {
      const prevMax = this.character.floodStageUnlocked ?? 1;
      if (map.stageNumber > prevMax) {
        this.character.floodStageUnlocked = map.stageNumber;
      }
      if (map.isUnderwater) {
        this.callbacks.onWorldNotice(
          `🫧 ${map.name} (Stage ${map.stageNumber}/15 • Underwater!) — Hold [↑ / Space] Swim Up • [↓] Dive • [←→] Glide`
        );
      } else {
        this.callbacks.onWorldNotice(`🌊 ${map.name} (Stage ${map.stageNumber} / 15) — ${map.subtitle}`);
      }
    }

    // Snap camera immediately
    this.camX = Math.max(0, Math.min(map.width - this.canvas.width, this.px - this.canvas.width / 2));
    this.camY = Math.max(0, Math.min(map.height - this.canvas.height, this.py - this.canvas.height * 0.58));

    this.saveProgress();
    this.callbacks.onMapChanged(map);
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  /**
   * Dynamically spawns or retires cycle-dependent monsters as Day/Night and Weather shift!
   */
  private syncCycleMonsters(withVfx: boolean): string[] {
    const env = this.envSystem.state;
    const newlyAppearedNames = new Set<string>();

    // 1. Retire monsters whose spawn zone is no longer active in this cycle
    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      const zone = this.currentMap.spawns[m.zoneIndex];
      if (!zone || !isSpawnActiveForEnv(zone, env)) {
        if (withVfx && m.state !== 'dead') {
          this.spawnEffect(m.x, m.y - 24, 'summon_mist', '#b8d4ff', 0.9);
        }
        this.monsters.splice(i, 1);
      }
    }

    // 2. Spawn any active zones not currently present
    this.currentMap.spawns.forEach((zone, zoneIndex) => {
      if (!isSpawnActiveForEnv(zone, env)) return;
      const alreadyPresent = this.monsters.some((m) => m.zoneIndex === zoneIndex);
      if (alreadyPresent) return;

      const sp = MONSTER_SPECIES[zone.kind];
      if (zone.timeFilter || zone.weatherFilter) {
        newlyAppearedNames.add(sp.name);
      }
      for (let i = 0; i < zone.count; i++) {
        const span = Math.max(40, zone.maxX - zone.minX);
        const mx = zone.minX + ((i + 0.5) / zone.count) * span;
        this.monsters.push({
          id: this.nextId++,
          kind: zone.kind,
          species: sp,
          zoneIndex,
          x: mx,
          y: zone.y,
          vx: 0,
          vy: 0,
          homeMinX: zone.minX,
          homeMaxX: zone.maxX,
          homeY: zone.y,
          facing: Math.random() > 0.5 ? 1 : -1,
          hp: sp.maxHp,
          maxHp: sp.maxHp,
          state: 'walk',
          stateTimer: 1 + Math.random() * 2.5,
          animTime: Math.random() * 10,
          hurtFlash: 0,
          respawnTimer: 0,
          aggroTimer: 0,
          timeFilter: zone.timeFilter,
          weatherFilter: zone.weatherFilter,
        });
        if (withVfx) {
          this.spawnEffect(mx, zone.y - 26, 'summon_mist', sp.glowColor ? '#ffe484' : '#9ce8ff', 1.15);
        }
      }
    });

    return Array.from(newlyAppearedNames);
  }

  private createAmbientParticle(map: WorldMapDef): AmbientParticle {
    const type = map.ambientParticles;
    const colors: Record<typeof type, string[]> = {
      petals: ['#ffd1dc', '#fff3b0', '#ffffff'],
      butterflies: ['#ffe66d', '#90e0ef', '#ffafcc'],
      sunmotes: ['#e9ff97', '#ffffff', '#b7f5a3'],
      embers: ['#ff9f1c', '#ffbf69', '#ffe066'],
      rain_spray: ['#b5f2ff', '#7ce0ff', '#e8fbff'],
      underwater_bubbles: ['#d4fbff', '#8ef2ff', '#ffffff'],
    };
    const palette = colors[type];
    return {
      x: Math.random() * map.width,
      y: Math.random() * map.height,
      vx:
        type === 'embers'
          ? 12 + Math.random() * 20
          : type === 'rain_spray'
          ? -35 - Math.random() * 25
          : type === 'underwater_bubbles'
          ? -10 + Math.random() * 20
          : -15 + Math.random() * 30,
      vy:
        type === 'embers'
          ? -22 - Math.random() * 20
          : type === 'rain_spray'
          ? 75 + Math.random() * 65
          : type === 'underwater_bubbles'
          ? -42 - Math.random() * 44
          : 12 + Math.random() * 18,
      size:
        type === 'butterflies'
          ? 4.5
          : type === 'underwater_bubbles'
          ? 3.2 + Math.random() * 4.5
          : type === 'rain_spray'
          ? 2.4 + Math.random() * 1.8
          : 3 + Math.random() * 2.5,
      phase: Math.random() * Math.PI * 2,
      color: palette[Math.floor(Math.random() * palette.length)],
    };
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('mousedown', this.handleCanvasClick);
  }

  private handleResize = (): void => {
    this.resize();
  };

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    this.canvas.width = parent.clientWidth;
    this.canvas.height = parent.clientHeight;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.paused) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);

    // Jump / Drop through one-way platform
    if (code === 'Space' || code === 'AltLeft' || code === 'AltRight' || code === 'KeyC') {
      this.tryJump();
    }

    // Enter portal or talk to nearby NPC with Up / F
    if (code === 'ArrowUp' || code === 'KeyW') {
      if (!this.climbing && this.portalCooldown <= 0) {
        const portal = this.findNearbyPortal();
        if (portal) {
          this.loadMap(portal.targetMapId, portal.targetX, portal.targetY, true);
          return;
        }
      }
    }

    if (code === 'KeyF') {
      const trig = this.findNearbyEventTrigger();
      if (trig) {
        this.activateWorldEventTrigger(trig);
        return;
      }
      const npc = this.findNearbyNpc();
      if (npc) {
        this.notifyStoryNpcTalk(npc.id);
        this.callbacks.onOpenNpc(npc);
        return;
      }
    }

    // Combat skills (Ctrl/X = Basic Strike, 1-4 = Open Mix-and-Match Hotbar!)
    if (code === 'ControlLeft' || code === 'ControlRight' || code === 'KeyX') {
      this.triggerSkillSlot(0);
    } else if (code === 'Digit1') {
      this.triggerSkillSlot(1);
    } else if (code === 'Digit2') {
      this.triggerSkillSlot(2);
    } else if (code === 'Digit3') {
      this.triggerSkillSlot(3);
    } else if (code === 'Digit4') {
      this.triggerSkillSlot(4);
    }

    // Potions
    if (code === 'KeyQ') this.usePotion('hp');
    if (code === 'KeyE') this.usePotion('mp');

    // Manual Z pickup: picks up item drops (and any nearby money too!)
    if (code === 'KeyZ') this.pickupDropsManualZ(115);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleCanvasClick = (e: MouseEvent): void => {
    if (this.paused) return;
    const rect = this.canvas.getBoundingClientRect();
    const wx = e.clientX - rect.left + this.camX;
    const wy = e.clientY - rect.top + this.camY;

    // Check if user clicked an interactive World Event object
    for (const trig of this.currentMap.eventTriggers ?? []) {
      if (Math.abs(wx - trig.x) < 58 && wy >= trig.y - 130 && wy <= trig.y + 20) {
        this.activateWorldEventTrigger(trig);
        return;
      }
    }

    // Check if user clicked an NPC
    for (const npc of this.currentMap.npcs) {
      if (Math.abs(wx - npc.x) < 42 && wy >= npc.y - 82 && wy <= npc.y + 18) {
        this.notifyStoryNpcTalk(npc.id);
        this.callbacks.onOpenNpc(npc);
        return;
      }
    }
  };

  private findNearbyEventTrigger(): WorldEventTrigger | null {
    for (const trig of this.currentMap.eventTriggers ?? []) {
      if (Math.abs(this.px - trig.x) < 88 && Math.abs(this.py - trig.y) < 95) {
        return trig;
      }
    }
    return null;
  }

  public notifyStoryNpcTalk(npcId: string): void {
    if (!this.character.storyEventsCompleted) this.character.storyEventsCompleted = [];
    if (npcId === 'npc_noah_valley' && !this.character.storyEventsCompleted.includes('ev_noah_call')) {
      this.character.storyEventsCompleted.push('ev_noah_call');
      this.character.copper += 40;
      this.gainExp(35, this.px, this.py - 45);
      soundEngine.playCycleChime();
      this.spawnText(this.px, this.py - 100, '🌊 CHRONICLE CH.1: OMEN OF THE FLOOD!', '#ffe66d', '#2b1904', 16, false, true);
      this.callbacks.onWorldNotice('🌊 World Event Started: Journey east to Deluge II and sound the Ancient Valley Bell [F]!');
      this.saveProgress();
      this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    } else if (npcId === 'npc_noah_ark_deck' && !this.character.storyEventsCompleted.includes('ev_ark_deck')) {
      this.character.storyEventsCompleted.push('ev_ark_deck');
      this.character.copper += 100;
      this.gainExp(130, this.px, this.py - 45);
      soundEngine.playLevelUp();
      this.spawnEffect(this.px, this.py - 20, 'level_up', '#6ce2ff', 1.15);
      this.spawnText(this.px, this.py - 100, '⚓ REACHED THE GREAT ARK AT SEA!', '#98f2ff', '#0b2d47', 16, false, true);
      this.callbacks.onWorldNotice('⚓ Chronicle Ch.4 Complete! Venture through the Sunken Pillars to Deluge IX and light the Storm Beacon!');
      this.saveProgress();
      this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    }
  }

  private activateWorldEventTrigger(trig: WorldEventTrigger): void {
    if (!this.character.storyEventsCompleted) this.character.storyEventsCompleted = [];
    if (this.character.storyEventsCompleted.includes(trig.eventKey)) {
      this.callbacks.onWorldNotice(`${trig.completedLabel} — ${trig.narrativeText}`);
      return;
    }

    this.character.storyEventsCompleted.push(trig.eventKey);
    if (trig.rewardCopper) this.character.copper += trig.rewardCopper;
    if (trig.rewardExp) this.gainExp(trig.rewardExp, trig.x, trig.y - 50);

    // Special World-Event Finale Rewards on Mount Ararat (Stage 15)!
    if (trig.eventKey === 'ev_covenant_rainbow') {
      addItemToInventory(this.character.inventory, 'bk_deluge_wave', 1);
      addItemToInventory(this.character.inventory, 'cp_covenant_rainbow', 1);
      this.levelUpBannerTimer = 2.6;
    }

    if (trig.vfxKind === 'bell' || trig.vfxKind === 'beacon') {
      soundEngine.playWarningHorn(false);
      this.triggerShake(0.32, 5.2);
      this.spawnEffect(trig.x, trig.y - 60, 'sun_nova', '#ffd24c', 1.8);
    } else if (trig.vfxKind === 'dove') {
      soundEngine.playLevelUp();
      this.spawnEffect(trig.x, trig.y - 95, 'level_up', '#ffffff', 1.5);
      this.spawnText(trig.x, trig.y - 140, '🕊️ 🕊️ 🕊️', '#ffffff', '#1d3c5e', 24, false, true);
    } else {
      soundEngine.playLevelUp();
      this.triggerShake(0.24, 4.0);
      this.spawnEffect(trig.x, trig.y - 55, 'level_up', '#ffe66d', 1.6);
    }

    this.spawnText(trig.x, trig.y - 110, trig.bannerTitle, '#ffe66d', '#2b1904', 17, false, true);
    this.callbacks.onWorldNotice(`${trig.bannerTitle} ${trig.narrativeText}`);
    this.network.broadcastStoryEvent(this.currentMap.id, trig.eventKey, this.character.appearance.name);
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  // === Co-op Party Incoming Handlers (Shared EXP, Shared Money, Co-op Combat, VFX & Story Sync) ===

  public receivePartyExp(mapId: string, amount: number, sourceName: string, monsterName: string): void {
    if (mapId !== this.currentMap.id || amount <= 0) return;
    this.gainExp(amount, this.px, this.py - 46, `+${amount} EXP (Party • ${sourceName})`);
    void monsterName;
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public receivePartyMoney(mapId: string, copperAmount: number, sourceName: string): void {
    if (mapId !== this.currentMap.id || copperAmount <= 0) return;
    this.character.copper += copperAmount;
    this.spawnText(
      this.px,
      this.py - 64,
      `+${formatCurrencyText(copperAmount)} (Party • ${sourceName})`,
      '#ffe27a',
      '#3d2700',
      13.5
    );
    soundEngine.playCoin();
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public receiveRemoteMonsterHit(
    mapId: string,
    zoneIndex: number,
    kind: MonsterKind,
    mx: number,
    my: number,
    dmg: number,
    isCrit: boolean
  ): void {
    if (mapId !== this.currentMap.id) return;
    let best: MonsterEntity | null = null;
    let bestDist = Infinity;
    for (const m of this.monsters) {
      if (m.state === 'dead' || m.kind !== kind || m.zoneIndex !== zoneIndex) continue;
      const d = Math.hypot(m.x - mx, m.y - my);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    if (!best) return;
    best.hp -= dmg;
    best.hurtFlash = 0.22;
    this.spawnEffect(best.x, best.y - best.species.height * 0.5, 'hit_spark', '#7ee8ff', 0.85, false);
    this.spawnText(
      best.x + (Math.random() - 0.5) * 14,
      best.y - best.species.height - 14,
      isCrit ? `★${dmg}` : `${dmg}`,
      '#8ae8ff',
      '#0b2a40',
      isCrit ? 20 : 16,
      isCrit
    );
    if (best.hp <= 0) {
      // Teammate landed the finishing blow — retire monster cleanly without double-dropping EXP
      best.state = 'dead';
      best.respawnTimer = best.species.boss ? 14 : 6.5;
    }
  }

  public receiveRemoteSkillVfx(
    mapId: string,
    x: number,
    y: number,
    kind: VisualEffect['kind'],
    color: string,
    facing: 1 | -1,
    scale: number
  ): void {
    if (mapId !== this.currentMap.id) return;
    const dur = kind === 'level_up' ? 1.8 : kind === 'sun_nova' ? 0.55 : 0.3;
    this.effects.push({
      id: this.nextId++,
      x,
      y,
      kind,
      facing,
      color,
      life: dur,
      maxLife: dur,
      scale,
    });
    if (this.effects.length > 48) this.effects.splice(0, this.effects.length - 48);
    if (kind === 'level_up') {
      this.spawnText(x, y - 96, '★ LEVEL UP! ★', '#94ff7a', '#0f471c', 18, false, true);
    }
  }

  public receiveRemoteProjectileSpawn(mapId: string, list: SyncedProjectileSpawn[]): void {
    if (mapId !== this.currentMap.id) return;
    for (const sp of list) {
      this.projectiles.push({
        id: this.nextId++,
        x: sp.x,
        y: sp.y,
        vx: sp.vx,
        vy: sp.vy,
        radius: sp.radius,
        color: sp.color,
        glow: sp.glow,
        damage: 0,
        isCrit: false,
        pierce: sp.pierce,
        hitIds: new Set(),
        life: sp.life,
        style: sp.style,
        visualOnly: true,
      });
    }
  }

  public receiveRemoteStoryEvent(mapId: string, eventKey: string, triggeredBy: string): void {
    if (mapId !== this.currentMap.id) return;
    const trig = (this.currentMap.eventTriggers ?? []).find((t) => t.eventKey === eventKey);
    if (!trig) return;
    if (!this.character.storyEventsCompleted) this.character.storyEventsCompleted = [];
    if (this.character.storyEventsCompleted.includes(eventKey)) return;

    this.character.storyEventsCompleted.push(eventKey);
    if (trig.rewardCopper) this.character.copper += trig.rewardCopper;
    if (trig.rewardExp) this.gainExp(trig.rewardExp, this.px, this.py - 50);
    if (trig.eventKey === 'ev_covenant_rainbow') {
      addItemToInventory(this.character.inventory, 'bk_deluge_wave', 1);
      addItemToInventory(this.character.inventory, 'cp_covenant_rainbow', 1);
      this.levelUpBannerTimer = 2.6;
    }
    soundEngine.playLevelUp();
    this.spawnText(this.px, this.py - 108, `${trig.bannerTitle} (Party • ${triggeredBy})`, '#ffe66d', '#2b1904', 16, false, true);
    this.callbacks.onWorldNotice(`🤝 ${triggeredBy} triggered ${trig.bannerTitle} — ${trig.narrativeText}`);
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public triggerSkillSlot(slotIndex: number): void {
    if (slotIndex === 0) {
      const basic = getSkillById('basic_strike');
      if (basic) this.useSkill(basic);
      return;
    }
    const skillId = this.character.hotbarSkills[slotIndex - 1];
    if (!skillId) return;
    if ((this.character.skillLevels[skillId] ?? 0) <= 0) return;
    const skill = getSkillById(skillId);
    if (skill) this.useSkill(skill);
  }

  public upgradeSkill(skillId: string): boolean {
    const def = getSkillById(skillId);
    if (!def) return false;
    // Grimoire spells cannot be unlocked or leveled with SP — read Grimoires & cast to earn Skill EXP!
    if (def.unlockSource === 'grimoire' || def.branch === 'grimoire') return false;
    if (def.faithOnly && def.faithOnly !== this.character.faith) return false;
    if (def.reqLevel && this.character.level < def.reqLevel) return false;
    const curRank = this.character.skillLevels[skillId] ?? 0;
    if (curRank >= def.maxLevel || this.character.skillPoints <= 0) return false;

    this.character.skillPoints--;
    this.character.skillLevels[skillId] = curRank + 1;
    if (this.character.skillExp[skillId] === undefined) {
      this.character.skillExp[skillId] = 0;
    }

    // Auto-slot newly unlocked active skill into the first free hotbar slot (1-4)
    if (curRank === 0 && def.kind !== 'passive' && !this.character.hotbarSkills.includes(skillId)) {
      const freeIdx = this.character.hotbarSkills.findIndex((s) => s === null);
      if (freeIdx >= 0) {
        this.character.hotbarSkills[freeIdx] = skillId;
      }
    }

    soundEngine.playCoin();
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    return true;
  }

  public assignHotbarSkill(slotIdx: number, skillId: string | null): void {
    if (slotIdx < 0 || slotIdx > 3) return;
    if (skillId) {
      const def = getSkillById(skillId);
      if (!def || def.kind === 'passive') return;
      if ((this.character.skillLevels[skillId] ?? 0) <= 0) return;
    }
    // Avoid duplicates across hotbar slots
    if (skillId) {
      this.character.hotbarSkills = this.character.hotbarSkills.map((s) =>
        s === skillId ? null : s
      );
    }
    this.character.hotbarSkills[slotIdx] = skillId;
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  /**
   * Usage-Based Skill Mastery EXP: every skill grows stronger the more you use it!
   */
  private grantSkillExp(skillId: string, amount: number): void {
    const def = getSkillById(skillId);
    if (!def || amount <= 0) return;
    const curRank = this.character.skillLevels[skillId] ?? 0;
    if (curRank <= 0 || curRank >= def.maxLevel) return;

    if (!this.character.skillExp) this.character.skillExp = {};
    this.character.skillExp[skillId] = (this.character.skillExp[skillId] ?? 0) + amount;

    let rankedUp = false;
    while (
      (this.character.skillLevels[skillId] ?? 1) < def.maxLevel &&
      this.character.skillExp[skillId] >= skillExpRequiredForRank(this.character.skillLevels[skillId] ?? 1)
    ) {
      const rankNow = this.character.skillLevels[skillId] ?? 1;
      this.character.skillExp[skillId] -= skillExpRequiredForRank(rankNow);
      this.character.skillLevels[skillId] = rankNow + 1;
      rankedUp = true;
    }

    if (rankedUp) {
      const newRank = this.character.skillLevels[skillId];
      if (newRank >= def.maxLevel) {
        this.character.skillExp[skillId] = 0;
      }
      soundEngine.playCycleChime();
      this.spawnEffect(this.px, this.py - 28, 'heal', def.color, 1.25);
      this.spawnText(
        this.px,
        this.py - 102,
        `★ SKILL UP! ${def.name} Lv.${newRank}`,
        '#8cf7ff',
        '#0c2b40',
        16,
        false,
        true
      );
      this.saveProgress();
      this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    }
  }

  private grantEquippedWeaponMasteryExp(amount = 6): void {
    const wId = this.character.equipment.weapon;
    const visualKey = wId ? ITEMS[wId]?.visualKey : undefined;
    const mastery = getMatchingWeaponMastery(visualKey);
    if (mastery && (this.character.skillLevels[mastery.id] ?? 0) > 0) {
      this.grantSkillExp(mastery.id, amount);
    }
  }

  private getActiveWeaponMasteryBonus(): { dmgMult: number; critBonus: number; mpCostMult: number } {
    const wId = this.character.equipment.weapon;
    const visualKey = wId ? ITEMS[wId]?.visualKey : undefined;
    const mastery = getMatchingWeaponMastery(visualKey);
    if (!mastery || !mastery.passiveBonusPerLv) {
      return { dmgMult: 1, critBonus: 0, mpCostMult: 1 };
    }
    const lv = this.character.skillLevels[mastery.id] ?? 0;
    if (lv <= 0) return { dmgMult: 1, critBonus: 0, mpCostMult: 1 };
    return {
      dmgMult: 1 + (mastery.passiveBonusPerLv.dmgPct ?? 0) * lv,
      critBonus: Math.min(0.65, (mastery.passiveBonusPerLv.critPct ?? 0) * lv),
      mpCostMult: Math.max(0.45, 1 - (mastery.passiveBonusPerLv.mpSavePct ?? 0) * lv),
    };
  }

  public usePotion(kind: 'hp' | 'mp'): void {
    if (kind === 'hp') {
      if (this.character.hp >= this.getEffectiveMaxHp()) return;
      this.useConsumableItemId('use_hp_nectar');
    } else {
      if (this.character.mp >= this.getEffectiveMaxMp()) return;
      this.useConsumableItemId('use_mp_ambrosia');
    }
  }

  public allocateStat(stat: 'str' | 'dex' | 'int' | 'luk'): void {
    if (this.character.statPoints <= 0) return;
    this.character.statPoints--;
    this.character.stats[stat]++;
    if (stat === 'str') this.character.maxHp += 8;
    if (stat === 'int') this.character.maxMp += 8;
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  public advanceJob(newJob: JobId): void {
    if (this.character.level < 10 || this.character.job !== 'beginner' || newJob === 'beginner') return;
    this.character.job = newJob;
    if (newJob === 'hoplite') {
      this.character.maxHp += 80;
      this.character.stats.str += 8;
      addItemToInventory(this.character.inventory, 'wp_phalanx_spear', 1);
    } else if (newJob === 'oracle') {
      this.character.maxMp += 100;
      this.character.stats.int += 8;
      addItemToInventory(this.character.inventory, 'wp_helios_staff', 1);
    } else if (newJob === 'artemisian') {
      this.character.maxHp += 40;
      this.character.stats.dex += 8;
      addItemToInventory(this.character.inventory, 'wp_artemis_bow', 1);
    } else if (newJob === 'shadowblade') {
      this.character.maxHp += 40;
      this.character.stats.luk += 8;
      addItemToInventory(this.character.inventory, 'wp_shadow_kukri', 1);
    }
    this.character.hp = this.getEffectiveMaxHp();
    this.character.mp = this.getEffectiveMaxMp();
    this.character.skillPoints += 5; // Lv.10 Faith Ascension grants +5 SP for open Skill Tree mixing!
    this.character.devotionTitle = JOBS[newJob].name;

    // Celebratory Faith Ascension Effect!
    this.levelUpBannerTimer = 2.6;
    this.spawnEffect(this.px, this.py, 'level_up', JOBS[newJob].color, 1.4);
    this.spawnText(this.px, this.py - 110, `${JOBS[newJob].name.toUpperCase()}! +5 SP`, '#ffe66d', '#332000', 22, false, true);
    soundEngine.playLevelUp();
    this.saveProgress();
    this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
  }

  private computeDamage(skill: SkillDef): { dmg: number; isCrit: boolean; envBoosted: boolean } {
    const s = this.character.stats;
    const eq = computeEquipmentBonuses(this.character.equipment);
    const fb = FAITHS[this.character.faith]?.bonuses ?? {};

    const totalStr = s.str + eq.str + (fb.str ?? 0);
    const totalDex = s.dex + eq.dex + (fb.dex ?? 0);
    const totalInt = s.int + eq.int + (fb.int ?? 0);
    const totalLuk = s.luk + eq.luk + (fb.luk ?? 0);

    // Dynamic scaling based on skill scalingStat & branch
    const primaryStat =
      skill.scalingStat === 'int' ||
      (skill.branch === 'grimoire' && !skill.scalingStat) ||
      (skill.branch === 'faith' && (this.character.faith === 'judaism' || this.character.faith === 'egyptian'))
        ? totalInt
        : skill.scalingStat === 'dex'
        ? totalDex
        : skill.scalingStat === 'luk'
        ? totalLuk
        : skill.scalingStat === 'str'
        ? totalStr
        : Math.max(totalStr, totalDex, totalInt);

    const skillRank = Math.max(1, this.character.skillLevels[skill.id] ?? 1);
    const rankMult = 1 + (skillRank - 1) * 0.16;

    // Weapon Mastery passive bonus when wielding a matching weapon!
    const masteryBonus = this.getActiveWeaponMasteryBonus();

    // Classic low-start MapleStory curve:
    // Lv.1 Beginner with Olive-Wood Club (ATK 2) hits ~1–5 damage until earning stronger weapons/gear!
    const totalAtk = eq.atk + (fb.atk ?? 0);
    const weaponPower =
      totalAtk <= 0
        ? 0.5
        : totalAtk * 0.75 + Math.pow(Math.max(0, totalAtk - 3), 1.28);
    const statPower = Math.max(0, primaryStat - 4) * 0.22;
    const levelPower = (this.character.level - 1) * 0.65;
    const base = 0.9 + weaponPower + statPower + levelPower;

    const variance = 0.72 + Math.random() * 0.53;
    const globalMod = getGlobalEnvModifiers(this.envSystem.state);
    const skillMod = computeSkillEnvModifiers(skill, this.envSystem.state);

    // Multi-hit skills split power cleanly per hit so early spells don't burst way above beginner damage
    const perHitFactor = skill.hits >= 3 ? 0.48 : skill.hits === 2 ? 0.62 : 1.0;

    // Faith Power Multipliers (e.g. Islam +18% Attack Power, Judaism +15% Spell & Faith Power!)
    const powerMult =
      (fb.attackPowerMult ?? 1) *
      (skill.branch === 'grimoire' || skill.branch === 'faith' ? fb.magicPowerMult ?? 1 : 1) *
      masteryBonus.dmgMult;

    const critChance =
      0.06 +
      totalLuk * 0.005 +
      (fb.critBonus ?? 0) +
      masteryBonus.critBonus +
      (this.character.job === 'artemisian' ? 0.1 : 0) +
      globalMod.critBonus;
    const isCrit = Math.random() < critChance;
    const dmg = Math.max(
      1,
      Math.round(
        base *
          skill.damageMult *
          perHitFactor *
          rankMult *
          powerMult *
          skillMod.damageMult *
          variance *
          (isCrit ? 1.45 : 1)
      )
    );
    return { dmg, isCrit, envBoosted: skillMod.empowered };
  }

  private useSkill(skill: SkillDef): void {
    if (this.climbing || skill.kind === 'passive') return;
    if ((this.cooldowns[skill.id] ?? 0) > 0) return;

    const fb = FAITHS[this.character.faith]?.bonuses ?? {};
    const skillMod = computeSkillEnvModifiers(skill, this.envSystem.state);
    const masteryBonus = this.getActiveWeaponMasteryBonus();
    const effectiveMpCost = Math.round(skill.mpCost * skillMod.mpCostMult * masteryBonus.mpCostMult);
    const effectiveCooldown = skill.cooldown * skillMod.cooldownMult * (fb.cooldownMult ?? 1);

    if (this.character.mp < effectiveMpCost) {
      this.spawnText(this.px, this.py - 72, 'Not enough MP!', '#89d4ff', '#142640', 13);
      return;
    }

    this.character.mp -= effectiveMpCost;
    this.cooldowns[skill.id] = effectiveCooldown;
    this.attackTimer = PHYSICS.ATTACK_LOCK_TIME;
    this.attackDuration = PHYSICS.ATTACK_LOCK_TIME;
    this.attackSeq++;
    this.pose = 'attack';
    this.flushPlayerStateNow();
    soundEngine.playAttack();

    if (skillMod.empowered && skillMod.activeLabel) {
      this.spawnText(this.px, this.py - 88, skillMod.activeLabel, '#fff199', '#3b2400', 12.5);
    }

    if (skill.kind === 'heal') {
      const rank = Math.max(1, this.character.skillLevels[skill.id] ?? 1);
      const effMaxHp = this.getEffectiveMaxHp();
      const effMaxMp = this.getEffectiveMaxMp();
      const healPower = fb.healingPowerMult ?? 1;
      const healAmt = Math.round(
        effMaxHp * (skill.healPct ?? 0.28) * (1 + (rank - 1) * 0.14) * healPower
      );
      this.character.hp = Math.min(effMaxHp, this.character.hp + healAmt);
      this.spawnEffect(this.px, this.py - 32, 'heal', skill.color, 1.35);
      const label = healPower > 1 ? `+${healAmt} HP (Faith Heal!)` : `+${healAmt} HP`;
      this.spawnText(this.px, this.py - 78, label, '#7ef5a2', '#103b1d', 16);

      if (skill.id === 'f_jud_star_ward' || skill.id === 'f_hin_prana') {
        this.speedBuffTimer = Math.max(this.speedBuffTimer, 6.0);
        const mpGain = Math.round(effMaxMp * 0.2);
        this.character.mp = Math.min(effMaxMp, this.character.mp + mpGain);
      }
      this.grantSkillExp(skill.id, 12);
      soundEngine.playPotion();
      return;
    }

    if (skill.kind === 'buff') {
      const rank = Math.max(1, this.character.skillLevels[skill.id] ?? 1);
      this.speedBuffTimer = 6.5 + (rank - 1) * 1.2;
      this.spawnEffect(this.px, this.py - 30, 'heal', skill.color, 1.1);
      this.spawnText(this.px, this.py - 84, 'WIND SPEED +35%!', '#8dffb4', '#164023', 15);
      this.grantSkillExp(skill.id, 12);
      return;
    }

    if (skill.kind === 'dash') {
      const dist = skill.range;
      const startX = this.px;
      this.px = Math.max(30, Math.min(this.currentMap.width - 30, this.px + this.facing * dist));
      this.resolveSolidHorizontalCollision(startX, this.py);
      this.spawnEffect((startX + this.px) / 2, this.py - 32, 'shadow_cross', skill.color, 1.2);
      // Hit monsters along dash path
      let hitCount = 0;
      for (const m of this.monsters) {
        if (m.state === 'dead') continue;
        const minX = Math.min(startX, this.px) - 32;
        const maxX = Math.max(startX, this.px) + 32;
        if (m.x >= minX && m.x <= maxX && Math.abs(m.y - this.py) < 75) {
          this.hitMonsterMulti(m, skill);
          hitCount++;
        }
      }
      if (hitCount > 0) {
        this.grantSkillExp(skill.id, 10 + (hitCount - 1) * 4);
        this.grantEquippedWeaponMasteryExp(6);
      }
      this.flushPlayerStateNow();
      return;
    }

    if (skill.kind === 'melee') {
      const fxKind = this.character.job === 'hoplite' ? 'spear_thrust' : 'slash';
      this.spawnEffect(this.px + this.facing * 44, this.py - 34, fxKind, skill.color, skill.range > 95 ? 1.4 : 1.0);
      let hitsCount = 0;
      const maxTargets = skill.id === 'm_blade_flurry' ? 3 : 2;
      for (const m of this.monsters) {
        if (m.state === 'dead' || hitsCount >= maxTargets) continue;
        const dx = (m.x - this.px) * this.facing;
        const dy = Math.abs(m.y - this.py);
        if (dx >= -24 && dx <= skill.range + m.species.width * 0.52 && dy < Math.max(74, m.species.height * 0.85)) {
          this.hitMonsterMulti(m, skill);
          hitsCount++;
        }
      }
      if (hitsCount > 0) {
        const expAmt = skill.id === 'basic_strike' ? 6 : 10 + (hitsCount - 1) * 4;
        this.grantSkillExp(skill.id, expAmt);
        this.grantEquippedWeaponMasteryExp(6);
      }
      return;
    }

    if (skill.kind === 'aoe') {
      const fxKind = skill.element === 'shadow' ? 'shadow_cross' : 'sun_nova';
      this.spawnEffect(this.px, this.py - 34, fxKind, skill.color, 1.5);
      this.triggerShake(0.16, 4.5);
      let hitCount = 0;
      for (const m of this.monsters) {
        if (m.state === 'dead') continue;
        const dist = Math.hypot(m.x - this.px, m.y - this.py);
        if (dist <= skill.range + 28) {
          this.hitMonsterMulti(m, skill);
          hitCount++;
        }
      }
      if (hitCount > 0) {
        this.grantSkillExp(skill.id, 10 + (hitCount - 1) * 4);
        this.grantEquippedWeaponMasteryExp(6);
      }
      return;
    }

    if (skill.kind === 'projectile') {
      const projStyle: Projectile['style'] =
        skill.id.includes('chakram') || skill.id.includes('chakra')
          ? 'chakram'
          : skill.id.includes('arrow') || skill.id.includes('piercing') || skill.id.includes('thorn')
          ? 'arrow'
          : 'sunbolt';

      // Radiant spell-cast burst at the caster (synced across all party screens!)
      this.spawnEffect(this.px + this.facing * 24, this.py - 34, 'heal', skill.color, 0.85, true);

      const volley = skill.hits === 3 ? [-0.14, 0, 0.14] : skill.hits === 2 ? [-0.04, 0.04] : [0];
      const syncBatch: SyncedProjectileSpawn[] = [];
      volley.forEach((angle, idx) => {
        const { dmg, isCrit } = this.computeDamage(skill);
        const speed = projStyle === 'arrow' ? 680 : projStyle === 'sunbolt' ? 580 : 520;
        const sx = this.px + this.facing * (24 + idx * 14);
        const sy = this.py - 34 + (idx - (volley.length - 1) / 2) * 8;
        const svx = Math.cos(angle) * speed * this.facing;
        const svy = Math.sin(angle) * speed;
        const srad = projStyle === 'sunbolt' ? 12 : 9;
        const spierce = projStyle === 'sunbolt' ? 2 : 1;
        const slife = skill.range / speed;
        this.projectiles.push({
          id: this.nextId++,
          x: sx,
          y: sy,
          vx: svx,
          vy: svy,
          radius: srad,
          color: skill.color,
          glow: '#ffffff',
          damage: dmg,
          isCrit,
          pierce: spierce,
          hitIds: new Set(),
          life: slife,
          style: projStyle,
          skillId: skill.id,
        });
        syncBatch.push({
          x: Math.round(sx),
          y: Math.round(sy),
          vx: Math.round(svx),
          vy: Math.round(svy),
          radius: srad,
          color: skill.color,
          glow: '#ffffff',
          pierce: spierce,
          life: slife,
          style: projStyle,
        });
      });
      this.network.broadcastProjectileSpawn(this.currentMap.id, syncBatch);
    }
  }

  private hitMonsterMulti(m: MonsterEntity, skill: SkillDef): void {
    for (let h = 0; h < Math.max(1, skill.hits); h++) {
      const { dmg, isCrit } = this.computeDamage(skill);
      this.applyDamageToMonster(m, dmg, isCrit, h * 20);
    }
  }

  private applyDamageToMonster(m: MonsterEntity, dmg: number, isCrit: boolean, yOffset = 0): void {
    if (m.state === 'dead') return;
    m.hp -= dmg;
    m.hurtFlash = 0.24;
    m.aggroTimer = 4.5;
    // Knockback
    const knockDir = m.x >= this.px ? 1 : -1;
    m.x = Math.max(m.homeMinX - 40, Math.min(m.homeMaxX + 40, m.x + knockDir * 14));

    soundEngine.playHit(isCrit);
    this.spawnEffect(m.x, m.y - m.species.height * 0.5, 'hit_spark', isCrit ? '#ffe066' : '#ff9f43', isCrit ? 1.25 : 0.9);
    if (isCrit) this.triggerShake(0.1, 3);

    // Classic MapleStory bold orange/crimson floating damage digits!
    this.spawnText(
      m.x + (Math.random() - 0.5) * 16,
      m.y - m.species.height - 10 - yOffset,
      isCrit ? `★${dmg}!` : `${dmg}`,
      isCrit ? '#ff4d4d' : '#ffae2b',
      '#3a1400',
      isCrit ? 24 : 19,
      isCrit
    );

    // Sync combat hit to party teammates on the same map!
    this.network.broadcastMonsterHit(
      this.currentMap.id,
      m.zoneIndex,
      m.kind,
      m.x,
      m.y,
      dmg,
      isCrit
    );

    if (m.hp <= 0) {
      this.defeatMonster(m);
    }
  }

  private defeatMonster(m: MonsterEntity): void {
    m.state = 'dead';
    m.respawnTimer = m.species.boss ? 14 : 6.5;
    this.character.monstersDefeated++;
    this.notifyTutorialEvent('killed_monster');

    const envMod = getGlobalEnvModifiers(this.envSystem.state);

    // Grant EXP (with Classic MapleStory Party Synergy Bonus when hunting with friends on the same map!)
    const rawExp = Math.round(m.species.exp * envMod.expMult);
    const sameMapParty = this.network.getSameMapPartyCount(this.currentMap.id);
    const partySettings = this.network.getPartySettings();

    if (sameMapParty >= 2 && partySettings.shareExp) {
      const partyBonus = Math.min(0.45, (sameMapParty - 1) * 0.15);
      const killerExp = Math.max(1, Math.round(rawExp * (0.75 + partyBonus)));
      const allyExp = Math.max(1, Math.round(rawExp * (0.65 + partyBonus)));
      this.gainExp(killerExp, m.x, m.y - 24, `+${killerExp} EXP (Party +${Math.round(partyBonus * 100)}%)`);
      this.network.broadcastPartyExp(
        this.currentMap.id,
        allyExp,
        this.character.appearance.name,
        m.species.name
      );
    } else {
      this.gainExp(rawExp, m.x, m.y - 24);
    }

    // Drop Money (Copper / Silver / Gold — scaled by Night/Storm + Egyptian Fortune!)
    const faithCoinMult = FAITHS[this.character.faith]?.bonuses.coinDropMult ?? 1;
    const baseCoins =
      m.species.drachmaMin +
      Math.floor(Math.random() * (m.species.drachmaMax - m.species.drachmaMin + 1));
    const copperAmt = Math.round(baseCoins * envMod.drachmaMult * faithCoinMult);
    this.spawnMoneyDrop(m.x, m.y - 18, copperAmt);

    // Roll Monster Drop Table for ETC, Potions, and Equipment (must press Z to pick up!)
    const table = MONSTER_DROP_TABLES[m.kind] ?? [];
    let offsetIdx = 0;
    for (const entry of table) {
      if (Math.random() < entry.chance) {
        offsetIdx++;
        const spread = (offsetIdx % 2 === 0 ? 1 : -1) * (16 + offsetIdx * 8);
        this.spawnItemDrop(m.x + spread, m.y - 22, entry.itemId, 1);
      }
    }
  }

  private gainExp(amount: number, fx: number, fy: number, customLabel?: string): void {
    this.character.exp += amount;
    this.spawnText(fx, fy - 34, customLabel ?? `+${amount} EXP`, '#ffe97d', '#3b2800', 14);

    let leveledUp = false;
    while (this.character.exp >= this.character.maxExp) {
      this.character.exp -= this.character.maxExp;
      this.character.level++;
      this.character.maxExp = expRequiredForLevel(this.character.level);
      this.character.maxHp += 26;
      this.character.maxMp += 16;
      this.character.hp = this.getEffectiveMaxHp();
      this.character.mp = this.getEffectiveMaxMp();
      this.character.statPoints += 5;
      this.character.skillPoints += 1;
      leveledUp = true;

      if (this.character.level === 10 && this.character.job === 'beginner') {
        this.callbacks.onLevelTenReady();
      }
    }

    if (leveledUp) {
      this.levelUpBannerTimer = 2.4;
      this.spawnEffect(this.px, this.py, 'level_up', '#6dff5e', 1.3);
      soundEngine.playLevelUp();
      this.saveProgress();
    }
  }

  private spawnMoneyDrop(x: number, y: number, copperAmount: number): void {
    this.drops.push({
      id: this.nextId++,
      x,
      y,
      vx: (Math.random() - 0.5) * 90,
      vy: -250 - Math.random() * 80,
      kind: 'money',
      amount: Math.max(1, copperAmount),
      life: 32,
      grounded: false,
    });
  }

  private spawnItemDrop(x: number, y: number, itemId: string, quantity = 1): void {
    this.drops.push({
      id: this.nextId++,
      x,
      y,
      vx: (Math.random() - 0.5) * 110,
      vy: -270 - Math.random() * 90,
      kind: 'item',
      amount: quantity,
      itemId,
      life: 45,
      grounded: false,
    });
  }

  private collectMoneyWithPartyShare(amount: number, dx: number, dy: number): void {
    const sameMapParty = this.network.getSameMapPartyCount(this.currentMap.id);
    const partySettings = this.network.getPartySettings();
    if (sameMapParty >= 2 && partySettings.shareMoney) {
      const share = Math.max(1, Math.ceil(amount / sameMapParty));
      this.character.copper += share;
      this.spawnText(
        dx,
        dy - 16,
        `+${formatCurrencyText(share)} (Party ÷${sameMapParty})`,
        '#ffd659',
        '#3d2700',
        13
      );
      this.network.broadcastPartyMoney(this.currentMap.id, share, this.character.appearance.name);
    } else {
      this.character.copper += amount;
      this.spawnText(dx, dy - 16, `+${formatCurrencyText(amount)}`, '#ffd659', '#3d2700', 13);
    }
  }

  /**
   * Automatic pickup while walking: STRICTLY money only!
   * Equipment, Potions, and ETC items stay on the ground until player presses [Z].
   */
  private pickupMoneyOnly(radius: number): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.kind !== 'money') continue;
      if (Math.hypot(d.x - this.px, d.y - (this.py - 20)) <= radius) {
        this.collectMoneyWithPartyShare(d.amount, d.x, d.y);
        soundEngine.playCoin();
        this.drops.splice(i, 1);
      }
    }
  }

  /**
   * Manual [Z] Key Pickup: Picks up nearby Equipment, Potions/Use, ETC items (and nearby coins).
   */
  private pickupDropsManualZ(radius: number): void {
    let pickedAny = false;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (Math.hypot(d.x - this.px, d.y - (this.py - 20)) > radius) continue;

      if (d.kind === 'money') {
        this.collectMoneyWithPartyShare(d.amount, d.x, d.y);
        this.drops.splice(i, 1);
        pickedAny = true;
      } else if (d.kind === 'item' && d.itemId) {
        const def = ITEMS[d.itemId];
        if (def) {
          addItemToInventory(this.character.inventory, def.id, d.amount);
          const tagColor =
            def.rarity === 'mythic'
              ? '#ffd166'
              : def.rarity === 'rare'
              ? '#98d8ff'
              : def.rarity === 'uncommon'
              ? '#8dffb4'
              : '#ffffff';
          this.spawnText(d.x, d.y - 20, `+${d.amount} ${def.name}`, tagColor, '#1c1512', 13.5);
          this.drops.splice(i, 1);
          pickedAny = true;
          // Classic MapleStory: Z picks up one item cleanly per press (or quick multi-tap)!
          break;
        }
      }
    }

    if (pickedAny) {
      soundEngine.playCoin();
      this.notifyTutorialEvent('loot_or_potion');
      this.saveProgress();
      this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    }
  }

  private spawnText(
    x: number,
    y: number,
    text: string,
    color: string,
    stroke: string,
    size: number,
    isCrit = false,
    isBanner = false
  ): void {
    this.floatingTexts.push({
      id: this.nextId++,
      x,
      y,
      vy: isBanner ? -22 : -48,
      text,
      color,
      stroke,
      size,
      life: isBanner ? 2.2 : 1.05,
      maxLife: isBanner ? 2.2 : 1.05,
      isCrit,
      isBanner,
    });
    if (this.floatingTexts.length > 48) {
      this.floatingTexts.splice(0, this.floatingTexts.length - 48);
    }
  }

  private spawnEffect(
    x: number,
    y: number,
    kind: VisualEffect['kind'],
    color: string,
    scale = 1,
    broadcast = true
  ): void {
    const dur = kind === 'level_up' ? 1.8 : kind === 'sun_nova' ? 0.55 : 0.3;
    this.effects.push({
      id: this.nextId++,
      x,
      y,
      kind,
      facing: this.facing,
      color,
      life: dur,
      maxLife: dur,
      scale,
    });
    if (this.effects.length > 48) {
      this.effects.splice(0, this.effects.length - 48);
    }
    if (broadcast && kind !== 'hit_spark' && kind !== 'summon_mist') {
      this.network.broadcastSkillVfx(this.currentMap.id, x, y, kind, color, this.facing, scale);
    }
  }

  private triggerShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private tryJump(): void {
    const holdingDown = this.keys.has('ArrowDown') || this.keys.has('KeyS');

    // Classic MapleStory Aqua Road Underwater Swimming Kick (swim up freely anywhere in water!)
    if (this.currentMap.isUnderwater) {
      this.climbing = false;
      if (holdingDown && this.grounded) {
        const standingPlat = this.findSupportingPlatform(this.px, this.py);
        if (standingPlat && standingPlat.oneWay) {
          this.dropThroughTimer = 0.24;
          this.grounded = false;
          this.py += 8;
          this.vy = PHYSICS.SWIM_DOWN_VELOCITY * 0.7;
          return;
        }
      }
      this.vy = PHYSICS.SWIM_UP_VELOCITY * 1.15;
      this.grounded = false;
      this.pose = 'jump';
      this.flushPlayerStateNow();
      soundEngine.playJump();
      // Emit a burst of underwater swim bubbles
      for (let i = 0; i < 3; i++) {
        this.ambient.push({
          x: this.px + (Math.random() - 0.5) * 18,
          y: this.py - 28 + (Math.random() - 0.5) * 12,
          vx: (Math.random() - 0.5) * 24,
          vy: -65 - Math.random() * 35,
          size: 3 + Math.random() * 3.5,
          phase: Math.random() * Math.PI * 2,
          color: '#d8fcff',
        });
      }
      if (this.ambient.length > 90) this.ambient.splice(0, this.ambient.length - 90);
      return;
    }

    if (this.climbing) {
      this.climbing = false;
      this.vy = PHYSICS.JUMP_VELOCITY * 0.78;
      const moveL = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
      const moveR = this.keys.has('ArrowRight') || this.keys.has('KeyD');
      if (moveL) this.vx = -PHYSICS.BASE_WALK_SPEED * 1.1;
      if (moveR) this.vx = PHYSICS.BASE_WALK_SPEED * 1.1;
      soundEngine.playJump();
      return;
    }

    if (this.grounded) {
      // Classic MapleStory Down + Jump to drop through one-way ledge!
      if (holdingDown) {
        const standingPlat = this.findSupportingPlatform(this.px, this.py);
        if (standingPlat && standingPlat.oneWay) {
          this.dropThroughTimer = 0.24;
          this.grounded = false;
          this.py += 6;
          this.vy = 110;
          return;
        }
      }
      this.vy = PHYSICS.JUMP_VELOCITY;
      this.grounded = false;
      this.pose = 'jump';
      this.flushPlayerStateNow();
      soundEngine.playJump();
      this.notifyTutorialEvent('jumped');
    }
  }

  private findSupportingPlatform(x: number, y: number): Platform | null {
    for (const p of this.currentMap.platforms) {
      if (x >= p.x - 10 && x <= p.x + p.width + 10 && Math.abs(y - p.y) <= 8) {
        return p;
      }
    }
    return null;
  }

  private findOverlappingLadder(): (typeof this.currentMap.ladders)[number] | null {
    for (const l of this.currentMap.ladders) {
      if (Math.abs(this.px - l.x) <= 22 && this.py >= l.topY - 8 && this.py <= l.bottomY + 14) {
        return l;
      }
    }
    return null;
  }

  public findNearbyPortal() {
    for (const p of this.currentMap.portals) {
      if (Math.abs(this.px - p.x) <= 48 && Math.abs(this.py - p.y) <= 68) {
        return p;
      }
    }
    return null;
  }

  public findNearbyNpc(): NpcDef | null {
    for (const npc of this.currentMap.npcs) {
      if (Math.abs(this.px - npc.x) <= 78 && Math.abs(this.py - npc.y) <= 64) {
        return npc;
      }
    }
    return null;
  }

  private update(dt: number): void {
    this.worldTime += dt;
    if (this.fadeAlpha > 0) this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 2.2);
    if (this.portalCooldown > 0) this.portalCooldown -= dt;
    if (this.shakeTimer > 0) this.shakeTimer -= dt;
    if (this.levelUpBannerTimer > 0) this.levelUpBannerTimer -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.speedBuffTimer > 0) this.speedBuffTimer -= dt;
    if (this.dropThroughTimer > 0) this.dropThroughTimer -= dt;

    // Cooldowns
    for (const k of Object.keys(this.cooldowns)) {
      if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    }

    // Advance Day/Night & Weather Cycles (Guests follow Party Leader Host authoritatively!)
    if (!this.paused) {
      const isPartyGuest = this.network.isPartyGuest();
      this.envSystem.update(
        dt,
        this.currentMap,
        (phase) => {
          this.handlePhaseChanged(phase);
          if (this.network.isPartyHost()) this.network.broadcastEnvSync(this.envSystem.state);
        },
        (weather) => {
          this.handleWeatherChanged(weather);
          if (this.network.isPartyHost()) this.network.broadcastEnvSync(this.envSystem.state);
        },
        () => {
          soundEngine.playThunder();
          this.triggerShake(0.22, 3.5);
          if (this.network.isPartyHost()) this.network.broadcastLightning();
        },
        (warning) => {
          soundEngine.playWarningHorn(warning.severity === 'severe');
          if (this.network.isPartyHost()) this.network.broadcastEnvSync(this.envSystem.state);
        },
        isPartyGuest
      );
      this.updateWeatherParticles(dt);

      // Host authoritative periodic sync of Clock/Weather (~1.5s) and Map Monsters (~0.22s for silky MMO feel!)
      if (this.network.isPartyHost()) {
        this.hostEnvSyncAccum += dt;
        if (this.hostEnvSyncAccum >= 1.5) {
          this.hostEnvSyncAccum = 0;
          this.network.broadcastEnvSync(this.envSystem.state);
        }
        this.hostMonstersSyncAccum += dt;
        if (
          this.hostMonstersSyncAccum >= 0.22 &&
          this.network.getSameMapPartyCount(this.currentMap.id) >= 2
        ) {
          this.hostMonstersSyncAccum = 0;
          this.broadcastCurrentMonstersToParty();
        }
      }
    }

    const envMod = getGlobalEnvModifiers(this.envSystem.state);

    // Natural gentle regeneration (boosted by Christian/Hindu Faith Regen + Dawn/Rain/Sunbloom!)
    const faithRegen = FAITHS[this.character.faith]?.bonuses.regenMult ?? 1;
    const effMaxHp = this.getEffectiveMaxHp();
    const effMaxMp = this.getEffectiveMaxMp();
    const inTownRestArea =
      this.currentMap.safeZone || (this.currentMap.width === 2400 && this.px < 1380);
    if (inTownRestArea) {
      this.character.hp = Math.min(effMaxHp, this.character.hp + dt * 12 * envMod.hpRegenMult * faithRegen);
      this.character.mp = Math.min(effMaxMp, this.character.mp + dt * 10 * envMod.mpRegenMult * faithRegen);
    } else {
      this.character.hp = Math.min(effMaxHp, this.character.hp + dt * (0.6 * (faithRegen - 1) + 0.5 * (envMod.hpRegenMult - 1)));
      this.character.mp = Math.min(effMaxMp, this.character.mp + dt * 1.8 * envMod.mpRegenMult * faithRegen);
    }

    if (!this.paused) {
      this.updatePlayer(dt);
      this.updateMonsters(dt);
      this.updateProjectiles(dt);
      this.updateDrops(dt);
    }

    this.updateRemotePlayers(dt);
    this.updateEffectsAndText(dt);
    this.updateAmbient(dt);
    this.updateCamera(dt);

    // Broadcast live Hero state to Free P2P Co-op Party (20 Hz smooth MMO sync!)
    this.broadcastLocalPlayerSnapshot(false);

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.1) {
      this.hudSyncAccum = 0;
      this.callbacks.onHudUpdate(this.character, this.currentMap, this.cooldowns, this.envSystem.state);
    }
  }

  private flushPlayerStateNow(): void {
    this.broadcastLocalPlayerSnapshot(true);
  }

  private broadcastLocalPlayerSnapshot(forceImmediate: boolean): void {
    const atkProgSync =
      this.attackTimer > 0 ? 1 - this.attackTimer / this.attackDuration : 0;
    this.network.broadcastPlayerState(
      {
        id: this.character.id,
        appearance: this.character.appearance,
        equipment: this.character.equipment,
        cosmetics: this.character.cosmetics,
        faith: this.character.faith,
        job: this.character.job,
        level: this.character.level,
        hp: Math.round(this.character.hp),
        maxHp: this.getEffectiveMaxHp(),
        mp: Math.round(this.character.mp),
        maxMp: this.getEffectiveMaxMp(),
        mapId: this.currentMap.id,
        x: Math.round(this.px * 10) / 10,
        y: Math.round(this.py * 10) / 10,
        vx: Math.round(this.vx),
        vy: Math.round(this.vy),
        facing: this.facing,
        pose: this.pose,
        animTime: this.animTime,
        attackProgress: atkProgSync,
        attackSeq: this.attackSeq,
      },
      forceImmediate
    );
  }

  private updateRemotePlayers(dt: number): void {
    const peers = this.network.getRemotePlayers(this.currentMap.id);
    const activeIds = new Set<string>();
    const posBlend = 1 - Math.exp(-16 * dt);

    for (const rp of peers) {
      activeIds.add(rp.id);
      let sm = this.remoteSmooth.get(rp.id);
      if (!sm) {
        sm = {
          x: rp.x,
          y: rp.y,
          vx: rp.vx ?? 0,
          vy: rp.vy ?? 0,
          animTime: rp.animTime,
          attackTimer: 0,
          lastAttackSeq: rp.attackSeq ?? 0,
          facing: rp.facing,
          pose: rp.pose,
        };
        this.remoteSmooth.set(rp.id, sm);
      } else {
        const dist = Math.hypot(rp.x - sm.x, rp.y - sm.y);
        if (dist > 280) {
          // Portal warp / huge jump -> snap cleanly
          sm.x = rp.x;
          sm.y = rp.y;
        } else {
          // Light velocity dead-reckoning + exponential spring interpolation for buttery 60 FPS motion!
          const rvx = rp.vx ?? 0;
          const rvy = rp.vy ?? 0;
          sm.x += rvx * dt * 0.45;
          sm.y += rvy * dt * 0.3;
          sm.x += (rp.x - sm.x) * posBlend;
          sm.y += (rp.y - sm.y) * posBlend;
        }
        sm.vx = rp.vx ?? 0;
        sm.vy = rp.vy ?? 0;
        sm.facing = rp.facing;

        // Play full crisp 60 FPS attack swing animation whenever teammate triggers an attack!
        const seq = rp.attackSeq ?? 0;
        if (seq > sm.lastAttackSeq) {
          sm.lastAttackSeq = seq;
          sm.attackTimer = PHYSICS.ATTACK_LOCK_TIME;
        } else if (rp.pose === 'attack' && sm.attackTimer <= 0 && (rp.attackProgress ?? 0) < 0.7) {
          sm.attackTimer = PHYSICS.ATTACK_LOCK_TIME * (1 - (rp.attackProgress ?? 0));
        }
      }

      sm.animTime += dt;
      if (sm.attackTimer > 0) {
        sm.attackTimer = Math.max(0, sm.attackTimer - dt);
        sm.pose = 'attack';
      } else {
        sm.pose = rp.pose;
      }
    }

    for (const id of Array.from(this.remoteSmooth.keys())) {
      if (!activeIds.has(id)) this.remoteSmooth.delete(id);
    }
  }

  private updateWeatherParticles(dt: number): void {
    const weather = this.envSystem.state.weather;
    if (weather !== 'rain' && weather !== 'storm') return;
    const windX = weather === 'storm' ? -240 : -95;
    const speedMult = weather === 'storm' ? 1.45 : 1.0;
    const w = this.canvas.width || 1280;
    const h = this.canvas.height || 720;

    for (const drop of this.rainDrops) {
      drop.x += windX * dt;
      drop.y += drop.speed * speedMult * dt;
      if (drop.y > h + 20) {
        drop.y = -20 - Math.random() * 80;
        drop.x = Math.random() * (w + 260);
      }
      if (drop.x < -40) {
        drop.x = w + 120;
      }
    }
  }

  private updatePlayer(dt: number): void {
    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    const up = this.keys.has('ArrowUp') || this.keys.has('KeyW');
    const down = this.keys.has('ArrowDown') || this.keys.has('KeyS');

    // Speed multiplier: 100% = 150 px/sec + equipped shoe/cape speed + Faith speed bonus!
    const eqBonus = computeEquipmentBonuses(this.character.equipment);
    const faithSpeed = FAITHS[this.character.faith]?.bonuses.speed ?? 0;
    const jobSpeedBonus = this.character.job === 'shadowblade' ? 1.15 : 1.0;
    const buffBonus = this.speedBuffTimer > 0 ? 1.35 : 1.0;
    const walkSpeed = (PHYSICS.BASE_WALK_SPEED + eqBonus.speed + faithSpeed) * jobSpeedBonus * buffBonus;

    const isUnderwater = Boolean(this.currentMap.isUnderwater);
    const swimUp =
      isUnderwater &&
      (up ||
        this.keys.has('Space') ||
        this.keys.has('AltLeft') ||
        this.keys.has('AltRight') ||
        this.keys.has('KeyC'));

    // Ladder grabbing (surface maps only — underwater lets you swim straight up & down freely!)
    const ladder = !isUnderwater ? this.findOverlappingLadder() : null;
    if (!this.climbing && ladder && (up || (down && this.py < ladder.bottomY - 6))) {
      this.climbing = true;
      this.px = ladder.x;
      this.vx = 0;
      this.vy = 0;
      this.notifyTutorialEvent('climbed');
    }

    if (this.climbing) {
      if (!ladder) {
        this.climbing = false;
      } else {
        let movingVert = false;
        if (up) {
          this.py -= PHYSICS.CLIMB_SPEED * dt;
          movingVert = true;
        } else if (down) {
          this.py += PHYSICS.CLIMB_SPEED * dt;
          movingVert = true;
        }
        if (movingVert) this.animTime += dt;
        this.pose = 'climb';

        if (this.py <= ladder.topY + 2 && up) {
          this.py = ladder.topY;
          this.climbing = false;
          this.grounded = true;
        } else if (this.py >= ladder.bottomY && down) {
          this.py = ladder.bottomY;
          this.climbing = false;
        }
        return;
      }
    }

    // Horizontal movement (smooth water glide underwater!)
    const moveSpeed = isUnderwater ? walkSpeed * PHYSICS.SWIM_SPEED_MULT : walkSpeed;
    const isProne = !isUnderwater && this.grounded && down && !left && !right && this.attackTimer <= 0;
    if (!isProne) {
      if (left && !right) {
        this.vx = isUnderwater ? this.vx + (-moveSpeed - this.vx) * Math.min(1, dt * 8) : -moveSpeed;
        this.facing = -1;
      } else if (right && !left) {
        this.vx = isUnderwater ? this.vx + (moveSpeed - this.vx) * Math.min(1, dt * 8) : moveSpeed;
        this.facing = 1;
      } else {
        const envMod = getGlobalEnvModifiers(this.envSystem.state);
        this.vx *= isUnderwater ? 0.91 : this.grounded ? envMod.groundFriction : 0.92;
        if (Math.abs(this.vx) < 4) this.vx = 0;
      }
    } else {
      this.vx = 0;
    }

    // Gravity vs Classic MapleStory Aqua Road Underwater Buoyancy & 360° Swimming!
    if (isUnderwater) {
      if (swimUp) {
        this.vy += (PHYSICS.SWIM_UP_VELOCITY - this.vy) * Math.min(1, dt * 7.5);
        this.grounded = false;
      } else if (down) {
        this.dropThroughTimer = 0.14;
        this.vy += (PHYSICS.SWIM_DOWN_VELOCITY - this.vy) * Math.min(1, dt * 7.5);
        this.grounded = false;
      } else {
        this.vy = Math.min(PHYSICS.SWIM_MAX_SINK, this.vy + PHYSICS.SWIM_GRAVITY * dt);
      }
    } else {
      this.vy = Math.min(PHYSICS.MAX_FALL_SPEED, this.vy + PHYSICS.GRAVITY * dt);
    }

    const prevY = this.py;
    const prevX = this.px;

    // 1. Horizontal movement + Solid Terrain Wall Collision & Smooth Stair Step-Up!
    this.px += this.vx * dt;
    this.px = Math.max(24, Math.min(this.currentMap.width - 24, this.px));
    this.resolveSolidHorizontalCollision(prevX, prevY);

    // 2. Vertical movement
    this.py += this.vy * dt;

    // Keep underwater swimmers beneath the rocky underground cavern roof
    if (isUnderwater && this.py < 110) {
      this.py = 110;
      if (this.vy < 0) this.vy = 0;
    }

    if ((this.character.tutorialStep ?? TUTORIAL_COMPLETE_STEP) === 0) {
      this.tutorialMoveDist += Math.abs(this.px - prevX);
      if (this.tutorialMoveDist >= 95) {
        this.notifyTutorialEvent('moved');
      }
    }

    // 3. Platform collisions (top landing + solid terrain anti-embed safeguard)
    this.grounded = false;
    if (this.vy >= 0) {
      for (const p of this.currentMap.platforms) {
        if (p.oneWay && this.dropThroughTimer > 0) continue;
        const horizPad = p.oneWay ? 10 : 12;
        if (this.px >= p.x - horizPad && this.px <= p.x + p.width + horizPad) {
          if (prevY <= p.y + 12 && this.py >= p.y) {
            this.py = p.y;
            this.vy = 0;
            this.grounded = true;
            break;
          }
        }
      }
    }

    // Extra anti-embed safeguard for solid (!oneWay) platforms so player can never sink inside solid ground
    if (!this.grounded) {
      for (const p of this.currentMap.platforms) {
        if (p.oneWay) continue;
        if (
          this.px > p.x + 2 &&
          this.px < p.x + p.width - 2 &&
          this.py > p.y &&
          this.py <= p.y + 46 &&
          this.vy >= 0
        ) {
          this.py = p.y;
          this.vy = 0;
          this.grounded = true;
          break;
        }
      }
    }

    // Safety floor recovery if player ever fell off-map
    if (this.py > this.currentMap.height + 120) {
      this.px = this.currentMap.spawnX;
      this.py = this.currentMap.spawnY;
      this.vy = 0;
    }

    // Auto-collect MONEY ONLY when walked directly over; items require pressing [Z]!
    this.pickupMoneyOnly(44);

    // Determine pose
    if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      this.pose = 'attack';
    } else if (this.invulnTimer > 0.72) {
      this.pose = 'hit';
    } else if (!this.grounded) {
      this.pose = 'jump';
    } else if (isProne) {
      this.pose = 'prone';
    } else if (Math.abs(this.vx) > 15) {
      this.pose = 'walk';
    } else {
      this.pose = 'idle';
    }

    this.animTime += dt;
  }

  /**
   * Prevents walking/dashing inside solid (!oneWay) terrain cliffs while allowing smooth MapleStory stair step-ups (<= 44px).
   */
  private resolveSolidHorizontalCollision(prevX: number, prevY: number): void {
    const halfW = 14;
    const bodyHeight = 52;

    for (const p of this.currentMap.platforms) {
      if (p.oneWay) continue;
      // Must overlap horizontally with the solid block
      if (this.px + halfW <= p.x || this.px - halfW >= p.x + p.width) continue;

      // Must overlap vertically with the solid body (feet strictly below top surface, head above bottom)
      const feetBelowTop = this.py - p.y;
      if (feetBelowTop <= 4) continue;
      if (this.py - bodyHeight >= p.y + p.height) continue;

      // Smooth stair step-up for gentle district terraces / marble steps (e.g. Sanctum of Helios 30-40px steps!)
      if (prevY - p.y <= 44 && prevY - p.y > 0) {
        this.py = p.y;
        this.vy = Math.min(0, this.vy);
        this.grounded = true;
        continue;
      }

      // Hard solid cliff wall stop — push cleanly back to whichever side the player came from!
      if (prevX <= p.x + 2) {
        this.px = p.x - halfW;
        if (this.vx > 0) this.vx = 0;
      } else if (prevX >= p.x + p.width - 2) {
        this.px = p.x + p.width + halfW;
        if (this.vx < 0) this.vx = 0;
      } else {
        // Player was somehow already inside a solid cliff: push to nearest edge cleanly
        const distLeft = Math.abs(this.px - p.x);
        const distRight = Math.abs(p.x + p.width - this.px);
        if (distLeft <= distRight) {
          this.px = p.x - halfW;
        } else {
          this.px = p.x + p.width + halfW;
        }
        this.vx = 0;
      }
    }
  }

  private updateMonsters(dt: number): void {
    const isGuest = this.network.isPartyGuest();
    const envSpeedMult = getGlobalEnvModifiers(this.envSystem.state).monsterSpeedMult;
    const syncLerp = 1 - Math.exp(-10 * dt);

    for (const m of this.monsters) {
      m.animTime += dt;
      if (m.hurtFlash > 0) m.hurtFlash -= dt;
      if (m.aggroTimer > 0) m.aggroTimer -= dt;

      if (m.state === 'dead') {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0 && !(isGuest && (m.syncTimer ?? 0) > 0)) {
          m.state = 'walk';
          m.hp = m.maxHp;
          m.x = m.homeMinX + Math.random() * Math.max(20, m.homeMaxX - m.homeMinX);
          m.y = m.homeY;
        }
        continue;
      }

      // When Guest is on the same map as Host, smoothly glide to Host's authoritative coordinates at 60 FPS!
      if (isGuest && m.syncTimer && m.syncTimer > 0 && m.syncTargetX !== undefined && m.syncTargetY !== undefined) {
        m.syncTimer -= dt;
        m.x += (m.syncTargetX - m.x) * syncLerp;
        m.y += (m.syncTargetY - m.y) * syncLerp;
      } else {
        // Simple lively MapleStory patrol & aggro nudge (Host or Solo)
        m.stateTimer -= dt;
        if (m.aggroTimer > 0 && Math.abs(this.py - m.y) < 110) {
          m.facing = this.px >= m.x ? 1 : -1;
          m.state = 'walk';
        } else if (m.stateTimer <= 0) {
          if (Math.random() < 0.3) {
            m.state = 'idle';
            m.stateTimer = 0.8 + Math.random() * 1.4;
          } else {
            m.state = 'walk';
            m.facing = Math.random() > 0.5 ? 1 : -1;
            m.stateTimer = 1.6 + Math.random() * 2.8;
          }
        }

        if (m.state === 'walk') {
          m.x += m.facing * m.species.speed * envSpeedMult * dt;
          if (m.x < m.homeMinX) {
            m.x = m.homeMinX;
            m.facing = 1;
          } else if (m.x > m.homeMaxX) {
            m.x = m.homeMaxX;
            m.facing = -1;
          }
        }

        // Majestic underwater swimming glide for the Colossal Great Leviathan Whale Boss!
        if (m.kind === 'leviathan_whale') {
          m.y = m.homeY - 68 + Math.sin(m.animTime * 0.85) * 62;
        }
      }

      // Touch damage to player
      if (
        !this.currentMap.safeZone &&
        this.invulnTimer <= 0 &&
        Math.abs(m.x - this.px) < m.species.width * 0.5 + 14 &&
        Math.abs(m.y - this.py) < m.species.height * 0.75 + 12
      ) {
        const eqDef = computeEquipmentBonuses(this.character.equipment).def + (FAITHS[this.character.faith]?.bonuses.def ?? 0);
        const dmg = Math.max(
          1,
          m.species.touchDamage - Math.floor(this.character.level * 0.6 + eqDef * 0.45)
        );
        this.character.hp = Math.max(1, this.character.hp - dmg);
        this.invulnTimer = 1.05;
        this.vy = -270;
        this.vx = (this.px >= m.x ? 1 : -1) * 180;
        this.grounded = false;
        this.spawnText(this.px, this.py - 72, `-${dmg}`, '#c69bff', '#260c45', 18);
        soundEngine.playHit(false);
        if (this.character.hp <= 1) {
          // Friendly rescue back to Sanctum of Helios with restored HP!
          this.character.hp = Math.round(this.character.maxHp * 0.6);
          this.spawnText(this.px, this.py - 90, 'Rescued by Helios!', '#ffe066', '#332000', 18);
          this.loadMap('sanctum_of_helios', 3520, 1080, true);
          return;
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.style === 'pebble') p.vy += 420 * dt;

      let remove = p.life <= 0;
      for (const m of this.monsters) {
        if (m.state === 'dead' || p.hitIds.has(m.id)) continue;
        if (
          Math.abs(p.x - m.x) < m.species.width * 0.5 + p.radius &&
          Math.abs(p.y - (m.y - m.species.height * 0.45)) < m.species.height * 0.55 + p.radius
        ) {
          p.hitIds.add(m.id);
          if (p.visualOnly) {
            // Remote teammate's magic bolt: crisp visual impact spark without double-applying damage!
            this.spawnEffect(p.x, p.y, 'hit_spark', p.color, 0.85, false);
          } else {
            this.applyDamageToMonster(m, p.damage, p.isCrit);
            if (p.skillId) {
              this.grantSkillExp(p.skillId, 7);
            }
            this.grantEquippedWeaponMasteryExp(5);
          }
          p.pierce--;
          if (p.pierce <= 0) {
            remove = true;
            break;
          }
        }
      }

      if (remove) this.projectiles.splice(i, 1);
    }
  }

  private updateDrops(dt: number): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.drops.splice(i, 1);
        continue;
      }
      if (!d.grounded) {
        d.vy += 900 * dt;
        const prevY = d.y;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        for (const p of this.currentMap.platforms) {
          if (d.x >= p.x && d.x <= p.x + p.width && prevY <= p.y + 8 && d.y >= p.y) {
            d.y = p.y;
            d.vx = 0;
            d.vy = 0;
            d.grounded = true;
            break;
          }
        }
      }
    }
  }

  private updateEffectsAndText(dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].life -= dt;
      if (this.effects[i].life <= 0) this.effects.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.vy *= 0.96;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateAmbient(dt: number): void {
    for (const a of this.ambient) {
      a.phase += dt * 2.5;
      a.x += (a.vx + Math.sin(a.phase) * 14) * dt;
      a.y += a.vy * dt;
      if (a.y > this.currentMap.height) {
        a.y = -10;
        a.x = Math.random() * this.currentMap.width;
      }
      if (a.y < -20) {
        a.y = this.currentMap.height + 10;
        a.x = Math.random() * this.currentMap.width;
      }
      if (a.x < 0) a.x = this.currentMap.width;
      if (a.x > this.currentMap.width) a.x = 0;
    }
  }

  private updateCamera(dt: number): void {
    const viewW = this.canvas.width;
    const viewH = this.canvas.height;
    const targetX = Math.max(0, Math.min(this.currentMap.width - viewW, this.px - viewW * 0.5));
    const targetY = Math.max(0, Math.min(this.currentMap.height - viewH, this.py - viewH * 0.62));
    const smooth = 1 - Math.exp(-7.5 * dt);
    this.camX += (targetX - this.camX) * smooth;
    this.camY += (targetY - this.camY) * smooth;
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // 1. Multi-layer Parallax Hand-Painted Background + Celestial Sky (Stars / Moon / Sun)!
    this.renderParallaxBackground(ctx, w, h);
    this.renderCelestialSky(ctx, w, h);

    // 2. World-space camera transform
    ctx.save();
    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
    }
    ctx.translate(-Math.round(this.camX) + sx, -Math.round(this.camY) + sy);

    const viewLeft = this.camX - 320;
    const viewRight = this.camX + w + 320;

    // 3. Back Props (temples, trees, columns, waterfalls, shrines)
    for (const prop of this.currentMap.props) {
      if (prop.layer === 'front') continue;
      if (prop.x < viewLeft - 400 || prop.x > viewRight + 400) continue;
      drawMapProp(ctx, prop, this.worldTime);
    }

    // 4. Platforms & Craggy Cliffs
    for (const plat of this.currentMap.platforms) {
      if (plat.x + plat.width < viewLeft || plat.x > viewRight) continue;
      drawPlatform(ctx, plat);
    }

    // 5. Mid Props (amphorae, flowers, braziers)
    for (const prop of this.currentMap.props) {
      if (prop.layer !== 'mid') continue;
      if (prop.x < viewLeft || prop.x > viewRight) continue;
      drawMapProp(ctx, prop, this.worldTime);
    }

    // 6. Ropes, Vines & Ladders
    for (const ladder of this.currentMap.ladders) {
      if (ladder.x < viewLeft || ladder.x > viewRight) continue;
      drawLadder(ctx, ladder, this.worldTime);
    }

    // 7. Glowing Portals
    const nearPortal = this.findNearbyPortal();
    for (const portal of this.currentMap.portals) {
      if (portal.x < viewLeft || portal.x > viewRight) continue;
      drawPortal(ctx, portal, this.worldTime, nearPortal?.id === portal.id);
    }

    // 7b. Interactive World-Event Objects (Valley Bell, Ark Hatch, Storm Beacon, Dove Shrine, Covenant Altar)
    const nearTrig = this.findNearbyEventTrigger();
    for (const trig of this.currentMap.eventTriggers ?? []) {
      if (trig.x < viewLeft || trig.x > viewRight) continue;
      const done = (this.character.storyEventsCompleted ?? []).includes(trig.eventKey);
      // Radiant event aura glow behind shrine/object
      const pulse = 0.55 + Math.sin(this.worldTime * 4.2) * 0.25;
      const aura = ctx.createRadialGradient(trig.x, trig.y - 52, 8, trig.x, trig.y - 52, 74);
      aura.addColorStop(0, done ? `rgba(110, 240, 155, ${pulse * 0.55})` : `rgba(255, 224, 102, ${pulse * 0.72})`);
      aura.addColorStop(1, 'rgba(255, 224, 102, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(trig.x, trig.y - 52, 74, 0, Math.PI * 2);
      ctx.fill();

      drawMapProp(ctx, { kind: trig.propKind, x: trig.x, y: trig.y, scale: 1.0, layer: 'mid' }, this.worldTime);
      this.drawEventTriggerPrompt(ctx, trig, done, nearTrig?.id === trig.id);
    }

    // 8. NPCs with MapleStory speech bubbles!
    const nearNpc = this.findNearbyNpc();
    for (const npc of this.currentMap.npcs) {
      if (npc.x < viewLeft || npc.x > viewRight) continue;
      drawChibiCharacter(ctx, npc.appearance, {
        x: npc.x,
        y: npc.y,
        facing: npc.facing,
        pose: 'idle',
        animTime: this.worldTime,
        nameplate: npc.name,
        titleBadge: npc.title,
      });
      this.drawNpcBubble(ctx, npc, nearNpc?.id === npc.id);
    }

    // 9. Monsters
    for (const m of this.monsters) {
      if (m.state === 'dead') continue;
      if (m.x < viewLeft || m.x > viewRight) continue;
      drawMonster(ctx, m);
    }

    // 10. Item Drops (viewport culled for silky FPS!)
    this.renderDrops(ctx, viewLeft, viewRight);

    // 11. Remote Co-op Party Teammates (60 FPS smooth interpolation, live gear, HP bar & clock-safe chat bubbles!)
    const nowMs = Date.now();
    for (const rp of this.network.getRemotePlayers(this.currentMap.id)) {
      const sm = this.remoteSmooth.get(rp.id);
      const rx = sm ? sm.x : rp.x;
      const ry = sm ? sm.y : rp.y;
      if (rx < viewLeft - 140 || rx > viewRight + 140) continue;
      const rPose = sm ? sm.pose : rp.pose;
      const rAnim = sm ? sm.animTime : rp.animTime;
      const rAtkProg =
        sm && sm.attackTimer > 0
          ? 1 - sm.attackTimer / PHYSICS.ATTACK_LOCK_TIME
          : rp.attackProgress ?? 0;

      const rf = FAITHS[rp.faith] ?? FAITHS.greek;
      drawChibiCharacter(ctx, rp.appearance, {
        x: rx,
        y: ry,
        facing: rp.facing,
        pose: rPose,
        animTime: rAnim,
        attackProgress: rAtkProg,
        job: rp.job,
        equipment: rp.equipment,
        cosmetics: rp.cosmetics,
        nameplate: `${rp.isHost ? '👑 ' : ''}${rp.appearance.name}`,
        titleBadge: `${rf.emblem} ${rf.name}`,
        level: rp.level,
      });

      // MMO Party HP Micro-Bar right above teammate's head!
      this.drawPartyOverheadHpBar(ctx, rx, ry - 78, rp.hp, rp.maxHp);

      if (rp.chatText && rp.chatUntil && nowMs < rp.chatUntil) {
        this.drawChatBubble(ctx, rx, ry - 106, rp.chatText);
      }
    }

    // 12. Local Hero Chibi Character (with ALL equipped gear visibly rendered!)
    const atkProg =
      this.attackTimer > 0 ? 1 - this.attackTimer / this.attackDuration : 0;
    drawChibiCharacter(ctx, this.character.appearance, {
      x: this.px,
      y: this.py,
      facing: this.facing,
      pose: this.pose,
      animTime: this.animTime,
      attackProgress: atkProg,
      job: this.character.job,
      equipment: this.character.equipment,
      cosmetics: this.character.cosmetics,
      hurtFlash: this.invulnTimer > 0.25 ? this.invulnTimer : 0,
      nameplate: this.character.appearance.name,
      titleBadge: `${FAITHS[this.character.faith]?.emblem ?? ''} ${FAITHS[this.character.faith]?.name ?? 'Devotee'}`,
      level: this.character.level,
    });
    if (this.localChatText && nowMs < this.localChatUntil) {
      this.drawChatBubble(ctx, this.px, this.py - 102, this.localChatText);
    }

    // 13. Projectiles & Skill VFX (viewport culled!)
    this.renderProjectiles(ctx, viewLeft, viewRight);
    this.renderEffects(ctx, viewLeft, viewRight);

    // 14. Ambient Petals / Butterflies / Sunmotes / Embers
    this.renderAmbient(ctx, viewLeft, viewRight);

    // 14b. Nighttime / Dusk Luminous World Light Pools (Braziers, Portals, Obelisks, Temple Altar)
    this.renderNightLights(ctx, viewLeft, viewRight);

    // 15. Iconic Bold MapleStory Floating Damage Numbers & LEVEL UP Banner!
    this.renderFloatingTexts(ctx, viewLeft, viewRight);
    if (this.levelUpBannerTimer > 0) {
      this.renderLevelUpBanner(ctx);
    }

    ctx.restore();

    // 15b. Live Animated Rising Floodwaters OR Underground Underwater Cavern Atmosphere!
    if (this.currentMap.isUnderwater) {
      drawUnderwaterAtmosphere(ctx, this.camX, w, h, this.worldTime);
    } else if (this.currentMap.waterSurfaceY !== undefined) {
      drawFloodWaters(ctx, this.camX, this.camY, w, h, this.currentMap.waterSurfaceY, this.worldTime);
    }

    // 15c. Radiant Covenant Rainbow spanning Mount Ararat's sky!
    if (this.currentMap.hasRainbow) {
      drawCovenantRainbow(ctx, w, h, this.worldTime);
    }

    // 16. Volumetric Diagonal Sunbeams overlay for World Tree Canopy or Golden Sunbloom!
    if (this.currentMap.hasSunbeams || this.envSystem.state.weather === 'sunbloom') {
      this.renderSunbeams(ctx, w, h);
    }

    // 16b. Day/Night Atmospheric Tint + Weather Effects (Rain, Thunderstorm Lightning, Mystic Fog)
    this.renderWeatherAndAtmosphere(ctx, w, h);

    // 17. Portal transition fade
    if (this.fadeAlpha > 0) {
      ctx.fillStyle = `rgba(255, 250, 235, ${this.fadeAlpha})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private renderCelestialSky(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const { nightFactor, warmFactor } = this.envSystem.getAtmosphereTint();
    const env = this.envSystem.state;

    // Nighttime dark indigo sky veil behind foreground + twinkling stars & crescent moon!
    if (nightFactor > 0.05) {
      ctx.save();
      const nightSky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
      nightSky.addColorStop(0, `rgba(10, 16, 46, ${(nightFactor * 0.72).toFixed(3)})`);
      nightSky.addColorStop(1, `rgba(18, 28, 68, ${(nightFactor * 0.25).toFixed(3)})`);
      ctx.fillStyle = nightSky;
      ctx.fillRect(0, 0, w, h);

      // Twinkling stars
      for (const st of this.stars) {
        const twinkle = 0.45 + 0.55 * Math.sin(this.worldTime * 2.6 + st.phase);
        ctx.fillStyle = `rgba(240, 246, 255, ${(nightFactor * twinkle * 0.92).toFixed(3)})`;
        const sx = (st.xFrac * w - this.camX * 0.03 + w * 4) % w;
        const sy = st.yFrac * h;
        ctx.beginPath();
        ctx.arc(sx, sy, st.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Luminous Crescent Moon of Artemis
      const moonX = w * 0.78 - ((this.camX * 0.025) % (w * 0.3));
      const moonY = h * 0.16;
      const mg = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 72);
      mg.addColorStop(0, `rgba(255, 250, 215, ${(nightFactor * 0.95).toFixed(3)})`);
      mg.addColorStop(0.45, `rgba(190, 215, 255, ${(nightFactor * 0.35).toFixed(3)})`);
      mg.addColorStop(1, 'rgba(150, 190, 255, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 251, 224, ${nightFactor.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 26, 0, Math.PI * 2);
      ctx.fill();
      // Crescent cutout
      ctx.fillStyle = `rgba(14, 24, 58, ${nightFactor.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(moonX + 10, moonY - 5, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (warmFactor > 0.1) {
      // Soft rose/amber Dawn or Dusk horizon glow
      ctx.save();
      const isDawn = env.hour < 12;
      const g = ctx.createLinearGradient(0, 0, 0, h * 0.75);
      g.addColorStop(0, isDawn ? `rgba(255, 165, 130, ${(warmFactor * 0.22).toFixed(3)})` : `rgba(160, 75, 135, ${(warmFactor * 0.28).toFixed(3)})`);
      g.addColorStop(1, `rgba(255, 195, 110, ${(warmFactor * 0.25).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  private renderNightLights(ctx: CanvasRenderingContext2D, viewLeft: number, viewRight: number): void {
    const { nightFactor } = this.envSystem.getAtmosphereTint();
    if (nightFactor < 0.15) return;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const drawPool = (x: number, y: number, r: number, inner: string, outer: string) => {
      const g = ctx.createRadialGradient(x, y, 6, x, y, r);
      g.addColorStop(0, inner);
      g.addColorStop(1, outer);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    const flick = 1 + Math.sin(this.worldTime * 11) * 0.06;

    // Warm golden pools around Braziers, Temple Altar, and Cyan pools on Rune Obelisks
    for (const prop of this.currentMap.props) {
      if (prop.x < viewLeft || prop.x > viewRight) continue;
      if (prop.kind === 'brazier') {
        drawPool(
          prop.x,
          prop.y - 52,
          125 * flick,
          `rgba(255, 198, 92, ${(0.55 * nightFactor).toFixed(3)})`,
          'rgba(255, 140, 40, 0)'
        );
      } else if (prop.kind === 'rune_obelisk') {
        drawPool(
          prop.x,
          prop.y - 88,
          135,
          `rgba(92, 240, 255, ${(0.45 * nightFactor).toFixed(3)})`,
          'rgba(92, 240, 255, 0)'
        );
      } else if (prop.kind === 'temple_helios' || prop.kind === 'judean_sanctuary' || prop.kind === 'nordic_longhouse') {
        drawPool(
          prop.x,
          prop.y - 110,
          210,
          `rgba(255, 224, 128, ${(0.48 * nightFactor).toFixed(3)})`,
          'rgba(255, 195, 70, 0)'
        );
      } else if (prop.kind === 'stone_lantern') {
        drawPool(
          prop.x,
          prop.y - 62,
          115 * flick,
          `rgba(255, 220, 120, ${(0.52 * nightFactor).toFixed(3)})`,
          'rgba(255, 175, 65, 0)'
        );
      }
    }

    // Glowing portals at night
    for (const pt of this.currentMap.portals) {
      if (pt.x < viewLeft || pt.x > viewRight) continue;
      drawPool(
        pt.x,
        pt.y - 64,
        145,
        `rgba(130, 232, 255, ${(0.5 * nightFactor).toFixed(3)})`,
        'rgba(130, 232, 255, 0)'
      );
    }

    // Subtle warm traveler lantern aura around the player so gameplay stays crisp at Night!
    drawPool(
      this.px,
      this.py - 36,
      145,
      `rgba(255, 238, 190, ${(0.34 * nightFactor).toFixed(3)})`,
      'rgba(255, 225, 150, 0)'
    );

    ctx.restore();
  }

  private renderWeatherAndAtmosphere(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const env = this.envSystem.state;
    const { overlayColor } = this.envSystem.getAtmosphereTint();

    // 1. Subtle global color grade (Night / Dusk / Dawn / Storm / Sunbloom)
    ctx.save();
    ctx.fillStyle = overlayColor;
    ctx.fillRect(0, 0, w, h);

    // 2. Rain & Thunderstorm slanted streaks
    if (env.weather === 'rain' || env.weather === 'storm') {
      const isStorm = env.weather === 'storm';
      const slant = isStorm ? -9 : -4;
      ctx.strokeStyle = isStorm
        ? `rgba(195, 225, 255, ${(0.58 * env.weatherIntensity).toFixed(2)})`
        : `rgba(185, 222, 255, ${(0.45 * env.weatherIntensity).toFixed(2)})`;
      ctx.lineWidth = isStorm ? 1.8 : 1.3;
      ctx.beginPath();
      const count = isStorm ? this.rainDrops.length : Math.floor(this.rainDrops.length * 0.65);
      for (let i = 0; i < count; i++) {
        const d = this.rainDrops[i];
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + slant, d.y + d.len);
      }
      ctx.stroke();
    }

    // 3. Thunderstorm Lightning Sky Flash!
    if (env.lightningFlash > 0.02) {
      ctx.fillStyle = `rgba(235, 246, 255, ${(env.lightningFlash * 0.55).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 4. Rolling Mystic Fog Banks
    if (env.weather === 'fog' && env.weatherIntensity > 0.05) {
      const alpha = env.weatherIntensity;
      for (let i = 0; i < 4; i++) {
        const drift = ((this.worldTime * (16 + i * 7) + i * 310) % (w + 520)) - 260;
        const fy = h * (0.42 + i * 0.14);
        const fg = ctx.createRadialGradient(drift, fy, 40, drift, fy, 340);
        fg.addColorStop(0, `rgba(220, 238, 245, ${(0.28 * alpha).toFixed(3)})`);
        fg.addColorStop(1, 'rgba(220, 238, 245, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(drift, fy, 380, 120, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Soft lower-ground mist veil
      const bottomMist = ctx.createLinearGradient(0, h * 0.58, 0, h);
      bottomMist.addColorStop(0, 'rgba(210, 232, 240, 0)');
      bottomMist.addColorStop(1, `rgba(210, 232, 240, ${(0.32 * alpha).toFixed(3)})`);
      ctx.fillStyle = bottomMist;
      ctx.fillRect(0, h * 0.58, w, h * 0.42);
    }

    ctx.restore();
  }

  private renderParallaxBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    // Rich sky gradient base
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, this.currentMap.skyTop);
    sky.addColorStop(1, this.currentMap.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Seamless horizontally-mirrored hand-painted panorama with authentic MapleStory parallax ratio!
    const img = this.bgCache.get(this.currentMap.bgImage);
    if (img && img.complete && img.naturalWidth > 0) {
      const scale = Math.max(h / img.naturalHeight, 1.02);
      const tileW = Math.round(img.naturalWidth * scale);
      const tileH = Math.round(img.naturalHeight * scale);
      const parallaxX = this.camX * 0.22;
      const parallaxY = -Math.min(Math.max(0, tileH - h), this.camY * 0.14);

      const startTile = Math.floor(parallaxX / tileW);
      const offsetX = -(parallaxX - startTile * tileW);

      for (let i = -1; i <= Math.ceil(w / tileW) + 1; i++) {
        const tileIndex = startTile + i;
        const dx = Math.round(offsetX + i * tileW);
        const mirrored = Math.abs(tileIndex) % 2 === 1;
        ctx.save();
        if (mirrored) {
          ctx.translate(dx + tileW, parallaxY);
          ctx.scale(-1, 1);
          ctx.drawImage(img, 0, 0, tileW + 1, tileH);
        } else {
          ctx.drawImage(img, dx, parallaxY, tileW + 1, tileH);
        }
        ctx.restore();
      }

      // Soft atmospheric depth veil so crisp foreground MapleStory platforms & characters pop!
      ctx.fillStyle = this.currentMap.fogColor;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private renderSunbeams(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rays = [0.12, 0.42, 0.72, 0.92];
    rays.forEach((r, idx) => {
      const pulse = 0.09 + Math.sin(this.worldTime * 0.9 + idx * 1.4) * 0.035;
      const x = r * w - ((this.camX * 0.08) % 260);
      const g = ctx.createLinearGradient(x, 0, x + 220, h);
      g.addColorStop(0, `rgba(255, 255, 215, ${pulse * 1.6})`);
      g.addColorStop(1, 'rgba(255, 255, 215, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - 45, 0);
      ctx.lineTo(x + 65, 0);
      ctx.lineTo(x + 340, h);
      ctx.lineTo(x + 170, h);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  private drawPartyOverheadHpBar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    hp: number,
    maxHp: number
  ): void {
    const pct = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    const bw = 42;
    const bh = 5;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 22, 34, 0.84)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - bw / 2, y, bw, bh, 2.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pct > 0.45 ? '#55eb7b' : pct > 0.22 ? '#ffc845' : '#ff5252';
    if (pct > 0) {
      ctx.beginPath();
      ctx.roundRect(x - bw / 2 + 1, y + 1, (bw - 2) * pct, bh - 2, 1.5);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawChatBubble(ctx: CanvasRenderingContext2D, x: number, y: number, text: string): void {
    ctx.save();
    ctx.font = '800 11.5px "Nunito", sans-serif';
    const clipped = text.length > 42 ? text.slice(0, 40) + '…' : text;
    const tw = Math.min(240, ctx.measureText(clipped).width + 20);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.strokeStyle = '#24588a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, y - 14, tw, 24, 8);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - 5, y + 10);
    ctx.lineTo(x, y + 16);
    ctx.lineTo(x + 5, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#152c45';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(clipped, x, y - 2);
    ctx.restore();
  }

  private drawEventTriggerPrompt(
    ctx: CanvasRenderingContext2D,
    trig: WorldEventTrigger,
    done: boolean,
    isNear: boolean
  ): void {
    const text = done ? trig.completedLabel : trig.promptLabel;
    ctx.save();
    ctx.font = '800 11.5px "Nunito", sans-serif';
    const tw = ctx.measureText(text).width + 20;
    const bx = trig.x;
    const by = trig.y - 134 + Math.sin(this.worldTime * 3.2) * 3.5;

    ctx.fillStyle = done
      ? 'rgba(220, 255, 232, 0.94)'
      : isNear
      ? 'rgba(255, 240, 160, 0.98)'
      : 'rgba(255, 250, 224, 0.92)';
    ctx.strokeStyle = done ? '#1e7a3c' : '#9e5d06';
    ctx.lineWidth = isNear ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.roundRect(bx - tw / 2, by - 13, tw, 25, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = done ? '#144d26' : '#3d2102';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx, by);
    ctx.restore();
  }

  private drawNpcBubble(ctx: CanvasRenderingContext2D, npc: NpcDef, isNear: boolean): void {
    const showJobQuest =
      npc.role === 'job_master' && this.character.level >= 10 && this.character.job === 'beginner';

    const text = showJobQuest
      ? '✨ Level 10 Ready! Click or [F] for First Job!'
      : isNear
      ? `[F] Talk to ${npc.name}`
      : npc.bubbleText;

    ctx.save();
    ctx.font = '700 11px "Nunito", sans-serif';
    const maxW = 210;
    const tw = Math.min(maxW, ctx.measureText(text).width + 18);
    const bx = npc.x;
    const by = npc.y - 96 + Math.sin(this.worldTime * 2.5 + npc.x) * 2.5;

    ctx.fillStyle = showJobQuest ? '#fff5c4' : 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = showJobQuest ? '#d98a1c' : '#2a221d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(bx - tw / 2, by - 14, tw, 24, 8);
    ctx.fill();
    ctx.stroke();

    // Speech pointer triangle
    ctx.beginPath();
    ctx.moveTo(bx - 5, by + 10);
    ctx.lineTo(bx, by + 17);
    ctx.lineTo(bx + 5, by + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = showJobQuest ? '#784100' : '#241c18';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const clipped = text.length > 34 ? text.slice(0, 32) + '…' : text;
    ctx.fillText(clipped, bx, by - 2);
    ctx.restore();
  }

  private renderDrops(ctx: CanvasRenderingContext2D, viewLeft: number, viewRight: number): void {
    for (const d of this.drops) {
      if (d.x < viewLeft || d.x > viewRight) continue;
      const bob = d.grounded ? Math.sin(this.worldTime * 5 + d.id) * 3.5 : 0;
      ctx.save();
      ctx.translate(d.x, d.y - 12 + bob);
      ctx.strokeStyle = '#1b1412';
      ctx.lineWidth = 1.8;

      if (d.kind === 'money') {
        // Copper (<100), Silver (100-9999), Gold (>=10000) coin visual!
        const coinColor =
          d.amount >= 10000 ? '#ffd633' : d.amount >= 100 ? '#dce6f2' : '#d67e42';
        const coinShine =
          d.amount >= 10000 ? '#fff9c4' : d.amount >= 100 ? '#ffffff' : '#ffcaa0';
        ctx.fillStyle = coinColor;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = coinShine;
        ctx.beginPath();
        ctx.arc(-2.2, -2.2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'item' && d.itemId) {
        const def = ITEMS[d.itemId];
        if (def) {
          const rarityGlow =
            def.rarity === 'mythic'
              ? '#ffd166'
              : def.rarity === 'rare'
              ? '#58c7ff'
              : def.rarity === 'uncommon'
              ? '#64e386'
              : '#f4efe6';

          // Soft rarity glow ring on ground item!
          ctx.fillStyle = rarityGlow;
          ctx.globalAlpha = 0.28 + Math.sin(this.worldTime * 6 + d.id) * 0.1;
          ctx.beginPath();
          ctx.arc(0, 0, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;

          // Crisp outlined item badge
          ctx.fillStyle = 'rgba(20, 26, 40, 0.88)';
          ctx.strokeStyle = rarityGlow;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-12, -12, 24, 24, 6);
          ctx.fill();
          ctx.stroke();

          ctx.font = '15px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(def.icon, 0, 1);

          // Show crisp "[Z] Item Name" prompt when player is nearby!
          const near = Math.hypot(d.x - this.px, d.y - (this.py - 20)) <= 115;
          if (near) {
            const label = `[Z] ${def.name}`;
            ctx.font = '800 10.5px "Nunito", sans-serif';
            const tw = ctx.measureText(label).width;
            ctx.fillStyle = 'rgba(14, 18, 30, 0.9)';
            ctx.strokeStyle = rarityGlow;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.roundRect(-tw / 2 - 6, -30, tw + 12, 16, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fff9df';
            ctx.fillText(label, 0, -21.5);
          }
        }
      }
      ctx.restore();
    }
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D, viewLeft: number, viewRight: number): void {
    for (const p of this.projectiles) {
      if (p.x < viewLeft || p.x > viewRight) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.strokeStyle = '#1b1412';
      ctx.lineWidth = 1.8;

      if (p.style === 'arrow') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-16, -2.2, 28, 4.4);
        ctx.beginPath();
        ctx.moveTo(12, -6);
        ctx.lineTo(22, 0);
        ctx.lineTo(12, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.style === 'sunbolt') {
        // Ultra-fast layered arcane magic glow (zero expensive Canvas2D shadowBlur!)
        ctx.globalAlpha = 0.34;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(-3, 0, 24, 11.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (p.style === 'chakram') {
        ctx.rotate(this.worldTime * 22);
        ctx.globalAlpha = 0.32;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderEffects(ctx: CanvasRenderingContext2D, viewLeft: number, viewRight: number): void {
    for (const fx of this.effects) {
      if (fx.x < viewLeft - 180 || fx.x > viewRight + 180) continue;
      const t = 1 - fx.life / fx.maxLife;
      const alpha = 1 - t;
      ctx.save();
      ctx.translate(fx.x, fx.y);
      ctx.globalAlpha = Math.max(0, alpha);

      if (fx.kind === 'slash' || fx.kind === 'spear_thrust') {
        ctx.scale(fx.facing * fx.scale, fx.scale);
        ctx.lineCap = 'round';
        // Outer soft glow pass (fast replacement for shadowBlur!)
        ctx.strokeStyle = fx.color;
        ctx.globalAlpha = Math.max(0, alpha * 0.35);
        ctx.lineWidth = (1 - t) * 20 + 7;
        ctx.beginPath();
        if (fx.kind === 'spear_thrust') {
          ctx.moveTo(-25, 0);
          ctx.lineTo(75 + t * 24, 0);
        } else {
          ctx.arc(-8, 0, 42 + t * 14, -1.1, 1.1);
        }
        ctx.stroke();

        // Crisp bright core slash
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = (1 - t) * 11 + 2.5;
        ctx.stroke();
      } else if (fx.kind === 'sun_nova') {
        const r = 35 + t * 175 * fx.scale;
        ctx.strokeStyle = fx.color;
        ctx.globalAlpha = Math.max(0, alpha * 0.35);
        ctx.lineWidth = (1 - t) * 26 + 6;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = Math.max(0, alpha);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (1 - t) * 8 + 2;
        ctx.stroke();
      } else if (fx.kind === 'shadow_cross') {
        const r = 50 * fx.scale;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = (1 - t) * 12 + 2;
        ctx.beginPath();
        ctx.moveTo(-r, -r * 0.7);
        ctx.lineTo(r, r * 0.7);
        ctx.moveTo(r, -r * 0.7);
        ctx.lineTo(-r, r * 0.7);
        ctx.stroke();
      } else if (fx.kind === 'level_up') {
        // Iconic MapleStory vertical golden-emerald light pillar!
        const g = ctx.createLinearGradient(0, 0, 0, -260);
        g.addColorStop(0, 'rgba(130, 255, 140, 0.85)');
        g.addColorStop(0.5, 'rgba(255, 240, 130, 0.65)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        const w = 74 * (1 - t * 0.35);
        ctx.fillRect(-w / 2, -260, w, 260);
      } else if (fx.kind === 'hit_spark' || fx.kind === 'heal' || fx.kind === 'summon_mist') {
        ctx.fillStyle = fx.color;
        const count = fx.kind === 'summon_mist' ? 10 : 6;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + t * 3.2;
          const dist = t * (fx.kind === 'summon_mist' ? 46 : 34) * fx.scale;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, (fx.kind === 'summon_mist' ? 6 : 4) * (1 - t), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  private renderAmbient(ctx: CanvasRenderingContext2D, viewLeft: number, viewRight: number): void {
    for (const a of this.ambient) {
      if (a.x < viewLeft || a.x > viewRight) continue;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.fillStyle = a.color;
      if (this.currentMap.ambientParticles === 'butterflies') {
        const wing = Math.abs(Math.sin(a.phase * 3)) * 4 + 1;
        ctx.beginPath();
        ctx.ellipse(-wing, 0, wing, 3, 0, 0, Math.PI * 2);
        ctx.ellipse(wing, 0, wing, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.currentMap.ambientParticles === 'underwater_bubbles') {
        ctx.globalAlpha = 0.78;
        ctx.strokeStyle = 'rgba(210, 252, 255, 0.92)';
        ctx.fillStyle = 'rgba(130, 238, 255, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, a.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-a.size * 0.32, -a.size * 0.32, Math.max(1, a.size * 0.25), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(0, 0, a.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D, viewLeft: number, viewRight: number): void {
    for (const ft of this.floatingTexts) {
      if (ft.x < viewLeft - 120 || ft.x > viewRight + 120) continue;
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${ft.size}px "Fredoka", "Nunito", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = ft.stroke;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  private renderLevelUpBanner(ctx: CanvasRenderingContext2D): void {
    // Direct Ref Image 1 bold green-gradient "LEVEL UP" banner above the hero!
    const t = Math.min(1, this.levelUpBannerTimer);
    ctx.save();
    ctx.globalAlpha = t;
    ctx.font = '900 34px "Fredoka", "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    const y = this.py - 102 - (2.4 - this.levelUpBannerTimer) * 14;
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#0e471a';
    ctx.strokeText('LEVEL UP!', this.px, y);

    const g = ctx.createLinearGradient(0, y - 26, 0, y + 6);
    g.addColorStop(0, '#c2ff80');
    g.addColorStop(0.5, '#3ee652');
    g.addColorStop(1, '#119e37');
    ctx.fillStyle = g;
    ctx.fillText('LEVEL UP!', this.px, y);
    ctx.restore();
  }

  /**
   * Renders the authentic top-left MapleStory Minimap!
   */
  public renderMinimap(mCtx: CanvasRenderingContext2D, mw: number, mh: number): void {
    mCtx.clearRect(0, 0, mw, mh);
    const sx = mw / this.currentMap.width;
    const sy = mh / this.currentMap.height;

    // Platforms
    mCtx.fillStyle = 'rgba(130, 215, 130, 0.72)';
    for (const p of this.currentMap.platforms) {
      mCtx.fillRect(p.x * sx, p.y * sy, Math.max(2, p.width * sx), Math.max(2, 3));
    }

    // Portals (bright cyan diamonds)
    mCtx.fillStyle = '#5ee8ff';
    for (const pt of this.currentMap.portals) {
      mCtx.beginPath();
      mCtx.arc(pt.x * sx, pt.y * sy - 2, 3.2, 0, Math.PI * 2);
      mCtx.fill();
    }

    // NPCs (warm gold dots)
    mCtx.fillStyle = '#ffd166';
    for (const npc of this.currentMap.npcs) {
      mCtx.beginPath();
      mCtx.arc(npc.x * sx, npc.y * sy - 2, 2.8, 0, Math.PI * 2);
      mCtx.fill();
    }

    // Monsters (tiny coral dots)
    mCtx.fillStyle = '#ff6b6b';
    for (const m of this.monsters) {
      if (m.state === 'dead') continue;
      mCtx.fillRect(m.x * sx - 1, m.y * sy - 3, 2.2, 2.2);
    }

    // Party Teammates on same map (bright MMO emerald dots!)
    for (const rp of this.network.getRemotePlayers(this.currentMap.id)) {
      const sm = this.remoteSmooth.get(rp.id);
      const rx = sm ? sm.x : rp.x;
      const ry = sm ? sm.y : rp.y;
      mCtx.fillStyle = '#4bff8c';
      mCtx.strokeStyle = '#0c3b1e';
      mCtx.lineWidth = 1.1;
      mCtx.beginPath();
      mCtx.arc(rx * sx, ry * sy - 2, 3.4, 0, Math.PI * 2);
      mCtx.fill();
      mCtx.stroke();
    }

    // Player blinking bright yellow pin
    const blink = Math.sin(this.worldTime * 8) > -0.3;
    if (blink) {
      mCtx.fillStyle = '#fff04d';
      mCtx.strokeStyle = '#1b1412';
      mCtx.lineWidth = 1.2;
      mCtx.beginPath();
      mCtx.arc(this.px * sx, this.py * sy - 2, 3.8, 0, Math.PI * 2);
      mCtx.fill();
      mCtx.stroke();
    }
  }
}
