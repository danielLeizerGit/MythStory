import {
  createDefaultAppearance,
  createNewCharacterSave,
  EYE_COLORS,
  EYE_STYLES,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFIT_COLORS,
  OUTFIT_STYLES,
  RACES,
  SKIN_SWATCHES,
} from '../game/constants';
import { FAITHS, MONOTHEISM_FAITHS, POLYTHEISM_FAITHS } from '../game/faiths';
import { ITEMS } from '../game/items';
import { deleteCharacter, loadCharacters, upsertCharacter } from '../game/engine/Storage';
import { drawChibiCharacter } from '../game/graphics/ChibiRenderer';
import { CharacterAppearance, CharacterSave, FaithCategory, FaithId, PoseState } from '../game/types';
import { WORLD_MAPS } from '../game/world/maps';

type LoginStep = 'gate' | 'select' | 'create';

export class LoginFlow {
  private container: HTMLElement;
  private onEnterGame: (char: CharacterSave) => void;
  private step: LoginStep = 'gate';
  private accountName = 'HeroOfOlympus';
  private characters: CharacterSave[] = [];
  private selectedId: string | null = null;
  private editingCharId: string | null = null;
  private draft: CharacterAppearance = createDefaultAppearance();
  private previewPose: PoseState = 'idle';
  private previewFacing: 1 | -1 = 1;
  private previewRaf = 0;

  constructor(container: HTMLElement, onEnterGame: (char: CharacterSave) => void) {
    this.container = container;
    this.onEnterGame = onEnterGame;
    this.characters = loadCharacters();
    if (this.characters.length > 0) {
      this.selectedId = this.characters[0].id;
    }
  }

  public show(step: LoginStep = 'gate'): void {
    this.characters = loadCharacters();
    if (this.characters.length > 0 && !this.characters.some((c) => c.id === this.selectedId)) {
      this.selectedId = this.characters[0].id;
    }
    this.step = step;
    this.container.classList.remove('hidden');
    this.render();
  }

  public hide(): void {
    cancelAnimationFrame(this.previewRaf);
    this.container.classList.add('hidden');
  }

  private render(): void {
    cancelAnimationFrame(this.previewRaf);

    if (this.step === 'gate') {
      this.renderGate();
    } else if (this.step === 'select') {
      this.renderCharacterSelect();
    } else {
      this.renderCharacterCreator();
    }
  }

  private renderGate(): void {
    this.container.innerHTML = `
      <div class="login-stage">
        <div class="game-logo">
          <h1>AETHELIA</h1>
          <div class="subtitle">Chronicles of the First Age • Ancient Mythic 2D MMO</div>
        </div>

        <div class="login-card">
          <h2>Enter the Sunlit Realm</h2>
          <p class="hint">Begin your solo mythos — architected for Stage 2 LAN Co-op</p>

          <div class="realm-pill">
            <span>🏛 World: <b>Helios — Solo Realm</b></span>
            <span class="realm-status">ONLINE</span>
          </div>

          <label class="field-label" for="acc-input">Adventurer Account</label>
          <input id="acc-input" class="text-input" type="text" maxlength="20" value="${escapeHtml(this.accountName)}" placeholder="Enter your account name" />

          <button id="btn-enter-world" class="gold-btn full-w">⚔ Enter Character Plaza</button>
        </div>

        <div style="font-size:12px; color:#fff2cf; text-shadow:0 2px 4px #000; font-weight:800;">
          Massive MapleStory-Scale Maps (3,960px – 6,916px) • Chibi Paper-Doll Customization • Lv.10 First Job Advancement
        </div>
      </div>
    `;

    const input = this.container.querySelector('#acc-input') as HTMLInputElement;
    const btn = this.container.querySelector('#btn-enter-world') as HTMLButtonElement;
    const go = () => {
      this.accountName = input.value.trim() || 'HeroOfOlympus';
      this.step = 'select';
      this.render();
    };
    btn.addEventListener('click', go);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') go();
    });
  }

  private renderCharacterSelect(): void {
    const slotsHtml: string[] = [];
    const maxSlots = 4;

    for (let i = 0; i < maxSlots; i++) {
      const ch = this.characters[i];
      if (ch) {
        const isSel = ch.id === this.selectedId;
        const faith = FAITHS[ch.faith] ?? FAITHS.greek;
        const mapName = WORLD_MAPS[ch.mapId]?.name ?? 'Port Kythera';
        slotsHtml.push(`
          <div class="char-slot-card ${isSel ? 'selected' : ''}" data-char-id="${ch.id}">
            <canvas class="slot-canvas" data-char-id="${ch.id}" width="140" height="136"></canvas>
            <div class="slot-meta">
              <div class="slot-name">${escapeHtml(ch.appearance.name)}</div>
              <div class="slot-sub">Lv.${ch.level} • ${faith.emblem} ${faith.name}</div>
              <div class="slot-map">📍 ${escapeHtml(mapName)}</div>
            </div>
          </div>
        `);
      } else {
        slotsHtml.push(`
          <div class="char-slot-card empty" data-create-slot="1">
            <div style="font-size:32px;">✨</div>
            <div style="font-weight:900; font-size:15px;">Create New Hero</div>
            <div style="font-size:11.5px; opacity:0.8;">Customize Race, Hair, Eyes & Garb</div>
          </div>
        `);
      }
    }

    const selectedChar = this.characters.find((c) => c.id === this.selectedId) ?? null;

    this.container.innerHTML = `
      <div class="login-stage">
        <div class="game-logo">
          <h1>AETHELIA</h1>
          <div class="subtitle">Character Plaza • Account: ${escapeHtml(this.accountName)}</div>
        </div>

        <div class="char-select-wrapper">
          <div class="char-slots-grid">${slotsHtml.join('')}</div>

          <div class="select-actions-bar">
            <button id="btn-play-char" class="gold-btn" ${selectedChar ? '' : 'disabled style="opacity:0.5;cursor:not-allowed;"'}>
              ▶ Play Selected Hero
            </button>
            <button id="btn-new-char" class="azure-btn" ${this.characters.length >= maxSlots ? 'disabled style="opacity:0.5;"' : ''}>
              ＋ Create Character
            </button>
            <button id="btn-edit-char" class="ghost-btn" ${selectedChar ? '' : 'disabled style="opacity:0.5;"'}>
              🎨 Edit Look
            </button>
            <button id="btn-del-char" class="danger-btn" ${selectedChar ? '' : 'disabled style="opacity:0.5;"'}>
              🗑 Delete
            </button>
            <button id="btn-back-gate" class="ghost-btn">← Logout</button>
          </div>
        </div>
      </div>
    `;

    // Card click selection / double-click play
    this.container.querySelectorAll<HTMLElement>('[data-char-id]').forEach((card) => {
      if (card.tagName === 'CANVAS') return;
      card.addEventListener('click', () => {
        this.selectedId = card.dataset.charId!;
        this.renderCharacterSelect();
      });
      card.addEventListener('dblclick', () => {
        const ch = this.characters.find((c) => c.id === card.dataset.charId);
        if (ch) this.onEnterGame(ch);
      });
    });

    this.container.querySelectorAll<HTMLElement>('[data-create-slot]').forEach((el) => {
      el.addEventListener('click', () => this.openCreator(null));
    });

    this.container.querySelector('#btn-play-char')?.addEventListener('click', () => {
      if (selectedChar) this.onEnterGame(selectedChar);
    });
    this.container.querySelector('#btn-new-char')?.addEventListener('click', () => {
      this.openCreator(null);
    });
    this.container.querySelector('#btn-edit-char')?.addEventListener('click', () => {
      if (selectedChar) this.openCreator(selectedChar);
    });
    this.container.querySelector('#btn-del-char')?.addEventListener('click', () => {
      if (!selectedChar) return;
      this.characters = deleteCharacter(selectedChar.id);
      this.selectedId = this.characters[0]?.id ?? null;
      this.renderCharacterSelect();
    });
    this.container.querySelector('#btn-back-gate')?.addEventListener('click', () => {
      this.step = 'gate';
      this.render();
    });

    // Animate all character slot chibi canvases!
    const canvases = Array.from(this.container.querySelectorAll<HTMLCanvasElement>('.slot-canvas'));
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      for (const cv of canvases) {
        const ch = this.characters.find((c) => c.id === cv.dataset.charId);
        if (!ch) continue;
        const ctx = cv.getContext('2d')!;
        ctx.clearRect(0, 0, cv.width, cv.height);
        const isSel = ch.id === this.selectedId;
        drawChibiCharacter(ctx, ch.appearance, {
          x: cv.width / 2,
          y: cv.height - 14,
          facing: 1,
          pose: isSel ? 'walk' : 'idle',
          animTime: t,
          job: ch.job,
          equipment: ch.equipment,
          cosmetics: ch.cosmetics,
          scale: 1.55,
        });
      }
      this.previewRaf = requestAnimationFrame(tick);
    };
    this.previewRaf = requestAnimationFrame(tick);
  }

  private openCreator(existing: CharacterSave | null): void {
    if (existing) {
      this.editingCharId = existing.id;
      this.draft = { ...existing.appearance };
    } else {
      this.editingCharId = null;
      this.draft = createDefaultAppearance();
      const sampleNames = ['Perseus', 'Athena', 'Lyra', 'Orion', 'Kaelos', 'Thalia', 'Helios', 'Nyx'];
      this.draft.name = sampleNames[Math.floor(Math.random() * sampleNames.length)];
    }
    this.previewPose = 'idle';
    this.step = 'create';
    this.render();
  }

  private renderCharacterCreator(): void {
    const isEdit = this.editingCharId !== null;
    this.container.innerHTML = `
      <div class="login-stage">
        <div class="game-logo">
          <h1 style="font-size:clamp(26px,3.2vw,40px);">AETHELIA</h1>
          <div class="subtitle">${isEdit ? 'Royal Appearance Studio' : 'Forge Your Mythic Hero'}</div>
        </div>
        <div id="creator-mount"></div>
      </div>
    `;

    const mount = this.container.querySelector('#creator-mount') as HTMLElement;
    const existingChar = isEdit
      ? this.characters.find((c) => c.id === this.editingCharId)
      : null;

    this.previewRaf = mountAppearanceEditor(mount, {
      initial: this.draft,
      job: existingChar?.job ?? 'beginner',
      allowFaithPick: !isEdit,
      submitLabel: isEdit ? '💾 Save Changes' : '⚔ Create & Play!',
      cancelLabel: '← Back to Plaza',
      onCancel: () => {
        this.step = 'select';
        this.render();
      },
      onSubmit: (appearance) => {
        if (existingChar) {
          existingChar.appearance = { ...appearance };
          this.characters = upsertCharacter(existingChar);
          this.selectedId = existingChar.id;
          this.step = 'select';
          this.render();
        } else {
          const fresh = createNewCharacterSave(appearance);
          this.characters = upsertCharacter(fresh);
          this.selectedId = fresh.id;
          this.onEnterGame(fresh);
        }
      },
    });
  }
}

export interface EditorOptions {
  initial: CharacterAppearance;
  job?: CharacterSave['job'];
  allowFaithPick?: boolean;
  submitLabel: string;
  cancelLabel: string;
  onSubmit: (appearance: CharacterAppearance) => void;
  onCancel: () => void;
}

/**
 * Reusable live animated Chibi Character Creator / Editor
 * Includes One-God vs Multi-Gods Faith Selection on Character Creation!
 */
export function mountAppearanceEditor(mount: HTMLElement, opts: EditorOptions): number {
  // Human-only for now (race selection hidden until future expansion)
  const draft: CharacterAppearance = {
    ...opts.initial,
    race: 'hellenian',
    faith: opts.initial.faith ?? 'judaism',
  };
  let faithTab: FaithCategory = FAITHS[draft.faith]?.category ?? 'monotheism';
  let pose: PoseState = 'idle';
  let facing: 1 | -1 = 1;
  let rafId = 0;

  const humanSkinSwatches = SKIN_SWATCHES.slice(0, 6);

  const renderUI = () => {
    const prevScroll = mount.querySelector('.creator-controls-col')?.scrollTop ?? 0;
    const currentFaith = FAITHS[draft.faith] ?? FAITHS.judaism;
    const faithsToShow = faithTab === 'monotheism' ? MONOTHEISM_FAITHS : POLYTHEISM_FAITHS;

    const faithSectionHtml = opts.allowFaithPick
      ? `
          <!-- Religion / Faith Path (Replaces Rigid Normal Classes!) -->
          <div class="creator-section" style="border-color:${currentFaith.color}; background:rgba(255,253,245,0.88);">
            <div class="creator-section-title">
              <span>2. Choose Your Faith (Open Skill Tree!)</span>
            </div>
            <div class="option-grid" style="margin-bottom:8px;">
              <button class="choice-pill ${faithTab === 'monotheism' ? 'active' : ''}" data-faith-cat="monotheism">✡️✝️☪️ One God (Monotheism)</button>
              <button class="choice-pill ${faithTab === 'polytheism' ? 'active' : ''}" data-faith-cat="polytheism">⚡🪓🏺 Multi-Gods (Pantheons)</button>
            </div>
            <div class="option-grid">
              ${faithsToShow
                .map(
                  (f) =>
                    `<button class="choice-pill ${draft.faith === f.id ? 'active' : ''}" data-faith-id="${f.id}">${f.emblem} ${f.name}</button>`
                )
                .join('')}
            </div>
            <div class="race-desc">
              ${currentFaith.emblem} <b>${currentFaith.name} — ${currentFaith.title}:</b> ${currentFaith.lore}
              <div style="margin-top:4px; color:#80440c; font-weight:900;">📍 Starting Homeland: ${currentFaith.homelandName}</div>
              <div style="margin-top:2px; color:#5e3d18; font-weight:800;">👘 Starter Attire: ${Object.values(currentFaith.starterEquipment)
                .filter((id): id is string => Boolean(id) && id !== 'wp_olive_club')
                .map((id) => ITEMS[id]?.name)
                .filter(Boolean)
                .join(' + ')}</div>
              <div style="margin-top:2px; color:#1c6e32; font-weight:900;">✦ Faith Bonus: ${currentFaith.summary}</div>
            </div>
          </div>
      `
      : '';

    const skinStepNum = opts.allowFaithPick ? 3 : 2;

    mount.innerHTML = `
      <div class="creator-layout">
        <div class="creator-preview-col">
          <div style="text-align:center;">
            <div style="font-family:'Cinzel',serif; font-weight:800; font-size:18px; color:#2e1d0b;">
              ${escapeHtml(draft.name || 'Unnamed Hero')}
            </div>
            <div style="font-size:12px; font-weight:800; color:#5e4424;">
              ${currentFaith.emblem} ${currentFaith.name} • Human • ${draft.gender === 'male' ? '♂ Male' : '♀ Female'}
            </div>
          </div>

          <canvas id="creator-preview-canvas" width="240" height="230"></canvas>

          <div class="preview-pose-row">
            ${(['idle', 'walk', 'jump', 'attack'] as PoseState[])
              .map(
                (p) =>
                  `<button class="pose-chip ${pose === p ? 'active' : ''}" data-pose="${p}">${p.toUpperCase()}</button>`
              )
              .join('')}
            <button class="pose-chip" id="btn-flip-preview">⇄ Flip</button>
          </div>
        </div>

        <div class="creator-right-wrap">
          <div class="creator-controls-col">
            <!-- Name & Gender -->
            <div class="creator-section">
              <div class="creator-section-title">
                <span>1. Identity & Gender</span>
                <button id="btn-randomize" class="pose-chip">🎲 Randomize</button>
              </div>
              <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
                <input id="ed-name" class="text-input" style="margin:0; flex:1; min-width:160px;" maxlength="16" value="${escapeHtml(draft.name)}" placeholder="Hero Name" />
                <div class="option-grid">
                  <button class="choice-pill ${draft.gender === 'male' ? 'active' : ''}" data-gender="male">♂ Male</button>
                  <button class="choice-pill ${draft.gender === 'female' ? 'active' : ''}" data-gender="female">♀ Female</button>
                </div>
              </div>
            </div>

            ${faithSectionHtml}

            <!-- Skin Tone (Human only for now) -->
            <div class="creator-section">
              <div class="creator-section-title"><span>${skinStepNum}. Skin Tone (Human)</span></div>
              <div class="swatch-row" style="margin-top:2px;">
                ${humanSkinSwatches
                  .map(
                    (s) =>
                      `<button class="swatch ${draft.skinColor === s.hex ? 'active' : ''}" style="background:${s.hex}" title="${s.name}" data-skin="${s.hex}"></button>`
                  )
                  .join('')}
              </div>
            </div>

            <!-- Hair Style & Color -->
            <div class="creator-section">
              <div class="creator-section-title"><span>${skinStepNum + 1}. Hairstyle & Hair Color</span></div>
              <div class="option-grid">
                ${HAIR_STYLES.map(
                  (h) =>
                    `<button class="choice-pill ${draft.hairStyle === h.id ? 'active' : ''}" data-hair-style="${h.id}">${h.name}</button>`
                ).join('')}
              </div>
              <div class="swatch-row">
                ${HAIR_COLORS.map(
                  (c) =>
                    `<button class="swatch ${draft.hairColor === c.hex ? 'active' : ''}" style="background:${c.hex}" title="${c.name}" data-hair-color="${c.hex}"></button>`
                ).join('')}
              </div>
            </div>

            <!-- Eyes Style & Color -->
            <div class="creator-section">
              <div class="creator-section-title"><span>${skinStepNum + 2}. Eyes & Iris Color</span></div>
              <div class="option-grid">
                ${EYE_STYLES.map(
                  (e) =>
                    `<button class="choice-pill ${draft.eyeStyle === e.id ? 'active' : ''}" data-eye-style="${e.id}">${e.name}</button>`
                ).join('')}
              </div>
              <div class="swatch-row">
                ${EYE_COLORS.map(
                  (c) =>
                    `<button class="swatch ${draft.eyeColor === c.hex ? 'active' : ''}" style="background:${c.hex}" title="${c.name}" data-eye-color="${c.hex}"></button>`
                ).join('')}
              </div>
            </div>

            ${
              opts.allowFaithPick
                ? ''
                : `<!-- Appearance Fallback Clothing (Stylist Only) -->
            <div class="creator-section">
              <div class="creator-section-title"><span>${skinStepNum + 3}. Base Tunic & Dye</span></div>
              <div class="option-grid">
                ${OUTFIT_STYLES.map(
                  (o) =>
                    `<button class="choice-pill ${draft.outfitStyle === o.id ? 'active' : ''}" data-outfit-style="${o.id}">${o.name}</button>`
                ).join('')}
              </div>
              <div class="swatch-row">
                ${OUTFIT_COLORS.map(
                  (o) =>
                    `<button class="swatch ${draft.outfitColor === o.main ? 'active' : ''}" style="background:linear-gradient(135deg, ${o.main} 60%, ${o.accent} 60%)" title="${o.name}" data-outfit-main="${o.main}" data-outfit-accent="${o.accent}"></button>`
                ).join('')}
              </div>
            </div>`
            }
          </div>

          <!-- Always-visible Pinned Action Footer -->
          <div class="creator-footer">
            <button id="ed-cancel" class="ghost-btn">${opts.cancelLabel}</button>
            <button id="ed-submit" class="gold-btn">${opts.submitLabel}</button>
          </div>
        </div>
      </div>
    `;

    // Restore scroll position cleanly so clicking options never jumps to top!
    const scroller = mount.querySelector('.creator-controls-col');
    if (scroller) scroller.scrollTop = prevScroll;

    // Bind input & option buttons
    const nameInput = mount.querySelector('#ed-name') as HTMLInputElement;
    nameInput.addEventListener('input', () => {
      draft.name = nameInput.value;
    });

    mount.querySelectorAll<HTMLElement>('[data-pose]').forEach((b) =>
      b.addEventListener('click', () => {
        pose = b.dataset.pose as PoseState;
        mount.querySelectorAll('[data-pose]').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
      })
    );
    mount.querySelector('#btn-flip-preview')?.addEventListener('click', () => {
      facing = facing === 1 ? -1 : 1;
    });

    mount.querySelector('#btn-randomize')?.addEventListener('click', () => {
      draft.gender = Math.random() > 0.5 ? 'male' : 'female';
      draft.race = 'hellenian'; // Human only for now
      draft.skinColor = humanSkinSwatches[Math.floor(Math.random() * humanSkinSwatches.length)].hex;
      draft.hairStyle = Math.floor(Math.random() * HAIR_STYLES.length);
      draft.hairColor = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)].hex;
      draft.eyeStyle = Math.floor(Math.random() * EYE_STYLES.length);
      draft.eyeColor = EYE_COLORS[Math.floor(Math.random() * EYE_COLORS.length)].hex;
      draft.outfitStyle = Math.floor(Math.random() * OUTFIT_STYLES.length);
      const col = OUTFIT_COLORS[Math.floor(Math.random() * OUTFIT_COLORS.length)];
      draft.outfitColor = col.main;
      draft.outfitAccent = col.accent;
      renderUI();
    });

    mount.querySelectorAll<HTMLElement>('[data-faith-cat]').forEach((b) =>
      b.addEventListener('click', () => {
        faithTab = b.dataset.faithCat as FaithCategory;
        const firstInCat = faithTab === 'monotheism' ? MONOTHEISM_FAITHS[0].id : POLYTHEISM_FAITHS[0].id;
        draft.faith = firstInCat;
        renderUI();
      })
    );
    mount.querySelectorAll<HTMLElement>('[data-faith-id]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.faith = b.dataset.faithId as FaithId;
        renderUI();
      })
    );

    mount.querySelectorAll<HTMLElement>('[data-gender]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.gender = b.dataset.gender as 'male' | 'female';
        renderUI();
      })
    );
    mount.querySelectorAll<HTMLElement>('[data-race]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.race = b.dataset.race as CharacterAppearance['race'];
        renderUI();
      })
    );
    mount.querySelectorAll<HTMLElement>('[data-skin]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.skinColor = b.dataset.skin!;
        renderUI();
      })
    );
    mount.querySelectorAll<HTMLElement>('[data-hair-style]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.hairStyle = Number(b.dataset.hairStyle);
        renderUI();
      })
    );
    mount.querySelectorAll<HTMLElement>('[data-hair-color]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.hairColor = b.dataset.hairColor!;
        renderUI();
      })
    );
    mount.querySelectorAll<HTMLElement>('[data-eye-style]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.eyeStyle = Number(b.dataset.eyeStyle);
        renderUI();
      })
    );
    mount.querySelectorAll<HTMLElement>('[data-eye-color]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.eyeColor = b.dataset.eyeColor!;
        renderUI();
      })
    );
    mount.querySelectorAll<HTMLElement>('[data-outfit-style]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.outfitStyle = Number(b.dataset.outfitStyle);
        renderUI();
      })
    );
    mount.querySelectorAll<HTMLElement>('[data-outfit-main]').forEach((b) =>
      b.addEventListener('click', () => {
        draft.outfitColor = b.dataset.outfitMain!;
        draft.outfitAccent = b.dataset.outfitAccent!;
        renderUI();
      })
    );

    mount.querySelector('#ed-cancel')?.addEventListener('click', () => {
      cancelAnimationFrame(rafId);
      opts.onCancel();
    });
    mount.querySelector('#ed-submit')?.addEventListener('click', () => {
      draft.name = (nameInput.value || 'MythicHero').trim().slice(0, 16);
      cancelAnimationFrame(rafId);
      opts.onSubmit(draft);
    });
  };

  renderUI();

  const start = performance.now();
  const loop = (now: number) => {
    const cv = mount.querySelector('#creator-preview-canvas') as HTMLCanvasElement | null;
    if (cv) {
      const ctx = cv.getContext('2d')!;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const t = (now - start) / 1000;

      // Marble Pedestal beneath preview character
      ctx.fillStyle = '#e7dfd0';
      ctx.strokeStyle = '#1b1412';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cv.width / 2, cv.height - 26, 68, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawChibiCharacter(ctx, draft, {
        x: cv.width / 2,
        y: cv.height - 28,
        facing,
        pose,
        animTime: t,
        attackProgress: pose === 'attack' ? (t * 2.2) % 1 : 0,
        job: opts.job ?? 'beginner',
        equipment: opts.allowFaithPick ? FAITHS[draft.faith]?.starterEquipment : undefined,
        scale: 2.35,
      });
    }
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);
  return rafId;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
