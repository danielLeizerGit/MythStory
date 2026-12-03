import './styles/main.css';
import { soundEngine } from './game/audio/SoundEngine';
import { PHYSICS } from './game/constants';
import { FAITHS, getSkillById } from './game/faiths';
import { GameEngine } from './game/engine/GameEngine';
import { upsertCharacter } from './game/engine/Storage';
import { TUTORIAL_COMPLETE_STEP, TUTORIAL_STEPS } from './game/engine/TutorialSystem';
import { countInventoryItem, formatCurrencyHtml } from './game/items';
import { CoopPartyNetwork, getInviteRoomFromUrl } from './game/network/CoopPartyNetwork';
import { CharacterSave, EnvironmentState, PartyStateSnapshot, WorldMapDef } from './game/types';
import {
  computeSkillEnvModifiers,
  formatMythicClock,
  getGlobalEnvModifiers,
  TIME_PHASE_META,
  WEATHER_META,
} from './game/world/EnvironmentSystem';
import { WORLD_MAPS } from './game/world/maps';
import {
  DELUGE_CHRONICLE,
  getActiveDelugeChapter,
  getCompletedDelugeCount,
} from './game/world/StoryQuests';
import {
  openJobAdvanceModal,
  openNpcDialogModal,
  openShopModal,
  openStylistModal,
} from './ui/InGameModals';
import { openInventoryModal } from './ui/InventoryModal';
import { LoginFlow } from './ui/LoginFlow';
import { renderPartyModalContent } from './ui/PartyModal';
import { openSkillTreeModal } from './ui/SkillTreeModal';
import { openWorldMapModal } from './ui/WorldMapModal';

const loginRoot = document.getElementById('login-root')!;
const gameRoot = document.getElementById('game-root')!;
const gameCanvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
const minimapCtx = minimapCanvas.getContext('2d')!;
const modalRoot = document.getElementById('modal-root')!;

// HUD DOM refs
const minimapRegion = document.getElementById('minimap-region')!;
const minimapDims = document.getElementById('minimap-dims')!;
const minimapCoords = document.getElementById('minimap-coords')!;
const questHeader = document.getElementById('quest-header')!;
const btnTutorialAction = document.getElementById('btn-tutorial-action')!;
const questText = document.getElementById('quest-text')!;
const tutKeysRow = document.getElementById('tut-keys-row')!;
const tutProgressTrack = document.getElementById('tut-progress-track')!;
const tutProgressFill = document.getElementById('tut-progress-fill')!;
const btnJobNow = document.getElementById('btn-job-advance-now')!;
const hudLevel = document.getElementById('hud-level')!;
const hudName = document.getElementById('hud-name')!;
const hudJob = document.getElementById('hud-job')!;
const hudHpFill = document.getElementById('hud-hp-fill')!;
const hudHpText = document.getElementById('hud-hp-text')!;
const hudMpFill = document.getElementById('hud-mp-fill')!;
const hudMpText = document.getElementById('hud-mp-text')!;
const hudExpFill = document.getElementById('hud-exp-fill')!;
const hudExpText = document.getElementById('hud-exp-text')!;
const hudSkills = document.getElementById('hud-skills')!;
const hudHpPots = document.getElementById('hud-hp-pots')!;
const hudMpPots = document.getElementById('hud-mp-pots')!;
const hudCurrency = document.getElementById('hud-currency')!;
const statDot = document.getElementById('stat-dot')!;
const btnAudio = document.getElementById('btn-audio')!;
const envTimeIcon = document.getElementById('env-time-icon')!;
const envTimeName = document.getElementById('env-time-name')!;
const envTimeSub = document.getElementById('env-time-sub')!;
const sundialHand = document.getElementById('sundial-hand')!;
const envWeatherIcon = document.getElementById('env-weather-icon')!;
const envWeatherName = document.getElementById('env-weather-name')!;
const envWeatherSub = document.getElementById('env-weather-sub')!;
const envBadges = document.getElementById('env-badges')!;
const worldToast = document.getElementById('world-toast')!;

// Weather Warning Banner & Debug Drawer DOM refs
const wwBanner = document.getElementById('weather-warning-banner')!;
const wwTitle = document.getElementById('ww-title')!;
const wwCountdown = document.getElementById('ww-countdown')!;
const wwDetail = document.getElementById('ww-detail')!;
const wwBarFill = document.getElementById('ww-bar-fill')!;
const debugPanel = document.getElementById('debug-panel')!;
const dbgClockReadout = document.getElementById('dbg-clock-readout')!;
const dbgTimeSlider = document.getElementById('dbg-time-slider') as HTMLInputElement;
const dbgMonsterList = document.getElementById('dbg-monster-list')!;
const partyHud = document.getElementById('party-hud')!;
const partyBadge = document.getElementById('party-badge')!;
const inviteBanner = document.getElementById('invite-banner')!;
const mapleChatBox = document.getElementById('maple-chat-box')!;
const mcLog = document.getElementById('mc-log')!;
const mcInput = document.getElementById('mc-input') as HTMLInputElement;
const mcChanPill = document.getElementById('mc-chan-pill')!;
const mcToggleBtn = document.getElementById('mc-toggle-btn')!;

let engine: GameEngine | null = null;
let minimapRaf = 0;
let toastTimeout: number | null = null;
let isScrubbingTime = false;
let debugRevealGrimoires = false;
let modalCleanup: (() => void) | null = null;
let activeModal: 'none' | 'worldmap' | 'npc' | 'job' | 'stats' | 'shop' | 'stylist' | 'inventory' | 'party' = 'none';

// DOM memoization caches (prevents 10x/sec innerHTML thrashing & layout lag in Co-op!)
let lastEnvBadgesHtml = '';
let lastCurrencyHtml = '';
let lastHudSkillsHtml = '';
let lastPartyHudHtml = '';
let lastMapleChatHtml = '';
let lastQuestHtml = '';
let lastTutKeysHtml = '';

// Zero-Cost Free P2P WebRTC Co-op Party Manager
let pendingInviteRoom: string | null = getInviteRoomFromUrl();
if (pendingInviteRoom) {
  inviteBanner.innerHTML = `🤝 <b>Party Invite Link Detected!</b> Room <code>${pendingInviteRoom}</code> — Pick or create your hero to automatically join your friend’s party!`;
  inviteBanner.classList.remove('hidden');
}

const coopNetwork = new CoopPartyNetwork({
  onPartyStateChanged: (state) => renderPartyHudAndModal(state),
  onGuestAutoWarpToHost: (mapId, x, y, hostName) => {
    if (!engine) return;
    const sameMap = engine.currentMap.id === mapId;
    const farAway = !sameMap || Math.hypot(engine.px - x, engine.py - y) > 360;
    if (farAway) {
      engine.loadMap(mapId, x + 42, y, true);
      showWorldToast(`🤝 Joined ${hostName}'s Party — Warped right beside them at ${WORLD_MAPS[mapId]?.name ?? mapId}!`);
    } else {
      showWorldToast(`🤝 Connected to ${hostName}'s Party!`);
    }
  },
  onReceivePartyExp: (mapId, amount, sourceName, monsterName) =>
    engine?.receivePartyExp(mapId, amount, sourceName, monsterName),
  onReceivePartyMoney: (mapId, copperAmount, sourceName) =>
    engine?.receivePartyMoney(mapId, copperAmount, sourceName),
  onReceiveMonsterHit: (mapId, zoneIndex, kind, mx, my, dmg, isCrit) =>
    engine?.receiveRemoteMonsterHit(mapId, zoneIndex, kind, mx, my, dmg, isCrit),
  onReceiveSkillVfx: (mapId, x, y, kind, color, facing, scale) =>
    engine?.receiveRemoteSkillVfx(mapId, x, y, kind, color, facing, scale),
  onReceiveProjectileSpawn: (mapId, list) =>
    engine?.receiveRemoteProjectileSpawn(mapId, list),
  onReceiveStoryEvent: (mapId, eventKey, triggeredBy) =>
    engine?.receiveRemoteStoryEvent(mapId, eventKey, triggeredBy),
  onReceiveEnvSync: (env) => engine?.receiveHostEnvSync(env),
  onReceiveLightning: () => engine?.receiveHostLightning(),
  onReceiveMonstersSync: (mapId, monsters) => engine?.receiveHostMonstersSync(mapId, monsters),
  onReceiveHostProgress: (stage) => engine?.receiveHostProgress(stage),
  onHostPeerJoined: () => engine?.pushHostWorldSyncNow(),
});

function sendLiveChatMessage(rawText: string): void {
  if (!engine) return;
  const clean = rawText.trim();
  if (!clean) return;
  const f = FAITHS[engine.character.faith] ?? FAITHS.greek;
  engine.showLocalChatBubble(clean);
  coopNetwork.sendChatMessage(clean, engine.character.appearance.name, f.emblem);
}

function escapeChatHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMapleChatBox(state: PartyStateSnapshot): void {
  const isInParty = state.role !== 'solo';
  mcChanPill.textContent = isInParty ? 'Party' : 'All';
  mcChanPill.classList.toggle('party', isInParty);

  const nextChatHtml =
    state.chat.length === 0
      ? `<div class="mc-line sys">💬 Press <b>[Enter]</b> anytime to type & chat like MapleStory!</div>`
      : state.chat
          .slice(-24)
          .map((c) =>
            c.system
              ? `<div class="mc-line sys">${escapeChatHtml(c.text)}</div>`
              : `<div class="mc-line"><span class="mc-tag">[${isInParty ? 'Party' : 'Say'}]</span> <b>${c.senderEmblem} ${escapeChatHtml(c.senderName)}:</b> ${escapeChatHtml(c.text)}</div>`
          )
          .join('');

  if (nextChatHtml !== lastMapleChatHtml) {
    lastMapleChatHtml = nextChatHtml;
    mcLog.innerHTML = nextChatHtml;
    mcLog.scrollTop = mcLog.scrollHeight;
  }
}

function getPartyModalActions() {
  return {
    onHostParty: () => coopNetwork.hostParty(),
    onJoinParty: (code: string) => coopNetwork.joinParty(code),
    onLeaveParty: () => coopNetwork.leaveParty(),
    onUpdateSettings: (partial: Partial<PartyStateSnapshot['settings']>) =>
      coopNetwork.updateSettings(partial),
    onSendChat: (text: string) => sendLiveChatMessage(text),
    onWarpToMap: (mapId: string, x: number, y: number) => {
      if (!engine) return;
      engine.loadMap(mapId, x, y, true);
      showWorldToast(`🪽 Warped to teammate at ${WORLD_MAPS[mapId]?.name ?? mapId}!`);
    },
    onCopiedLink: () => {
      showWorldToast('📋 Party Invite Link copied! Paste it to your friends to play together!');
    },
    onClose: closeModal,
  };
}

/** Updates ONLY the lightweight left-side Party HUD & badge (NEVER rebuilds the Party Modal!) */
function renderPartySidebarHud(state: PartyStateSnapshot): void {
  const isInParty = state.role !== 'solo';
  if (isInParty) {
    partyBadge.textContent = String(state.members.length);
    partyBadge.classList.remove('hidden');
  } else {
    partyBadge.classList.add('hidden');
  }

  // Update live left-side MapleStory Party HUD when in a party
  if (!isInParty || !engine) {
    partyHud.classList.add('hidden');
    return;
  }

  const myId = coopNetwork.getLocalSessionId();
  const rowsHtml = state.members
    .map((m) => {
      const isMe = m.id === myId;
      const hpPct = Math.max(0, Math.min(100, Math.round((m.hp / Math.max(1, m.maxHp)) * 100)));
      const mpPct = Math.max(0, Math.min(100, Math.round((m.mp / Math.max(1, m.maxMp)) * 100)));
      const mapShort = WORLD_MAPS[m.mapId]?.name ?? m.mapId;
      return `
        <div class="ph-member ${isMe ? 'me' : ''}">
          <div class="ph-top">
            <span class="ph-name">${m.isHost ? '👑' : ''}${m.appearance.name} <em>Lv.${m.level}</em></span>
            ${
              !isMe
                ? `<button class="mini-btn ph-warp" data-ph-map="${m.mapId}" data-ph-x="${Math.round(m.x)}" data-ph-y="${Math.round(m.y)}" title="Warp to ${m.appearance.name}">🪽</button>`
                : `<span class="ph-room">${state.roomCode}</span>`
            }
          </div>
          <div class="ph-bars">
            <div class="ph-bar hp"><div style="width:${hpPct}%;"></div></div>
            <div class="ph-bar mp"><div style="width:${mpPct}%;"></div></div>
          </div>
          <div class="ph-map">${mapShort}</div>
        </div>
      `;
    })
    .join('');

  const nextPartyHtml = `
    <div class="ph-head">
      <span>🤝 Party (${state.members.length}/6)</span>
      <span style="font-size:10px; color:#a8e6ff;">${state.settings.shareExp ? 'EXP✓' : ''} ${state.settings.shareMoney ? 'Coin✓' : ''}</span>
    </div>
    ${rowsHtml}
  `;
  if (nextPartyHtml !== lastPartyHudHtml) {
    lastPartyHudHtml = nextPartyHtml;
    partyHud.innerHTML = nextPartyHtml;
  }
  partyHud.classList.remove('hidden');
}

function renderPartyHudAndModal(state: PartyStateSnapshot): void {
  renderMapleChatBox(state);
  renderPartySidebarHud(state);

  // Only refresh Party Modal on actual Party State changes (NOT on the 100ms HUD loop!)
  if (activeModal === 'party') {
    const focused = document.activeElement;
    const isTyping =
      focused instanceof HTMLInputElement &&
      (focused.id === 'party-chat-input' || focused.id === 'party-join-input');
    if (!isTyping) {
      renderPartyModalContent(
        modalRoot,
        state,
        coopNetwork.getLocalSessionId(),
        getPartyModalActions()
      );
    }
  }
}

function showPartyModal(): void {
  if (!engine) return;
  if (activeModal === 'party') {
    closeModal();
    return;
  }
  closeModal();
  activeModal = 'party';
  // Keep game engine running softly in background during party chat/setup? Pause controls so typing doesn't walk hero!
  engine.setPaused(true);
  renderPartyModalContent(
    modalRoot,
    coopNetwork.getStateSnapshot(),
    coopNetwork.getLocalSessionId(),
    getPartyModalActions()
  );
}

function showWorldToast(message: string): void {
  worldToast.textContent = message;
  worldToast.classList.remove('hidden');
  if (toastTimeout !== null) clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => {
    worldToast.classList.add('hidden');
  }, 4200);
}

const loginFlow = new LoginFlow(loginRoot, (character) => {
  startGameWithCharacter(character);
});

function closeModal(): void {
  if (modalCleanup) {
    modalCleanup();
    modalCleanup = null;
  }
  activeModal = 'none';
  modalRoot.classList.add('hidden');
  modalRoot.innerHTML = '';
  engine?.setPaused(false);
}

function showInventoryModal(): void {
  if (!engine) return;
  if (activeModal === 'inventory') {
    closeModal();
    return;
  }
  closeModal();
  activeModal = 'inventory';
  engine.setPaused(true);
  engine.notifyTutorialEvent('loot_or_potion');
  modalCleanup = openInventoryModal(modalRoot, engine.character, {
    onEquip: (uid) => engine?.equipInventoryItem(uid),
    onUnequip: (slot) => engine?.unequipSlot(slot),
    onUse: (uid) => engine?.useInventoryItemByUid(uid),
    onDrop: (uid) => engine?.dropInventoryItem(uid),
    onClose: closeModal,
  });
}

function showWorldMap(): void {
  if (!engine) return;
  if (activeModal === 'worldmap') {
    closeModal();
    return;
  }
  activeModal = 'worldmap';
  engine.setPaused(true);
  engine.notifyTutorialEvent('opened_map');
  openWorldMapModal(
    modalRoot,
    engine.currentMap.id,
    engine.character,
    (targetMapId) => {
      engine?.loadMap(targetMapId);
    },
    closeModal
  );
}

function showJobModal(): void {
  if (!engine) return;
  activeModal = 'job';
  engine.setPaused(true);
  openJobAdvanceModal(
    modalRoot,
    engine.character,
    (jobId) => {
      engine?.advanceJob(jobId);
    },
    closeModal
  );
}

function showStatsModal(): void {
  if (!engine) return;
  if (activeModal === 'stats') {
    closeModal();
    return;
  }
  activeModal = 'stats';
  engine.setPaused(true);
  engine.notifyTutorialEvent('loot_or_potion');
  openSkillTreeModal(modalRoot, engine.character, engine.envSystem.state, {
    onAddStat: (stat) => engine?.allocateStat(stat),
    onUpgradeSkill: (skillId) => engine?.upgradeSkill(skillId),
    onAssignHotbar: (slotIdx, skillId) => engine?.assignHotbarSkill(slotIdx, skillId),
    onClose: closeModal,
  }, debugRevealGrimoires);
}

function showStylist(): void {
  if (!engine) return;
  activeModal = 'stylist';
  engine.setPaused(true);
  openStylistModal(
    modalRoot,
    engine.character,
    (updated) => {
      if (!engine) return;
      engine.character.appearance = { ...updated };
      upsertCharacter(engine.character);
      updateHud(engine.character, engine.currentMap, {}, engine.envSystem.state);
    },
    closeModal
  );
}

function showShop(): void {
  if (!engine) return;
  activeModal = 'shop';
  engine.setPaused(true);
  openShopModal(modalRoot, engine.character, {
    onBuy: (itemId) => engine?.buyShopItem(itemId),
    onSell: (uid, sellAll) => engine?.sellInventoryItem(uid, sellAll),
    onClose: closeModal,
  });
}

function updateHud(
  char: CharacterSave,
  map: WorldMapDef,
  cooldowns: Record<string, number>,
  env: EnvironmentState
): void {
  const walkSec = Math.round(map.width / PHYSICS.BASE_WALK_SPEED);
  minimapRegion.textContent = map.name;
  minimapDims.textContent = `${map.width.toLocaleString()}px • ${walkSec}s walk`;
  if (engine) {
    minimapCoords.textContent = `X: ${Math.round(engine.px)} / ${map.width}`;
  }

  // Update Mythic Clock (Analog Sundial + Digital Clock + Next Phase Countdown) & Weather HUD
  const tMeta = TIME_PHASE_META[env.phase];
  const wMeta = WEATHER_META[env.weather];
  const clockStr = formatMythicClock(env.hour);
  envTimeIcon.textContent = tMeta.icon;
  envTimeName.textContent = `${clockStr} • Day ${env.dayCount} (${tMeta.name})`;

  // Rotate analog sundial hand smoothly across 24 hours (00:00 = 0deg top, 12:00 = 180deg bottom)
  const handDeg = (env.hour / 24) * 360;
  sundialHand.style.transform = `translateX(-50%) rotate(${handDeg.toFixed(1)}deg)`;

  if (engine) {
    const nextInfo = engine.envSystem.getNextPhaseInfo();
    const nextName = TIME_PHASE_META[nextInfo.nextPhase].name;
    const cdText =
      nextInfo.realSeconds === null
        ? 'Clock Paused'
        : nextInfo.realSeconds >= 60
        ? `${nextName} in ${Math.floor(nextInfo.realSeconds / 60)}m ${nextInfo.realSeconds % 60}s`
        : `${nextName} in ${nextInfo.realSeconds}s`;
    envTimeSub.textContent = `${tMeta.mythicTitle} • ${cdText}`;
  } else {
    envTimeSub.textContent = tMeta.mythicTitle;
  }

  envWeatherIcon.textContent = wMeta.icon;
  envWeatherName.textContent = wMeta.name;
  envWeatherSub.textContent = wMeta.mythicTitle;

  const globalMods = getGlobalEnvModifiers(env);
  const syncBadge = coopNetwork.isPartyHost()
    ? `<span class="env-buff-tag host-sync">👑 World Leader (Syncing Party)</span>`
    : coopNetwork.isPartyGuest()
    ? `<span class="env-buff-tag guest-sync">👑 Synced to Party Leader</span>`
    : '';
  const nextEnvHtml =
    syncBadge +
    globalMods.summaryBadges
      .map((b) => `<span class="env-buff-tag">${b}</span>`)
      .join('');
  if (nextEnvHtml !== lastEnvBadgesHtml) {
    lastEnvBadgesHtml = nextEnvHtml;
    envBadges.innerHTML = nextEnvHtml;
  }

  // Update Weather Warning Banner
  if (env.pendingWarning) {
    const w = env.pendingWarning;
    wwBanner.className = `weather-warning sev-${w.severity}`;
    wwTitle.textContent = w.title;
    wwCountdown.textContent = `Arriving in ${Math.max(0, Math.ceil(w.secondsRemaining))}s`;
    wwDetail.textContent = w.detail;
    const pct = Math.max(0, Math.min(100, (w.secondsRemaining / w.totalSeconds) * 100));
    wwBarFill.style.width = `${pct}%`;
  } else {
    wwBanner.classList.add('hidden');
  }

  // Sync Debug Drawer if open
  if (!debugPanel.classList.contains('hidden') && engine) {
    const speedTxt = env.speedMultiplier === 0 ? 'PAUSED' : `${env.speedMultiplier}×`;
    dbgClockReadout.textContent = `Day ${env.dayCount} • ${clockStr} (${speedTxt})`;
    if (!isScrubbingTime) {
      dbgTimeSlider.value = env.hour.toFixed(2);
    }

    // Highlight active speed & weather buttons
    debugPanel.querySelectorAll<HTMLElement>('[data-clock-speed]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.clockSpeed) === env.speedMultiplier);
    });
    debugPanel.querySelectorAll<HTMLElement>('[data-set-weather]').forEach((b) => {
      b.classList.toggle('active', b.dataset.setWeather === env.weather);
    });

    // Live active monster species breakdown on current map
    const mobs = engine.getActiveMonsterSummary();
    if (mobs.length === 0) {
      dbgMonsterList.innerHTML = `<span class="dbg-mob-pill">Safe Zone (No Hostile Spawns)</span>`;
    } else {
      dbgMonsterList.innerHTML = mobs
        .map(
          (m) =>
            `<span class="dbg-mob-pill ${m.cycleTag ? 'cycle' : ''}">${
              m.cycleTag ? m.cycleTag.split(' ')[0] + ' ' : ''
            }${m.name} ×${m.count}</span>`
        )
        .join('');
    }
  }

  const faith = FAITHS[char.faith] ?? FAITHS.greek;
  hudLevel.textContent = String(char.level);
  hudName.textContent = char.appearance.name;
  hudJob.textContent = `${faith.emblem} ${faith.name}`;

  const effMaxHp = engine ? engine.getEffectiveMaxHp() : char.maxHp;
  const effMaxMp = engine ? engine.getEffectiveMaxMp() : char.maxMp;
  const hpPct = Math.max(0, Math.min(100, (char.hp / effMaxHp) * 100));
  const mpPct = Math.max(0, Math.min(100, (char.mp / effMaxMp) * 100));
  const expPct = Math.max(0, Math.min(100, (char.exp / char.maxExp) * 100));

  hudHpFill.style.width = `${hpPct}%`;
  hudHpText.textContent = `HP ${Math.round(char.hp)} / ${effMaxHp}`;
  hudMpFill.style.width = `${mpPct}%`;
  hudMpText.textContent = `MP ${Math.round(char.mp)} / ${effMaxMp}`;
  hudExpFill.style.width = `${expPct}%`;
  hudExpText.textContent = `EXP ${char.exp} / ${char.maxExp} (${expPct.toFixed(1)}%)`;

  hudHpPots.textContent = String(countInventoryItem(char.inventory, 'use_hp_nectar'));
  hudMpPots.textContent = String(countInventoryItem(char.inventory, 'use_mp_ambrosia'));
  const nextCurrencyHtml = formatCurrencyHtml(char.copper);
  if (nextCurrencyHtml !== lastCurrencyHtml) {
    lastCurrencyHtml = nextCurrencyHtml;
    hudCurrency.innerHTML = nextCurrencyHtml;
  }

  const pendingPoints = char.statPoints + char.skillPoints;
  if (pendingPoints > 0) {
    statDot.textContent = String(pendingPoints);
    statDot.classList.remove('hidden');
  } else {
    statDot.classList.add('hidden');
  }

  // Interactive Beginner Tutorial OR Faith Ascension Banner
  const tutStep = char.tutorialStep ?? TUTORIAL_COMPLETE_STEP;
  let nextQuestHtml = '';
  let nextTutKeysHtml = '';
  if (tutStep < TUTORIAL_COMPLETE_STEP) {
    const cur = TUTORIAL_STEPS[tutStep];
    questHeader.textContent = `🏛 Beginner Guide (${tutStep + 1}/${TUTORIAL_COMPLETE_STEP})`;
    btnTutorialAction.textContent = 'Skip';
    const killNote =
      tutStep === 3
        ? ` <span style="color:#ffe27a; font-weight:900;">(${Math.min(2, char.tutorialKills ?? 0)}/2)</span>`
        : '';
    nextQuestHtml = `<div style="font-weight:900; color:#fff5c4; margin-bottom:2px;">${cur.title}${killNote}</div>${cur.instruction}`;
    nextTutKeysHtml = cur.keys.map((k) => `<span class="tut-keycap">${k}</span>`).join('');
    tutKeysRow.classList.remove('hidden');
    tutProgressTrack.classList.remove('hidden');
    tutProgressFill.style.width = `${Math.round((tutStep / TUTORIAL_COMPLETE_STEP) * 100)}%`;
    btnJobNow.classList.add('hidden');
  } else {
    const activeChapter = getActiveDelugeChapter(char);
    const doneCount = getCompletedDelugeCount(char);

    if (char.job === 'beginner' && char.level >= 10) {
      questHeader.textContent = `${faith.emblem} Lv.10 Ascension Ready!`;
      btnTutorialAction.textContent = '? Guide';
      tutKeysRow.classList.add('hidden');
      tutProgressTrack.classList.add('hidden');
      nextQuestHtml = `<b>Level 10 Reached!</b> Claim your <b>Faith Ascension Blessing (+5 SP)</b> from Oracle Pythia or below!`;
      btnJobNow.textContent = '✨ Claim Lv.10 Ascension!';
      btnJobNow.classList.remove('hidden');
    } else if (activeChapter) {
      questHeader.textContent = `🌊 Deluge Chronicle (${doneCount}/${DELUGE_CHRONICLE.length})`;
      btnTutorialAction.textContent = '? Guide';
      nextQuestHtml = `<div style="font-weight:900; color:#fff5c4; margin-bottom:2px;">Ch.${activeChapter.chapterNum}: ${activeChapter.title}</div>${activeChapter.objective}`;
      nextTutKeysHtml = `<span class="tut-keycap">Stage ${activeChapter.stageNum}/15</span><span class="tut-keycap">[F] Event</span><span class="tut-keycap">[M] Map</span>`;
      tutKeysRow.classList.remove('hidden');
      tutProgressTrack.classList.remove('hidden');
      tutProgressFill.style.width = `${Math.round((doneCount / DELUGE_CHRONICLE.length) * 100)}%`;
      btnJobNow.classList.add('hidden');
    } else {
      questHeader.textContent = `🌈 Chronicle I Complete!`;
      btnTutorialAction.textContent = '? Guide';
      tutKeysRow.classList.add('hidden');
      tutProgressTrack.classList.add('hidden');
      nextQuestHtml = `<b>The Rainbow Covenant is sealed!</b> Keep exploring the 15 Deluge stages, discovering hidden Grimoires, and training infinite Skill Levels!`;
      btnJobNow.classList.add('hidden');
    }
  }
  if (nextQuestHtml !== lastQuestHtml) {
    lastQuestHtml = nextQuestHtml;
    questText.innerHTML = nextQuestHtml;
  }
  if (nextTutKeysHtml && nextTutKeysHtml !== lastTutKeysHtml) {
    lastTutKeysHtml = nextTutKeysHtml;
    tutKeysRow.innerHTML = nextTutKeysHtml;
  }

  // Skill Hotbar: [Ctrl] Basic Strike + 4 Customizable Open-Tree Slots [1] [2] [3] [4]!
  const basic = getSkillById('basic_strike')!;
  const slotsData: { slotIndex: number; keyLabel: string; skill: ReturnType<typeof getSkillById> }[] = [
    { slotIndex: 0, keyLabel: 'Ctrl', skill: basic },
    ...[0, 1, 2, 3].map((idx) => ({
      slotIndex: idx + 1,
      keyLabel: String(idx + 1),
      skill: char.hotbarSkills[idx] ? getSkillById(char.hotbarSkills[idx]!) : undefined,
    })),
  ];

  const nextSkillsHtml = slotsData
    .map(({ slotIndex, keyLabel, skill }) => {
      if (!skill) {
        return `
          <button class="slot-btn empty-skill-slot" data-open-tree="1" title="Empty Hotbar Slot [${keyLabel}] — Click or press [K] to mix & assign any skill!">
            <span class="slot-key">${keyLabel}</span>
            <span style="font-size:13px; opacity:0.45;">＋</span>
          </button>
        `;
      }
      const cd = cooldowns[skill.id] ?? 0;
      const syn = computeSkillEnvModifiers(skill, env);
      const rank = char.skillLevels[skill.id] ?? 1;
      const tipExtra = syn.empowered && syn.activeLabel ? ` | ★ ACTIVE: ${syn.activeLabel}` : '';
      return `
        <button class="slot-btn ${syn.empowered ? 'empowered' : ''}" data-skill-slot="${slotIndex}" title="${skill.name} Lv.${rank} (${Math.round(skill.mpCost * syn.mpCostMult)} MP) — ${skill.description}${tipExtra}">
          <span class="slot-key">${keyLabel}</span>
          ${syn.empowered ? `<span class="slot-syn-dot">✦</span>` : ''}
          <span>${skill.icon}</span>
          ${cd > 0.08 ? `<span class="slot-cd">${cd.toFixed(1)}</span>` : ''}
        </button>
      `;
    })
    .join('');

  if (nextSkillsHtml !== lastHudSkillsHtml) {
    lastHudSkillsHtml = nextSkillsHtml;
    hudSkills.innerHTML = nextSkillsHtml;
  }
}

function startGameWithCharacter(character: CharacterSave): void {
  loginFlow.hide();
  inviteBanner.classList.add('hidden');
  gameRoot.classList.remove('hidden');
  closeModal();

  if (engine) {
    engine.destroy();
    engine = null;
  }

  engine = new GameEngine(
    gameCanvas,
    character,
    {
      onHudUpdate: (char, map, cds, env) => {
        updateHud(char, map, cds, env);
        if (coopNetwork.isPartyActive()) {
          renderPartySidebarHud(coopNetwork.getStateSnapshot());
        }
      },
      onOpenNpc: (npc) => {
        if (!engine) return;
        activeModal = 'npc';
        engine.setPaused(true);
        engine.notifyTutorialEvent('talked_npc');
        openNpcDialogModal(modalRoot, npc, engine.character, {
          onOpenJobAdvance: showJobModal,
          onOpenShop: showShop,
          onOpenStylist: showStylist,
          onClaimChironGift: () => engine?.claimChironGift(),
          onClaimQuest: (questId) => engine?.claimGrimoireQuest(questId),
          onReplayTutorial: () => engine?.restartTutorial(),
          onClose: closeModal,
        });
      },
      onLevelTenReady: () => {
        btnJobNow.classList.remove('hidden');
      },
      onMapChanged: (map) => {
        if (engine) updateHud(engine.character, map, {}, engine.envSystem.state);
      },
      onWorldNotice: (msg) => showWorldToast(msg),
    },
    coopNetwork
  );
  engine.start();
  renderMapleChatBox(coopNetwork.getStateSnapshot());

  // Auto-join friend's Party Room if user opened a ?room=CODE invite link!
  if (pendingInviteRoom) {
    const code = pendingInviteRoom;
    pendingInviteRoom = null;
    coopNetwork.joinParty(code);
    showWorldToast(`🤝 Joining Party Room ${code}… Open 🤝 Party [O] to warp to your friends!`);
  }

  cancelAnimationFrame(minimapRaf);
  let lastMiniDraw = 0;
  const drawMini = (now: number) => {
    if (engine && now - lastMiniDraw >= 50) {
      lastMiniDraw = now;
      engine.renderMinimap(minimapCtx, minimapCanvas.width, minimapCanvas.height);
    }
    minimapRaf = requestAnimationFrame(drawMini);
  };
  minimapRaf = requestAnimationFrame(drawMini);
}

// Single delegated click listeners (zero 10x/sec listener re-binding overhead!)
hudSkills.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-skill-slot], [data-open-tree]');
  if (!target) return;
  if (target.dataset.skillSlot !== undefined) {
    engine?.triggerSkillSlot(Number(target.dataset.skillSlot));
  } else if (target.dataset.openTree) {
    showStatsModal();
  }
});

partyHud.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-ph-map]');
  if (!btn || !engine) return;
  engine.loadMap(btn.dataset.phMap!, Number(btn.dataset.phX), Number(btn.dataset.phY), true);
});

// Allow clicking the dark backdrop outside any modal to close cleanly too
modalRoot.addEventListener('mousedown', (e) => {
  if (e.target === modalRoot && activeModal !== 'none') {
    closeModal();
  }
});

// Wire HUD buttons
document.getElementById('btn-open-worldmap')?.addEventListener('click', showWorldMap);
btnTutorialAction.addEventListener('click', () => {
  if (!engine) return;
  const step = engine.character.tutorialStep ?? TUTORIAL_COMPLETE_STEP;
  if (step < TUTORIAL_COMPLETE_STEP) {
    engine.skipTutorial();
  } else {
    engine.restartTutorial();
  }
});

// Wire Clock & Weather Warning Debug Drawer
function toggleDebugPanel(): void {
  debugPanel.classList.toggle('hidden');
  if (!debugPanel.classList.contains('hidden') && engine) {
    updateHud(engine.character, engine.currentMap, {}, engine.envSystem.state);
  }
}

document.getElementById('btn-toggle-debug')?.addEventListener('click', toggleDebugPanel);
document.getElementById('btn-close-debug')?.addEventListener('click', () => {
  debugPanel.classList.add('hidden');
});

dbgTimeSlider.addEventListener('pointerdown', () => {
  isScrubbingTime = true;
});
dbgTimeSlider.addEventListener('pointerup', () => {
  isScrubbingTime = false;
});
dbgTimeSlider.addEventListener('change', () => {
  isScrubbingTime = false;
});
dbgTimeSlider.addEventListener('input', () => {
  engine?.setDebugHour(parseFloat(dbgTimeSlider.value));
});

debugPanel.querySelectorAll<HTMLElement>('[data-jump-hour]').forEach((btn) => {
  btn.addEventListener('click', () => {
    engine?.setDebugHour(parseFloat(btn.dataset.jumpHour!));
  });
});

debugPanel.querySelectorAll<HTMLElement>('[data-clock-speed]').forEach((btn) => {
  btn.addEventListener('click', () => {
    engine?.setDebugClockSpeed(Number(btn.dataset.clockSpeed));
  });
});

debugPanel.querySelectorAll<HTMLElement>('[data-warn-weather]').forEach((btn) => {
  btn.addEventListener('click', () => {
    engine?.triggerDebugWeatherWarning(btn.dataset.warnWeather as EnvironmentState['weather'], 8);
  });
});

document.getElementById('dbg-clear-warn')?.addEventListener('click', () => {
  engine?.clearDebugWeatherWarning();
});

debugPanel.querySelectorAll<HTMLElement>('[data-set-weather]').forEach((btn) => {
  btn.addEventListener('click', () => {
    engine?.setDebugWeather(btn.dataset.setWeather as EnvironmentState['weather']);
  });
});

document.getElementById('dbg-lightning')?.addEventListener('click', () => {
  engine?.triggerDebugLightning();
});

document.getElementById('dbg-level-up')?.addEventListener('click', () => {
  engine?.debugGrantLevel();
});

const dbgRevealBtn = document.getElementById('dbg-reveal-grimoires');
dbgRevealBtn?.addEventListener('click', () => {
  debugRevealGrimoires = !debugRevealGrimoires;
  dbgRevealBtn.textContent = debugRevealGrimoires ? '👁 Reveal Hidden: ON' : '👁 Reveal Hidden: OFF';
  dbgRevealBtn.classList.toggle('active', debugRevealGrimoires);
  showWorldToast(
    debugRevealGrimoires
      ? '🛠 Debug: Undiscovered Grimoire spells & drop sources are now visible inside [K].'
      : '📖 Grimoire discovery mode restored: undiscovered spells are hidden.'
  );
});

document.getElementById('dbg-drop-grimoire')?.addEventListener('click', () => {
  engine?.debugDropRandomGrimoire();
});

document.getElementById('dbg-unlock-flood')?.addEventListener('click', () => {
  if (!engine) return;
  engine.character.floodStageUnlocked = 15;
  engine.saveProgress();
  showWorldToast('🌊 Debug: All 15 Great Deluge Water-World stages unlocked on World Map [M]!');
});
btnJobNow.addEventListener('click', showJobModal);
document.getElementById('btn-party')?.addEventListener('click', showPartyModal);
document.getElementById('btn-inventory')?.addEventListener('click', showInventoryModal);
document.getElementById('btn-stats')?.addEventListener('click', showStatsModal);
document.getElementById('btn-stylist')?.addEventListener('click', showStylist);
document.getElementById('btn-hp-pot')?.addEventListener('click', () => engine?.usePotion('hp'));
document.getElementById('btn-mp-pot')?.addEventListener('click', () => engine?.usePotion('mp'));
btnAudio.addEventListener('click', () => {
  const muted = soundEngine.toggleMute();
  btnAudio.textContent = muted ? '🔇' : '🔊';
});
document.getElementById('btn-logout')?.addEventListener('click', () => {
  if (engine) {
    engine.destroy();
    engine = null;
  }
  cancelAnimationFrame(minimapRaf);
  closeModal();
  gameRoot.classList.add('hidden');
  loginFlow.show('select');
});

// Classic MapleStory In-Game Chat Box wiring!
const submitMapleChat = () => {
  const txt = mcInput.value.trim();
  if (txt) {
    sendLiveChatMessage(txt);
    mcInput.value = '';
  }
  mcInput.blur();
};

document.getElementById('mc-send-btn')?.addEventListener('click', submitMapleChat);
mcToggleBtn.addEventListener('click', () => {
  mapleChatBox.classList.toggle('collapsed');
  mcToggleBtn.textContent = mapleChatBox.classList.contains('collapsed') ? '▴' : '▾';
});
mcInput.addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') {
    e.preventDefault();
    submitMapleChat();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    mcInput.blur();
  }
});

// Global hotkeys for HUD modals & Live MapleStory Chat [Enter]
window.addEventListener('keydown', (e) => {
  if (!engine) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (e.code === 'Escape' && activeModal !== 'none') {
    closeModal();
  } else if (e.code === 'Enter' && activeModal === 'none') {
    e.preventDefault();
    mapleChatBox.classList.remove('collapsed');
    mcToggleBtn.textContent = '▾';
    mcInput.focus();
  } else if (e.code === 'F9') {
    e.preventDefault();
    toggleDebugPanel();
  } else if (e.code === 'KeyI') {
    showInventoryModal();
  } else if (e.code === 'KeyM') {
    showWorldMap();
  } else if (e.code === 'KeyK' || e.code === 'KeyP') {
    showStatsModal();
  } else if (e.code === 'KeyO') {
    showPartyModal();
  }
});

// Start on Login Gate
loginFlow.show('gate');
