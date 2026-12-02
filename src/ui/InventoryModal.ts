import { getDuplicateGrimoireBonusExp } from '../game/faiths';
import { drawChibiCharacter } from '../game/graphics/ChibiRenderer';
import {
  computeEquipmentBonuses,
  formatCurrencyHtml,
  ITEMS,
} from '../game/items';
import { CharacterSave, EquipSlot, ItemCategory, ItemDef, PoseState } from '../game/types';

export interface InventoryModalActions {
  onEquip: (uid: string) => void;
  onUnequip: (slot: EquipSlot) => void;
  onUse: (uid: string) => void;
  onDrop: (uid: string) => void;
  onClose: () => void;
}

const SLOT_META: { slot: EquipSlot; label: string; placeholder: string }[] = [
  { slot: 'head', label: 'Head', placeholder: '👑' },
  { slot: 'cape', label: 'Cape', placeholder: '🧣' },
  { slot: 'overall', label: 'Overall', placeholder: '👘' },
  { slot: 'top', label: 'Top', placeholder: '🦺' },
  { slot: 'bottom', label: 'Bottom', placeholder: '🩳' },
  { slot: 'gloves', label: 'Gloves', placeholder: '🧤' },
  { slot: 'shoes', label: 'Shoes', placeholder: '🩴' },
  { slot: 'weapon', label: 'Weapon', placeholder: '⚔️' },
];

export function openInventoryModal(
  modalRoot: HTMLElement,
  char: CharacterSave,
  actions: InventoryModalActions
): () => void {
  let activeTab: ItemCategory = 'equip';
  let selectedUid: string | null = null;
  let selectedEquipSlot: EquipSlot | null = null;
  let previewPose: PoseState = 'idle';
  let previewFacing: 1 | -1 = 1;
  let rafId = 0;

  const stopAnim = () => {
    cancelAnimationFrame(rafId);
  };

  const render = () => {
    const bonuses = computeEquipmentBonuses(char.equipment);
    const itemsInTab = char.inventory.filter((it) => ITEMS[it.itemId]?.category === activeTab);

    // Validate currently inspected equipped slot or bag item
    if (selectedEquipSlot && !char.equipment[selectedEquipSlot]) {
      selectedEquipSlot = null;
    }
    if (selectedUid && !itemsInTab.some((i) => i.uid === selectedUid)) {
      selectedUid = null;
    }
    if (!selectedEquipSlot && !selectedUid && itemsInTab.length > 0) {
      selectedUid = itemsInTab[0].uid;
    }

    const selectedEntry = !selectedEquipSlot
      ? itemsInTab.find((i) => i.uid === selectedUid) ?? null
      : null;
    const inspectedEquipId = selectedEquipSlot ? char.equipment[selectedEquipSlot] : undefined;
    const selectedDef: ItemDef | null = inspectedEquipId
      ? ITEMS[inspectedEquipId] ?? null
      : selectedEntry
      ? ITEMS[selectedEntry.itemId] ?? null
      : null;
    const isInspectingEquipped = Boolean(selectedEquipSlot && inspectedEquipId && selectedDef);

    const eqSlotsHtml = SLOT_META.map(({ slot, label, placeholder }) => {
      const id = char.equipment[slot];
      const def = id ? ITEMS[id] : undefined;
      const isOverallBlocking =
        (slot === 'top' || slot === 'bottom') && Boolean(char.equipment.overall);
      const isSel = selectedEquipSlot === slot && Boolean(def);
      const handBadge = def?.handedness ? `<span class="hand-tag">${def.handedness}</span>` : '';
      return `
        <button
          class="eq-slot-btn ${def ? `rar-${def.rarity}` : 'empty'} ${isOverallBlocking ? 'masked' : ''} ${isSel ? 'selected' : ''}"
          data-inspect-slot="${slot}"
          title="${def ? `${def.name} — Click to inspect stats` : `${label} (Empty)`}"
        >
          <span class="eq-slot-label">${label}</span>
          ${handBadge}
          <span class="eq-slot-icon">${def ? def.icon : placeholder}</span>
          <span class="eq-slot-name">${def ? def.name : isOverallBlocking ? 'Overall' : 'Empty'}</span>
        </button>
      `;
    }).join('');

    const gridHtml =
      itemsInTab.length === 0
        ? `<div class="inv-empty">No items in ${
            activeTab === 'equip' ? 'Equipment' : activeTab === 'use' ? 'Use / Special' : 'ETC'
          } tab yet. Hunt monsters and press <b>[Z]</b> to pick up item drops!</div>`
        : itemsInTab
            .map((entry) => {
              const def = ITEMS[entry.itemId];
              if (!def) return '';
              const isSel = !isInspectingEquipped && entry.uid === selectedUid;
              const hand = def.handedness ? `<span class="hand-tag">${def.handedness}</span>` : '';
              return `
                <button
                  class="inv-tile rar-${def.rarity} ${isSel ? 'selected' : ''}"
                  data-select-uid="${entry.uid}"
                  title="${def.name}"
                >
                  ${hand}
                  <span class="inv-tile-icon">${def.icon}</span>
                  ${entry.quantity > 1 ? `<span class="inv-qty">×${entry.quantity}</span>` : ''}
                </button>
              `;
            })
            .join('');

    const bonusSummary = [
      bonuses.atk ? `ATK +${bonuses.atk}` : '',
      bonuses.def ? `DEF +${bonuses.def}` : '',
      bonuses.str ? `STR +${bonuses.str}` : '',
      bonuses.dex ? `DEX +${bonuses.dex}` : '',
      bonuses.int ? `INT +${bonuses.int}` : '',
      bonuses.luk ? `LUK +${bonuses.luk}` : '',
      bonuses.maxHp ? `HP +${bonuses.maxHp}` : '',
      bonuses.maxMp ? `MP +${bonuses.maxMp}` : '',
      bonuses.speed ? `SPD +${bonuses.speed}` : '',
    ]
      .filter(Boolean)
      .join(' • ');

    const inspectorHtml = selectedDef
      ? `
        <div class="inv-inspector rar-border-${selectedDef.rarity}">
          <div class="inv-insp-top">
            <span class="inv-insp-icon">${selectedDef.icon}</span>
            <div style="flex:1;">
              <div class="inv-insp-name">
                ${selectedDef.name}
                ${isInspectingEquipped ? `<span class="inline-tag equipped-tag">EQUIPPED</span>` : ''}
                ${selectedDef.handedness ? `<span class="inline-tag">${selectedDef.handedness}</span>` : ''}
                ${selectedDef.slot ? `<span class="inline-tag">${selectedDef.slot.toUpperCase()}</span>` : ''}
              </div>
              <div class="inv-insp-desc">${selectedDef.description}</div>
              ${
                selectedDef.stats
                  ? `<div class="inv-insp-stats">${formatItemStats(selectedDef)}</div>`
                  : ''
              }
            </div>
          </div>
          <div class="inv-insp-actions">
            <span style="font-size:11.5px; font-weight:800; color:#5c421e;">
              Sell: ${formatCurrencyHtml(Math.max(1, Math.floor(selectedDef.priceCopper * 0.5)))}
            </span>
            <div style="display:flex; gap:6px;">
              ${
                isInspectingEquipped
                  ? `<button id="inv-act-unequip" class="ghost-btn" style="padding:5px 12px; font-size:12.5px; font-weight:800;">↩ Unequip</button>`
                  : `
                    ${
                      selectedDef.category === 'equip'
                        ? `<button id="inv-act-equip" class="gold-btn" style="padding:5px 12px; font-size:12.5px;">⚔ Equip</button>`
                        : selectedDef.category === 'use' && selectedDef.useEffect?.teachesSpellId
                        ? (() => {
                            const curLv = char.skillLevels[selectedDef.useEffect!.teachesSpellId!] ?? 0;
                            return `<button id="inv-act-use" class="gold-btn" style="padding:5px 12px; font-size:12.5px;">${
                              curLv > 0
                                ? `📖 Study (+${getDuplicateGrimoireBonusExp(curLv)} EXP)`
                                : '📖 Discover Spell'
                            }</button>`;
                          })()
                        : selectedDef.category === 'use'
                        ? `<button id="inv-act-use" class="azure-btn" style="padding:5px 12px; font-size:12.5px;">✨ Use</button>`
                        : ''
                    }
                    <button id="inv-act-drop" class="ghost-btn" style="padding:5px 10px; font-size:12px;" title="Drop on ground (press Z to pick back up)">Drop</button>
                  `
              }
            </div>
          </div>
        </div>
      `
      : '';

    modalRoot.innerHTML = `
      <div class="parchment-modal inv-modal">
        <div class="modal-head">
          <h2>🎒 Equipment & Inventory</h2>
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="currency-box" title="100 Copper = 1 Silver • 100 Silver = 1 Gold">${formatCurrencyHtml(char.copper)}</span>
            <button id="inv-close" class="ghost-btn">✕ Close [I]</button>
          </div>
        </div>

        <div class="inv-layout">
          <!-- Left: Equipment Paper-Doll + Live Visible Character Preview -->
          <div class="equip-column">
            <div class="equip-header-row">
              <span style="font-weight:900; font-size:13px; color:#3d240b;">🛡 Equipped Gear (Visible!)</span>
              <span class="cosmetic-future-pill" title="Architecture ready! Future Cosmetic Look items will visually override equipped stats here.">✨ Cosmetics (Soon)</span>
            </div>

            <div class="equip-preview-stage">
              <canvas id="inv-preview-cv" width="220" height="176"></canvas>
              <div class="preview-pose-row" style="margin-bottom:4px;">
                <button class="pose-chip ${previewPose === 'idle' ? 'active' : ''}" data-inv-pose="idle">Stand</button>
                <button class="pose-chip ${previewPose === 'walk' ? 'active' : ''}" data-inv-pose="walk">Walk</button>
                <button class="pose-chip ${previewPose === 'attack' ? 'active' : ''}" data-inv-pose="attack">Swing</button>
                <button class="pose-chip" id="inv-flip-btn">⇄ Flip</button>
              </div>
              <div class="equip-bonus-line">${bonusSummary || 'Equip gear to gain combat stats!'}</div>
            </div>

            <div class="equip-slots-grid">${eqSlotsHtml}</div>
          </div>

          <!-- Right: 3-Tab MapleStory Inventory (Equip | Use/Special | ETC) -->
          <div class="bag-column">
            <div class="inv-tabs">
              <button class="inv-tab ${activeTab === 'equip' ? 'active' : ''}" data-inv-tab="equip">
                ⚔ Equip (${char.inventory.filter((i) => ITEMS[i.itemId]?.category === 'equip').length})
              </button>
              <button class="inv-tab ${activeTab === 'use' ? 'active' : ''}" data-inv-tab="use">
                🧪 Use / Special (${char.inventory.filter((i) => ITEMS[i.itemId]?.category === 'use').length})
              </button>
              <button class="inv-tab ${activeTab === 'etc' ? 'active' : ''}" data-inv-tab="etc">
                🐚 ETC (${char.inventory.filter((i) => ITEMS[i.itemId]?.category === 'etc').length})
              </button>
            </div>

            <div class="inv-grid">${gridHtml}</div>
            ${inspectorHtml}
          </div>
        </div>
      </div>
    `;
    modalRoot.classList.remove('hidden');

    // Bind events
    modalRoot.querySelector('#inv-close')?.addEventListener('click', () => {
      stopAnim();
      actions.onClose();
    });

    modalRoot.querySelectorAll<HTMLElement>('[data-inv-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.invTab as ItemCategory;
        selectedUid = null;
        selectedEquipSlot = null;
        render();
      });
    });

    modalRoot.querySelectorAll<HTMLElement>('[data-select-uid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedUid = btn.dataset.selectUid!;
        selectedEquipSlot = null;
        render();
      });
      btn.addEventListener('dblclick', () => {
        const uid = btn.dataset.selectUid!;
        const entry = char.inventory.find((i) => i.uid === uid);
        const def = entry ? ITEMS[entry.itemId] : undefined;
        if (def?.category === 'equip') {
          actions.onEquip(uid);
          render();
        } else if (def?.category === 'use') {
          actions.onUse(uid);
          render();
        }
      });
    });

    modalRoot.querySelectorAll<HTMLElement>('[data-inv-pose]').forEach((btn) => {
      btn.addEventListener('click', () => {
        previewPose = btn.dataset.invPose as PoseState;
        render();
      });
    });
    modalRoot.querySelector('#inv-flip-btn')?.addEventListener('click', () => {
      previewFacing = previewFacing === 1 ? -1 : 1;
    });

    modalRoot.querySelectorAll<HTMLElement>('[data-inspect-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = btn.dataset.inspectSlot as EquipSlot;
        if (char.equipment[slot]) {
          selectedEquipSlot = slot;
          selectedUid = null;
          render();
        }
      });
    });

    modalRoot.querySelector('#inv-act-unequip')?.addEventListener('click', () => {
      if (selectedEquipSlot && char.equipment[selectedEquipSlot]) {
        actions.onUnequip(selectedEquipSlot);
        selectedEquipSlot = null;
        render();
      }
    });

    modalRoot.querySelector('#inv-act-equip')?.addEventListener('click', () => {
      if (selectedUid) {
        actions.onEquip(selectedUid);
        render();
      }
    });
    modalRoot.querySelector('#inv-act-use')?.addEventListener('click', () => {
      if (selectedUid) {
        actions.onUse(selectedUid);
        render();
      }
    });
    modalRoot.querySelector('#inv-act-drop')?.addEventListener('click', () => {
      if (selectedUid) {
        actions.onDrop(selectedUid);
        render();
      }
    });
  };

  render();

  const start = performance.now();
  const loop = (now: number) => {
    const cv = modalRoot.querySelector('#inv-preview-cv') as HTMLCanvasElement | null;
    if (cv) {
      const ctx = cv.getContext('2d')!;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const t = (now - start) / 1000;
      drawChibiCharacter(ctx, char.appearance, {
        x: cv.width / 2,
        y: cv.height - 16,
        facing: previewFacing,
        pose: previewPose,
        animTime: t,
        attackProgress: previewPose === 'attack' ? (t * 2.1) % 1 : 0,
        job: char.job,
        equipment: char.equipment,
        cosmetics: char.cosmetics,
        scale: 1.98,
      });
    }
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return stopAnim;
}

function formatItemStats(def: ItemDef): string {
  if (!def.stats) return '';
  const s = def.stats;
  return [
    s.atk ? `ATK +${s.atk}` : '',
    s.def ? `DEF +${s.def}` : '',
    s.str ? `STR +${s.str}` : '',
    s.dex ? `DEX +${s.dex}` : '',
    s.int ? `INT +${s.int}` : '',
    s.luk ? `LUK +${s.luk}` : '',
    s.maxHp ? `Max HP +${s.maxHp}` : '',
    s.maxMp ? `Max MP +${s.maxMp}` : '',
    s.speed ? `Speed +${s.speed}` : '',
  ]
    .filter(Boolean)
    .join(' • ');
}
