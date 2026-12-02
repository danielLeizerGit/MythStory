import {
  FAITHS,
  getFaithSkills,
  getGrimoireSkills,
  getSkillById,
  getWeaponMasterySkills,
  skillExpRequiredForRank,
} from '../game/faiths';
import { computeEquipmentBonuses, ITEMS } from '../game/items';
import { CharacterSave, EnvironmentState, SkillBranchId, SkillDef } from '../game/types';
import { computeSkillEnvModifiers } from '../game/world/EnvironmentSystem';

export interface SkillTreeModalActions {
  onAddStat: (stat: 'str' | 'dex' | 'int' | 'luk') => void;
  onUpgradeSkill: (skillId: string) => void;
  onAssignHotbar: (slotIdx: number, skillId: string | null) => void;
  onClose: () => void;
}

export function openSkillTreeModal(
  modalRoot: HTMLElement,
  char: CharacterSave,
  env: EnvironmentState,
  actions: SkillTreeModalActions,
  debugRevealGrimoires = false
): void {
  let activeBranch: SkillBranchId = 'faith';

  const render = () => {
    const faith = FAITHS[char.faith];
    const fb = faith.bonuses;
    const eq = computeEquipmentBonuses(char.equipment);
    const equippedWeaponKey = char.equipment.weapon ? ITEMS[char.equipment.weapon]?.visualKey : undefined;

    const allGrimoires = getGrimoireSkills();
    const discoveredGrimoires = allGrimoires.filter((g) => (char.skillLevels[g.id] ?? 0) > 0);
    const visibleGrimoires = debugRevealGrimoires ? allGrimoires : discoveredGrimoires;

    const branchSkills: SkillDef[] =
      activeBranch === 'faith'
        ? getFaithSkills(char.faith)
        : activeBranch === 'mastery'
        ? getWeaponMasterySkills()
        : visibleGrimoires;

    const hotbarStripHtml = [0, 1, 2, 3]
      .map((slotIdx) => {
        const sid = char.hotbarSkills[slotIdx];
        const sk = sid ? getSkillById(sid) : undefined;
        return `
          <div class="st-hotbar-chip ${sk ? 'filled' : ''}">
            <span class="st-hb-key">Key ${slotIdx + 1}</span>
            <span class="st-hb-val">${sk ? `${sk.icon} ${sk.name}` : 'Empty Slot'}</span>
            ${sk ? `<button class="st-hb-x" data-clear-slot="${slotIdx}" title="Remove from slot">✕</button>` : ''}
          </div>
        `;
      })
      .join('');

    const cardsHtml =
      branchSkills.length === 0 && activeBranch === 'grimoire'
        ? `
          <div class="st-grimoire-empty">
            <div style="font-size:34px; margin-bottom:6px;">📖</div>
            <div style="font-family:'Cinzel',serif; font-weight:800; font-size:15px; color:#3d240b;">
              No Grimoire Spells Discovered Yet
            </div>
            <div style="font-size:12.5px; font-weight:700; color:#694b26; margin-top:5px; line-height:1.45;">
              Forgotten ancient spells are hidden inside rare <b>Grimoire Books</b> dropped by monsters (press <b>[Z]</b> to pick up) and awarded by NPC Quests.<br/>
              Open your Bag <b>[I] → Use / Special</b> to read a Grimoire and uncover its magic!
            </div>
          </div>
        `
        : branchSkills
      .map((sk) => {
        const rank = char.skillLevels[sk.id] ?? 0;
        const isGrimoire = sk.unlockSource === 'grimoire' || sk.branch === 'grimoire';
        const isPassive = sk.kind === 'passive';
        const isInfinite = !Number.isFinite(sk.maxLevel);
        const isMaxed = !isInfinite && rank >= sk.maxLevel;
        const lockedByLv = Boolean(sk.reqLevel && char.level < sk.reqLevel);
        const canSpendSp = !isGrimoire && !lockedByLv && !isMaxed && char.skillPoints > 0;
        const syn = computeSkillEnvModifiers(sk, env);
        const mpCost = Math.round(sk.mpCost * syn.mpCostMult);
        const slottedIdx = char.hotbarSkills.indexOf(sk.id);
        const isWeaponMatchActive = Boolean(
          isPassive && rank > 0 && equippedWeaponKey && sk.weaponMatch?.includes(equippedWeaponKey)
        );

        // Skill Usage EXP Bar (every unlocked skill grows infinitely as you use it!)
        let expBarHtml = '';
        if (rank > 0) {
          const curExp = char.skillExp?.[sk.id] ?? 0;
          const reqExp = skillExpRequiredForRank(rank);
          const pct = isMaxed ? 100 : Math.min(100, Math.round((curExp / Math.max(1, reqExp)) * 100));
          expBarHtml = `
            <div class="st-skill-exp-wrap">
              <div class="st-skill-exp-head">
                <span>${isMaxed ? '★ MASTERED' : isPassive ? '⚔ Weapon Training EXP' : '✦ Skill EXP (∞ Levels)'}</span>
                <span>${isMaxed ? 'MAX' : `${curExp} / ${reqExp}`}</span>
              </div>
              <div class="st-skill-exp-bar">
                <div class="st-skill-exp-fill ${isMaxed ? 'max' : ''}" style="width:${pct}%;"></div>
              </div>
            </div>
          `;
        }

        const synBadge = sk.envSynergy
          ? `<span class="st-syn-badge ${syn.empowered ? 'active' : ''}">${
              syn.empowered ? `★ ACTIVE: ${syn.activeLabel}` : `Cycle Affinity: ${sk.envSynergy.label}`
            }</span>`
          : '';

        const grimoireHintHtml =
          isGrimoire && rank === 0 && debugRevealGrimoires && sk.grimoireHint
            ? `<div class="st-grimoire-hint">🛠 <b>Debug Source:</b> ${sk.grimoireHint}</div>`
            : '';

        const passiveMetaHtml =
          isPassive && sk.passiveBonusPerLv
            ? (() => {
                const effLv = Math.max(1, rank);
                const parts: string[] = [];
                if (sk.passiveBonusPerLv.dmgPct)
                  parts.push(`DMG +${Math.round(sk.passiveBonusPerLv.dmgPct * effLv * 100)}%`);
                if (sk.passiveBonusPerLv.critPct)
                  parts.push(`Crit +${Math.min(65, +(sk.passiveBonusPerLv.critPct * effLv * 100).toFixed(1))}%`);
                if (sk.passiveBonusPerLv.mpSavePct)
                  parts.push(`MP Cost -${Math.min(55, +(sk.passiveBonusPerLv.mpSavePct * effLv * 100).toFixed(1))}%`);
                return `${rank > 0 ? 'Active Bonus' : 'At Lv.1'}: <b>${parts.join(' • ')}</b>${
                  isWeaponMatchActive
                    ? ` • <span style="color:#1b7a38; font-weight:900;">✓ Active with current weapon!</span>`
                    : ''
                }`;
              })()
            : `MP: <b>${mpCost}</b> • CD: <b>${sk.cooldown.toFixed(1)}s</b>${
                sk.kind === 'heal'
                  ? ` • Heal: <b>${Math.round(
                      (sk.healPct ?? 0.25) * (1 + Math.max(0, rank - 1) * 0.14) * (fb.healingPowerMult ?? 1) * 100
                    )}% HP</b>`
                  : sk.damageMult > 0
                  ? ` • Power: <b>${Math.round(sk.damageMult * (1 + Math.max(0, rank - 1) * 0.16) * 100)}%</b>`
                  : ''
              }`;

        const slotButtonsHtml =
          rank > 0 && !isPassive
            ? `<div class="st-assign-row">
                <span style="font-size:10.5px; font-weight:800; color:#5e4320;">Hotbar:</span>
                ${[0, 1, 2, 3]
                  .map(
                    (idx) =>
                      `<button class="st-slot-pill ${slottedIdx === idx ? 'active' : ''}" data-assign-slot="${idx}" data-assign-skill="${sk.id}">${idx + 1}</button>`
                  )
                  .join('')}
              </div>`
            : '';

        const actionControlHtml = isGrimoire
          ? rank === 0
            ? `<span class="st-grimoire-badge locked">🛠 Debug Hidden</span>`
            : `<span class="st-grimoire-badge learned" title="Cast this spell in combat or read duplicate Grimoire copies to level it up infinitely!">∞ Train by Use / Copies</span>`
          : `<button class="gold-btn st-up-btn" data-up-skill="${sk.id}" ${
              canSpendSp ? '' : 'disabled style="opacity:0.45; cursor:not-allowed;"'
            }>
              ${rank === 0 ? 'Learn (1 SP)' : isMaxed ? 'MAX' : '+ Lv (1 SP)'}
            </button>`;

        const rankLabel = isInfinite
          ? rank === 0
            ? 'Not Learned'
            : `Lv.${rank} (∞)`
          : `Lv.${rank} / ${sk.maxLevel}`;

        return `
          <div class="st-skill-card ${rank > 0 ? 'unlocked' : ''} ${syn.empowered ? 'empowered' : ''}">
            <div class="st-skill-top">
              <div class="st-skill-icon" style="border-color:${sk.color};">${sk.icon}</div>
              <div style="flex:1; min-width:0;">
                <div class="st-skill-title">
                  ${sk.name}
                  <span class="st-rank-pill">${rankLabel}</span>
                  ${isPassive ? `<span class="st-passive-pill">PASSIVE</span>` : `<span class="st-elem-pill">${sk.element.toUpperCase()}</span>`}
                </div>
                <div class="st-skill-desc">${sk.description}</div>
                <div class="st-skill-meta">
                  ${passiveMetaHtml}
                  ${lockedByLv ? ` • <span style="color:#b93838;">Requires Lv.${sk.reqLevel}</span>` : ''}
                </div>
                ${synBadge}
                ${grimoireHintHtml}
                ${expBarHtml}
              </div>
              ${actionControlHtml}
            </div>
            ${slotButtonsHtml}
          </div>
        `;
      })
      .join('');

    const branchIntro =
      activeBranch === 'faith'
        ? `Invest <b>SP</b> to unlock your <b>${faith.name}</b> blessings — and cast them in combat to earn infinite <b>Skill EXP</b>!`
        : activeBranch === 'mastery'
        ? `Spend <b>SP</b> on <b>Weapon Masteries & Martial Techniques</b>. Fighting with a matching weapon automatically trains Mastery EXP infinitely!`
        : `<b>Grimoire Spells stay hidden until you discover them!</b> Cast discovered spells or read duplicate Grimoire copies to level them up infinitely (<b>∞</b>).${
            debugRevealGrimoires ? ' <span style="color:#b55b00;">[Debug Reveal Active]</span>' : ''
          }`;

    const grimoireTabLabel = debugRevealGrimoires
      ? `📖 Grimoires (${discoveredGrimoires.length}/${allGrimoires.length} 🛠)`
      : `📖 Grimoire Spells (${discoveredGrimoires.length})`;

    modalRoot.innerHTML = `
      <div class="parchment-modal st-modal">
        <div class="modal-head">
          <h2>✨ Skill Tree, Weapon Mastery & Grimoires</h2>
          <button id="st-close" class="ghost-btn">✕ Close [K]</button>
        </div>

        <!-- Faith Banner -->
        <div class="st-faith-banner" style="border-color:${faith.color};">
          <div style="display:flex; align-items:center; gap:10px;">
            <span style="font-size:28px;">${faith.emblem}</span>
            <div>
              <div style="font-family:'Cinzel',serif; font-weight:800; font-size:16px; color:#2b1806;">
                ${char.appearance.name} • Lv.${char.level} ${faith.name}
                ${char.devotionTitle ? `<span class="inline-tag">${char.devotionTitle}</span>` : ''}
              </div>
              <div style="font-size:12px; font-weight:800; color:#5e4019;">
                ${faith.category === 'monotheism' ? 'One God Path' : 'Multi-Gods Pantheon'} — ${faith.summary}
              </div>
            </div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <span class="st-point-pill">AP: ${char.statPoints}</span>
            <span class="st-point-pill sp">SP: ${char.skillPoints}</span>
          </div>
        </div>

        <!-- Compact Attributes Row -->
        <div class="st-stats-bar">
          ${(['str', 'dex', 'int', 'luk'] as const)
            .map((k) => {
              const bonus = (eq[k] ?? 0) + (fb[k] ?? 0);
              return `
                <div class="st-stat-cell">
                  <span><b>${k.toUpperCase()}</b> ${char.stats[k]}${
                    bonus ? ` <em style="color:#1c7a36; font-style:normal;">(+${bonus})</em>` : ''
                  }</span>
                  <button class="gold-btn" style="padding:2px 8px; font-size:11px;" data-add-stat="${k}" ${
                    char.statPoints <= 0 ? 'disabled style="opacity:0.4;"' : ''
                  }>＋</button>
                </div>
              `;
            })
            .join('')}
        </div>

        <!-- Customizable 4-Slot Active Hotbar -->
        <div class="st-hotbar-strip">
          ${hotbarStripHtml}
        </div>

        <!-- 3 Skill Tree Tabs: Religion | Weapon Mastery | Grimoire Spells -->
        <div class="st-branch-tabs">
          <button class="st-branch-tab ${activeBranch === 'faith' ? 'active' : ''}" data-branch="faith">
            ${faith.emblem} ${faith.name} Tree
          </button>
          <button class="st-branch-tab ${activeBranch === 'mastery' ? 'active' : ''}" data-branch="mastery">
            ⚔️ Weapon Mastery
          </button>
          <button class="st-branch-tab ${activeBranch === 'grimoire' ? 'active' : ''}" data-branch="grimoire">
            ${grimoireTabLabel}
          </button>
        </div>

        <div class="st-branch-note">${branchIntro}</div>

        <div class="st-skill-list">
          ${cardsHtml}
        </div>
      </div>
    `;
    modalRoot.classList.remove('hidden');

    modalRoot.querySelector('#st-close')?.addEventListener('click', actions.onClose);

    modalRoot.querySelectorAll<HTMLElement>('[data-add-stat]').forEach((b) => {
      b.addEventListener('click', () => {
        actions.onAddStat(b.dataset.addStat as 'str' | 'dex' | 'int' | 'luk');
        render();
      });
    });

    modalRoot.querySelectorAll<HTMLElement>('[data-branch]').forEach((b) => {
      b.addEventListener('click', () => {
        activeBranch = b.dataset.branch as SkillBranchId;
        render();
      });
    });

    modalRoot.querySelectorAll<HTMLElement>('[data-up-skill]').forEach((b) => {
      b.addEventListener('click', () => {
        actions.onUpgradeSkill(b.dataset.upSkill!);
        render();
      });
    });

    modalRoot.querySelectorAll<HTMLElement>('[data-assign-slot]').forEach((b) => {
      b.addEventListener('click', () => {
        actions.onAssignHotbar(Number(b.dataset.assignSlot), b.dataset.assignSkill!);
        render();
      });
    });

    modalRoot.querySelectorAll<HTMLElement>('[data-clear-slot]').forEach((b) => {
      b.addEventListener('click', () => {
        actions.onAssignHotbar(Number(b.dataset.clearSlot), null);
        render();
      });
    });
  };

  render();
}
