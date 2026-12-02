import { JOBS, RACES } from '../constants';
import { ITEMS, resolveVisualEquipment } from '../items';
import { CharacterAppearance, EquipmentLoadout, ItemDef, JobId, PoseState } from '../types';

export interface ChibiDrawOptions {
  x: number; // feet center X
  y: number; // feet bottom Y
  facing: 1 | -1; // 1 = right, -1 = left
  pose: PoseState;
  animTime: number;
  attackProgress?: number; // 0..1 during attack
  job?: JobId;
  equipment?: EquipmentLoadout;
  /** Future Cosmetic Look System override layer */
  cosmetics?: EquipmentLoadout;
  scale?: number;
  hurtFlash?: number;
  showShadow?: boolean;
  nameplate?: string;
  titleBadge?: string;
  level?: number;
}

const OUTLINE = '#1b1412';

function shadeColor(hex: string, percent: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + Math.round(2.55 * percent)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + Math.round(2.55 * percent)));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + Math.round(2.55 * percent)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Renders an authentic MapleStory-proportioned chibi character (matching Reference Images 2 & 3)
 * with live visual rendering for EVERY equipment slot (Head, Cape, Overall OR Top + Bottom,
 * Gloves, Shoes, 1H/2H Weapons) + clean Cosmetic Look override support!
 */
export function drawChibiCharacter(
  ctx: CanvasRenderingContext2D,
  appearance: CharacterAppearance,
  opts: ChibiDrawOptions
): void {
  const scale = opts.scale ?? 1;
  const job = opts.job ?? 'beginner';
  const race = RACES.find((r) => r.id === appearance.race) ?? RACES[0];
  const t = opts.animTime;
  const pose = opts.pose;
  const atk = opts.attackProgress ?? 0;

  // Resolve final visible items (Cosmetic layer cleanly overrides stat gear when present!)
  const visualEq = resolveVisualEquipment(opts.equipment, opts.cosmetics);
  const headItem = visualEq.head ? ITEMS[visualEq.head] : undefined;
  const capeItem = visualEq.cape ? ITEMS[visualEq.cape] : undefined;
  const overallItem = visualEq.overall ? ITEMS[visualEq.overall] : undefined;
  const topItem = !overallItem && visualEq.top ? ITEMS[visualEq.top] : undefined;
  const bottomItem = !overallItem && visualEq.bottom ? ITEMS[visualEq.bottom] : undefined;
  const glovesItem = visualEq.gloves ? ITEMS[visualEq.gloves] : undefined;
  const shoesItem = visualEq.shoes ? ITEMS[visualEq.shoes] : undefined;
  const weaponItem = visualEq.weapon ? ITEMS[visualEq.weapon] : undefined;
  const isTwoHanded = weaponItem?.handedness === '2H';

  ctx.save();
  ctx.translate(opts.x, opts.y);

  // Soft ground shadow
  if (opts.showShadow !== false && pose !== 'climb') {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 22, 28, 0.30)';
    ctx.beginPath();
    const shadowW = pose === 'prone' ? 24 * scale : 17 * scale;
    const shadowH = 5.5 * scale;
    ctx.ellipse(0, -1, shadowW, shadowH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.scale(scale * opts.facing, scale);

  if (opts.hurtFlash && opts.hurtFlash > 0 && Math.floor(opts.hurtFlash * 25) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  // Compute animation offsets for authentic bouncy MapleStory motion
  let bodyBob = 0;
  let headBob = 0;
  let headTilt = 0;
  let leftLegAngle = 0;
  let rightLegAngle = 0;
  let leftArmAngle = isTwoHanded ? -0.45 : 0.15;
  let rightArmAngle = isTwoHanded ? -0.35 : -0.18;
  let isBackFacing = false;
  let bodyYOffset = 0;

  if (pose === 'idle') {
    const breath = Math.sin(t * 2.8);
    bodyBob = breath * 0.9;
    headBob = breath * 1.25;
    leftArmAngle = (isTwoHanded ? -0.45 : 0.15) + breath * 0.04;
    rightArmAngle = (isTwoHanded ? -0.35 : -0.15) - breath * 0.04;
  } else if (pose === 'walk') {
    const cycle = t * 10.5;
    const stride = Math.sin(cycle);
    bodyBob = -Math.abs(Math.cos(cycle)) * 2.6;
    headBob = bodyBob - 0.6;
    headTilt = stride * 0.035;
    leftLegAngle = stride * 0.58;
    rightLegAngle = -stride * 0.58;
    leftArmAngle = isTwoHanded ? -0.42 + stride * 0.15 : -stride * 0.52;
    rightArmAngle = isTwoHanded ? -0.32 - stride * 0.15 : stride * 0.52;
  } else if (pose === 'jump') {
    bodyBob = -3;
    headBob = -3.5;
    leftLegAngle = -0.45;
    rightLegAngle = 0.38;
    leftArmAngle = -0.85;
    rightArmAngle = 0.72;
  } else if (pose === 'climb') {
    isBackFacing = true;
    const cl = Math.sin(t * 8.5);
    bodyBob = cl * 1.4;
    headBob = cl * 1.2;
    leftLegAngle = cl * 0.35;
    rightLegAngle = -cl * 0.35;
    leftArmAngle = -2.3 + cl * 0.4;
    rightArmAngle = -2.3 - cl * 0.4;
  } else if (pose === 'sit') {
    bodyYOffset = 6;
    leftLegAngle = -1.25;
    rightLegAngle = -1.1;
    leftArmAngle = 0.35;
    rightArmAngle = -0.35;
  } else if (pose === 'prone') {
    bodyYOffset = 14;
    headBob = 14;
  } else if (pose === 'attack') {
    const swing = Math.sin(atk * Math.PI);
    bodyBob = -swing * 1.5;
    headTilt = swing * 0.06;
    leftLegAngle = 0.28;
    rightLegAngle = -0.32;
    leftArmAngle = isTwoHanded ? -1.45 + atk * 2.1 : -0.4;
    rightArmAngle = -1.6 + atk * 2.55;
  } else if (pose === 'hit') {
    bodyBob = -2;
    headTilt = -0.14;
    leftArmAngle = -0.7;
    rightArmAngle = 0.7;
  }

  const skin = appearance.skinColor;
  const skinDark = shadeColor(skin, -15);
  const skinLight = shadeColor(skin, 10);
  const hair = appearance.hairColor;
  const hairDark = shadeColor(hair, -22);
  const hairLight = shadeColor(hair, 26);

  const hasLiveEquip = opts.equipment !== undefined;

  // Body colors: when using live Equipment system, ONLY equipped Overall/Top colors the body
  // (if unequipped, hero wears plain neutral linen so equipping gear transforms their look immediately!)
  const outfit = hasLiveEquip
    ? overallItem?.visualColor ?? topItem?.visualColor ?? '#e6dfd1'
    : appearance.outfitColor;
  const outfitDark = shadeColor(outfit, -18);
  const accent = hasLiveEquip
    ? overallItem?.visualAccent ?? topItem?.visualAccent ?? '#b8a990'
    : appearance.outfitAccent;

  // Prone compact pose
  if (pose === 'prone') {
    ctx.save();
    ctx.translate(0, -14);
    ctx.fillStyle = outfit;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    roundRect(ctx, -18, -4, 24, 13, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-10, -3, 5, 11);
    ctx.fillStyle = shoesItem?.visualColor ?? '#5c3c28';
    roundRect(ctx, -23, 0, 7, 7, 3);
    ctx.fill();
    ctx.stroke();
    ctx.translate(10, -8);
    drawBackHair(ctx, appearance, hair, hairDark, 0, 0);
    drawHead(ctx, appearance, race, skin, skinDark, skinLight, t, false, false);
    drawFrontHair(ctx, appearance, hair, hairDark, hairLight, 0, 0);
    if (headItem) drawEquippedHead(ctx, headItem);
    ctx.restore();
    ctx.restore();
    drawNameplate(ctx, opts, scale);
    ctx.restore();
    return;
  }

  const bodyBaseY = -20 + bodyBob + bodyYOffset;
  const headCenterY = -43 + headBob + bodyYOffset;

  // 1. Aetherian floating halo
  if (race.hasHalo) {
    ctx.save();
    const haloFloat = Math.sin(t * 3.5) * 1.6;
    ctx.translate(0, headCenterY - 21 + haloFloat);
    ctx.strokeStyle = '#ffdf73';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = '#fff0a8';
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 3.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Equipped CAPE (Wings or Flowing Cloak behind character!)
  if (capeItem) {
    drawEquippedCape(ctx, capeItem, bodyBaseY, pose, t);
  } else if (!opts.equipment && (appearance.outfitStyle === 4 || appearance.outfitStyle === 2)) {
    // Fallback preview cloak when no equipment object passed (e.g. Character Creator / NPC)
    const capeSway = pose === 'walk' ? Math.sin(t * 10.5) * 3.2 : Math.sin(t * 2.5) * 1.1;
    ctx.save();
    ctx.fillStyle = outfitDark;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-7, bodyBaseY - 8);
    ctx.quadraticCurveTo(-15 - capeSway, bodyBaseY + 4, -14 - capeSway, bodyBaseY + 15);
    ctx.lineTo(10, bodyBaseY + 14);
    ctx.lineTo(8, bodyBaseY - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 3. Back hair layer
  if (!isBackFacing) {
    ctx.save();
    ctx.translate(0, headCenterY);
    ctx.rotate(headTilt);
    drawBackHair(ctx, appearance, hair, hairDark, 0, 0);
    ctx.restore();
  }

  // 4. Back Arm (with equipped Gloves + twin off-hand dagger if Shadow Nightblade!)
  ctx.save();
  ctx.translate(6, bodyBaseY - 6);
  ctx.rotate(leftArmAngle);
  if (!isBackFacing && weaponItem?.visualKey === 'dagger_1h') {
    drawEquippedWeapon(ctx, weaponItem, pose === 'attack', atk);
  }
  drawArm(ctx, skin, outfit, accent, appearance.outfitStyle, glovesItem, hasLiveEquip);
  ctx.restore();

  // 5. Legs + Equipped Bottom Trousers + Equipped Shoes!
  ctx.save();
  ctx.translate(-4.5, bodyBaseY + 8);
  ctx.rotate(leftLegAngle);
  drawLeg(ctx, skin, outfitDark, accent, appearance.outfitStyle, bottomItem, shoesItem, t, hasLiveEquip);
  ctx.restore();

  ctx.save();
  ctx.translate(4.5, bodyBaseY + 8);
  ctx.rotate(rightLegAngle);
  drawLeg(ctx, skin, outfitDark, accent, appearance.outfitStyle, bottomItem, shoesItem, t, hasLiveEquip);
  ctx.restore();

  // 6. Torso: Equipped Overall OR Top + Bottom (or plain unarmored tunic if none equipped!)
  drawTorso(
    ctx,
    appearance,
    bodyBaseY,
    outfit,
    outfitDark,
    accent,
    skin,
    overallItem,
    topItem,
    bottomItem,
    capeItem,
    hasLiveEquip
  );

  // 7. Head + Hair + Equipped Headgear!
  ctx.save();
  ctx.translate(0, headCenterY);
  ctx.rotate(headTilt);
  if (isBackFacing) {
    drawHead(ctx, appearance, race, skin, skinDark, skinLight, t, true, false);
    drawBackHairFull(ctx, appearance, hair, hairDark, hairLight);
  } else {
    drawHead(ctx, appearance, race, skin, skinDark, skinLight, t, false, pose === 'hit');
    drawFrontHair(ctx, appearance, hair, hairDark, hairLight, 0, 0);
  }
  if (headItem) {
    drawEquippedHead(ctx, headItem);
  }
  ctx.restore();

  // 8. Front Arm + Equipped Weapon (1H/2H) + Equipped Gloves!
  ctx.save();
  ctx.translate(-6, bodyBaseY - 6);
  ctx.rotate(rightArmAngle);
  if (!isBackFacing) {
    if (hasLiveEquip) {
      if (weaponItem) {
        drawEquippedWeapon(ctx, weaponItem, pose === 'attack', atk);
      }
    } else {
      drawLegacyJobWeapon(ctx, job, pose === 'attack', atk);
    }
  }
  drawArm(ctx, skin, outfit, accent, appearance.outfitStyle, glovesItem, hasLiveEquip);
  ctx.restore();

  // 9. Nymph floating pollen motes
  if (race.id === 'nymph') {
    for (let i = 0; i < 2; i++) {
      const ang = t * 2.2 + i * Math.PI;
      const mx = Math.cos(ang) * 18;
      const my = -32 + Math.sin(ang * 1.4) * 10;
      ctx.fillStyle = 'rgba(182, 255, 198, 0.85)';
      ctx.beginPath();
      ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore(); // undo facing/scale

  // 10. Crisp MapleStory-style Nameplate below feet
  drawNameplate(ctx, opts, scale);

  ctx.restore();
}

// ==================== EQUIPPED VISUAL LAYERS ====================

function drawEquippedCape(
  ctx: CanvasRenderingContext2D,
  cape: ItemDef,
  bodyBaseY: number,
  pose: PoseState,
  t: number
): void {
  const sway = pose === 'walk' ? Math.sin(t * 10.5) * 5.2 : Math.sin(t * 2.8) * 2.0;
  ctx.save();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.1;

  if (cape.visualKey === 'wings') {
    // Large Radiant Feathered Wings of Pegasus (visibly fluttering on both sides!)
    const flap = Math.sin(t * 6.5) * 0.16;
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * 6, bodyBaseY - 4);
      ctx.scale(dir, 1);
      ctx.rotate(0.18 - flap);
      ctx.fillStyle = cape.visualColor ?? '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(22, -22, 34, -4, 24, 10);
      ctx.bezierCurveTo(16, 16, 6, 12, 0, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = cape.visualAccent ?? '#ffe078';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(6, -3);
      ctx.lineTo(24, -5);
      ctx.moveTo(5, 3);
      ctx.lineTo(20, 5);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Bold billowing mythic cloak (clearly visible behind hero!)
    ctx.fillStyle = cape.visualColor ?? '#b93838';
    ctx.beginPath();
    ctx.moveTo(-8, bodyBaseY - 10);
    ctx.quadraticCurveTo(-24 - sway, bodyBaseY + 2, -22 - sway, bodyBaseY + 21);
    ctx.quadraticCurveTo(-6, bodyBaseY + 23, 12, bodyBaseY + 19);
    ctx.lineTo(9, bodyBaseY - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rich golden/colored cloak hem
    ctx.strokeStyle = cape.visualAccent ?? '#f2c14e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-20 - sway, bodyBaseY + 18);
    ctx.quadraticCurveTo(-6, bodyBaseY + 20, 10, bodyBaseY + 16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEquippedHead(ctx: CanvasRenderingContext2D, head: ItemDef): void {
  const main = head.visualColor ?? '#f2c14e';
  const accent = head.visualAccent ?? '#ffffff';

  ctx.save();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.1;

  if (head.visualKey === 'laurel') {
    // Bold Golden Laurel Crown perched visibly high on brow with jewel & emerald leaves!
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.arc(0, -5, 16.5, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.strokeStyle = main;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    const leaves = [
      [-15, -10, -0.6],
      [-11, -17, -0.35],
      [-4, -21, -0.15],
      [4, -21, 0.15],
      [11, -17, 0.35],
      [15, -10, 0.6],
    ];
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    for (const [lx, ly, rot] of leaves) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.4, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // Emerald front jewel
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(2, -19, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (head.visualKey === 'spartan_helm') {
    // UNMISTAKABLE Corinthian Bronze War Helm + Sweeping Tall Crimson Plume Crest!
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-22, -11);
    ctx.bezierCurveTo(-24, -36, 16, -42, 22, -20);
    ctx.lineTo(11, -18);
    ctx.quadraticCurveTo(0, -29, -12, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gleaming Bronze Dome + Nasal & Cheek Guards
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.arc(0, -5, 18.2, Math.PI * 0.98, Math.PI * 2.02);
    ctx.lineTo(17, 2);
    ctx.lineTo(12, 3);
    ctx.lineTo(11, -5);
    ctx.lineTo(5, -6);
    ctx.lineTo(3, 3);
    ctx.lineTo(1, -6);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-12, 5);
    ctx.lineTo(-17, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Metallic shine highlight
    ctx.strokeStyle = 'rgba(255, 250, 210, 0.7)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -6, 13.5, Math.PI * 1.18, Math.PI * 1.65);
    ctx.stroke();
  } else if (head.visualKey === 'wizard_hat') {
    // Classic MapleStory Tall Pointed Mythic Sage Hat (Ref Image 2 Vivi homage!)
    // Wide brim
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.ellipse(0, -11, 26, 7.5, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tall curved pointed cone
    ctx.beginPath();
    ctx.moveTo(-16, -12);
    ctx.quadraticCurveTo(-14, -34, -4, -44);
    ctx.quadraticCurveTo(10, -34, 15, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Golden belt & star buckle
    ctx.fillStyle = accent;
    ctx.fillRect(-15, -18, 30, 5);
    ctx.strokeRect(-15, -18, 30, 5);
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.arc(3, -15.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (head.visualKey === 'hermes_cap') {
    // Iconic Winged Bronze Petasos Cap of Hermes!
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.ellipse(0, -10, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -10, 16, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Twin crisp white feathered wings sprouting from the helm!
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-13, -14);
    ctx.bezierCurveTo(-28, -28, -32, -16, -21, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(13, -14);
    ctx.bezierCurveTo(28, -28, 32, -16, 21, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (head.visualKey === 'circlet') {
    // Regal Tall Oracle Star Crown with glowing sapphire gem
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.moveTo(-16, -10);
    ctx.lineTo(-10, -22);
    ctx.lineTo(-4, -15);
    ctx.lineTo(2, -28);
    ctx.lineTo(8, -15);
    ctx.lineTo(13, -22);
    ctx.lineTo(16, -9);
    ctx.lineTo(12, -7);
    ctx.lineTo(-12, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(2, -16, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();
  } else if (head.visualKey === 'hood') {
    // Deep Emerald Dodona Ranger Hood wrapping the head
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.arc(0, -4, 19.5, Math.PI * 0.88, Math.PI * 2.12);
    ctx.quadraticCurveTo(0, -14, -19, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -4, 17, Math.PI * 1.02, Math.PI * 1.98);
    ctx.stroke();
  } else if (head.visualKey === 'kippah') {
    // Deep sapphire Tekhelet Judean cap perched atop the crown with golden trim
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.ellipse(0, -16, 13.5, 6.5, 0, Math.PI, 0);
    ctx.quadraticCurveTo(0, -13, -13.5, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11.5, -16.5);
    ctx.quadraticCurveTo(0, -14, 11.5, -16.5);
    ctx.stroke();
  } else if (head.visualKey === 'keffiyeh') {
    // Flowing Ancient Hijaz Silk Headwrap & Dark-Gold Agal Band
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.moveTo(-19, 10);
    ctx.quadraticCurveTo(-21, -18, 0, -21);
    ctx.quadraticCurveTo(20, -18, 17, -4);
    ctx.quadraticCurveTo(4, -12, -12, -5);
    ctx.lineTo(-14, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Dark-gold twin agal circlet band
    ctx.strokeStyle = '#2e2218';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-15, -13);
    ctx.quadraticCurveTo(0, -17, 15, -13);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (head.visualKey === 'nemes') {
    // Iconic Lapis-Blue & Gold Striped Ancient Egyptian Nemes Headdress!
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.moveTo(-21, 9);
    ctx.lineTo(-19, -12);
    ctx.quadraticCurveTo(0, -23, 19, -12);
    ctx.lineTo(20, 6);
    ctx.lineTo(13, 8);
    ctx.lineTo(14, -6);
    ctx.quadraticCurveTo(0, -12, -13, -6);
    ctx.lineTo(-13, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crisp lapis stripes
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    for (const sy of [-15, -11, -7]) {
      ctx.beginPath();
      ctx.moveTo(-17, sy);
      ctx.quadraticCurveTo(0, sy - 3, 17, sy);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawEquippedWeapon(
  ctx: CanvasRenderingContext2D,
  weapon: ItemDef,
  isAttacking: boolean,
  atk: number
): void {
  const main = weapon.visualColor ?? '#e0a94f';
  const accent = weapon.visualAccent ?? '#ffffff';
  const is2H = weapon.handedness === '2H';

  ctx.save();
  ctx.translate(2, 10);
  if (isAttacking) {
    ctx.rotate((is2H ? -1.05 : -0.78) + atk * (is2H ? 1.85 : 1.45));
  } else {
    ctx.rotate(is2H ? -0.45 : -0.22);
  }
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.1;

  switch (weapon.visualKey) {
    case 'club':
      // Chunky studded ancient olive club
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(-2, -2.5);
      ctx.lineTo(24, -6);
      ctx.quadraticCurveTo(30, 0, 24, 6);
      ctx.lineTo(-2, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(14, -5, 4, 10);
      ctx.strokeRect(14, -5, 4, 10);
      break;
    case 'sword_1h':
      // HEROIC MapleStory-scale 1H Bronze Gladius Sword (44px bold gleaming blade!)
      ctx.fillStyle = '#6b4226';
      ctx.fillRect(-6, -2.6, 10, 5.2);
      ctx.strokeRect(-6, -2.6, 10, 5.2);
      // Pommel ruby
      ctx.fillStyle = '#e04646';
      ctx.beginPath();
      ctx.arc(-7.5, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Wide golden crossguard
      ctx.fillStyle = '#ffd147';
      roundRect(ctx, 3, -9.5, 5, 19, 2);
      ctx.fill();
      ctx.stroke();
      // Broad gleaming blade
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(8, -5.5);
      ctx.lineTo(35, -4.5);
      ctx.lineTo(44, 0);
      ctx.lineTo(35, 4.5);
      ctx.lineTo(8, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Bright blade specular highlight ridge
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(10, -2.4);
      ctx.lineTo(35, -1.8);
      ctx.lineTo(40, 0);
      ctx.lineTo(10, 0);
      ctx.closePath();
      ctx.fill();
      break;
    case 'dagger_1h':
      // Bold curved Obsidian Nightblade
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(3, -4);
      ctx.quadraticCurveTo(20, -7, 32, 1.5);
      ctx.quadraticCurveTo(18, 6, 3, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(0, -7, 4.5, 14);
      ctx.strokeRect(0, -7, 4.5, 14);
      break;
    case 'spear_2h':
      // Massive Heroic 2H Long Phalanx Spear (66px!)
      ctx.fillStyle = '#7d4a26';
      roundRect(ctx, -22, -2.6, 66, 5.2, 2);
      ctx.fill();
      ctx.stroke();
      // Flowing crimson Spartan tassel
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(36, 2.5);
      ctx.lineTo(42, 14);
      ctx.lineTo(33, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Wide gleaming bronze spearhead
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(41, -8);
      ctx.lineTo(62, 0);
      ctx.lineTo(41, 8);
      ctx.lineTo(45, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'staff_2h':
      // Grand 2H Helios Sun Greatstaff (60px!)
      ctx.fillStyle = main;
      roundRect(ctx, -20, -2.8, 56, 5.6, 2);
      ctx.fill();
      ctx.stroke();
      // Golden crescent cradle
      ctx.strokeStyle = '#ffd147';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(41, 0, 11, Math.PI * 0.65, Math.PI * 1.35);
      ctx.stroke();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      // Luminous radiant solar crystal orb
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(42, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(39.5, -2.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'bow_2h':
      // Grand 2H Artemis Silver Crescent Bow + Glowing Moon Arrow!
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.arc(6, 0, 22, -1.25, 1.25);
      ctx.stroke();
      ctx.strokeStyle = main;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(6, 0, 22, -1.25, 1.25);
      ctx.stroke();
      // Bowstring
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(13, -21);
      ctx.lineTo(13, 21);
      ctx.stroke();
      // Nocked silver arrow
      ctx.fillStyle = '#9cf5ff';
      ctx.fillRect(6, -1.5, 24, 3);
      ctx.beginPath();
      ctx.moveTo(28, -5);
      ctx.lineTo(36, 0);
      ctx.lineTo(28, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'axe_2h':
      // Colossal 2H Labyrinth Labrys Double-Axe (64px!)
      ctx.fillStyle = '#6b4226';
      roundRect(ctx, -20, -2.8, 58, 5.6, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(25, -5);
      ctx.quadraticCurveTo(37, -22, 50, -14);
      ctx.quadraticCurveTo(43, 0, 50, 14);
      ctx.quadraticCurveTo(37, 22, 25, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(37, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
  }

  ctx.restore();
}

function drawNameplate(
  ctx: CanvasRenderingContext2D,
  opts: ChibiDrawOptions,
  scale: number
): void {
  if (!opts.nameplate) return;
  ctx.save();
  ctx.font = `700 ${Math.round(11 * Math.max(0.9, scale))}px "Nunito", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const label = opts.level ? `Lv.${opts.level} ${opts.nameplate}` : opts.nameplate;
  const textW = ctx.measureText(label).width;
  const padX = 7;
  const boxH = 16;
  const boxY = 12 * scale;

  ctx.fillStyle = 'rgba(17, 22, 33, 0.78)';
  ctx.strokeStyle = 'rgba(255, 226, 150, 0.65)';
  ctx.lineWidth = 1;
  roundRect(ctx, -textW / 2 - padX, boxY - boxH / 2, textW + padX * 2, boxH, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, 0, boxY + 0.5);

  if (opts.titleBadge) {
    ctx.font = `700 10px "Nunito", sans-serif`;
    const tw = ctx.measureText(opts.titleBadge).width;
    const ty = boxY + 16;
    ctx.fillStyle = 'rgba(20, 30, 48, 0.72)';
    roundRect(ctx, -tw / 2 - 5, ty - 7, tw + 10, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#ffd977';
    ctx.fillText(opts.titleBadge, 0, ty + 0.5);
  }
  ctx.restore();
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  skin: string,
  _outfitDark: string,
  _accent: string,
  outfitStyle: number,
  bottomItem?: ItemDef,
  shoesItem?: ItemDef,
  t = 0,
  hasLiveEquip = false
): void {
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = OUTLINE;

  // Thigh/calf: covered if wearing trousers bottom!
  const legFill =
    bottomItem?.visualKey === 'trousers'
      ? bottomItem.visualColor ?? '#5c432b'
      : !hasLiveEquip && outfitStyle === 4
      ? '#2c2e3b'
      : skin;

  ctx.fillStyle = legFill;
  roundRect(ctx, -3.5, 0, 7, 11, 3);
  ctx.fill();
  ctx.stroke();

  // Shoes: chunky unmistakably visible MapleStory footwear!
  if (shoesItem) {
    const sc = shoesItem.visualColor ?? '#7a4f2e';
    const sa = shoesItem.visualAccent ?? '#e0b863';
    if (shoesItem.visualKey === 'greaves') {
      // Bold metallic Bronze Shin-Guard War Boots!
      ctx.fillStyle = sc;
      roundRect(ctx, -4.6, 2.5, 9.6, 10.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sa;
      ctx.fillRect(-4.2, 3.5, 8.8, 2.5);
    } else if (shoesItem.visualKey === 'winged_boots') {
      // Gleaming Golden Winged Boots of Hermes with big fluttering ankle wings!
      ctx.fillStyle = sc;
      roundRect(ctx, -4.6, 3.5, 9.8, 9.2, 3);
      ctx.fill();
      ctx.stroke();
      const flutter = Math.sin(t * 14) * 1.5;
      ctx.fillStyle = sa;
      ctx.beginPath();
      ctx.ellipse(-7.5, 5 + flutter * 0.4, 6.2, 3.1, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (shoesItem.visualKey === 'fur_boots') {
      // Fur-Lined Nordic Fjord Winter Boots!
      ctx.fillStyle = sc;
      roundRect(ctx, -4.5, 4, 9.4, 8.8, 2.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sa;
      roundRect(ctx, -5, 2.5, 10.4, 4, 2);
      ctx.fill();
      ctx.stroke();
    } else if (shoesItem.visualKey === 'geta') {
      // Crisp White Tabi Socks + Vermilion Wooden Geta Sandals!
      ctx.fillStyle = sc;
      roundRect(ctx, -4, 4.5, 8.4, 6.5, 2.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9c6838';
      ctx.fillRect(-4.6, 10, 9.6, 3);
      ctx.strokeRect(-4.6, 10, 9.6, 3);
      ctx.fillStyle = sa;
      ctx.fillRect(-2, 7.5, 4.5, 2.5);
    } else {
      ctx.fillStyle = sc;
      roundRect(ctx, -4.4, 6, 9.2, 6.6, 2.8);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = sa;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-3.4, 6.4);
      ctx.lineTo(3.4, 10);
      ctx.stroke();
    }
  } else {
    // Clearly barefoot when Shoes are unequipped!
    ctx.fillStyle = skin;
    roundRect(ctx, -3.6, 7.8, 7.6, 4.2, 2.1);
    ctx.fill();
    ctx.stroke();
  }
}

function drawArm(
  ctx: CanvasRenderingContext2D,
  skin: string,
  outfit: string,
  accent: string,
  outfitStyle: number,
  glovesItem?: ItemDef,
  hasLiveEquip = false
): void {
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = OUTLINE;

  // Arm skin
  ctx.fillStyle = skin;
  roundRect(ctx, -3.2, -1, 6.4, 12.5, 3);
  ctx.fill();
  ctx.stroke();

  // Sleeve / shoulder cap
  ctx.fillStyle = !hasLiveEquip && outfitStyle === 1 ? '#c79348' : outfit;
  roundRect(ctx, -3.8, -2, 7.6, 5.5, 2.5);
  ctx.fill();
  ctx.stroke();

  // Equipped Gloves / Gauntlets (HUGE bold MapleStory mitten + flared bracer cuff!)
  if (glovesItem) {
    const gc = glovesItem.visualColor ?? '#d99e43';
    const ga = glovesItem.visualAccent ?? '#ffe066';
    // Flared cuff + bold covered fist
    ctx.fillStyle = gc;
    roundRect(ctx, -4.8, 4.2, 9.6, 9.2, 3.6);
    ctx.fill();
    ctx.stroke();
    // Glowing / colored cuff band & knuckle emblem
    ctx.fillStyle = ga;
    ctx.fillRect(-4.5, 5.2, 9, 2.5);
    ctx.strokeRect(-4.5, 5.2, 9, 2.5);
  } else if (!hasLiveEquip) {
    ctx.fillStyle = accent;
    ctx.fillRect(-2.6, 7, 5.2, 2);
  }
}

function drawTorso(
  ctx: CanvasRenderingContext2D,
  appearance: CharacterAppearance,
  baseY: number,
  outfit: string,
  outfitDark: string,
  accent: string,
  skin: string,
  overallItem?: ItemDef,
  topItem?: ItemDef,
  bottomItem?: ItemDef,
  capeItem?: ItemDef,
  hasLiveEquip = false
): void {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;

  const isFemale = appearance.gender === 'female';

  if (overallItem) {
    // === EQUIPPED OVERALL (Chiton / Pythia Celestial Robe) ===
    ctx.fillStyle = overallItem.visualColor ?? outfit;
    ctx.beginPath();
    ctx.moveTo(-8.5, baseY - 10);
    ctx.lineTo(8.5, baseY - 10);
    ctx.lineTo(12.2, baseY + 11);
    ctx.quadraticCurveTo(0, baseY + 14, -12.2, baseY + 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const ac = overallItem.visualAccent ?? accent;
    if (overallItem.visualKey === 'robe') {
      ctx.fillStyle = ac;
      ctx.fillRect(-3.4, baseY - 9, 6.8, 20);
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(0, baseY - 4, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (overallItem.visualKey === 'tallit') {
      // Judean Linen Tunic draped with Tekhelet-Blue Striped Tallit Shawl!
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-9.5, baseY - 9.5, 19, 10.5);
      ctx.strokeRect(-9.5, baseY - 9.5, 19, 10.5);
      ctx.fillStyle = ac;
      ctx.fillRect(-9, baseY - 3, 18, 2.4);
      ctx.fillRect(-9.5, baseY + 6.5, 19, 2.5);
      ctx.fillStyle = '#e5b84b';
      ctx.fillRect(-9, baseY + 1.5, 18, 2);
    } else if (overallItem.visualKey === 'shepherd_robe') {
      // Bethlehem Shepherd Robe with golden cord sash & small wooden cross emblem!
      ctx.fillStyle = ac;
      ctx.fillRect(-9.5, baseY + 1, 19, 3);
      ctx.strokeStyle = '#6e4520';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, baseY - 8);
      ctx.lineTo(0, baseY - 1);
      ctx.moveTo(-2.8, baseY - 5.5);
      ctx.lineTo(2.8, baseY - 5.5);
      ctx.stroke();
    } else if (overallItem.visualKey === 'thobe') {
      // Ancient Hijaz Emerald Thobe with golden chest embroidery & woven crimson-gold sash!
      ctx.fillStyle = ac;
      ctx.fillRect(-2.5, baseY - 9.5, 5, 10);
      ctx.fillStyle = '#b93838';
      ctx.fillRect(-9.5, baseY + 1, 19, 3.8);
      ctx.fillStyle = ac;
      ctx.fillRect(-10.5, baseY + 8, 21, 2.6);
    } else if (overallItem.visualKey === 'nordic_fur') {
      // Fjord-Blue Viking Tunic with Thick White Wolf-Fur Collar & Leather Studded Belt!
      ctx.fillStyle = ac;
      roundRect(ctx, -10.5, baseY - 11, 21, 5.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5c3b24';
      ctx.fillRect(-9.5, baseY + 1, 19, 3.6);
      ctx.fillStyle = '#e5b94c';
      ctx.fillRect(-2.5, baseY + 1, 5, 3.6);
      ctx.fillStyle = ac;
      ctx.fillRect(-11, baseY + 8.5, 22, 3);
    } else if (overallItem.visualKey === 'kalasiris') {
      // Ancient Egyptian White Linen + Gleaming Turquoise & Gold Usekh Broad Collar!
      ctx.fillStyle = '#ffd147';
      ctx.beginPath();
      ctx.arc(0, baseY - 9.5, 9.5, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = ac;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, baseY - 9.5, 6.2, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.fillStyle = '#ffd147';
      ctx.fillRect(-9.5, baseY + 1, 19, 3);
      ctx.fillStyle = ac;
      ctx.fillRect(-3.2, baseY + 3, 6.4, 8.5);
    } else if (overallItem.visualKey === 'saffron_kurta') {
      // Varanasi Saffron Tunic + Ceremonial Diagonal Crimson-Gold Angavastra Shawl!
      ctx.fillStyle = '#c43636';
      ctx.beginPath();
      ctx.moveTo(-8, baseY - 9.5);
      ctx.lineTo(-2, baseY - 9.5);
      ctx.lineTo(10, baseY + 9);
      ctx.lineTo(3, baseY + 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ac;
      ctx.fillRect(-10.5, baseY + 8, 21, 2.8);
    } else if (overallItem.visualKey === 'celtic_tunic') {
      // Tara Emerald Wool Tunic + Bronze Celtic Belt & Gold Trim
      ctx.fillStyle = '#5c3c24';
      ctx.fillRect(-9.5, baseY + 1, 19, 3.5);
      ctx.fillStyle = ac;
      ctx.beginPath();
      ctx.arc(0, baseY + 2.8, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-10.5, baseY + 8, 21, 2.4);
    } else if (overallItem.visualKey === 'shinto_hakama') {
      // Crisp White Shinto Kimono Top + Iconic Vermilion-Red Pleated Hakama!
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-8.5, baseY - 10, 17, 11);
      ctx.strokeRect(-8.5, baseY - 10, 17, 11);
      ctx.strokeStyle = ac;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4, baseY - 10);
      ctx.lineTo(1, baseY - 2);
      ctx.lineTo(5, baseY - 10);
      ctx.stroke();
      ctx.fillStyle = ac;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9.5, baseY);
      ctx.lineTo(9.5, baseY);
      ctx.lineTo(12.2, baseY + 11.5);
      ctx.quadraticCurveTo(0, baseY + 13.5, -12.2, baseY + 11.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd147';
      ctx.fillRect(-9.5, baseY, 19, 2.6);
    } else {
      ctx.fillStyle = shadeColor(overallItem.visualColor ?? outfit, -14);
      ctx.beginPath();
      ctx.moveTo(-7, baseY - 9);
      ctx.lineTo(7, baseY + 2);
      ctx.lineTo(7, baseY + 8);
      ctx.lineTo(-7, baseY - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = ac;
      ctx.fillRect(-9.5, baseY + 1, 19, 3.4);
    }
  } else if (topItem || bottomItem) {
    // === EQUIPPED TOP AND/OR BOTTOM ===
    if (bottomItem) {
      ctx.fillStyle = bottomItem.visualColor ?? '#b93838';
      ctx.beginPath();
      ctx.moveTo(-9.5, baseY + 1);
      ctx.lineTo(9.5, baseY + 1);
      ctx.lineTo(12, baseY + 11.5);
      ctx.quadraticCurveTo(0, baseY + 13.5, -12, baseY + 11.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = bottomItem.visualAccent ?? '#e7b848';
      ctx.fillRect(-10, baseY + 1, 20, 3.4);
      if (bottomItem.visualKey === 'kilt') {
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.4;
        for (let sx = -7; sx <= 7; sx += 4.5) {
          ctx.beginPath();
          ctx.moveTo(sx, baseY + 4.4);
          ctx.lineTo(sx, baseY + 11.5);
          ctx.stroke();
        }
        ctx.lineWidth = 2;
      }
    } else {
      // Plain unequipped lower shorts
      ctx.fillStyle = '#5e534b';
      ctx.fillRect(-8.5, baseY + 1, 17, 8.5);
      ctx.strokeRect(-8.5, baseY + 1, 17, 8.5);
    }

    if (topItem) {
      ctx.fillStyle = topItem.visualColor ?? '#d49a45';
      roundRect(ctx, -9.2, baseY - 10.5, 18.4, 13, 3.2);
      ctx.fill();
      ctx.stroke();
      const tac = topItem.visualAccent ?? '#b93838';
      if (topItem.visualKey === 'cuirass') {
        // Gleaming bronze breastplate relief + crimson shoulder pauldrons!
        ctx.fillStyle = tac;
        ctx.beginPath();
        ctx.ellipse(-9, baseY - 8, 4, 3, -0.3, 0, Math.PI * 2);
        ctx.ellipse(9, baseY - 8, 4, 3, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#754b14';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-5, baseY - 4);
        ctx.quadraticCurveTo(0, baseY - 1, 5, baseY - 4);
        ctx.stroke();
      } else if (topItem.visualKey === 'jerkin') {
        ctx.strokeStyle = '#694022';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-7.5, baseY - 9.5);
        ctx.lineTo(7.5, baseY + 2.5);
        ctx.stroke();
      } else {
        ctx.fillStyle = tac;
        ctx.fillRect(-9, baseY - 10, 18, 3.8);
      }
    } else {
      // Plain unequipped linen undershirt
      ctx.fillStyle = '#e6dfd1';
      roundRect(ctx, -8, baseY - 10, 16, 12, 3);
      ctx.fill();
      ctx.stroke();
    }
  } else if (hasLiveEquip) {
    // === UNEQUIPPED LIVE HERO: Plain neutral undershirt + shorts so equipping ANY gear visibly transforms look! ===
    ctx.fillStyle = '#5e534b';
    ctx.fillRect(-8.5, baseY + 1, 17, 8.5);
    ctx.strokeRect(-8.5, baseY + 1, 17, 8.5);
    ctx.fillStyle = '#e6dfd1';
    roundRect(ctx, -8, baseY - 10, 16, 12, 3);
    ctx.fill();
    ctx.stroke();
  } else {
    // === CHARACTER CREATOR / NPC FALLBACK ===
    const style = appearance.outfitStyle;
    ctx.fillStyle = outfit;
    ctx.beginPath();
    if (isFemale || style === 2 || style === 5) {
      ctx.moveTo(-8, baseY - 10);
      ctx.lineTo(8, baseY - 10);
      ctx.lineTo(11.5, baseY + 10);
      ctx.quadraticCurveTo(0, baseY + 12.5, -11.5, baseY + 10);
      ctx.closePath();
    } else {
      ctx.moveTo(-8.5, baseY - 10);
      ctx.lineTo(8.5, baseY - 10);
      ctx.lineTo(9.5, baseY + 9.5);
      ctx.quadraticCurveTo(0, baseY + 11.5, -9.5, baseY + 9.5);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();

    if (style === 0) {
      ctx.fillStyle = outfitDark;
      ctx.beginPath();
      ctx.moveTo(-7, baseY - 9);
      ctx.lineTo(7, baseY + 2);
      ctx.lineTo(7, baseY + 8);
      ctx.lineTo(-7, baseY - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(-8.5, baseY + 1, 17, 3.2);
    } else if (style === 1) {
      ctx.fillStyle = '#d49a45';
      roundRect(ctx, -7.5, baseY - 9, 15, 11, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(-8.5, baseY + 2, 17, 3);
    } else if (style === 2) {
      ctx.fillStyle = accent;
      ctx.fillRect(-2.8, baseY - 9, 5.6, 19);
    } else if (style === 3) {
      ctx.strokeStyle = '#694022';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-7, baseY - 9);
      ctx.lineTo(7, baseY + 5);
      ctx.stroke();
    } else {
      ctx.fillStyle = accent;
      ctx.fillRect(-8.5, baseY + 2, 17, 2.8);
    }
  }

  // Front Cape Clasp / Collar visible right across the hero's shoulders!
  if (capeItem && capeItem.visualKey !== 'wings') {
    ctx.fillStyle = capeItem.visualColor ?? '#b93838';
    roundRect(ctx, -9.5, baseY - 11, 19, 4.5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = capeItem.visualAccent ?? '#ffd147';
    ctx.beginPath();
    ctx.arc(0, baseY - 8.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Neck stub
  ctx.fillStyle = skin;
  ctx.fillRect(-3, baseY - 12, 6, 3.5);

  ctx.restore();
}

function drawHead(
  ctx: CanvasRenderingContext2D,
  appearance: CharacterAppearance,
  race: (typeof RACES)[number],
  skin: string,
  skinDark: string,
  skinLight: string,
  t: number,
  isBack: boolean,
  isHurt: boolean
): void {
  ctx.save();
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = OUTLINE;

  if (race.earStyle === 'long_fae') {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-14, 1);
    ctx.lineTo(-24, -4);
    ctx.lineTo(-15, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(14, 1);
    ctx.lineTo(22, -3);
    ctx.lineTo(15, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (race.earStyle === 'pointed') {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-14, 1);
    ctx.lineTo(-20, -2);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(-15, 3, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (race.hasHorns) {
    ctx.fillStyle = '#c89b5e';
    ctx.beginPath();
    ctx.moveTo(-9, -11);
    ctx.quadraticCurveTo(-18, -21, -11, -24);
    ctx.quadraticCurveTo(-10, -17, -4, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(8, -11);
    ctx.quadraticCurveTo(17, -21, 10, -24);
    ctx.quadraticCurveTo(9, -17, 3, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const headGrad = ctx.createRadialGradient(-4, -6, 3, 0, 0, 19);
  headGrad.addColorStop(0, skinLight);
  headGrad.addColorStop(0.7, skin);
  headGrad.addColorStop(1, skinDark);

  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.moveTo(0, -15.5);
  ctx.bezierCurveTo(12, -15.5, 16.5, -8, 16, 2.5);
  ctx.bezierCurveTo(15.5, 11.5, 9.5, 15, 0, 15);
  ctx.bezierCurveTo(-10.5, 15, -16, 11, -16, 2.5);
  ctx.bezierCurveTo(-16, -8, -11.5, -15.5, 0, -15.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (isBack) {
    ctx.restore();
    return;
  }

  if (race.hasRuneMark) {
    ctx.save();
    ctx.strokeStyle = '#ffcb47';
    ctx.shadowColor = '#ffe484';
    ctx.shadowBlur = 5;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(3, -8.5);
    ctx.lineTo(5.5, -5.5);
    ctx.lineTo(3, -2.5);
    ctx.lineTo(0.5, -5.5);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(244, 128, 128, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-4.5, 7.2, 3.2, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(11.2, 7.2, 2.9, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  const blinkPhase = t % 4.4;
  const isBlinking = blinkPhase > 4.26;
  drawEyes(ctx, appearance.eyeStyle, appearance.eyeColor, isBlinking, isHurt);

  ctx.strokeStyle = '#6b3b30';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (isHurt) {
    ctx.arc(4.5, 10.5, 2, 0, Math.PI * 2);
  } else {
    ctx.moveTo(2.4, 10.2);
    ctx.quadraticCurveTo(4.6, 11.7, 6.8, 10.1);
  }
  ctx.stroke();

  ctx.restore();
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  eyeStyle: number,
  eyeColor: string,
  isBlinking: boolean,
  isHurt: boolean
): void {
  const leftX = -2.2;
  const rightX = 9.2;
  const eyeY = 2.2;

  if (isHurt) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(leftX - 3, eyeY - 2);
    ctx.lineTo(leftX + 1.5, eyeY);
    ctx.lineTo(leftX - 3, eyeY + 2);
    ctx.moveTo(rightX + 2.5, eyeY - 2);
    ctx.lineTo(rightX - 1.5, eyeY);
    ctx.lineTo(rightX + 2.5, eyeY + 2);
    ctx.stroke();
    return;
  }

  if (isBlinking) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(leftX - 3, eyeY + 1);
    ctx.quadraticCurveTo(leftX, eyeY - 1.2, leftX + 3, eyeY + 1);
    ctx.moveTo(rightX - 2.6, eyeY + 1);
    ctx.quadraticCurveTo(rightX, eyeY - 1.2, rightX + 2.6, eyeY + 1);
    ctx.stroke();
    return;
  }

  const eyePositions = [
    { x: leftX, w: 3.3, h: 4.5 },
    { x: rightX, w: 2.9, h: 4.4 },
  ];

  const irisDark = shadeColor(eyeColor, -35);
  const irisLight = shadeColor(eyeColor, 35);

  for (const e of eyePositions) {
    ctx.save();
    ctx.translate(e.x, eyeY);

    if (eyeStyle === 4) {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 1.2, 3.2, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    const hMult = eyeStyle === 1 ? 0.82 : eyeStyle === 2 ? 1.12 : eyeStyle === 3 ? 0.9 : 1.0;
    const h = e.h * hMult;

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, e.w, h, 0, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createLinearGradient(0, -h, 0, h);
    g.addColorStop(0, irisDark);
    g.addColorStop(0.55, eyeColor);
    g.addColorStop(1, irisLight);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0.25, 0.2, e.w * 0.78, h * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#151218';
    ctx.beginPath();
    ctx.ellipse(0.3, 0.1, e.w * 0.42, h * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-e.w * 0.35, -h * 0.35, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(e.w * 0.3, h * 0.35, eyeStyle === 2 ? 0.9 : 0.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = eyeStyle === 5 ? 2.1 : 1.9;
    ctx.beginPath();
    if (eyeStyle === 1) {
      ctx.moveTo(-e.w - 0.8, -h + 0.3);
      ctx.lineTo(e.w + 0.8, -h + 1.4);
    } else if (eyeStyle === 5) {
      ctx.moveTo(-e.w - 1, -h + 1.5);
      ctx.quadraticCurveTo(0, -h - 1.5, e.w + 1.5, -h);
    } else {
      ctx.arc(0, 0, e.w + 0.3, Math.PI * 1.08, Math.PI * 1.92);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawBackHair(
  ctx: CanvasRenderingContext2D,
  appearance: CharacterAppearance,
  hair: string,
  hairDark: string,
  ox: number,
  oy: number
): void {
  const style = appearance.hairStyle;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.fillStyle = hairDark;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;

  if (style === 1 || style === 4 || style === 9) {
    ctx.beginPath();
    ctx.moveTo(-16, -6);
    ctx.quadraticCurveTo(-22, 10, -17, 26);
    ctx.quadraticCurveTo(-6, 30, 6, 26);
    ctx.quadraticCurveTo(15, 22, 15, 6);
    ctx.lineTo(14, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 3) {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(-15, -4);
    ctx.quadraticCurveTo(-26, 4, -22, 22);
    ctx.quadraticCurveTo(-15, 19, -12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(-16, -2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 7) {
    ctx.fillStyle = hair;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(-16 - i * 0.6, 5 + i * 5.2, 4.2 - i * 0.4, 3.6, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 2 || style === 6) {
    ctx.beginPath();
    ctx.ellipse(-2, 7, 17, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawBackHairFull(
  ctx: CanvasRenderingContext2D,
  appearance: CharacterAppearance,
  hair: string,
  hairDark: string,
  hairLight: string
): void {
  ctx.save();
  ctx.fillStyle = hair;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -1, 17.5, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = hairLight;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, -2, 11, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  drawBackHair(ctx, appearance, hair, hairDark, 0, 4);
  ctx.restore();
}

function drawFrontHair(
  ctx: CanvasRenderingContext2D,
  appearance: CharacterAppearance,
  hair: string,
  hairDark: string,
  hairLight: string,
  ox: number,
  oy: number
): void {
  const style = appearance.hairStyle;
  ctx.save();
  ctx.translate(ox, oy);

  const grad = ctx.createLinearGradient(0, -22, 0, 8);
  grad.addColorStop(0, hairLight);
  grad.addColorStop(0.45, hair);
  grad.addColorStop(1, hairDark);

  ctx.fillStyle = grad;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;

  ctx.beginPath();
  if (style === 0 || style === 8) {
    ctx.moveTo(-17, 4);
    ctx.lineTo(-22, -4);
    ctx.lineTo(-17, -9);
    ctx.lineTo(-20, -17);
    ctx.lineTo(-10, -16);
    ctx.lineTo(-6, -24);
    ctx.lineTo(1, -18);
    ctx.lineTo(9, -23);
    ctx.lineTo(12, -15);
    ctx.lineTo(20, -14);
    ctx.lineTo(16, -6);
    ctx.lineTo(19, 1);
    ctx.lineTo(13, -1);
    ctx.lineTo(10, -6);
    ctx.lineTo(6, 1);
    ctx.lineTo(2, -5);
    ctx.lineTo(-3, 2);
    ctx.lineTo(-8, -5);
    ctx.lineTo(-12, 4);
    ctx.closePath();
  } else if (style === 1 || style === 9) {
    ctx.moveTo(-17, 8);
    ctx.bezierCurveTo(-21, -8, -14, -21, 0, -20);
    ctx.bezierCurveTo(15, -20, 21, -7, 17, 5);
    ctx.quadraticCurveTo(13, 0, 11, -5);
    ctx.quadraticCurveTo(6, 1, 2, -5);
    ctx.quadraticCurveTo(-5, 1, -11, -3);
    ctx.quadraticCurveTo(-13, 6, -17, 8);
    ctx.closePath();
  } else if (style === 2 || style === 4) {
    ctx.moveTo(-17, 10);
    ctx.bezierCurveTo(-19, -8, -13, -19, 0, -19);
    ctx.bezierCurveTo(14, -19, 19, -8, 17, 6);
    ctx.lineTo(13, 0);
    ctx.lineTo(9, -4);
    ctx.lineTo(6, -1);
    ctx.lineTo(1, -5);
    ctx.lineTo(-4, -1);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-13, 8);
    ctx.closePath();
  } else if (style === 3) {
    ctx.moveTo(-17, 6);
    ctx.bezierCurveTo(-18, -10, -11, -20, 1, -19);
    ctx.bezierCurveTo(14, -19, 19, -8, 17, 4);
    ctx.lineTo(11, -3);
    ctx.lineTo(7, 1);
    ctx.lineTo(2, -4);
    ctx.lineTo(-3, 1);
    ctx.lineTo(-10, -3);
    ctx.lineTo(-14, 7);
    ctx.closePath();
  } else if (style === 5) {
    ctx.moveTo(-16, 4);
    ctx.quadraticCurveTo(-19, -12, -8, -18);
    ctx.lineTo(-5, -25);
    ctx.lineTo(4, -23);
    ctx.lineTo(13, -20);
    ctx.quadraticCurveTo(19, -10, 16, 1);
    ctx.lineTo(11, -5);
    ctx.lineTo(4, -3);
    ctx.lineTo(-4, -6);
    ctx.lineTo(-12, 3);
    ctx.closePath();
  } else if (style === 6) {
    ctx.moveTo(-17, 6);
    ctx.quadraticCurveTo(-22, -6, -14, -16);
    ctx.quadraticCurveTo(-6, -24, 3, -19);
    ctx.quadraticCurveTo(14, -22, 19, -9);
    ctx.quadraticCurveTo(20, 0, 15, 2);
    ctx.lineTo(9, -4);
    ctx.lineTo(5, 1);
    ctx.lineTo(-1, -4);
    ctx.lineTo(-6, 2);
    ctx.lineTo(-12, -2);
    ctx.closePath();
  } else {
    ctx.moveTo(-17, 7);
    ctx.bezierCurveTo(-19, -10, -12, -20, 0, -20);
    ctx.bezierCurveTo(13, -20, 19, -9, 17, 4);
    ctx.lineTo(12, -3);
    ctx.lineTo(5, 0);
    ctx.lineTo(-2, -4);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-14, 7);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.50)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -5, 11.5, Math.PI * 1.18, Math.PI * 1.78);
  ctx.stroke();

  if (style === 7 || style === 4) {
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -4, 15.2, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }

  ctx.restore();
}

function drawLegacyJobWeapon(
  ctx: CanvasRenderingContext2D,
  job: JobId,
  isAttacking: boolean,
  atk: number
): void {
  const def = JOBS[job];
  const fallbackMap: Record<typeof def.weaponType, string> = {
    club: 'wp_olive_club',
    spear: 'wp_phalanx_spear',
    staff: 'wp_helios_staff',
    bow: 'wp_artemis_bow',
    daggers: 'wp_shadow_kukri',
  };
  const item = ITEMS[fallbackMap[def.weaponType]];
  if (item) drawEquippedWeapon(ctx, item, isAttacking, atk);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
