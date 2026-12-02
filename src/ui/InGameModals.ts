import { JOBS } from '../game/constants';
import { FAITHS } from '../game/faiths';
import { drawChibiCharacter } from '../game/graphics/ChibiRenderer';
import {
  countInventoryItem,
  formatCurrencyHtml,
  GRIMOIRE_QUESTS,
  ITEMS,
  SHOP_CATALOG_IDS,
} from '../game/items';
import { CharacterAppearance, CharacterSave, JobId, NpcDef } from '../game/types';
import { mountAppearanceEditor } from './LoginFlow';

export function openNpcDialogModal(
  modalRoot: HTMLElement,
  npc: NpcDef,
  char: CharacterSave,
  actions: {
    onOpenJobAdvance: () => void;
    onOpenShop: () => void;
    onOpenStylist: () => void;
    onClaimChironGift?: () => void;
    onClaimQuest?: (questId: string) => void;
    onReplayTutorial?: () => void;
    onClose: () => void;
  }
): void {
  const render = () => {
    const canAdvance = char.level >= 10 && char.job === 'beginner';

    let extraBtn = '';
    if (npc.role === 'job_master') {
      extraBtn = canAdvance
        ? `<button id="npc-job-btn" class="gold-btn">✨ Awaken First Job (Lv.10 Ready!)</button>`
        : char.job === 'beginner'
        ? `<span style="font-size:12px; font-weight:800; color:#8a510c;">Reach Level 10 (Currently Lv.${char.level}) to choose your First Job!</span>`
        : `<span style="font-size:12px; font-weight:800; color:#2b7a38;">✓ Awakened as ${JOBS[char.job].name}!</span>`;
    } else if (npc.role === 'merchant') {
      extraBtn = `<button id="npc-shop-btn" class="gold-btn">🧪 Open Ambrosia Shop</button>`;
    } else if (npc.role === 'stylist') {
      extraBtn = `<button id="npc-style-btn" class="azure-btn">🎨 Edit Hair, Eyes, Race & Outfit</button>`;
    } else if (npc.role === 'mentor') {
      const claimed = char.questsCompleted.includes('chiron_starter_gift');
      extraBtn = `
        ${
          claimed
            ? `<span style="font-size:12px; font-weight:800; color:#2b7a38;">✓ Starter Gift Claimed</span>`
            : `<button id="npc-gift-btn" class="gold-btn">🎁 Claim Starter Gift (+50c, +2 Potions)</button>`
        }
        <button id="npc-replay-tut" class="azure-btn">📖 Replay Beginner Tutorial</button>
      `;
    }

    // Show Ancient Grimoire Quests on Mentor & Sage (Job Master) NPCs!
    const showQuests = npc.role === 'mentor' || npc.role === 'job_master';
    const questsHtml = showQuests
      ? `
        <div class="npc-quests-section">
          <div class="npc-quests-title">📜 Ancient Grimoire Quests (Unlock Spell Books!)</div>
          <div class="npc-quests-list">
            ${GRIMOIRE_QUESTS.map((q) => {
              const done = char.questsCompleted.includes(q.id);
              const rewardItem = ITEMS[q.rewardItemId];
              const progressParts: string[] = [];
              let metAll = true;
              if (q.reqLevel) {
                const ok = char.level >= q.reqLevel;
                if (!ok) metAll = false;
                progressParts.push(`<span style="color:${ok ? '#1d7a3c' : '#8a510c'};">Lv.${char.level}/${q.reqLevel}</span>`);
              }
              if (q.reqMonstersDefeated) {
                const cur = Math.min(q.reqMonstersDefeated, char.monstersDefeated);
                const ok = char.monstersDefeated >= q.reqMonstersDefeated;
                if (!ok) metAll = false;
                progressParts.push(`<span style="color:${ok ? '#1d7a3c' : '#8a510c'};">Monsters: ${cur}/${q.reqMonstersDefeated}</span>`);
              }
              if (q.reqItemId && q.reqItemQty) {
                const have = countInventoryItem(char.inventory, q.reqItemId);
                const ok = have >= q.reqItemQty;
                if (!ok) metAll = false;
                const reqName = ITEMS[q.reqItemId]?.name ?? q.reqItemId;
                progressParts.push(`<span style="color:${ok ? '#1d7a3c' : '#8a510c'};">${reqName}: ${Math.min(have, q.reqItemQty)}/${q.reqItemQty}</span>`);
              }
              return `
                <div class="npc-quest-card ${done ? 'done' : metAll ? 'ready' : ''}">
                  <div style="flex:1;">
                    <div class="npc-quest-name">${rewardItem?.icon ?? '📖'} ${q.title}</div>
                    <div class="npc-quest-desc">${q.description}</div>
                    <div class="npc-quest-meta">
                      Reward: <b>${rewardItem?.name ?? 'Grimoire'}</b> • +${q.rewardExp} EXP • ${formatCurrencyHtml(q.rewardCopper)}
                    </div>
                    ${!done ? `<div class="npc-quest-prog">${progressParts.join(' • ')}</div>` : ''}
                  </div>
                  <div>
                    ${
                      done
                        ? `<span class="npc-quest-done-pill">✓ Completed</span>`
                        : `<button class="gold-btn" style="padding:5px 11px; font-size:12px;" data-claim-quest="${q.id}" ${
                            metAll ? '' : 'disabled style="opacity:0.45; cursor:not-allowed; padding:5px 11px; font-size:12px;"'
                          }>📖 Claim</button>`
                    }
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `
      : '';

    modalRoot.innerHTML = `
      <div class="parchment-modal" style="width:min(740px, 95vw);">
        <div class="modal-head">
          <h2>💬 ${npc.name} — <span style="font-size:14px; color:#755226;">${npc.title}</span></h2>
          <button id="npc-close" class="ghost-btn">✕ Close</button>
        </div>
        <div class="npc-dialog-box">
          <div class="npc-portrait-wrap">
            <canvas id="npc-portrait-cv" width="106" height="118"></canvas>
            <div style="font-size:11px; font-weight:900; color:#38240c;">${npc.name}</div>
          </div>
          <div style="display:flex; flex-direction:column; gap:10px; flex:1;">
            ${npc.dialogLines
              .map(
                (line) =>
                  `<p style="margin:0; font-size:14px; line-height:1.45; font-weight:700; color:#2e2012;">${line}</p>`
              )
              .join('')}
            <div style="margin-top:8px; display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
              ${extraBtn}
              <button id="npc-ok" class="ghost-btn">Farewell</button>
            </div>
          </div>
        </div>
        ${questsHtml}
      </div>
    `;
    modalRoot.classList.remove('hidden');

    const cv = modalRoot.querySelector('#npc-portrait-cv') as HTMLCanvasElement;
    if (cv) {
      const ctx = cv.getContext('2d')!;
      drawChibiCharacter(ctx, npc.appearance, {
        x: cv.width / 2,
        y: cv.height - 10,
        facing: 1,
        pose: 'idle',
        animTime: 0.4,
        scale: 1.45,
      });
    }

    modalRoot.querySelector('#npc-close')?.addEventListener('click', actions.onClose);
    modalRoot.querySelector('#npc-ok')?.addEventListener('click', actions.onClose);
    modalRoot.querySelector('#npc-job-btn')?.addEventListener('click', actions.onOpenJobAdvance);
    modalRoot.querySelector('#npc-shop-btn')?.addEventListener('click', actions.onOpenShop);
    modalRoot.querySelector('#npc-style-btn')?.addEventListener('click', actions.onOpenStylist);
    modalRoot.querySelector('#npc-gift-btn')?.addEventListener('click', () => {
      actions.onClaimChironGift?.();
      render();
    });
    modalRoot.querySelector('#npc-replay-tut')?.addEventListener('click', () => {
      actions.onReplayTutorial?.();
      actions.onClose();
    });
    modalRoot.querySelectorAll<HTMLElement>('[data-claim-quest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        actions.onClaimQuest?.(btn.dataset.claimQuest!);
        render();
      });
    });
  };

  render();
}

export function openJobAdvanceModal(
  modalRoot: HTMLElement,
  char: CharacterSave,
  onSelectJob: (job: JobId) => void,
  onClose: () => void
): void {
  const firstJobs: JobId[] = ['hoplite', 'oracle', 'artemisian', 'shadowblade'];
  const faith = FAITHS[char.faith];

  modalRoot.innerHTML = `
    <div class="parchment-modal" style="width:min(860px, 95vw);">
      <div class="modal-head">
        <h2>🏛 Level 10 Faith Ascension Blessing</h2>
        <button id="job-close" class="ghost-btn">✕ Close</button>
      </div>
      <p style="margin:0 0 14px; font-size:14px; font-weight:700; color:#4d3518;">
        Congratulations on reaching <b>Level ${char.level}</b> as a follower of <b>${faith.emblem} ${faith.name}</b>! Choose an Ascension Devotion Blessing for a major stat surge, <b>+5 Bonus Skill Points</b>, and a rare weapon — while keeping 100% open mix-and-match freedom across the entire Skill Tree!
      </p>
      <div class="job-cards-grid">
        ${firstJobs
          .map((jid) => {
            const j = JOBS[jid];
            return `
              <div class="job-card">
                <div class="job-card-head">
                  <div class="job-emblem" style="background:${j.color};">${j.emblem}</div>
                  <div>
                    <div style="font-family:'Cinzel',serif; font-weight:800; font-size:18px; color:#2b1908;">${j.name}</div>
                    <div style="font-size:11.5px; font-weight:800; color:#7a5627;">${j.mythicTitle}</div>
                  </div>
                </div>
                <div style="font-size:13px; color:#382817; font-weight:700; line-height:1.4;">${j.description}</div>
                <div style="font-size:12px; color:#1f6132; font-weight:800;">✦ ${j.bonuses}</div>
                <button class="gold-btn" style="margin-top:auto;" data-pick-job="${jid}">Claim ${j.name}</button>
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
  modalRoot.classList.remove('hidden');

  modalRoot.querySelector('#job-close')?.addEventListener('click', onClose);
  modalRoot.querySelectorAll<HTMLElement>('[data-pick-job]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onSelectJob(btn.dataset.pickJob as JobId);
      onClose();
    });
  });
}

export function openShopModal(
  modalRoot: HTMLElement,
  char: CharacterSave,
  actions: {
    onBuy: (itemId: string) => void;
    onSell: (uid: string, sellAll: boolean) => void;
    onClose: () => void;
  }
): void {
  let tab: 'buy' | 'sell' = 'buy';

  const render = () => {
    const bodyHtml =
      tab === 'buy'
        ? SHOP_CATALOG_IDS.map((id) => {
            const def = ITEMS[id];
            if (!def) return '';
            const canAfford = char.copper >= def.priceCopper;
            const extra = def.handedness
              ? ` • ${def.handedness}`
              : def.slot
              ? ` • ${def.slot.toUpperCase()}`
              : '';
            return `
              <div class="stat-row">
                <div style="display:flex; align-items:center; gap:9px;">
                  <span style="font-size:22px;">${def.icon}</span>
                  <div>
                    <div style="font-size:13.5px;">${def.name} <span style="font-size:10.5px; color:#7a5321;">${extra}</span></div>
                    <div style="font-size:11px; color:#6b5130;">${def.description}</div>
                  </div>
                </div>
                <button class="gold-btn" style="padding:5px 11px; font-size:12px; white-space:nowrap;" data-buy-id="${def.id}" ${
                  canAfford ? '' : 'disabled style="opacity:0.45; padding:5px 11px; font-size:12px;"'
                }>Buy ${formatCurrencyHtml(def.priceCopper)}</button>
              </div>
            `;
          }).join('')
        : char.inventory.length === 0
        ? `<div style="padding:18px; text-align:center; font-weight:800; color:#6b5130;">Your bag is empty! Hunt monsters and press [Z] to gather loot to sell.</div>`
        : char.inventory
            .map((entry) => {
              const def = ITEMS[entry.itemId];
              if (!def) return '';
              const unitSell = Math.max(1, Math.floor(def.priceCopper * 0.5));
              return `
                <div class="stat-row">
                  <div style="display:flex; align-items:center; gap:9px;">
                    <span style="font-size:21px;">${def.icon}</span>
                    <div>
                      <div style="font-size:13.5px;">${def.name} ${entry.quantity > 1 ? `×${entry.quantity}` : ''}</div>
                      <div style="font-size:11px; color:#6b5130;">${def.category.toUpperCase()} • ${formatCurrencyHtml(unitSell)} each</div>
                    </div>
                  </div>
                  <div style="display:flex; gap:6px;">
                    <button class="ghost-btn" style="padding:4px 9px; font-size:11.5px;" data-sell-one="${entry.uid}">Sell 1</button>
                    ${
                      entry.quantity > 1
                        ? `<button class="gold-btn" style="padding:4px 9px; font-size:11.5px;" data-sell-all="${entry.uid}">Sell All (${formatCurrencyHtml(unitSell * entry.quantity)})</button>`
                        : ''
                    }
                  </div>
                </div>
              `;
            })
            .join('');

    modalRoot.innerHTML = `
      <div class="parchment-modal" style="width:min(680px, 95vw);">
        <div class="modal-head">
          <h2>🏺 Ancient Agora Merchant</h2>
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="currency-box">${formatCurrencyHtml(char.copper)}</span>
            <button id="sh-close" class="ghost-btn">✕ Close</button>
          </div>
        </div>
        <div class="inv-tabs" style="margin-bottom:12px;">
          <button class="inv-tab ${tab === 'buy' ? 'active' : ''}" data-shop-tab="buy">🛒 Buy Gear & Potions</button>
          <button class="inv-tab ${tab === 'sell' ? 'active' : ''}" data-shop-tab="sell">💰 Sell Bag Items (${char.inventory.length})</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:8px; max-height:54vh; overflow-y:auto; padding-right:4px;">
          ${bodyHtml}
        </div>
      </div>
    `;
    modalRoot.classList.remove('hidden');

    modalRoot.querySelector('#sh-close')?.addEventListener('click', actions.onClose);
    modalRoot.querySelectorAll<HTMLElement>('[data-shop-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        tab = b.dataset.shopTab as 'buy' | 'sell';
        render();
      });
    });
    modalRoot.querySelectorAll<HTMLElement>('[data-buy-id]').forEach((b) => {
      b.addEventListener('click', () => {
        actions.onBuy(b.dataset.buyId!);
        render();
      });
    });
    modalRoot.querySelectorAll<HTMLElement>('[data-sell-one]').forEach((b) => {
      b.addEventListener('click', () => {
        actions.onSell(b.dataset.sellOne!, false);
        render();
      });
    });
    modalRoot.querySelectorAll<HTMLElement>('[data-sell-all]').forEach((b) => {
      b.addEventListener('click', () => {
        actions.onSell(b.dataset.sellAll!, true);
        render();
      });
    });
  };
  render();
}

export function openStylistModal(
  modalRoot: HTMLElement,
  char: CharacterSave,
  onSaveAppearance: (app: CharacterAppearance) => void,
  onClose: () => void
): void {
  modalRoot.innerHTML = `<div id="stylist-mount"></div>`;
  modalRoot.classList.remove('hidden');
  const mount = modalRoot.querySelector('#stylist-mount') as HTMLElement;
  mountAppearanceEditor(mount, {
    initial: char.appearance,
    job: char.job,
    submitLabel: '✨ Apply New Look',
    cancelLabel: 'Cancel',
    onCancel: onClose,
    onSubmit: (updated) => {
      onSaveAppearance(updated);
      onClose();
    },
  });
}
