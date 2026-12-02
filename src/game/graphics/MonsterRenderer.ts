import { MonsterEntity } from '../types';

const OUTLINE = '#1b1412';

/**
 * Renders crisp dark-outlined MapleStory-style mythic monsters with bouncy
 * charm matching Reference Image 1 (snails, bouncy mushrooms, slimes, mythic creatures).
 */
export function drawMonster(ctx: CanvasRenderingContext2D, m: MonsterEntity): void {
  if (m.state === 'dead') return;

  const sp = m.species;
  const t = m.animTime;
  const bounce =
    sp.floating
      ? Math.sin(t * 4.2) * 7
      : m.state === 'walk'
      ? -Math.abs(Math.sin(t * 7.5)) * (m.kind === 'aegean_shellback' ? 1.8 : 7)
      : Math.sin(t * 3.0) * 1.2;

  ctx.save();
  ctx.translate(m.x, m.y);

  // Subtle mythic aura glow for night/weather spirit creatures
  if (sp.glowColor) {
    const auraY = -sp.height * 0.5 + (sp.floating ? bounce : 0);
    const ag = ctx.createRadialGradient(0, auraY, 4, 0, auraY, sp.width * 0.85);
    ag.addColorStop(0, sp.glowColor);
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, auraY, sp.width * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft ground shadow
  ctx.fillStyle = 'rgba(18, 22, 28, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, -1, sp.width * 0.44, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, bounce);
  ctx.scale(m.facing, 1);

  if (m.hurtFlash > 0) {
    ctx.translate(Math.sin(m.hurtFlash * 60) * 3, 0);
  }

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.1;

  switch (m.kind) {
    case 'aegean_shellback':
      drawShellback(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'acorn_sprite':
      drawAcornSprite(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'olive_slime':
      drawOliveSlime(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'dryad_sapling':
      drawDryadSapling(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'sylvan_wisp':
      drawSylvanWisp(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'fawn_satyr':
      drawFawnSatyr(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'clay_automaton':
      drawClayAutomaton(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'harpy_fledgling':
      drawHarpyFledgling(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'mini_minotaur':
      drawMiniMinotaur(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'lunar_moth':
      drawLunarMoth(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'naiad_slime':
      drawNaiadSlime(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'sun_sprite':
      drawSunSprite(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'stygian_shade':
      drawStygianShade(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'storm_eagle':
      drawStormEagle(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'cerberus_pup':
      drawCerberusPup(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'tide_serpent':
      drawTideSerpent(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'tide_crab':
      drawTideCrab(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'coral_puffer':
      drawCoralPuffer(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'siren_seahorse':
      drawSirenSeahorse(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'abyssal_jelly':
      drawAbyssalJelly(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'deep_angler':
      drawDeepAngler(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'leviathan_spawn':
      drawLeviathanSpawn(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
    case 'leviathan_whale':
      drawLeviathanWhale(ctx, sp.primaryColor, sp.secondaryColor, t);
      break;
  }

  // White hit flash overlay
  if (m.hurtFlash > 0.08) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 240, 200, 0.55)';
    const flashW = m.kind === 'leviathan_whale' ? 240 : 90;
    const flashH = m.kind === 'leviathan_whale' ? 150 : 95;
    ctx.fillRect(-flashW / 2, -flashH + 10, flashW, flashH);
  }

  ctx.restore();

  // HP Bar (shows when damaged or boss — extra dramatic for the Great Leviathan Whale!)
  if (m.hp < m.maxHp || sp.boss) {
    const barW = m.kind === 'leviathan_whale' ? 168 : sp.boss ? 68 : 44;
    const barH = m.kind === 'leviathan_whale' ? 10 : 6;
    const barY = -sp.height - 16 + (sp.floating ? bounce : 0);
    const ratio = Math.max(0, m.hp / m.maxHp);

    ctx.fillStyle = 'rgba(15, 18, 26, 0.85)';
    ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle = sp.boss ? '#ff4757' : '#ff6b4a';
    ctx.fillRect(-barW / 2, barY, barW * ratio, barH);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-barW / 2, barY, barW * ratio, 2);
  }

  // Monster Nameplate (with optional Night/Weather cycle emblem!)
  ctx.font = '700 10.5px "Nunito", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const prefix = sp.cycleTag ? `${sp.cycleTag.split(' ')[0]} ` : '';
  const label = `${prefix}Lv.${sp.level} ${sp.name}`;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = sp.cycleTag ? 'rgba(26, 20, 48, 0.84)' : 'rgba(16, 20, 30, 0.72)';
  ctx.fillRect(-tw / 2 - 5, 5, tw + 10, 15);
  ctx.fillStyle = sp.boss ? '#ffd166' : sp.cycleTag ? '#b8f3ff' : '#ffeec9';
  ctx.fillText(label, 0, 12.5);

  ctx.restore();
}

function drawShellback(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  // Soft snail body
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.ellipse(3, -7, 17, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eye stalks
  ctx.beginPath();
  ctx.moveTo(14, -12);
  ctx.lineTo(17, -20);
  ctx.moveTo(10, -12);
  ctx.lineTo(11, -19);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(17, -20, 3, 0, Math.PI * 2);
  ctx.arc(11, -19, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(18, -20, 1.3, 0, Math.PI * 2);
  ctx.arc(12, -19, 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Ornate ancient terracotta spiral shell
  const wobble = Math.sin(t * 5) * 0.05;
  ctx.save();
  ctx.translate(-3, -15);
  ctx.rotate(wobble);
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden spiral motif
  ctx.strokeStyle = '#ffdf85';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 1.7);
  ctx.arc(0, 0, 4, Math.PI * 1.7, Math.PI * 3.2);
  ctx.stroke();
  ctx.restore();
}

function drawAcornSprite(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const squash = 1 + Math.sin(t * 7.5) * 0.06;
  ctx.scale(1 / squash, squash);

  // Plump cream body (classic MapleStory Orange Mushroom silhouette!)
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.ellipse(0, -13, 14, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden-orange acorn/mushroom cap
  const capG = ctx.createLinearGradient(0, -40, 0, -16);
  capG.addColorStop(0, '#ffba42');
  capG.addColorStop(1, primary);
  ctx.fillStyle = capG;
  ctx.beginPath();
  ctx.moveTo(-20, -18);
  ctx.bezierCurveTo(-22, -38, 22, -38, 20, -18);
  ctx.quadraticCurveTo(0, -13, -20, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Acorn stem
  ctx.fillStyle = '#6e4323';
  ctx.beginPath();
  ctx.roundRect(-2.5, -40, 5, 7, 2);
  ctx.fill();
  ctx.stroke();

  // Cap spots
  ctx.fillStyle = 'rgba(255, 245, 200, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-8, -26, 3.8, 2.5, -0.3, 0, Math.PI * 2);
  ctx.ellipse(8, -25, 4.2, 2.6, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Cute MapleStory eyes
  ctx.fillStyle = '#1b1412';
  ctx.beginPath();
  ctx.ellipse(1, -11, 2.1, 3.2, 0, 0, Math.PI * 2);
  ctx.ellipse(8.5, -11, 2.1, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(0.5, -12.3, 0.9, 0, Math.PI * 2);
  ctx.arc(8, -12.3, 0.9, 0, Math.PI * 2);
  ctx.fill();
}

function drawOliveSlime(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const sq = 1 + Math.sin(t * 6.5) * 0.1;
  ctx.scale(sq, 1 / sq);

  const g = ctx.createRadialGradient(-4, -22, 3, 0, -14, 24);
  g.addColorStop(0, secondary);
  g.addColorStop(0.7, primary);
  g.addColorStop(1, '#2d7a36');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-20, -2);
  ctx.bezierCurveTo(-22, -26, -10, -34, 0, -33);
  ctx.bezierCurveTo(13, -34, 22, -24, 20, -2);
  ctx.quadraticCurveTo(0, 2, -20, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Olive leaf sprout on top!
  ctx.fillStyle = '#a4eb52';
  ctx.beginPath();
  ctx.ellipse(3, -37, 6.5, 3, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Specular jelly highlight
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.ellipse(-8, -22, 4.5, 2.5, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Happy eyes
  ctx.fillStyle = '#1b1412';
  ctx.beginPath();
  ctx.arc(2, -14, 2.4, 0, Math.PI * 2);
  ctx.arc(11, -14, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b1412';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(6.5, -10, 3, 0.1, Math.PI - 0.1);
  ctx.stroke();
}

function drawDryadSapling(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  // Stump body
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(-17, -2);
  ctx.lineTo(-14, -36);
  ctx.lineTo(14, -36);
  ctx.lineTo(18, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mossy crown
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.arc(-8, -38, 10, 0, Math.PI * 2);
  ctx.arc(6, -40, 11, 0, Math.PI * 2);
  ctx.arc(14, -34, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing amber eyes
  ctx.fillStyle = '#ffe052';
  ctx.beginPath();
  ctx.ellipse(1, -21, 3.2, 4.2, 0, 0, Math.PI * 2);
  ctx.ellipse(10, -21, 3.2, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Little branch arm waving
  const wave = Math.sin(t * 5) * 0.25;
  ctx.save();
  ctx.translate(14, -22);
  ctx.rotate(wave);
  ctx.fillStyle = primary;
  ctx.fillRect(0, -3, 11, 5);
  ctx.strokeRect(0, -3, 11, 5);
  ctx.restore();
}

function drawSylvanWisp(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  ctx.save();
  ctx.translate(0, -24);

  // Soft outer glow
  const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 24);
  g.addColorStop(0, secondary);
  g.addColorStop(0.55, primary);
  g.addColorStop(1, 'rgba(72, 214, 193, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();

  // Core mythic spirit teardrop
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.bezierCurveTo(15, -8, 15, 13, 0, 14);
  ctx.bezierCurveTo(-15, 13, -15, -8, 0, -19);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-2, 0, 2.8, 0, Math.PI * 2);
  ctx.arc(6.5, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Orbiting rune sparkles
  for (let i = 0; i < 2; i++) {
    const a = t * 3.8 + i * Math.PI;
    ctx.fillStyle = '#fff5b0';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 19, Math.sin(a) * 9, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFawnSatyr(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const step = Math.sin(t * 8) * 4;
  // Legs
  ctx.fillStyle = '#693c23';
  ctx.fillRect(-8, -14 + step * 0.4, 5.5, 14);
  ctx.strokeRect(-8, -14 + step * 0.4, 5.5, 14);
  ctx.fillRect(3, -14 - step * 0.4, 5.5, 14);
  ctx.strokeRect(3, -14 - step * 0.4, 5.5, 14);

  // Leaf tunic torso
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.roundRect(-11, -31, 22, 19, 6);
  ctx.fill();
  ctx.stroke();

  // Chibi head
  ctx.fillStyle = '#f3caa4';
  ctx.beginPath();
  ctx.arc(0, -40, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Curved horns
  ctx.fillStyle = '#d9b571';
  ctx.beginPath();
  ctx.moveTo(-7, -49);
  ctx.quadraticCurveTo(-15, -60, -7, -61);
  ctx.lineTo(-2, -51);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(6, -49);
  ctx.quadraticCurveTo(14, -60, 6, -61);
  ctx.lineTo(1, -51);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mischievous eyes
  ctx.fillStyle = '#1b1412';
  ctx.beginPath();
  ctx.arc(0, -40, 2.3, 0, Math.PI * 2);
  ctx.arc(8, -40, 2.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawClayAutomaton(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const stomp = Math.sin(t * 5) * 2;
  // Chunky terracotta legs
  ctx.fillStyle = '#994e2c';
  ctx.fillRect(-16, -16 + stomp, 12, 16);
  ctx.strokeRect(-16, -16 + stomp, 12, 16);
  ctx.fillRect(4, -16 - stomp, 12, 16);
  ctx.strokeRect(4, -16 - stomp, 12, 16);

  // Carved body block
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.roundRect(-22, -48, 44, 34, 8);
  ctx.fill();
  ctx.stroke();

  // Moss patches on shoulder
  ctx.fillStyle = '#62a849';
  ctx.beginPath();
  ctx.ellipse(-12, -48, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing cyan rune core
  ctx.fillStyle = secondary;
  ctx.shadowColor = secondary;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(2, -40);
  ctx.lineTo(10, -32);
  ctx.lineTo(2, -24);
  ctx.lineTo(-6, -32);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();

  // Visor eyes
  ctx.fillStyle = secondary;
  ctx.fillRect(-2, -55, 16, 8);
  ctx.strokeRect(-2, -55, 16, 8);
}

function drawHarpyFledgling(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const flap = Math.sin(t * 14) * 0.55;
  ctx.save();
  ctx.translate(0, -24);

  // Back wing
  ctx.save();
  ctx.translate(-8, -4);
  ctx.rotate(-0.4 + flap);
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.ellipse(-12, 0, 15, 7, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Plump golden bird-spirit body
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front wing
  ctx.save();
  ctx.translate(-2, 0);
  ctx.rotate(0.2 - flap);
  ctx.fillStyle = '#fff5db';
  ctx.beginPath();
  ctx.ellipse(-10, 2, 13, 6.5, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Beak & fierce eyes
  ctx.fillStyle = '#ff9f1c';
  ctx.beginPath();
  ctx.moveTo(11, -3);
  ctx.lineTo(19, 0);
  ctx.lineTo(11, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1b1412';
  ctx.beginPath();
  ctx.arc(7, -5, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(6.4, -5.8, 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMiniMinotaur(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const step = Math.sin(t * 7) * 3;
  // Sturdy hooves
  ctx.fillStyle = '#3b241c';
  ctx.fillRect(-16, -16 + step, 11, 16);
  ctx.strokeRect(-16, -16 + step, 11, 16);
  ctx.fillRect(5, -16 - step, 11, 16);
  ctx.strokeRect(5, -16 - step, 11, 16);

  // Armored bull torso
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.roundRect(-22, -48, 44, 34, 10);
  ctx.fill();
  ctx.stroke();

  // Bronze belt & chest strap
  ctx.fillStyle = secondary;
  ctx.fillRect(-22, -23, 44, 6);
  ctx.strokeRect(-22, -23, 44, 6);

  // Chibi Minotaur head
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(2, -55, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Huge curved ivory horns
  ctx.fillStyle = '#f5ecd7';
  ctx.beginPath();
  ctx.moveTo(-10, -64);
  ctx.quadraticCurveTo(-26, -72, -20, -82);
  ctx.quadraticCurveTo(-15, -72, -3, -68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(12, -64);
  ctx.quadraticCurveTo(28, -72, 22, -82);
  ctx.quadraticCurveTo(17, -72, 6, -68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Nose ring
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(10, -48, 4, 0, Math.PI * 2);
  ctx.stroke();

  // Glowing red eyes
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath();
  ctx.arc(2, -57, 2.7, 0, Math.PI * 2);
  ctx.arc(11, -57, 2.7, 0, Math.PI * 2);
  ctx.fill();

  // Labrys double-axe
  ctx.save();
  ctx.translate(22, -36);
  ctx.rotate(Math.sin(t * 5) * 0.15);
  ctx.fillStyle = '#6b4226';
  ctx.fillRect(-2, -24, 4, 42);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(-2, -24, 4, 42);
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(2, -22);
  ctx.quadraticCurveTo(16, -26, 15, -12);
  ctx.quadraticCurveTo(16, -2, 2, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// === Cycle-Exclusive Mythic Monsters ===

function drawLunarMoth(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const flap = Math.sin(t * 13) * 0.48;
  ctx.save();
  ctx.translate(0, -24);

  // Back crescent wing
  ctx.save();
  ctx.translate(-5, -2);
  ctx.rotate(-0.4 + flap);
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(-13, -3, 16, 9, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe97d';
  ctx.beginPath();
  ctx.arc(-15, -3, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Fluffy pale-lavender moth body
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.ellipse(2, 0, 10, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Feathered antennae
  ctx.strokeStyle = '#ffe97d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, -10);
  ctx.quadraticCurveTo(10, -20, 15, -18);
  ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(4, -20, 9, -20);
  ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.1;

  // Front crescent wing
  ctx.save();
  ctx.translate(-2, 2);
  ctx.rotate(0.2 - flap);
  ctx.fillStyle = '#cbbcff';
  ctx.beginPath();
  ctx.ellipse(-11, 2, 15, 8.5, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Glowing starlight eyes
  ctx.fillStyle = '#ffe97d';
  ctx.beginPath();
  ctx.arc(5, -2, 2.5, 0, Math.PI * 2);
  ctx.arc(10, -2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawNaiadSlime(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const sq = 1 + Math.sin(t * 7) * 0.1;
  ctx.scale(sq, 1 / sq);

  const g = ctx.createRadialGradient(-4, -22, 3, 0, -14, 24);
  g.addColorStop(0, secondary);
  g.addColorStop(0.65, primary);
  g.addColorStop(1, '#1a5ca8');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-21, -2);
  ctx.bezierCurveTo(-22, -28, -10, -35, 0, -34);
  ctx.bezierCurveTo(13, -35, 22, -25, 21, -2);
  ctx.quadraticCurveTo(0, 2, -21, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden water-lily crown on top!
  ctx.fillStyle = '#55c768';
  ctx.beginPath();
  ctx.ellipse(0, -34, 11, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, -38, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sparkling eyes
  ctx.fillStyle = '#0f1f3d';
  ctx.beginPath();
  ctx.arc(2, -14, 2.6, 0, Math.PI * 2);
  ctx.arc(11, -14, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(1.2, -15, 1, 0, Math.PI * 2);
  ctx.arc(10.2, -15, 1, 0, Math.PI * 2);
  ctx.fill();
}

function drawSunSprite(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const step = Math.sin(t * 9) * 3;
  // Hooves
  ctx.fillStyle = '#b87616';
  ctx.fillRect(-7, -13 + step * 0.4, 5, 13);
  ctx.strokeRect(-7, -13 + step * 0.4, 5, 13);
  ctx.fillRect(3, -13 - step * 0.4, 5, 13);
  ctx.strokeRect(3, -13 - step * 0.4, 5, 13);

  // Radiant sun-fawn body
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.roundRect(-12, -30, 24, 19, 8);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.arc(2, -38, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing solar antlers
  ctx.strokeStyle = '#ffdf4d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-4, -49);
  ctx.lineTo(-10, -61);
  ctx.moveTo(-7, -56);
  ctx.lineTo(-14, -55);
  ctx.moveTo(8, -49);
  ctx.lineTo(14, -61);
  ctx.moveTo(11, -56);
  ctx.lineTo(18, -55);
  ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.1;

  // Cheerful bright eyes
  ctx.fillStyle = '#5c2c00';
  ctx.beginPath();
  ctx.arc(2, -38, 2.3, 0, Math.PI * 2);
  ctx.arc(9.5, -38, 2.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawStygianShade(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const sway = Math.sin(t * 4.5) * 3;
  ctx.save();
  ctx.translate(0, -10);

  // Hooded underworld cloak silhouette
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.bezierCurveTo(18, -40, 20, -14, 16 + sway, 4);
  ctx.lineTo(6, -2);
  ctx.lineTo(0, 6);
  ctx.lineTo(-8, -2);
  ctx.lineTo(-16 + sway, 4);
  ctx.bezierCurveTo(-20, -14, -18, -40, 0, -44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark hood face cavity
  ctx.fillStyle = '#141224';
  ctx.beginPath();
  ctx.ellipse(3, -29, 9.5, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glowing turquoise Stygian eyes
  ctx.fillStyle = secondary;
  ctx.shadowColor = secondary;
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.arc(0, -29, 2.6, 0, Math.PI * 2);
  ctx.arc(7.5, -29, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Floating spirit lantern held in front
  const bob = Math.sin(t * 6) * 2.5;
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.arc(19, -15 + bob, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStormEagle(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const flap = Math.sin(t * 15) * 0.58;
  ctx.save();
  ctx.translate(0, -26);

  // Back lightning wing
  ctx.save();
  ctx.translate(-8, -4);
  ctx.rotate(-0.45 + flap);
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(-15, 0, 19, 8.5, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Storm-blue eagle body
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden lightning crest & beak
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(2, -13);
  ctx.lineTo(12, -24);
  ctx.lineTo(10, -14);
  ctx.lineTo(19, -19);
  ctx.lineTo(13, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(13, -3);
  ctx.lineTo(23, 1);
  ctx.lineTo(13, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front crackling wing
  ctx.save();
  ctx.translate(-2, 2);
  ctx.rotate(0.2 - flap);
  ctx.fillStyle = '#5d96ff';
  ctx.beginPath();
  ctx.ellipse(-12, 2, 16, 7.5, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Electric golden eye
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.arc(8, -5, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCerberusPup(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const step = Math.sin(t * 9) * 3.5;
  // Paws
  ctx.fillStyle = '#261b29';
  ctx.fillRect(-15, -13 + step * 0.4, 8, 13);
  ctx.strokeRect(-15, -13 + step * 0.4, 8, 13);
  ctx.fillRect(6, -13 - step * 0.4, 8, 13);
  ctx.strokeRect(6, -13 - step * 0.4, 8, 13);

  // Muscular chibi hound torso
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(-2, -22, 19, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fiery ember mane collar
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.arc(10, -29, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hound head + pointed ears
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(13, -34, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(5, -43);
  ctx.lineTo(2, -55);
  ctx.lineTo(12, -45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing ember eyes
  ctx.fillStyle = '#ffbe0b';
  ctx.beginPath();
  ctx.arc(14, -36, 2.5, 0, Math.PI * 2);
  ctx.arc(21, -36, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Fiery tail wag
  const wag = Math.sin(t * 11) * 5;
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(-20, -24);
  ctx.quadraticCurveTo(-30, -34 + wag, -24, -40 + wag);
  ctx.quadraticCurveTo(-18, -32, -16, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawTideSerpent(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const wave = Math.sin(t * 7) * 4;
  // Coiled tail fin
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(-18, -12 + wave * 0.5);
  ctx.lineTo(-30, -24 + wave);
  ctx.lineTo(-27, -6 + wave);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sinuous turquoise serpent body
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(-8, -12, 14, 9, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(6, -18, 13, 10, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Luminous dorsal crest
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(-4, -27);
  ctx.lineTo(4, -39);
  ctx.lineTo(12, -28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute fierce serpent head
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(15, -24, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing sea-foam eye
  ctx.fillStyle = '#fff9c4';
  ctx.beginPath();
  ctx.arc(19, -26, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b1412';
  ctx.beginPath();
  ctx.arc(20, -26, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawAbyssalJelly(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const pulse = Math.sin(t * 5.2) * 2.5;
  // Waving translucent tentacles
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 3.2;
  for (let i = -2; i <= 2; i++) {
    const sway = Math.sin(t * 6 + i * 1.1) * 5;
    ctx.beginPath();
    ctx.moveTo(i * 6, -18);
    ctx.quadraticCurveTo(i * 6 + sway, -9, i * 5 - sway * 0.5, -1);
    ctx.stroke();
  }
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.1;

  // Translucent luminous bell dome
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(0, -26, 17 + pulse * 0.4, Math.PI, 0);
  ctx.quadraticCurveTo(18, -16, 0, -17);
  ctx.quadraticCurveTo(-18, -16, -(17 + pulse * 0.4), -26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner glowing dome highlight
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.ellipse(-4, -33, 6, 3.5, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Cute MapleStory jelly eyes
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-4, -24, 2.8, 0, Math.PI * 2);
  ctx.arc(6, -24, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b1412';
  ctx.beginPath();
  ctx.arc(-3.5, -24, 1.3, 0, Math.PI * 2);
  ctx.arc(6.5, -24, 1.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawLeviathanSpawn(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const heave = Math.sin(t * 4.5) * 3;
  // Sweeping deep-sea dragon tail
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(-22, -22);
  ctx.quadraticCurveTo(-42, -32 + heave, -36, -48 + heave);
  ctx.lineTo(-22, -36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Armored abyssal torso
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(-2, -28 + heave * 0.4, 26, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing sea-rune belly plates
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.ellipse(4, -23 + heave * 0.4, 14, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spiked crown dorsal fins
  ctx.fillStyle = secondary;
  for (let i = 0; i < 3; i++) {
    const fx = -16 + i * 11;
    ctx.beginPath();
    ctx.moveTo(fx, -44 + heave * 0.4);
    ctx.lineTo(fx + 5, -60 + heave * 0.4);
    ctx.lineTo(fx + 10, -45 + heave * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Fierce horned Leviathan head
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(18, -42 + heave * 0.5, 16, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Twin curved coral horns
  ctx.fillStyle = '#e8d7a0';
  ctx.beginPath();
  ctx.moveTo(10, -53 + heave * 0.5);
  ctx.lineTo(2, -68 + heave * 0.5);
  ctx.lineTo(18, -54 + heave * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing cyan eyes
  ctx.fillStyle = '#a8ffff';
  ctx.beginPath();
  ctx.arc(21, -44 + heave * 0.5, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0c1b29';
  ctx.beginPath();
  ctx.arc(22, -44 + heave * 0.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawTideCrab(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const snip = Math.sin(t * 9) * 3;
  // Little scuttle legs
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  for (let i = -1; i <= 1; i++) {
    const lx = i * 9;
    ctx.beginPath();
    ctx.moveTo(lx, -7);
    ctx.lineTo(lx - 5, 0);
    ctx.moveTo(lx, -7);
    ctx.lineTo(lx + 5, 0);
    ctx.stroke();
  }
  // Spiral aqua sea-shell on back
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.ellipse(-5, -18, 13, 11, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Round crimson crab body
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(5, -13, 13, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Snappy raised claw
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(17, -18 + snip * 0.4, 6.5, 0.3, Math.PI * 1.8);
  ctx.lineTo(17, -18 + snip * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cute stalked eyes
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(6, -24, 3.2, 0, Math.PI * 2);
  ctx.arc(13, -24, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1b1412';
  ctx.beginPath();
  ctx.arc(7, -24, 1.4, 0, Math.PI * 2);
  ctx.arc(14, -24, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawCoralPuffer(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const puff = 1 + Math.sin(t * 5.5) * 0.07;
  ctx.save();
  ctx.translate(0, -24);
  ctx.scale(puff, puff);

  // Cute tail fin
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(-24, -8);
  ctx.lineTo(-24, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Spikes around body
  ctx.fillStyle = secondary;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
    const sx = Math.cos(a) * 16;
    const sy = Math.sin(a) * 14;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 20);
    ctx.lineTo(Math.cos(a + 0.25) * 15, Math.sin(a + 0.25) * 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Round turquoise body + cream belly
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f7f5e1';
  ctx.beginPath();
  ctx.ellipse(2, 7, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Big glossy MapleStory fish eyes
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(5, -4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1b1412';
  ctx.beginPath();
  ctx.arc(6.5, -4, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSirenSeahorse(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const flutter = Math.sin(t * 10) * 3;
  // Golden dorsal fin flutter
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(-8, -32);
  ctx.quadraticCurveTo(-20, -28 + flutter, -16, -18 + flutter);
  ctx.lineTo(-6, -20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Curled seahorse tail
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(-4, -10, 9, 0.2, Math.PI * 1.65);
  ctx.lineTo(-2, -16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // S-curved torso & chest
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(2, -24, 10, 14, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crowned head & snout
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.arc(5, -40, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(11, -41, 10, 5);
  ctx.strokeRect(11, -41, 10, 5);

  // Golden crest
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(-2, -47);
  ctx.lineTo(4, -57);
  ctx.lineTo(10, -48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Expressive eye
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(8, -41, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b1412';
  ctx.beginPath();
  ctx.arc(9, -41, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawDeepAngler(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const sway = Math.sin(t * 6) * 4;
  ctx.save();
  ctx.translate(0, -24);

  // Tail fin
  ctx.fillStyle = '#1a2c4f';
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(-30, -11);
  ctx.lineTo(-27, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Round dark deep-sea angler body
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sharp grinning lower jaw teeth
  ctx.fillStyle = '#f5f0dc';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(8 + i * 4.5, 9);
    ctx.lineTo(10 + i * 4.5, 3);
    ctx.lineTo(12 + i * 4.5, 9);
    ctx.closePath();
    ctx.fill();
  }

  // Glowing cyan angler lantern lure arching forward!
  ctx.strokeStyle = '#7ea6cc';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(4, -15);
  ctx.quadraticCurveTo(22, -32 + sway * 0.4, 29, -12 + sway);
  ctx.stroke();

  const glow = ctx.createRadialGradient(29, -12 + sway, 2, 29, -12 + sway, 18);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.45, secondary);
  glow.addColorStop(1, 'rgba(102, 247, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(29, -12 + sway, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.fillStyle = '#e8ffff';
  ctx.beginPath();
  ctx.arc(29, -12 + sway, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fierce golden eye
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(10, -5, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b1412';
  ctx.beginPath();
  ctx.arc(11.5, -5, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * COLOSSAL GREAT LEVIATHAN WHALE FINAL BOSS (Stage 12 Underground Underwater Cavern!)
 * Classic MapleStory Pianus/Leviathan-scale dark-outlined mythic sea titan!
 */
function drawLeviathanWhale(ctx: CanvasRenderingContext2D, primary: string, secondary: string, t: number): void {
  const swim = Math.sin(t * 2.6) * 6;
  const tailWag = Math.sin(t * 3.8) * 14;
  const finWave = Math.sin(t * 3.2) * 0.2;

  ctx.save();
  ctx.translate(0, -56 + swim);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.0;

  // Massive sweeping whale tail stock & twin flukes (back-left)
  ctx.fillStyle = '#103554';
  ctx.beginPath();
  ctx.moveTo(-64, 4);
  ctx.quadraticCurveTo(-96, 8 + tailWag * 0.4, -112, -2 + tailWag);
  ctx.lineTo(-132, -28 + tailWag);
  ctx.quadraticCurveTo(-104, -14 + tailWag, -96, 2 + tailWag * 0.6);
  ctx.lineTo(-128, 24 + tailWag);
  ctx.quadraticCurveTo(-98, 18 + tailWag * 0.6, -64, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Colossal armored mythic whale body
  const bodyGrad = ctx.createLinearGradient(0, -48, 0, 44);
  bodyGrad.addColorStop(0, '#1e5b88');
  bodyGrad.addColorStop(0.55, primary);
  bodyGrad.addColorStop(1, '#0e2d47');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-78, 8);
  ctx.bezierCurveTo(-72, -46, 18, -56, 78, -32);
  ctx.bezierCurveTo(104, -22, 108, 12, 86, 30);
  ctx.bezierCurveTo(44, 48, -42, 42, -78, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iconic ribbed pale whale belly plates
  ctx.fillStyle = '#d4eef7';
  ctx.beginPath();
  ctx.moveTo(-48, 22);
  ctx.quadraticCurveTo(22, 48, 86, 26);
  ctx.quadraticCurveTo(96, 16, 84, 12);
  ctx.quadraticCurveTo(24, 24, -48, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Grooved whale belly lines
  ctx.strokeStyle = 'rgba(30, 75, 105, 0.55)';
  ctx.lineWidth = 1.8;
  for (let gx = -20; gx <= 68; gx += 16) {
    ctx.beginPath();
    ctx.moveTo(gx, 18);
    ctx.quadraticCurveTo(gx + 6, 30, gx + 2, 36);
    ctx.stroke();
  }
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.6;

  // Crowned coral-crystal dorsal crest along Leviathan's back
  ctx.fillStyle = secondary;
  for (let i = 0; i < 4; i++) {
    const cx = -40 + i * 26;
    const ch = 18 + (i === 1 || i === 2 ? 10 : 0);
    ctx.beginPath();
    ctx.moveTo(cx, -36 - (i === 1 ? 6 : i === 2 ? 4 : 0));
    ctx.lineTo(cx + 8, -36 - ch);
    ctx.lineTo(cx + 18, -34 - (i === 1 ? 5 : 0));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Luminous turquoise ancient runes pulsing along Leviathan's flank!
  const runeGlow = 0.65 + Math.sin(t * 4.5) * 0.35;
  ctx.fillStyle = `rgba(120, 250, 255, ${runeGlow})`;
  for (let i = 0; i < 4; i++) {
    const rx = -34 + i * 24;
    const ry = -8 - (i % 2) * 8;
    ctx.beginPath();
    ctx.moveTo(rx, ry - 7);
    ctx.lineTo(rx + 6, ry);
    ctx.lineTo(rx, ry + 7);
    ctx.lineTo(rx - 6, ry);
    ctx.closePath();
    ctx.fill();
  }

  // Articulated giant pectoral flipper fin
  ctx.save();
  ctx.translate(18, 18);
  ctx.rotate(finWave);
  ctx.fillStyle = '#18507a';
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.quadraticCurveTo(-24, 34, 4, 46);
  ctx.quadraticCurveTo(22, 30, 14, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Giant fierce glowing whale eye + ancient brow ridge
  ctx.fillStyle = '#0a1e30';
  ctx.beginPath();
  ctx.ellipse(62, -10, 11, 8, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8efcff';
  ctx.beginPath();
  ctx.arc(64, -10, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#091b29';
  ctx.beginPath();
  ctx.arc(65.5, -10, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Animated mythic bubble & water-spout crown above blowhole!
  const spoutH = 18 + Math.sin(t * 7) * 6;
  ctx.strokeStyle = 'rgba(180, 252, 255, 0.85)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(52, -38);
  ctx.quadraticCurveTo(44, -38 - spoutH, 34, -36 - spoutH * 0.7);
  ctx.moveTo(52, -38);
  ctx.quadraticCurveTo(60, -38 - spoutH, 70, -36 - spoutH * 0.7);
  ctx.stroke();

  ctx.restore();
}
