import { FAITHS } from '../game/faiths';
import { PartySettings, PartyStateSnapshot } from '../game/types';
import { WORLD_MAPS } from '../game/world/maps';

export interface PartyModalActions {
  onHostParty: () => void;
  onJoinParty: (roomInput: string) => void;
  onLeaveParty: () => void;
  onUpdateSettings: (partial: Partial<PartySettings>) => void;
  onSendChat: (text: string) => void;
  onWarpToMap: (mapId: string, x: number, y: number) => void;
  onCopiedLink?: () => void;
  onClose: () => void;
}

function extractRoomCodeFromInput(input: string): string {
  const trimmed = input.trim();
  try {
    if (trimmed.includes('http://') || trimmed.includes('https://') || trimmed.includes('?room=')) {
      const u = new URL(trimmed.startsWith('http') ? trimmed : `https://x.local/${trimmed}`);
      const param = u.searchParams.get('room');
      if (param) return param;
    }
  } catch {
    // fallback to raw code
  }
  return trimmed;
}

export function renderPartyModalContent(
  modalRoot: HTMLElement,
  state: PartyStateSnapshot,
  localSessionId: string,
  actions: PartyModalActions
): void {
  const isInParty = state.role !== 'solo';
  const isHost = state.role === 'host';
  const statusPill =
    state.status === 'connected'
      ? `<span class="party-status-pill online">🟢 ${
          state.transport === 'local_tab' ? 'Local Tab Co-op' : 'P2P WebRTC Online'
        }</span>`
      : state.status === 'connecting'
      ? `<span class="party-status-pill connecting">🟡 Connecting…</span>`
      : state.status === 'error'
      ? `<span class="party-status-pill err">🔴 ${state.errorText ?? 'Disconnected'}</span>`
      : `<span class="party-status-pill solo">⚪ Solo Mode</span>`;

  const membersHtml =
    state.members.length === 0
      ? `<div style="padding:12px; text-align:center; font-size:12.5px; color:#6b5230; font-weight:700;">Host or join a Party to adventure together!</div>`
      : state.members
          .map((m) => {
            const isMe = m.id === localSessionId;
            const faith = FAITHS[m.faith] ?? FAITHS.greek;
            const mapName = WORLD_MAPS[m.mapId]?.name ?? m.mapId;
            const hpPct = Math.max(0, Math.min(100, Math.round((m.hp / Math.max(1, m.maxHp)) * 100)));
            const mpPct = Math.max(0, Math.min(100, Math.round((m.mp / Math.max(1, m.maxMp)) * 100)));
            return `
              <div class="party-member-card ${isMe ? 'me' : ''}">
                <div class="pm-top">
                  <div class="pm-name">
                    ${m.isHost ? '👑 ' : ''}${faith.emblem} <b>${m.appearance.name}</b>
                    <span class="pm-lv">Lv.${m.level}</span>
                    ${isMe ? `<span class="pm-me-tag">YOU</span>` : ''}
                  </div>
                  <div style="display:flex; align-items:center; gap:6px;">
                    <span class="pm-map">📍 ${mapName}</span>
                    ${
                      !isMe
                        ? `<button class="azure-btn pm-warp-btn" data-warp-map="${m.mapId}" data-warp-x="${Math.round(m.x)}" data-warp-y="${Math.round(m.y)}" title="Warp straight to ${m.appearance.name}'s location">🪽 Warp</button>`
                        : ''
                    }
                  </div>
                </div>
                <div class="pm-bars">
                  <div class="pm-bar hp"><div style="width:${hpPct}%;"></div><span>HP ${Math.round(m.hp)}/${m.maxHp}</span></div>
                  <div class="pm-bar mp"><div style="width:${mpPct}%;"></div><span>MP ${Math.round(m.mp)}/${m.maxMp}</span></div>
                </div>
              </div>
            `;
          })
          .join('');

  const chatHtml =
    state.chat.length === 0
      ? `<div style="font-size:11.5px; color:#7a5e39; text-align:center; padding:12px;">Say hello to your party! Messages also appear as speech bubbles above your hero.</div>`
      : state.chat
          .map((c) =>
            c.system
              ? `<div class="pc-line sys">${c.text}</div>`
              : `<div class="pc-line"><b>${c.senderEmblem} ${c.senderName}:</b> ${escapeHtml(c.text)}</div>`
          )
          .join('');

  const isLocalhost =
    window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';

  modalRoot.innerHTML = `
    <div class="parchment-modal party-modal">
      <div class="modal-head">
        <h2>🤝 Free P2P Co-op Party <span style="font-size:12px; font-weight:800; color:#6b4e27;">(Up to 6 Players • \$0 Server)</span></h2>
        <div style="display:flex; align-items:center; gap:8px;">
          ${statusPill}
          <button id="party-close" class="ghost-btn">✕ Close</button>
        </div>
      </div>

      ${
        !isInParty
          ? `
            <div class="party-setup-grid">
              <div class="party-box">
                <div class="party-box-title">👑 Host a New Party</div>
                <p class="party-box-desc">
                  Creates a free Peer-to-Peer room directly in your browser and generates a shareable <b>Invite Link</b> for your friends!
                </p>
                <button id="party-host-btn" class="gold-btn" style="width:100%;">🤝 Create Party & Invite Link</button>
              </div>

              <div class="party-box">
                <div class="party-box-title">🔗 Join a Friend’s Party</div>
                <p class="party-box-desc">
                  Paste your friend’s <b>Invite Link</b> or <b>Room Code</b> (e.g. <code>HELIOS-4829</code>) to join their world immediately!
                </p>
                <div style="display:flex; gap:6px;">
                  <input id="party-join-input" class="maple-input" style="flex:1; padding:7px 10px; font-size:13px;" placeholder="Room code or invite link…" />
                  <button id="party-join-btn" class="azure-btn" style="padding:7px 14px; font-size:13px;">Join</button>
                </div>
              </div>
            </div>
          `
          : `
            <div class="party-link-bar">
              <div style="flex:1; min-width:220px;">
                <div style="font-size:11px; font-weight:900; color:#5e421c; text-transform:uppercase;">
                  Shareable Free Co-op Invite Link • Room <b>${state.roomCode}</b>
                </div>
                <input id="party-invite-url" class="party-url-field" readonly value="${state.inviteUrl}" />
              </div>
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                <button id="party-copy-link" class="gold-btn" style="padding:7px 13px; font-size:12.5px;">📋 Copy Link</button>
                <button id="party-leave-btn" class="ghost-btn" style="padding:7px 11px; font-size:12.5px; color:#9e2a2b;">Leave Party</button>
              </div>
            </div>

            <div class="party-rules-row">
              <label class="party-rule-toggle ${state.settings.shareExp ? 'on' : ''}">
                <input type="checkbox" id="party-share-exp" ${state.settings.shareExp ? 'checked' : ''} ${isHost ? '' : 'disabled'} />
                <span>✨ <b>Shared Party EXP</b> (+15% Bonus per same-map ally!)</span>
              </label>
              <label class="party-rule-toggle ${state.settings.shareMoney ? 'on' : ''}">
                <input type="checkbox" id="party-share-money" ${state.settings.shareMoney ? 'checked' : ''} ${isHost ? '' : 'disabled'} />
                <span>💰 <b>Shared Party Money</b> (Auto-split Copper/Silver/Gold!)</span>
              </label>
            </div>
          `
      }

      ${state.errorText ? `<div class="party-err-banner">⚠️ ${state.errorText}</div>` : ''}
      ${
        isInParty && isLocalhost
          ? `<div class="party-err-banner" style="background:#fff7d6; border-color:#d98a1c; color:#5e3700;">💡 You are hosting on <b>localhost</b> (works in 2 tabs on this PC). To play with friends or mobile, open your live GitHub link (<code>https://danielleizergit.github.io/MythStory/</code>) and create the party there!</div>`
          : ''
      }

      <div class="party-body-grid">
        <div>
          <div class="party-subhead">🛡 Party Members (${state.members.length} / 6)</div>
          <div class="party-members-list">${membersHtml}</div>
        </div>

        <div class="party-chat-col">
          <div class="party-subhead">💬 Party Chat</div>
          <div id="party-chat-log" class="party-chat-log">${chatHtml}</div>
          <div style="display:flex; gap:6px; margin-top:6px;">
            <input id="party-chat-input" class="maple-input" style="flex:1; padding:6px 10px; font-size:12.5px;" maxlength="140" placeholder="Type a message to party…" />
            <button id="party-chat-send" class="gold-btn" style="padding:6px 12px; font-size:12px;">Send</button>
          </div>
        </div>
      </div>

      <div class="party-free-tip">
        💡 <b>100% Free Forever:</b> Uses direct browser-to-browser <b>WebRTC (P2P)</b> — no paid game server! Test right now by opening your copied Invite Link in a 2nd browser tab, or host the static <code>dist/</code> folder free on GitHub Pages / Netlify / Vercel to play with friends anywhere!
      </div>
    </div>
  `;

  modalRoot.classList.remove('hidden');

  // Auto-scroll chat to bottom
  const chatLog = modalRoot.querySelector('#party-chat-log');
  if (chatLog) chatLog.scrollTop = chatLog.scrollHeight;

  modalRoot.querySelector('#party-close')?.addEventListener('click', actions.onClose);
  modalRoot.querySelector('#party-host-btn')?.addEventListener('click', actions.onHostParty);
  modalRoot.querySelector('#party-leave-btn')?.addEventListener('click', actions.onLeaveParty);

  const joinInput = modalRoot.querySelector('#party-join-input') as HTMLInputElement | null;
  const doJoin = () => {
    if (!joinInput) return;
    const code = extractRoomCodeFromInput(joinInput.value);
    if (code) actions.onJoinParty(code);
  };
  modalRoot.querySelector('#party-join-btn')?.addEventListener('click', doJoin);
  joinInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doJoin();
  });

  const copyBtn = modalRoot.querySelector('#party-copy-link') as HTMLButtonElement | null;
  copyBtn?.addEventListener('click', () => {
    const urlText = state.inviteUrl;
    const markCopied = () => {
      if (copyBtn) {
        copyBtn.textContent = '✓ Link Copied!';
        window.setTimeout(() => {
          if (copyBtn.isConnected) copyBtn.textContent = '📋 Copy Link';
        }, 2200);
      }
      actions.onCopiedLink?.();
    };

    const fallbackCopy = () => {
      const inp = modalRoot.querySelector('#party-invite-url') as HTMLInputElement | null;
      if (inp) {
        inp.focus();
        inp.select();
        inp.setSelectionRange(0, urlText.length);
      }
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      markCopied();
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(urlText).then(markCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  });

  modalRoot.querySelector('#party-share-exp')?.addEventListener('change', (e) => {
    actions.onUpdateSettings({ shareExp: (e.target as HTMLInputElement).checked });
  });
  modalRoot.querySelector('#party-share-money')?.addEventListener('change', (e) => {
    actions.onUpdateSettings({ shareMoney: (e.target as HTMLInputElement).checked });
  });

  modalRoot.querySelectorAll<HTMLElement>('[data-warp-map]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.onWarpToMap(
        btn.dataset.warpMap!,
        Number(btn.dataset.warpX),
        Number(btn.dataset.warpY)
      );
      actions.onClose();
    });
  });

  const chatInput = modalRoot.querySelector('#party-chat-input') as HTMLInputElement | null;
  const doSendChat = () => {
    if (!chatInput || !chatInput.value.trim()) return;
    actions.onSendChat(chatInput.value);
    chatInput.value = '';
  };
  modalRoot.querySelector('#party-chat-send')?.addEventListener('click', doSendChat);
  chatInput?.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') doSendChat();
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
