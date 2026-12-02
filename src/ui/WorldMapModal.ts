import { PHYSICS } from '../game/constants';
import { CharacterSave, WorldMapDef } from '../game/types';
import { FLOOD_STAGE_LIST } from '../game/world/floodMaps';
import { WORLD_MAP_LIST, WORLD_MAPS } from '../game/world/maps';
import { DELUGE_CHRONICLE, getCompletedDelugeCount } from '../game/world/StoryQuests';

export function openWorldMapModal(
  modalRoot: HTMLElement,
  currentMapId: string,
  char: CharacterSave,
  onTravel: (mapId: string) => void,
  onClose: () => void
): void {
  let selectedId = currentMapId;

  const render = () => {
    const sel: WorldMapDef = WORLD_MAPS[selectedId] ?? WORLD_MAP_LIST[0];
    const walkSeconds = Math.round(sel.width / PHYSICS.BASE_WALK_SPEED);
    const unlockedStage = Math.max(1, char.floodStageUnlocked ?? 1);
    const completedEvents = getCompletedDelugeCount(char);

    const nodesHtml = WORLD_MAP_LIST.map((m) => {
      const isCur = m.id === currentMapId;
      const isSel = m.id === selectedId;
      return `
        <button
          class="map-node ${isCur ? 'current' : ''}"
          style="left:${m.worldMapPos.xPct}%; top:${m.worldMapPos.yPct}%; ${isSel && !isCur ? 'box-shadow:0 0 0 4px rgba(255,230,100,0.85);' : ''}"
          data-map-id="${m.id}"
          title="${m.name}"
        >
          <span class="map-node-label">${isCur ? '📍 ' : ''}${m.name}</span>
        </button>
      `;
    }).join('');

    const quickPillsHtml = WORLD_MAP_LIST.map((m) => {
      const isCur = m.id === currentMapId;
      const isSel = m.id === selectedId;
      return `<button class="choice-pill ${isSel ? 'active' : ''}" style="font-size:11px; padding:4px 8px;" data-map-id="${m.id}">${isCur ? '📍 ' : ''}${m.name}</button>`;
    }).join('');

    const floodStagesHtml = FLOOD_STAGE_LIST.map((stageMap) => {
      const n = stageMap.stageNumber ?? 1;
      const isUnlocked = n <= unlockedStage;
      const isCur = stageMap.id === currentMapId;
      const isSel = stageMap.id === selectedId;
      const badge =
        n === 1
          ? '🚢'
          : n === 7
          ? '⚓'
          : n === 12
          ? '🐋'
          : n === 15
          ? '🌈'
          : stageMap.isUnderwater
          ? '🫧'
          : stageMap.eventTriggers && stageMap.eventTriggers.length > 0
          ? '✦'
          : '';
      return `
        <button
          class="flood-stage-node ${isUnlocked ? 'unlocked' : 'locked'} ${isCur ? 'current' : ''} ${isSel ? 'selected' : ''}"
          data-map-id="${stageMap.id}"
          title="${stageMap.name} (${stageMap.levelRange})${isUnlocked ? '' : ' — Reach via previous stage portal!'}"
        >
          <span class="fsn-num">${n}</span>
          ${badge ? `<span class="fsn-icon">${badge}</span>` : ''}
        </button>
      `;
    }).join('');

    const selIsLockedFlood = Boolean(sel.stageNumber && sel.stageNumber > unlockedStage);

    modalRoot.innerHTML = `
      <div class="parchment-modal worldmap-modal">
        <div class="modal-head">
          <h2>🗺 World Map — Ancient Homelands & Great Deluge</h2>
          <button id="wm-close" class="ghost-btn">✕ Close [M]</button>
        </div>

        <div class="worldmap-canvas-wrap">
          <img src="./assets/world_map.jpg" alt="World Map of Aethelia" />
          ${nodesHtml}
          <div class="worldmap-banner">Ancient World</div>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:5px; margin-top:8px;">
          ${quickPillsHtml}
        </div>

        <!-- 15-Stage Great Deluge Water World Strip -->
        <div class="flood-world-strip">
          <div class="flood-strip-head">
            <span>🌊 <b>Chronicle I: The Great Deluge</b> — 15-Stage Water World (Biblical Flood)</span>
            <span class="flood-strip-prog">Events: ${completedEvents}/${DELUGE_CHRONICLE.length} • Unlocked: Stage ${unlockedStage}/15</span>
          </div>
          <div class="flood-stages-row">
            ${floodStagesHtml}
          </div>
        </div>

        <div class="worldmap-info-bar">
          <div>
            <div style="font-family:'Cinzel',serif; font-weight:800; font-size:17px; color:#382008;">
              ${sel.name} <span style="font-size:12px; font-family:'Nunito',sans-serif; color:#7a5321;">(${sel.levelRange})</span>
            </div>
            <div style="font-size:12.5px; color:#5a4122; font-weight:700;">
              ${sel.subtitle} • Map Size: <b>${sel.width.toLocaleString()} px × ${sel.height.toLocaleString()} px</b> • Base Walk Time: <b>~${walkSeconds}s</b>
            </div>
          </div>
          <div style="display:flex; gap:8px;">
            ${
              sel.id === currentMapId
                ? `<span style="padding:8px 14px; background:#d8f0ff; border:2px solid #2b6cb0; border-radius:10px; font-weight:900; color:#18457a; font-size:13px;">📍 You Are Here</span>`
                : selIsLockedFlood
                ? `<span style="padding:8px 14px; background:#efe3c6; border:2px solid #a88d5c; border-radius:10px; font-weight:900; color:#6b512c; font-size:12.5px;">🔒 Advance Through Stage ${unlockedStage} Portal</span>`
                : `<button id="wm-travel" class="gold-btn">🪽 Travel Here</button>`
            }
          </div>
        </div>
      </div>
    `;

    modalRoot.classList.remove('hidden');

    modalRoot.querySelector('#wm-close')?.addEventListener('click', onClose);
    modalRoot.querySelectorAll<HTMLElement>('[data-map-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedId = btn.dataset.mapId!;
        render();
      });
    });
    modalRoot.querySelector('#wm-travel')?.addEventListener('click', () => {
      onTravel(selectedId);
      onClose();
    });
  };

  render();
}
