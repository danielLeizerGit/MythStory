import { Ladder, MapProp, Platform, PlatformStyle, Portal } from '../types';

const OUTLINE = '#1b1412';

/**
 * Pre-baked high-craft MapleStory-style tileable patterns for silky 60 FPS
 * rendering across 6,916 px wide maps! Directly mirrors the lush painted
 * craggy-earth cliffs, mossy emerald grass caps (Ref Image 1), mossy bark
 * platforms with hanging autumn leaves (Ref Image 5), and sunlit marble acropolis masonry.
 */
class TilesetCache {
  private patterns = new Map<PlatformStyle, CanvasPattern | null>();
  private initialized = false;

  init(ctx: CanvasRenderingContext2D): void {
    if (this.initialized) return;
    this.initialized = true;

    this.patterns.set('grass_earth', this.makeEarthPattern(ctx, '#6c5633', '#523e22', '#826b40'));
    this.patterns.set('marble', this.makeMarblePattern(ctx, '#e7dfd0', '#efe8da', '#dfd5c3'));
    this.patterns.set('limestone', this.makeMarblePattern(ctx, '#e6cfa3', '#f0dcb4', '#d8bd8c'));
    this.patterns.set('sandstone', this.makeMarblePattern(ctx, '#d9a46c', '#e6b881', '#c48d56'));
    this.patterns.set('nordic_snow', this.makeEarthPattern(ctx, '#5c6675', '#424b59', '#778394'));
    this.patterns.set('wood_shrine', this.makeMarblePattern(ctx, '#c7b8a3', '#d6c8b2', '#b3a38d'));
    this.patterns.set('world_tree', this.makeBarkPattern(ctx));
    this.patterns.set('titan_stone', this.makeEarthPattern(ctx, '#8e5134', '#633420', '#ad6a46'));
    this.patterns.set('wood_bridge', this.makeBarkPattern(ctx));
    this.patterns.set('ark_timber', this.makeBarkPattern(ctx));
    this.patterns.set('flood_stone', this.makeEarthPattern(ctx, '#386375', '#254454', '#508499'));
  }

  getPattern(style: PlatformStyle): CanvasPattern | null {
    return this.patterns.get(style) ?? null;
  }

  private makeEarthPattern(
    mainCtx: CanvasRenderingContext2D,
    base: string,
    dark: string,
    light: string
  ): CanvasPattern | null {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 128);

    // Classic MapleStory craggy vertical-striated dirt/rock ridges (Ref Image 1!)
    for (let y = 0; y < 128; y += 16) {
      for (let x = 0; x < 128; x += 16) {
        const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const r = seed - Math.floor(seed);
        ctx.fillStyle = r > 0.52 ? dark : r < 0.25 ? light : base;
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 1, 13 + (r > 0.7 ? 2 : 0), 14, 3);
        ctx.fill();

        // Crisp dark crevice shadow along right & bottom of each rock clod
        ctx.strokeStyle = 'rgba(26, 18, 10, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 14);
        ctx.lineTo(x + 14, y + 14);
        ctx.lineTo(x + 14, y + 3);
        ctx.stroke();

        // Warm highlight catch on top-left
        ctx.fillStyle = 'rgba(255, 240, 200, 0.14)';
        ctx.fillRect(x + 2, y + 2, 7, 3);
      }
    }
    return mainCtx.createPattern(c, 'repeat');
  }

  private makeMarblePattern(
    mainCtx: CanvasRenderingContext2D,
    base = '#e7dfd0',
    light = '#efe8da',
    mid = '#dfd5c3'
  ): CanvasPattern | null {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 96;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 128, 96);

    const rows = 3;
    const rowH = 32;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 32;
      for (let x = -32; x < 128; x += 64) {
        const bx = x + offset;
        const by = r * rowH;
        ctx.fillStyle = (r + x) % 128 === 0 ? light : mid;
        ctx.fillRect(bx + 1, by + 1, 62, rowH - 2);
        ctx.strokeStyle = 'rgba(130, 110, 88, 0.24)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(bx + 8, by + 6);
        ctx.bezierCurveTo(bx + 22, by + 18, bx + 40, by + 10, bx + 54, by + 24);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(85, 68, 48, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx + 0.5, by + 0.5, 63, rowH - 1);
      }
    }
    return mainCtx.createPattern(c, 'repeat');
  }

  private makeBarkPattern(mainCtx: CanvasRenderingContext2D): CanvasPattern | null {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(0, 0, 96, 64);

    for (let y = 0; y < 64; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? '#4a311d' : '#6f4e32';
      ctx.fillRect(0, y, 96, 4);
      ctx.strokeStyle = 'rgba(25, 16, 8, 0.38)';
      ctx.beginPath();
      ctx.moveTo(0, y + 4);
      ctx.quadraticCurveTo(48, y + 6, 96, y + 4);
      ctx.stroke();
    }
    return mainCtx.createPattern(c, 'repeat');
  }
}

export const tilesetCache = new TilesetCache();

export function drawPlatform(ctx: CanvasRenderingContext2D, p: Platform): void {
  tilesetCache.init(ctx);
  const pattern = tilesetCache.getPattern(p.style);
  const bodyHeight = p.hasWalls && p.depth ? p.depth : p.height;

  ctx.save();

  if (p.style === 'world_tree') {
    // Reference Image 5: Lush serrated mossy emerald branch with hanging golden-brown autumn leaves!
    ctx.fillStyle = pattern || '#5c4028';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y + 8, p.width, Math.max(20, bodyHeight - 8), 8);
    ctx.fill();
    ctx.stroke();

    // Hanging golden-autumn & dark-emerald leaf clusters along bottom edge
    for (let lx = p.x + 10; lx < p.x + p.width - 10; lx += 22) {
      const h = 8 + ((lx * 13) % 10);
      ctx.fillStyle = (lx / 22) % 3 === 0 ? '#c97a2b' : '#2d7a2d';
      ctx.beginPath();
      ctx.moveTo(lx - 8, p.y + 18);
      ctx.quadraticCurveTo(lx, p.y + 20 + h, lx + 8, p.y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Vibrant layered emerald grass/moss top ridge (Ref Image 5!)
    drawMossyGrassCap(ctx, p.x, p.y, p.width, '#39b52e', '#74e84a', '#1e6e22', true);
    ctx.restore();
    return;
  }

  if (
    p.style === 'marble' ||
    p.style === 'limestone' ||
    p.style === 'sandstone' ||
    p.style === 'wood_shrine'
  ) {
    const topCap =
      p.style === 'limestone'
        ? '#f5e4be'
        : p.style === 'sandstone'
        ? '#f0c48a'
        : p.style === 'wood_shrine'
        ? '#a85a3a'
        : '#f8f4ea';
    const trimCol =
      p.style === 'limestone'
        ? '#cfa552'
        : p.style === 'sandstone'
        ? '#b86832'
        : p.style === 'wood_shrine'
        ? '#d9483b'
        : '#e0b048';

    ctx.fillStyle = pattern || '#e7dfd0';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y + 4, p.width, bodyHeight - 4, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = topCap;
    ctx.fillRect(p.x - 3, p.y, p.width + 6, 13);
    ctx.strokeRect(p.x - 3, p.y, p.width + 6, 13);

    ctx.fillStyle = trimCol;
    ctx.fillRect(p.x, p.y + 13, p.width, 6);
    ctx.strokeStyle = 'rgba(60, 35, 10, 0.5)';
    ctx.lineWidth = 1.2;
    for (let gx = p.x + 6; gx < p.x + p.width - 8; gx += 18) {
      ctx.strokeRect(gx, p.y + 14.5, 10, 3);
    }

    if (p.style === 'marble' || p.style === 'wood_shrine') {
      for (let ix = p.x + 34; ix < p.x + p.width - 34; ix += 140) {
        ctx.fillStyle = '#48a842';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(ix, p.y + 16, 12, 5, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
    return;
  }

  if (p.style === 'nordic_snow') {
    // Snow-capped dark fjord cliff & Nordic stone!
    ctx.fillStyle = pattern || '#5c6675';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y + 8, p.width, bodyHeight - 8, 5);
    ctx.fill();
    ctx.stroke();

    drawMossyGrassCap(ctx, p.x, p.y, p.width, '#e4f0ff', '#ffffff', '#9eb8db', false);
    ctx.restore();
    return;
  }

  if (p.style === 'ark_timber') {
    // Noah's Ark gopher-wood heavy cedar beams with pitch seams & iron rivets!
    ctx.fillStyle = pattern || '#6b4728';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y + 4, p.width, Math.max(20, bodyHeight - 4), 4);
    ctx.fill();
    ctx.stroke();

    // Top deck plank cap
    ctx.fillStyle = '#9c6838';
    ctx.fillRect(p.x - 2, p.y, p.width + 4, 12);
    ctx.strokeRect(p.x - 2, p.y, p.width + 4, 12);

    // Plank joints & iron nails
    ctx.fillStyle = '#332418';
    for (let bx = p.x + 28; bx < p.x + p.width - 12; bx += 42) {
      ctx.beginPath();
      ctx.moveTo(bx, p.y);
      ctx.lineTo(bx, p.y + 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx - 6, p.y + 6, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (p.style === 'flood_stone') {
    // Sea-slicked submerged ancient limestone with wet turquoise sea-moss crest!
    ctx.fillStyle = pattern || '#386375';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y + 8, p.width, Math.max(22, bodyHeight - 8), 5);
    ctx.fill();
    ctx.stroke();

    drawMossyGrassCap(ctx, p.x, p.y, p.width, '#28a69e', '#6df2df', '#155c61', false);
    ctx.restore();
    return;
  }

  if (p.style === 'wood_bridge') {
    // Ornate wooden rope-and-plank ancient bridge
    ctx.fillStyle = '#8b5a34';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.fillRect(p.x, p.y, p.width, 16);
    ctx.strokeRect(p.x, p.y, p.width, 16);
    for (let bx = p.x + 16; bx < p.x + p.width; bx += 22) {
      ctx.beginPath();
      ctx.moveTo(bx, p.y);
      ctx.lineTo(bx, p.y + 16);
      ctx.stroke();
    }
    // Bridge posts & rope railing
    ctx.strokeStyle = '#d4aa6a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x + 8, p.y - 26);
    ctx.quadraticCurveTo(p.x + p.width / 2, p.y - 12, p.x + p.width - 8, p.y - 26);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // grass_earth (Ref Image 1!) or titan_stone
  const isTitan = p.style === 'titan_stone';
  ctx.fillStyle = pattern || (isTitan ? '#8e5134' : '#6c5633');
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;

  // Craggy cliff body with slight organic overhang
  ctx.beginPath();
  ctx.moveTo(p.x + 2, p.y + 10);
  ctx.lineTo(p.x + p.width - 2, p.y + 10);
  ctx.lineTo(p.x + p.width - 4, p.y + bodyHeight);
  if (!p.hasWalls) {
    // Floating platform craggy underside (just like Maria's floating platform in Ref Image 1!)
    for (let bx = p.x + p.width - 14; bx > p.x + 10; bx -= 24) {
      const dip = ((bx * 17) % 10) + 4;
      ctx.lineTo(bx, p.y + bodyHeight + dip);
      ctx.lineTo(bx - 12, p.y + bodyHeight - 2);
    }
  }
  ctx.lineTo(p.x + 4, p.y + bodyHeight);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ambient occlusion shadow band right beneath grass overhang
  ctx.fillStyle = 'rgba(20, 14, 8, 0.34)';
  ctx.fillRect(p.x + 3, p.y + 15, p.width - 6, 8);

  if (isTitan) {
    // Sun-baked sandstone rim + occasional glowing cyan ancient rune inlay
    drawMossyGrassCap(ctx, p.x, p.y, p.width, '#b57b42', '#e0a967', '#6e4222', false);
    for (let rx = p.x + 50; rx < p.x + p.width - 50; rx += 170) {
      ctx.fillStyle = 'rgba(84, 232, 245, 0.72)';
      ctx.beginPath();
      ctx.moveTo(rx, p.y + 24);
      ctx.lineTo(rx + 6, p.y + 30);
      ctx.lineTo(rx, p.y + 36);
      ctx.lineTo(rx - 6, p.y + 30);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Classic Ref Image 1 lush emerald grass cap!
    drawMossyGrassCap(ctx, p.x, p.y, p.width, '#4ebd38', '#8af252', '#267524', true);
  }

  ctx.restore();
}

function drawMossyGrassCap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  mid: string,
  highlight: string,
  dark: string,
  hasBlades: boolean
): void {
  // Base grass overhang ribbon
  ctx.fillStyle = dark;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 4, y + 2);
  ctx.lineTo(x + w + 4, y + 2);
  ctx.lineTo(x + w + 2, y + 14);
  for (let gx = x + w - 8; gx >= x; gx -= 16) {
    const droop = 14 + ((gx * 7) % 8);
    ctx.lineTo(gx, y + droop);
    ctx.lineTo(gx - 8, y + 12);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright mid grass layer
  ctx.fillStyle = mid;
  ctx.beginPath();
  ctx.roundRect(x - 3, y - 1, w + 6, 11, 4);
  ctx.fill();

  // Luminous sunlit top highlight edge
  ctx.fillStyle = highlight;
  ctx.fillRect(x, y - 1, w, 4);

  // Crisp painterly grass blades & occasional wildflowers poking up (Ref Image 1!)
  if (hasBlades) {
    for (let bx = x + 6; bx < x + w - 6; bx += 14) {
      const h = 4 + ((bx * 19) % 7);
      ctx.fillStyle = (bx / 14) % 2 === 0 ? highlight : mid;
      ctx.beginPath();
      ctx.moveTo(bx - 3, y + 1);
      ctx.lineTo(bx, y - h);
      ctx.lineTo(bx + 3, y + 1);
      ctx.closePath();
      ctx.fill();

      // Occasional tiny sunlit wildflower
      if ((bx * 31) % 11 === 0) {
        ctx.fillStyle = (bx % 2 === 0) ? '#ffe45e' : '#ff94b8';
        ctx.beginPath();
        ctx.arc(bx, y - h - 1, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export function drawLadder(ctx: CanvasRenderingContext2D, l: Ladder, time: number): void {
  ctx.save();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;

  if (l.style === 'rope_ladder') {
    // Iconic Ref Image 1 wooden-rung rope ladder!
    const halfW = 13;
    // Left & right ropes
    ctx.strokeStyle = '#9e7c4c';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(l.x - halfW, l.topY);
    ctx.lineTo(l.x - halfW, l.bottomY);
    ctx.moveTo(l.x + halfW, l.topY);
    ctx.lineTo(l.x + halfW, l.bottomY);
    ctx.stroke();

    // Wooden rungs
    for (let ry = l.topY + 12; ry < l.bottomY - 6; ry += 20) {
      ctx.fillStyle = '#b5844c';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(l.x - halfW - 3, ry - 3, halfW * 2 + 6, 6, 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (l.style === 'vine') {
    // Lush climbing vine for World Tree Canopy
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(l.x, l.topY);
    for (let y = l.topY; y <= l.bottomY; y += 22) {
      ctx.lineTo(l.x + Math.sin(y * 0.05 + time * 0.6) * 4, y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#48b842';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Leaves along vine
    for (let y = l.topY + 14; y < l.bottomY - 10; y += 28) {
      const dir = (y / 28) % 2 === 0 ? 1 : -1;
      ctx.fillStyle = '#79e352';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(l.x + dir * 8, y, 7, 3.5, dir * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Single golden-hemp climbing rope (like the right-side rope in Ref Image 1!)
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(l.x, l.topY);
    ctx.lineTo(l.x, l.bottomY);
    ctx.stroke();
    ctx.strokeStyle = l.style === 'marble_chain' ? '#e5be5c' : '#d6b274';
    ctx.lineWidth = 3.6;
    ctx.stroke();
    for (let y = l.topY + 8; y < l.bottomY; y += 12) {
      ctx.strokeStyle = '#735329';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(l.x - 2, y);
      ctx.lineTo(l.x + 2, y + 4);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawPortal(
  ctx: CanvasRenderingContext2D,
  portal: Portal,
  time: number,
  isPlayerNear: boolean
): void {
  ctx.save();
  ctx.translate(portal.x, portal.y);

  // Iconic MapleStory glowing translucent vertical cyan-white-lavender light pillar (Ref Image 1!)
  const pulse = 1 + Math.sin(time * 4.5) * 0.08;
  const grad = ctx.createLinearGradient(0, 0, 0, -135 * pulse);
  grad.addColorStop(0, 'rgba(215, 250, 255, 0.92)');
  grad.addColorStop(0.35, 'rgba(130, 224, 255, 0.65)');
  grad.addColorStop(0.75, 'rgba(176, 155, 255, 0.28)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-36, 0);
  ctx.quadraticCurveTo(-30, -65, -24, -135 * pulse);
  ctx.lineTo(24, -135 * pulse);
  ctx.quadraticCurveTo(30, -65, 36, 0);
  ctx.closePath();
  ctx.fill();

  // Inner shimmering vertical ribbons
  for (let i = -2; i <= 2; i++) {
    const rx = i * 9 + Math.sin(time * 3 + i) * 3;
    const rh = 75 + Math.sin(time * 4 + i * 1.3) * 28;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(rx - 2, -rh, 4, rh);
  }

  // Radiant base ring
  ctx.fillStyle = 'rgba(235, 252, 255, 0.92)';
  ctx.shadowColor = '#7de8ff';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.ellipse(0, -3, 34 * pulse, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Floating destination sign above portal
  const label = isPlayerNear ? `[▲ UP] ${portal.label}` : portal.label;
  ctx.font = isPlayerNear ? '800 12px "Nunito", sans-serif' : '700 11px "Nunito", sans-serif';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(label).width;
  const ly = -128 + Math.sin(time * 3) * 3;
  ctx.fillStyle = isPlayerNear ? 'rgba(20, 52, 86, 0.92)' : 'rgba(16, 22, 34, 0.72)';
  ctx.strokeStyle = isPlayerNear ? '#7ce8ff' : 'rgba(255, 232, 165, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-tw / 2 - 9, ly - 11, tw + 18, 22, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isPlayerNear ? '#9ff2ff' : '#fff4d4';
  ctx.fillText(label, 0, ly + 4);

  ctx.restore();
}

export function drawMapProp(ctx: CanvasRenderingContext2D, prop: MapProp, time: number): void {
  const s = prop.scale ?? 1;
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.scale((prop.flipX ? -1 : 1) * s, s);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;

  switch (prop.kind) {
    case 'olive_tree':
      drawPaintedTree(ctx, '#4ea843', '#7bd959', '#2b6e29', '#c2b9a7');
      break;
    case 'autumn_tree':
      // Direct Ref Image 1 autumn-orange painted MapleStory tree!
      drawPaintedTree(ctx, '#d96f29', '#f5a638', '#8c3718', '#cfc8bc');
      break;
    case 'cypress_tree':
      drawCypressTree(ctx);
      break;
    case 'temple_helios':
      drawTempleOfHelios(ctx, time);
      break;
    case 'market_stall':
      drawMarketStall(ctx, prop.variant ?? 0);
      break;
    case 'doric_column':
      drawDoricColumn(ctx, false);
      break;
    case 'broken_column':
      drawDoricColumn(ctx, true);
      break;
    case 'griffin_statue':
      drawGriffinStatue(ctx);
      break;
    case 'brazier':
      drawBrazier(ctx, time);
      break;
    case 'signpost':
      drawSignpost(ctx);
      break;
    case 'waterfall':
      drawWaterfall(ctx, time);
      break;
    case 'amphora_cluster':
      drawAmphoraCluster(ctx);
      break;
    case 'rune_obelisk':
      drawRuneObelisk(ctx, time);
      break;
    case 'fountain':
      drawFountain(ctx, time);
      break;
    case 'shrine_arch':
      drawShrineArch(ctx);
      break;
    case 'sky_chariot':
      drawSkyChariot(ctx, time);
      break;
    case 'mailbox_shrine':
      drawMailboxShrine(ctx);
      break;
    case 'titan_head':
      drawTitanHead(ctx);
      break;
    case 'giant_tree_trunk':
      drawGiantTreeTrunk(ctx);
      break;
    case 'bush':
      drawBush(ctx);
      break;
    case 'flower_patch':
      drawFlowerPatch(ctx, time);
      break;
    // Historical Ancient Homeland Props
    case 'judean_sanctuary':
      drawJudeanSanctuary(ctx, time);
      break;
    case 'judean_house':
      drawJudeanHouse(ctx);
      break;
    case 'desert_palm':
      drawDesertPalm(ctx, time);
      break;
    case 'caravan_tent':
      drawCaravanTent(ctx, prop.variant ?? 0);
      break;
    case 'nordic_longhouse':
      drawNordicLonghouse(ctx, time);
      break;
    case 'pine_tree':
      drawPineTree(ctx);
      break;
    case 'egypt_obelisk':
      drawEgyptObelisk(ctx);
      break;
    case 'egypt_pylon':
      drawEgyptPylon(ctx);
      break;
    case 'indian_temple':
      drawIndianTemple(ctx);
      break;
    case 'celtic_dolmen':
      drawCelticDolmen(ctx);
      break;
    case 'torii_gate':
      drawToriiGate(ctx);
      break;
    case 'sakura_tree':
      drawPaintedTree(ctx, '#f799bc', '#ffd1e3', '#c95f89', '#755342');
      break;
    case 'stone_lantern':
      drawStoneLantern(ctx, time);
      break;
    // Great Deluge (Biblical Flood Water World) Props
    case 'noah_ark_hull':
      drawNoahArkHull(ctx, time);
      break;
    case 'valley_bell':
      drawValleyBell(ctx, time);
      break;
    case 'ark_hatch':
      drawArkHatch(ctx, time);
      break;
    case 'storm_beacon':
      drawStormBeacon(ctx, time);
      break;
    case 'dove_shrine':
      drawDoveShrine(ctx, time);
      break;
    case 'covenant_altar':
      drawCovenantAltar(ctx, time);
      break;
    case 'sunken_column':
      drawSunkenColumn(ctx);
      break;
    case 'olive_branch_tree':
      drawPaintedTree(ctx, '#4fa847', '#92e067', '#26692d', '#7d5a3b');
      break;
    case 'sea_kelp':
      drawSeaKelp(ctx, time, prop.variant ?? 0);
      break;
    case 'coral_arch':
      drawCoralArch(ctx, time);
      break;
  }

  ctx.restore();
}

function drawPaintedTree(
  ctx: CanvasRenderingContext2D,
  mid: string,
  light: string,
  dark: string,
  bark: string
): void {
  // Gnarled pale-birch/olive trunk (just like Ref Image 1!)
  ctx.fillStyle = bark;
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.quadraticCurveTo(-13, -45, -10, -105);
  ctx.lineTo(-42, -148);
  ctx.lineTo(-30, -155);
  ctx.lineTo(-4, -122);
  ctx.lineTo(8, -162);
  ctx.lineTo(19, -157);
  ctx.lineTo(12, -110);
  ctx.lineTo(38, -142);
  ctx.lineTo(46, -134);
  ctx.lineTo(16, -90);
  ctx.quadraticCurveTo(16, -42, 26, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bark shadow stripes
  ctx.strokeStyle = 'rgba(72, 62, 50, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -15);
  ctx.lineTo(-2, -95);
  ctx.moveTo(8, -28);
  ctx.lineTo(6, -85);
  ctx.stroke();

  // Lush layered foliage puff clusters
  const puffs = [
    { x: -46, y: -145, r: 34, c: dark },
    { x: 46, y: -138, r: 34, c: dark },
    { x: 0, y: -165, r: 44, c: dark },
    { x: -38, y: -158, r: 31, c: mid },
    { x: 38, y: -152, r: 32, c: mid },
    { x: -4, y: -182, r: 38, c: mid },
    { x: -24, y: -175, r: 24, c: light },
    { x: 18, y: -176, r: 23, c: light },
    { x: -44, y: -162, r: 17, c: light },
    { x: 44, y: -155, r: 16, c: light },
  ];
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  for (const pf of puffs) {
    ctx.fillStyle = pf.c;
    ctx.beginPath();
    ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawCypressTree(ctx: CanvasRenderingContext2D): void {
  // Tall Mediterranean ancient cypress
  ctx.fillStyle = '#6b4a2e';
  ctx.fillRect(-6, -34, 12, 34);
  ctx.strokeRect(-6, -34, 12, 34);

  const g = ctx.createLinearGradient(-18, -190, 18, -30);
  g.addColorStop(0, '#55a846');
  g.addColorStop(0.5, '#307834');
  g.addColorStop(1, '#1d4d24');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -210);
  ctx.bezierCurveTo(24, -155, 28, -65, 16, -26);
  ctx.quadraticCurveTo(0, -18, -16, -26);
  ctx.bezierCurveTo(-28, -65, -24, -155, 0, -210);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawTempleOfHelios(ctx: CanvasRenderingContext2D, time: number): void {
  // Grand Parthenon-style Temple of Helios landmark (520 px wide!)
  // Marble stepped stylobate base
  for (let i = 0; i < 3; i++) {
    const w = 480 - i * 24;
    const y = -12 * (i + 1);
    ctx.fillStyle = i % 2 === 0 ? '#ede5d5' : '#dfd5c3';
    ctx.fillRect(-w / 2, y, w, 12);
    ctx.strokeRect(-w / 2, y, w, 12);
  }

  // Shaded inner sanctum cella
  ctx.fillStyle = '#53474d';
  ctx.fillRect(-175, -248, 350, 212);
  ctx.strokeRect(-175, -248, 350, 212);

  // Golden radiant Helios Sun Altar inside entrance
  const glow = 0.85 + Math.sin(time * 2.5) * 0.15;
  const sunG = ctx.createRadialGradient(0, -130, 8, 0, -130, 85);
  sunG.addColorStop(0, `rgba(255, 238, 150, ${0.85 * glow})`);
  sunG.addColorStop(0.5, `rgba(255, 195, 70, ${0.35 * glow})`);
  sunG.addColorStop(1, 'rgba(255, 195, 70, 0)');
  ctx.fillStyle = sunG;
  ctx.beginPath();
  ctx.arc(0, -130, 85, 0, Math.PI * 2);
  ctx.fill();

  // 6 Fluted Doric Marble Columns
  const colPositions = [-190, -114, -38, 38, 114, 190];
  for (const cx of colPositions) {
    ctx.fillStyle = '#f5efe3';
    ctx.fillRect(cx - 14, -246, 28, 210);
    ctx.strokeRect(cx - 14, -246, 28, 210);
    // Fluting lines
    ctx.strokeStyle = 'rgba(130, 118, 100, 0.45)';
    ctx.lineWidth = 1.3;
    for (let fl = -8; fl <= 8; fl += 5.5) {
      ctx.beginPath();
      ctx.moveTo(cx + fl, -242);
      ctx.lineTo(cx + fl, -40);
      ctx.stroke();
    }
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    // Capital
    ctx.fillStyle = '#efe7d6';
    ctx.fillRect(cx - 20, -256, 40, 11);
    ctx.strokeRect(cx - 20, -256, 40, 11);
  }

  // Entablature & Gold Greek Frieze
  ctx.fillStyle = '#f2eadb';
  ctx.fillRect(-232, -284, 464, 28);
  ctx.strokeRect(-232, -284, 464, 28);
  ctx.fillStyle = '#e0af45';
  ctx.fillRect(-224, -276, 448, 11);

  // Triangular Pediment Roof
  ctx.fillStyle = '#f7f2e8';
  ctx.beginPath();
  ctx.moveTo(-252, -284);
  ctx.lineTo(0, -372);
  ctx.lineTo(252, -284);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner pediment relief (Aegean azure + golden sun emblem!)
  ctx.fillStyle = '#3b73b5';
  ctx.beginPath();
  ctx.moveTo(-202, -292);
  ctx.lineTo(0, -356);
  ctx.lineTo(202, -292);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffd659';
  ctx.beginPath();
  ctx.arc(0, -318, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawMarketStall(ctx: CanvasRenderingContext2D, variant: number): void {
  const awningA = variant % 2 === 0 ? '#c94538' : '#2e72b8';
  const awningB = '#f7f0df';

  // Wooden frame posts
  ctx.fillStyle = '#8c5a32';
  ctx.fillRect(-68, -110, 10, 110);
  ctx.strokeRect(-68, -110, 10, 110);
  ctx.fillRect(58, -110, 10, 110);
  ctx.strokeRect(58, -110, 10, 110);

  // Counter & wares
  ctx.fillStyle = '#b07b48';
  ctx.fillRect(-72, -46, 144, 46);
  ctx.strokeRect(-72, -46, 144, 46);
  ctx.fillStyle = '#d9b57e';
  ctx.fillRect(-76, -52, 152, 10);
  ctx.strokeRect(-76, -52, 152, 10);

  // Potion bottles & amphorae on counter
  const itemColors = ['#e84a5f', '#42a5f5', '#ffd166', '#66bb6a'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = itemColors[i];
    ctx.beginPath();
    ctx.arc(-44 + i * 28, -60, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Striped Mediterranean awning
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? awningA : awningB;
    const x = -78 + i * 26;
    ctx.beginPath();
    ctx.moveTo(x, -126);
    ctx.lineTo(x + 26, -126);
    ctx.lineTo(x + 26, -98);
    ctx.arc(x + 13, -98, 13, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawDoricColumn(ctx: CanvasRenderingContext2D, broken: boolean): void {
  const h = broken ? 95 : 190;
  ctx.fillStyle = '#ece3d3';
  ctx.fillRect(-20, -14, 40, 14);
  ctx.strokeRect(-20, -14, 40, 14);

  ctx.beginPath();
  ctx.moveTo(-14, -14);
  ctx.lineTo(-13, -h);
  if (broken) {
    ctx.lineTo(-4, -h + 12);
    ctx.lineTo(5, -h - 6);
    ctx.lineTo(13, -h + 8);
  } else {
    ctx.lineTo(13, -h);
  }
  ctx.lineTo(14, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!broken) {
    ctx.fillStyle = '#f7f1e6';
    ctx.fillRect(-22, -h - 14, 44, 14);
    ctx.strokeRect(-22, -h - 14, 44, 14);
  }
}

function drawGriffinStatue(ctx: CanvasRenderingContext2D): void {
  // Marble pedestal
  ctx.fillStyle = '#dfd5c4';
  ctx.fillRect(-34, -34, 68, 34);
  ctx.strokeRect(-34, -34, 68, 34);
  ctx.fillStyle = '#e5b74d';
  ctx.fillRect(-28, -28, 56, 6);

  // Carved marble winged griffin silhouette
  ctx.fillStyle = '#f5f0e6';
  // Body
  ctx.beginPath();
  ctx.ellipse(-4, -56, 22, 16, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Majestic wing
  ctx.beginPath();
  ctx.moveTo(-6, -64);
  ctx.quadraticCurveTo(-38, -110, -14, -118);
  ctx.quadraticCurveTo(6, -98, 4, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Eagle head & beak
  ctx.beginPath();
  ctx.arc(16, -78, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e5b74d';
  ctx.beginPath();
  ctx.moveTo(26, -80);
  ctx.lineTo(36, -74);
  ctx.lineTo(25, -71);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawBrazier(ctx: CanvasRenderingContext2D, time: number): void {
  // Bronze tripod stand
  ctx.fillStyle = '#8c6239';
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(-8, -36);
  ctx.lineTo(8, -36);
  ctx.lineTo(16, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bowl
  ctx.fillStyle = '#c99242';
  ctx.beginPath();
  ctx.arc(0, -38, 18, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Animated mythic fire flame
  const flick = Math.sin(time * 12) * 3;
  const g = ctx.createRadialGradient(0, -52, 4, 0, -52, 34);
  g.addColorStop(0, 'rgba(255, 240, 140, 0.75)');
  g.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -52, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ff7b29';
  ctx.beginPath();
  ctx.moveTo(-12, -38);
  ctx.quadraticCurveTo(-14, -64, flick, -74 - Math.abs(flick));
  ctx.quadraticCurveTo(14, -64, 12, -38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffe66d';
  ctx.beginPath();
  ctx.moveTo(-6, -38);
  ctx.quadraticCurveTo(-5, -54, flick * 0.5, -60);
  ctx.quadraticCurveTo(5, -54, 6, -38);
  ctx.closePath();
  ctx.fill();
}

function drawSignpost(ctx: CanvasRenderingContext2D): void {
  // Direct Ref Image 1 ivy-draped wooden directional signpost!
  ctx.fillStyle = '#996034';
  ctx.fillRect(-6, -86, 12, 86);
  ctx.strokeRect(-6, -86, 12, 86);

  // Upper sign arrow pointing right
  ctx.fillStyle = '#b87642';
  ctx.beginPath();
  ctx.moveTo(-26, -78);
  ctx.lineTo(22, -84);
  ctx.lineTo(34, -71);
  ctx.lineTo(22, -58);
  ctx.lineTo(-26, -62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower sign arrow pointing left
  ctx.beginPath();
  ctx.moveTo(26, -50);
  ctx.lineTo(-20, -50);
  ctx.lineTo(-32, -39);
  ctx.lineTo(-20, -28);
  ctx.lineTo(26, -28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lush ivy drape on top-left (Ref Image 1 signature!)
  ctx.fillStyle = '#3da337';
  const leaves = [
    [-22, -76], [-12, -80], [-18, -66], [-8, -68], [-2, -78], [-12, -56],
  ];
  for (const [lx, ly] of leaves) {
    ctx.beginPath();
    ctx.arc(lx, ly, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawWaterfall(ctx: CanvasRenderingContext2D, time: number): void {
  // Animated sunlit azure cascade
  const w = 84;
  const h = 280;
  const g = ctx.createLinearGradient(-w / 2, -h, w / 2, 0);
  g.addColorStop(0, 'rgba(130, 232, 255, 0.85)');
  g.addColorStop(0.5, 'rgba(84, 198, 245, 0.78)');
  g.addColorStop(1, 'rgba(165, 240, 255, 0.85)');
  ctx.fillStyle = g;
  ctx.fillRect(-w / 2, -h, w, h);

  // Animated vertical white foam streaks
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  for (let i = 0; i < 6; i++) {
    const sx = -w / 2 + 8 + i * 13;
    const offset = ((time * 160 + i * 45) % h);
    ctx.fillRect(sx, -h + offset, 4, Math.min(38, h - offset));
  }

  // Foamy splash clouds at bottom
  for (let i = -2; i <= 2; i++) {
    const r = 16 + Math.sin(time * 7 + i * 2) * 3;
    ctx.fillStyle = 'rgba(235, 252, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(i * 18, -4, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAmphoraCluster(ctx: CanvasRenderingContext2D): void {
  const pots = [
    { x: -12, w: 12, h: 28, c: '#c7693e' },
    { x: 10, w: 10, h: 22, c: '#d98a4e' },
  ];
  for (const p of pots) {
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.ellipse(p.x, -p.h * 0.45, p.w, p.h * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(p.x - 4, -p.h - 4, 8, 9);
    ctx.strokeRect(p.x - 4, -p.h - 4, 8, 9);
  }
}

function drawRuneObelisk(ctx: CanvasRenderingContext2D, time: number): void {
  ctx.fillStyle = '#7c7682';
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(-14, -140);
  ctx.lineTo(0, -168);
  ctx.lineTo(14, -140);
  ctx.lineTo(22, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pulsing cyan ancient runes
  const a = 0.6 + Math.sin(time * 3.5) * 0.4;
  ctx.strokeStyle = `rgba(92, 240, 255, ${a})`;
  ctx.lineWidth = 2.6;
  ctx.shadowColor = '#5cf0ff';
  ctx.shadowBlur = 10;
  for (let ry = -35; ry >= -125; ry -= 30) {
    ctx.beginPath();
    ctx.moveTo(0, ry - 8);
    ctx.lineTo(6, ry);
    ctx.lineTo(0, ry + 8);
    ctx.lineTo(-6, ry);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

function drawFountain(ctx: CanvasRenderingContext2D, time: number): void {
  // Marble basin
  ctx.fillStyle = '#eae2d2';
  ctx.beginPath();
  ctx.roundRect(-58, -24, 116, 24, 8);
  ctx.fill();
  ctx.stroke();
  // Water pool
  ctx.fillStyle = '#5ac8f5';
  ctx.fillRect(-52, -26, 104, 7);
  // Center pedestal
  ctx.fillStyle = '#f2eadc';
  ctx.fillRect(-10, -76, 20, 52);
  ctx.strokeRect(-10, -76, 20, 52);
  ctx.beginPath();
  ctx.ellipse(0, -76, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Animated water arcs
  ctx.strokeStyle = 'rgba(180, 242, 255, 0.85)';
  ctx.lineWidth = 3.5;
  const splash = Math.sin(time * 9) * 3;
  ctx.beginPath();
  ctx.moveTo(-2, -80);
  ctx.quadraticCurveTo(-26, -104 + splash, -38, -26);
  ctx.moveTo(2, -80);
  ctx.quadraticCurveTo(26, -104 - splash, 38, -26);
  ctx.stroke();
}

function drawShrineArch(ctx: CanvasRenderingContext2D): void {
  // Ancient marble archway gate
  ctx.fillStyle = '#efe7d8';
  ctx.fillRect(-95, -165, 26, 165);
  ctx.strokeRect(-95, -165, 26, 165);
  ctx.fillRect(69, -165, 26, 165);
  ctx.strokeRect(69, -165, 26, 165);

  ctx.fillStyle = '#f7f1e6';
  ctx.fillRect(-110, -196, 220, 32);
  ctx.strokeRect(-110, -196, 220, 32);
  ctx.fillStyle = '#e0b048';
  ctx.fillRect(-102, -184, 204, 10);
}

function drawSkyChariot(ctx: CanvasRenderingContext2D, time: number): void {
  // Ereve-style winged mythic Sky Chariot floating gently at East Pier!
  const bob = Math.sin(time * 2.2) * 8;
  ctx.save();
  ctx.translate(0, -60 + bob);

  // Feathered wings
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-55, -10, 44, 18, -0.25, 0, Math.PI * 2);
  ctx.ellipse(55, -10, 44, 18, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden hull
  ctx.fillStyle = '#e5b94c';
  ctx.beginPath();
  ctx.moveTo(-58, -12);
  ctx.quadraticCurveTo(0, 34, 58, -12);
  ctx.lineTo(44, -36);
  ctx.lineTo(-44, -36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Azure canopy dome
  ctx.fillStyle = '#3b73b5';
  ctx.beginPath();
  ctx.arc(0, -36, 32, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawMailboxShrine(ctx: CanvasRenderingContext2D): void {
  // Homage to Maria's red mailbox on the floating ledge in Ref Image 1!
  ctx.fillStyle = '#754c29';
  ctx.fillRect(-4, -36, 8, 36);
  ctx.strokeRect(-4, -36, 8, 36);
  ctx.fillStyle = '#d4483b';
  ctx.beginPath();
  ctx.roundRect(-18, -56, 36, 22, 6);
  ctx.fill();
  ctx.stroke();
  // Little golden wing emblem
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  ctx.arc(0, -45, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawTitanHead(ctx: CanvasRenderingContext2D): void {
  // Half-buried ancient mossy Titan sculpture
  ctx.fillStyle = '#a89f91';
  ctx.beginPath();
  ctx.arc(0, -38, 44, Math.PI, 0);
  ctx.lineTo(44, 0);
  ctx.lineTo(-44, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brow & stern eyes
  ctx.fillStyle = '#5c554d';
  ctx.fillRect(-24, -44, 16, 6);
  ctx.fillRect(8, -44, 16, 6);
  // Moss crown
  ctx.fillStyle = '#4e9e42';
  ctx.beginPath();
  ctx.ellipse(-10, -78, 28, 10, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawGiantTreeTrunk(ctx: CanvasRenderingContext2D): void {
  // Foreground decorative gnarled mossy trunk pillar
  const g = ctx.createLinearGradient(-45, 0, 45, 0);
  g.addColorStop(0, '#3a6e38');
  g.addColorStop(0.5, '#599c4a');
  g.addColorStop(1, '#2b522c');
  ctx.fillStyle = g;
  ctx.fillRect(-38, -460, 76, 460);
  ctx.strokeRect(-38, -460, 76, 460);
}

function drawBush(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#388e3c';
  ctx.beginPath();
  ctx.arc(-18, -14, 18, 0, Math.PI * 2);
  ctx.arc(18, -14, 18, 0, Math.PI * 2);
  ctx.arc(0, -24, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6ad455';
  ctx.beginPath();
  ctx.arc(-6, -28, 12, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlowerPatch(ctx: CanvasRenderingContext2D, time: number): void {
  const sway = Math.sin(time * 2.4) * 2;
  const cols = ['#ffeb3b', '#ff80ab', '#80d8ff', '#ffd180'];
  for (let i = -2; i <= 2; i++) {
    const fx = i * 11;
    ctx.strokeStyle = '#388e3c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx, 0);
    ctx.quadraticCurveTo(fx + sway, -9, fx + sway, -16);
    ctx.stroke();
    ctx.fillStyle = cols[(i + 2) % cols.length];
    ctx.beginPath();
    ctx.arc(fx + sway, -17, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ================= HISTORICAL ANCIENT HOMELAND ARCHITECTURE =================

function drawJudeanSanctuary(ctx: CanvasRenderingContext2D, time: number): void {
  // Ancient Jerusalem Golden-Limestone Courtyard Wall, Twin Columns & Golden Menorah Glow!
  for (let i = 0; i < 2; i++) {
    const w = 380 - i * 24;
    ctx.fillStyle = i === 0 ? '#e3c894' : '#f0dbb0';
    ctx.fillRect(-w / 2, -12 * (i + 1), w, 12);
    ctx.strokeRect(-w / 2, -12 * (i + 1), w, 12);
  }
  // Golden Limestone Sanctuary Facade
  ctx.fillStyle = '#efd9ad';
  ctx.fillRect(-165, -240, 330, 216);
  ctx.strokeRect(-165, -240, 330, 216);

  // Carved battlements / merlons along roof parapet
  for (let mx = -162; mx <= 142; mx += 28) {
    ctx.fillStyle = '#f5e4be';
    ctx.fillRect(mx, -256, 18, 16);
    ctx.strokeRect(mx, -256, 18, 16);
  }
  // Central Golden Archway
  ctx.fillStyle = '#473629';
  ctx.beginPath();
  ctx.moveTo(-48, -24);
  ctx.lineTo(-48, -125);
  ctx.arc(0, -125, 48, Math.PI, 0);
  ctx.lineTo(48, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden Menorah emblem glowing gently inside archway!
  const glow = 0.8 + Math.sin(time * 3) * 0.2;
  ctx.strokeStyle = `rgba(255, 224, 96, ${glow})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -45);
  ctx.lineTo(0, -108);
  ctx.moveTo(-16, -45);
  ctx.lineTo(16, -45);
  for (const r of [14, 24, 34]) {
    ctx.arc(0, -96, r, 0, Math.PI, false);
  }
  ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
}

function drawJudeanHouse(ctx: CanvasRenderingContext2D): void {
  // Old-Age Bethlehem / Jerusalem limestone vaulted home with dome & arched doorway
  ctx.fillStyle = '#ebd4a7';
  ctx.fillRect(-85, -135, 170, 135);
  ctx.strokeRect(-85, -135, 170, 135);
  // Vaulted limestone roof dome
  ctx.fillStyle = '#f5e4be';
  ctx.beginPath();
  ctx.arc(0, -135, 58, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Arched doorway & tiny windows
  ctx.fillStyle = '#5c4128';
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(-22, -52);
  ctx.arc(0, -52, 22, Math.PI, 0);
  ctx.lineTo(22, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffdf78';
  ctx.fillRect(-62, -96, 20, 24);
  ctx.strokeRect(-62, -96, 20, 24);
  ctx.fillRect(42, -96, 20, 24);
  ctx.strokeRect(42, -96, 20, 24);
}

function drawDesertPalm(ctx: CanvasRenderingContext2D, time: number): void {
  const sway = Math.sin(time * 1.8) * 5;
  // Curved ringed palm trunk
  ctx.fillStyle = '#9c6e42';
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.quadraticCurveTo(-18, -85, -5 + sway, -185);
  ctx.lineTo(9 + sway, -185);
  ctx.quadraticCurveTo(0, -85, 11, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lush oasis palm fronds
  const cx = 2 + sway;
  const cy = -184;
  const angles = [-2.5, -1.9, -1.2, -0.5, 0.2, 0.8];
  for (const a of angles) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = a < -1 ? '#3b8c3b' : '#58b849';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(38, -22, 72, 10);
    ctx.quadraticCurveTo(34, 2, 0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawCaravanTent(ctx: CanvasRenderingContext2D, variant: number): void {
  const c1 = variant % 2 === 0 ? '#c44635' : '#2a7a59';
  const c2 = '#f7ebd2';
  ctx.fillStyle = c1;
  ctx.beginPath();
  ctx.moveTo(-92, 0);
  ctx.lineTo(-76, -98);
  ctx.lineTo(0, -148);
  ctx.lineTo(76, -98);
  ctx.lineTo(92, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Striped canopy panels
  ctx.fillStyle = c2;
  ctx.beginPath();
  ctx.moveTo(-36, -98);
  ctx.lineTo(0, -148);
  ctx.lineTo(36, -98);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shaded open caravan doorway
  ctx.fillStyle = '#38251a';
  ctx.beginPath();
  ctx.moveTo(-28, 0);
  ctx.lineTo(-16, -72);
  ctx.lineTo(16, -72);
  ctx.lineTo(28, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawNordicLonghouse(ctx: CanvasRenderingContext2D, time: number): void {
  // Carved Viking Timber Mead-Hall with Snow-Dusted Roof & Dragon Gables!
  ctx.fillStyle = '#6b482e';
  ctx.fillRect(-160, -110, 320, 110);
  ctx.strokeRect(-160, -110, 320, 110);

  // Steep pitched wooden roof + snow cap
  ctx.fillStyle = '#473020';
  ctx.beginPath();
  ctx.moveTo(-188, -104);
  ctx.lineTo(0, -238);
  ctx.lineTo(188, -104);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#eaf3ff';
  ctx.beginPath();
  ctx.moveTo(-182, -108);
  ctx.lineTo(0, -238);
  ctx.lineTo(182, -108);
  ctx.lineTo(155, -104);
  ctx.lineTo(0, -214);
  ctx.lineTo(-155, -104);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crossed dragon-prow gable finials
  ctx.strokeStyle = '#d4a348';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-18, -225);
  ctx.lineTo(22, -258);
  ctx.moveTo(18, -225);
  ctx.lineTo(-22, -258);
  ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;

  // Warm glowing hearth doorway
  const glow = 0.8 + Math.sin(time * 5) * 0.2;
  ctx.fillStyle = `rgba(255, 198, 84, ${glow})`;
  ctx.beginPath();
  ctx.roundRect(-28, -76, 56, 76, [18, 18, 0, 0]);
  ctx.fill();
  ctx.stroke();
}

function drawPineTree(ctx: CanvasRenderingContext2D): void {
  // Snow-dusted Nordic Alpine Spruce
  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(-10, -40, 20, 40);
  ctx.strokeRect(-10, -40, 20, 40);

  const tiers = [
    { y: -35, w: 64, h: 66 },
    { y: -84, w: 52, h: 62 },
    { y: -130, w: 38, h: 56 },
  ];
  for (const t of tiers) {
    ctx.fillStyle = '#2a6b48';
    ctx.beginPath();
    ctx.moveTo(0, t.y - t.h);
    ctx.lineTo(t.w, t.y);
    ctx.lineTo(-t.w, t.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Snow cap on bough tip
    ctx.fillStyle = '#eef6ff';
    ctx.beginPath();
    ctx.moveTo(0, t.y - t.h);
    ctx.lineTo(t.w * 0.45, t.y - t.h * 0.52);
    ctx.lineTo(0, t.y - t.h * 0.62);
    ctx.lineTo(-t.w * 0.45, t.y - t.h * 0.52);
    ctx.closePath();
    ctx.fill();
  }
}

function drawEgyptObelisk(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#e0b270';
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.lineTo(-14, -180);
  ctx.lineTo(0, -214);
  ctx.lineTo(14, -180);
  ctx.lineTo(24, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden pyramidion cap
  ctx.fillStyle = '#ffd147';
  ctx.beginPath();
  ctx.moveTo(-14, -180);
  ctx.lineTo(0, -214);
  ctx.lineTo(14, -180);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Carved hieroglyph dashes
  ctx.strokeStyle = '#8c561f';
  ctx.lineWidth = 2;
  for (let y = -35; y >= -155; y -= 22) {
    ctx.strokeRect(-5, y, 10, 9);
  }
}

function drawEgyptPylon(ctx: CanvasRenderingContext2D): void {
  // Monumental Egyptian Sandstone Temple Pylon Gate with Winged Sun Disc
  ctx.fillStyle = '#deb06d';
  // Left battered tower
  ctx.beginPath();
  ctx.moveTo(-145, 0);
  ctx.lineTo(-125, -210);
  ctx.lineTo(-42, -210);
  ctx.lineTo(-34, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right battered tower
  ctx.beginPath();
  ctx.moveTo(34, 0);
  ctx.lineTo(42, -210);
  ctx.lineTo(125, -210);
  ctx.lineTo(145, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lintel with golden winged sun disc!
  ctx.fillStyle = '#e8c07d';
  ctx.fillRect(-52, -162, 104, 34);
  ctx.strokeRect(-52, -162, 104, 34);
  ctx.fillStyle = '#ffd147';
  ctx.beginPath();
  ctx.arc(0, -145, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3b82c4';
  ctx.beginPath();
  ctx.ellipse(-24, -145, 16, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(24, -145, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawIndianTemple(ctx: CanvasRenderingContext2D): void {
  // Ancient Varanasi Carved Sandstone Shikhara Temple Tower!
  ctx.fillStyle = '#e09e58';
  ctx.fillRect(-92, -96, 184, 96);
  ctx.strokeRect(-92, -96, 184, 96);

  // Tiered curved Shikhara spire
  const levels = [
    { w: 76, y: -96, h: 42 },
    { w: 58, y: -138, h: 40 },
    { w: 40, y: -178, h: 38 },
    { w: 22, y: -216, h: 32 },
  ];
  for (const lv of levels) {
    ctx.fillStyle = '#ebae63';
    ctx.beginPath();
    ctx.roundRect(-lv.w, lv.y - lv.h, lv.w * 2, lv.h, 8);
    ctx.fill();
    ctx.stroke();
  }
  // Golden Kalasha finial & saffron pennant
  ctx.fillStyle = '#ffd147';
  ctx.beginPath();
  ctx.arc(0, -258, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff6b2b';
  ctx.beginPath();
  ctx.moveTo(0, -270);
  ctx.lineTo(38, -280);
  ctx.lineTo(0, -290);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ornate arch entrance
  ctx.fillStyle = '#472814';
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(-26, -54);
  ctx.quadraticCurveTo(0, -82, 26, -54);
  ctx.lineTo(26, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawCelticDolmen(ctx: CanvasRenderingContext2D): void {
  // Ancient Mossy Standing Stone Trilithon with Spiral Carvings!
  ctx.fillStyle = '#8e9691';
  ctx.beginPath();
  ctx.roundRect(-72, -138, 34, 138, 8);
  ctx.roundRect(38, -138, 34, 138, 8);
  ctx.fill();
  ctx.stroke();

  // Massive capstone lintel
  ctx.fillStyle = '#9ca39e';
  ctx.beginPath();
  ctx.roundRect(-92, -174, 184, 42, 12);
  ctx.fill();
  ctx.stroke();

  // Lush moss draped over capstone
  ctx.fillStyle = '#4cb848';
  ctx.beginPath();
  ctx.ellipse(-28, -172, 42, 12, -0.05, 0, Math.PI * 2);
  ctx.ellipse(34, -170, 34, 10, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing emerald Celtic spiral rune
  ctx.strokeStyle = '#80ff9f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(-55, -75, 9, 0, Math.PI * 1.75);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(55, -75, 9, 0, Math.PI * 1.75);
  ctx.stroke();
}

function drawToriiGate(ctx: CanvasRenderingContext2D): void {
  // Iconic Vermilion Shinto Torii Gate!
  ctx.fillStyle = '#d93829';
  ctx.fillRect(-74, -172, 18, 172);
  ctx.strokeRect(-74, -172, 18, 172);
  ctx.fillRect(56, -172, 18, 172);
  ctx.strokeRect(56, -172, 18, 172);

  // Lower crossbeam (Nuki)
  ctx.fillRect(-94, -142, 188, 16);
  ctx.strokeRect(-94, -142, 188, 16);

  // Curved upper lintel (Kasagi) with black roof cap
  ctx.beginPath();
  ctx.moveTo(-114, -188);
  ctx.quadraticCurveTo(0, -168, 114, -188);
  ctx.lineTo(106, -164);
  ctx.quadraticCurveTo(0, -152, -106, -164);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#242228';
  ctx.beginPath();
  ctx.moveTo(-118, -196);
  ctx.quadraticCurveTo(0, -176, 118, -196);
  ctx.lineTo(114, -186);
  ctx.quadraticCurveTo(0, -168, -114, -186);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center golden plaque
  ctx.fillStyle = '#1f1c24';
  ctx.fillRect(-14, -164, 28, 24);
  ctx.strokeRect(-14, -164, 28, 24);
  ctx.fillStyle = '#ffd147';
  ctx.fillRect(-4, -158, 8, 12);
}

function drawStoneLantern(ctx: CanvasRenderingContext2D, time: number): void {
  // Carved Japanese Toro Stone Lantern with warm flickering glow!
  ctx.fillStyle = '#9e9c96';
  ctx.fillRect(-14, -12, 28, 12);
  ctx.strokeRect(-14, -12, 28, 12);
  ctx.fillRect(-7, -50, 14, 38);
  ctx.strokeRect(-7, -50, 14, 38);
  ctx.fillRect(-14, -74, 28, 24);
  ctx.strokeRect(-14, -74, 28, 24);

  const glow = 0.75 + Math.sin(time * 8) * 0.25;
  ctx.fillStyle = `rgba(255, 224, 112, ${glow})`;
  ctx.fillRect(-8, -70, 16, 16);

  // Pagoda stone cap
  ctx.fillStyle = '#8a8882';
  ctx.beginPath();
  ctx.moveTo(-24, -72);
  ctx.lineTo(0, -94);
  ctx.lineTo(24, -72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// ================= GREAT DELUGE (BIBLICAL FLOOD WATER WORLD) PROPS & WATER =================

function drawNoahArkHull(ctx: CanvasRenderingContext2D, time: number): void {
  // Monumental classic MapleStory-outlined wooden Ark hull & deckhouse!
  ctx.fillStyle = '#6e4524';
  ctx.beginPath();
  ctx.moveTo(-210, 0);
  ctx.lineTo(-245, -108);
  ctx.lineTo(245, -108);
  ctx.lineTo(210, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horizontal gopher-wood plank strakes
  ctx.strokeStyle = 'rgba(28, 16, 8, 0.55)';
  ctx.lineWidth = 2;
  for (let py = -22; py >= -92; py -= 18) {
    ctx.beginPath();
    ctx.moveTo(-228 + (py + 108) * 0.15, py);
    ctx.lineTo(228 - (py + 108) * 0.15, py);
    ctx.stroke();
  }
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;

  // Upper timber cabin & pitched Ark roof
  ctx.fillStyle = '#85562e';
  ctx.fillRect(-165, -172, 330, 64);
  ctx.strokeRect(-165, -172, 330, 64);

  // Warm lantern-lit Ark windows
  const glow = 0.78 + Math.sin(time * 4.5) * 0.22;
  for (let wx = -125; wx <= 125; wx += 50) {
    ctx.fillStyle = `rgba(255, 224, 120, ${glow})`;
    ctx.fillRect(wx - 11, -152, 22, 22);
    ctx.strokeRect(wx - 11, -152, 22, 22);
  }

  // Sloped cedar gable roof
  ctx.fillStyle = '#523218';
  ctx.beginPath();
  ctx.moveTo(-185, -170);
  ctx.lineTo(0, -212);
  ctx.lineTo(185, -170);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawValleyBell(ctx: CanvasRenderingContext2D, time: number): void {
  // Cedar belfry frame
  ctx.fillStyle = '#734b28';
  ctx.fillRect(-34, -106, 10, 106);
  ctx.strokeRect(-34, -106, 10, 106);
  ctx.fillRect(24, -106, 10, 106);
  ctx.strokeRect(24, -106, 10, 106);
  ctx.fillRect(-44, -116, 88, 14);
  ctx.strokeRect(-44, -116, 88, 14);

  // Swaying ancient bronze warning bell
  const sway = Math.sin(time * 2.4) * 0.08;
  ctx.save();
  ctx.translate(0, -102);
  ctx.rotate(sway);
  ctx.fillStyle = '#e2b346';
  ctx.beginPath();
  ctx.moveTo(-12, 8);
  ctx.quadraticCurveTo(-16, 36, -24, 48);
  ctx.lineTo(24, 48);
  ctx.quadraticCurveTo(16, 36, 12, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Clapper
  ctx.fillStyle = '#4a3219';
  ctx.beginPath();
  ctx.arc(0, 50, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawArkHatch(ctx: CanvasRenderingContext2D, time: number): void {
  // Heavy iron-bound cedar cargo hatch door with pitch seal
  ctx.fillStyle = '#5e3b1f';
  ctx.beginPath();
  ctx.roundRect(-42, -88, 84, 88, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#85552d';
  ctx.fillRect(-34, -80, 68, 72);
  ctx.strokeRect(-34, -80, 68, 72);

  // Iron hinge straps & glowing golden seal ring
  ctx.fillStyle = '#3c404a';
  ctx.fillRect(-34, -64, 68, 9);
  ctx.strokeRect(-34, -64, 68, 9);
  ctx.fillRect(-34, -30, 68, 9);
  ctx.strokeRect(-34, -30, 68, 9);

  const pulse = 0.65 + Math.sin(time * 5) * 0.35;
  ctx.strokeStyle = `rgba(255, 224, 102, ${pulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -45, 11, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStormBeacon(ctx: CanvasRenderingContext2D, time: number): void {
  // Tall stone sea-beacon brazier
  ctx.fillStyle = '#5a7885';
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(-16, -98);
  ctx.lineTo(16, -98);
  ctx.lineTo(26, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#3b4a54';
  ctx.beginPath();
  ctx.moveTo(-30, -112);
  ctx.lineTo(30, -112);
  ctx.lineTo(20, -94);
  ctx.lineTo(-20, -94);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Animated roaring golden storm-flame
  const flick = Math.sin(time * 12) * 5;
  ctx.fillStyle = '#ff7b29';
  ctx.beginPath();
  ctx.moveTo(-20, -112);
  ctx.quadraticCurveTo(-8, -158 + flick, 0, -166 - flick);
  ctx.quadraticCurveTo(14, -150 - flick, 20, -112);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff082';
  ctx.beginPath();
  ctx.moveTo(-10, -112);
  ctx.quadraticCurveTo(0, -142 - flick, 10, -112);
  ctx.closePath();
  ctx.fill();
}

function drawDoveShrine(ctx: CanvasRenderingContext2D, time: number): void {
  // Sunlit white stone pedestal
  ctx.fillStyle = '#f2eadc';
  ctx.fillRect(-26, -14, 52, 14);
  ctx.strokeRect(-26, -14, 52, 14);
  ctx.fillRect(-13, -84, 26, 70);
  ctx.strokeRect(-13, -84, 26, 70);
  ctx.fillRect(-24, -96, 48, 12);
  ctx.strokeRect(-24, -96, 48, 12);

  // Radiant perched white dove with tiny olive twig!
  const bob = Math.sin(time * 3.8) * 3;
  ctx.save();
  ctx.translate(0, -112 + bob);
  // Wing
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-6, -4, 14, 8, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Body & head
  ctx.beginPath();
  ctx.ellipse(2, 2, 13, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(13, -4, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Olive twig in beak
  ctx.strokeStyle = '#3da337';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(19, -3);
  ctx.lineTo(29, -8);
  ctx.stroke();
  ctx.fillStyle = '#5ee04f';
  ctx.beginPath();
  ctx.ellipse(26, -8, 4.5, 2.2, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCovenantAltar(ctx: CanvasRenderingContext2D, time: number): void {
  // Ancient Mount Ararat stacked limestone Covenant Altar
  ctx.fillStyle = '#d9cfb8';
  ctx.fillRect(-52, -16, 104, 16);
  ctx.strokeRect(-52, -16, 104, 16);
  ctx.fillStyle = '#e8dfc9';
  ctx.fillRect(-40, -54, 80, 38);
  ctx.strokeRect(-40, -54, 80, 38);
  ctx.fillStyle = '#f5eedc';
  ctx.fillRect(-48, -66, 96, 12);
  ctx.strokeRect(-48, -66, 96, 12);

  // Golden offering flame & rainbow shimmer
  const flick = Math.sin(time * 9) * 4;
  const g = ctx.createRadialGradient(0, -82, 4, 0, -82, 46);
  g.addColorStop(0, 'rgba(255, 236, 145, 0.72)');
  g.addColorStop(1, 'rgba(255, 236, 145, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, -82, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ff9c38';
  ctx.beginPath();
  ctx.moveTo(-16, -66);
  ctx.quadraticCurveTo(0, -108 + flick, 16, -66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawSunkenColumn(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#7ea3ab';
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(-16, -125);
  ctx.lineTo(-5, -138);
  ctx.lineTo(7, -120);
  ctx.lineTo(16, -130);
  ctx.lineTo(18, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sea-moss drape
  ctx.fillStyle = '#2ea899';
  ctx.beginPath();
  ctx.ellipse(-6, -118, 12, 6, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/**
 * Renders live animated layered MapleStory floodwater waves across Water-World stages!
 */
export function drawFloodWaters(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  waterSurfaceY: number,
  time: number
): void {
  const screenY = waterSurfaceY - camY;
  if (screenY > viewH + 60) return;

  ctx.save();
  // Back deep turquoise wave layer
  const layers = [
    { offsetY: -8, amp: 6, freq: 0.011, speed: 1.5, top: 'rgba(32, 138, 184, 0.52)', bot: 'rgba(14, 56, 98, 0.85)', foam: false },
    { offsetY: 2, amp: 8, freq: 0.015, speed: 2.3, top: 'rgba(46, 178, 214, 0.62)', bot: 'rgba(18, 72, 118, 0.90)', foam: true },
  ];

  for (const L of layers) {
    const baseY = screenY + L.offsetY;
    const grad = ctx.createLinearGradient(0, baseY - 12, 0, Math.max(viewH, baseY + 260));
    grad.addColorStop(0, L.top);
    grad.addColorStop(1, L.bot);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-10, viewH + 20);
    for (let sx = -10; sx <= viewW + 20; sx += 24) {
      const wx = sx + camX;
      const wy = baseY + Math.sin(wx * L.freq + time * L.speed) * L.amp;
      ctx.lineTo(sx, wy);
    }
    ctx.lineTo(viewW + 20, viewH + 20);
    ctx.closePath();
    ctx.fill();

    if (L.foam) {
      ctx.strokeStyle = 'rgba(225, 252, 255, 0.72)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let sx = -10; sx <= viewW + 20; sx += 20) {
        const wx = sx + camX;
        const wy = baseY + Math.sin(wx * L.freq + time * L.speed) * L.amp;
        if (sx === -10) ctx.moveTo(sx, wy);
        else ctx.lineTo(sx, wy);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Renders the radiant Biblical Covenant Rainbow arching across the Mount Ararat sky!
 */
export function drawCovenantRainbow(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  time: number
): void {
  const pulse = 0.24 + Math.sin(time * 1.4) * 0.05;
  const cx = viewW * 0.52;
  const cy = viewH * 0.88;
  const baseR = Math.min(viewW, viewH) * 0.76;
  const bands = [
    'rgba(255, 82, 82, A)',
    'rgba(255, 165, 52, A)',
    'rgba(255, 232, 74, A)',
    'rgba(86, 224, 114, A)',
    'rgba(66, 182, 255, A)',
    'rgba(146, 112, 255, A)',
  ];

  ctx.save();
  ctx.lineWidth = 11;
  bands.forEach((col, i) => {
    ctx.strokeStyle = col.replace('A', pulse.toFixed(3));
    ctx.beginPath();
    ctx.arc(cx, cy, baseR - i * 10, Math.PI * 1.06, Math.PI * 1.94);
    ctx.stroke();
  });
  ctx.restore();
}

function drawSeaKelp(ctx: CanvasRenderingContext2D, time: number, variant: number): void {
  const stalks = variant % 2 === 0 ? [-14, 0, 14] : [-10, 8];
  stalks.forEach((sx, idx) => {
    const h = 95 + ((idx * 29 + variant * 17) % 55);
    const sway = Math.sin(time * 2.2 + idx * 1.3 + variant) * 14;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.quadraticCurveTo(sx + sway * 0.6, -h * 0.5, sx + sway, -h);
    ctx.stroke();

    ctx.strokeStyle = idx % 2 === 0 ? '#1fa88b' : '#28c49e';
    ctx.lineWidth = 5.5;
    ctx.stroke();

    // Glowing sea-frond buds
    ctx.fillStyle = '#7bf5d8';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    for (let fy = -26; fy > -h + 12; fy -= 26) {
      const frac = Math.abs(fy) / h;
      const fx = sx + sway * frac;
      const side = (Math.floor(Math.abs(fy)) / 26) % 2 === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.ellipse(fx + side * 8, fy, 9, 4.2, side * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  });
}

function drawCoralArch(ctx: CanvasRenderingContext2D, time: number): void {
  // Ancient submerged cavern limestone archway with glowing bioluminescent corals!
  ctx.fillStyle = '#336275';
  ctx.beginPath();
  ctx.moveTo(-98, 0);
  ctx.lineTo(-92, -155);
  ctx.quadraticCurveTo(-86, -210, 0, -212);
  ctx.quadraticCurveTo(86, -210, 92, -155);
  ctx.lineTo(98, 0);
  ctx.lineTo(66, 0);
  ctx.lineTo(62, -142);
  ctx.quadraticCurveTo(56, -178, 0, -180);
  ctx.quadraticCurveTo(-56, -178, -62, -142);
  ctx.lineTo(-66, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing coral & turquoise crystals along the arch
  const pulse = 0.72 + Math.sin(time * 3.5) * 0.28;
  const spots: [number, number, string][] = [
    [-76, -98, `rgba(255, 118, 148, ${pulse})`],
    [76, -110, `rgba(98, 245, 232, ${pulse})`],
    [0, -196, `rgba(110, 240, 255, ${pulse})`],
  ];
  for (const [cx, cy, col] of spots) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/**
 * Renders the Underground Underwater Cavern ceiling silhouettes + deep ocean tint + Aqua-Road caustic rays!
 */
export function drawUnderwaterAtmosphere(
  ctx: CanvasRenderingContext2D,
  camX: number,
  viewW: number,
  viewH: number,
  time: number
): void {
  ctx.save();

  // 1. Deep turquoise-sapphire subterranean ocean veil
  const depthGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  depthGrad.addColorStop(0, 'rgba(8, 52, 92, 0.34)');
  depthGrad.addColorStop(0.5, 'rgba(14, 88, 128, 0.24)');
  depthGrad.addColorStop(1, 'rgba(6, 36, 72, 0.42)');
  ctx.fillStyle = depthGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // 2. Shimmering underwater Aqua-Road caustic light shafts swaying from the cavern ceiling!
  ctx.globalCompositeOperation = 'screen';
  const beams = [0.1, 0.28, 0.48, 0.68, 0.86];
  beams.forEach((b, idx) => {
    const sway = Math.sin(time * 1.15 + idx * 1.7) * 32;
    const x = ((b * viewW - camX * 0.12 + viewW * 4) % (viewW + 240)) - 120 + sway;
    const alpha = 0.08 + Math.sin(time * 1.8 + idx) * 0.03;
    const g = ctx.createLinearGradient(x, 0, x + 130, viewH * 0.92);
    g.addColorStop(0, `rgba(135, 248, 255, ${(alpha * 1.8).toFixed(3)})`);
    g.addColorStop(1, 'rgba(90, 225, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 28, 0);
    ctx.lineTo(x + 42, 0);
    ctx.lineTo(x + 165, viewH);
    ctx.lineTo(x + 55, viewH);
    ctx.closePath();
    ctx.fill();
  });

  // 3. Rocky underground submerged cavern roof overhang along top viewport edge!
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(12, 34, 56, 0.68)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let sx = 0; sx <= viewW + 40; sx += 40) {
    const wx = sx + camX * 0.35;
    const stalactite = 22 + Math.sin(wx * 0.015) * 14 + Math.cos(wx * 0.042) * 10;
    ctx.lineTo(sx, stalactite);
  }
  ctx.lineTo(viewW + 40, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}
