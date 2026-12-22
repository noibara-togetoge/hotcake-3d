import * as THREE from 'three';
import { BatterArchetype, CookingState, classifyBatter } from '../types';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

// Deterministic pseudo-random for stable surface patterns
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWoodCounterTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  // Warm honey-maple wood base
  ctx.fillStyle = '#e7c399';
  ctx.fillRect(0, 0, 512, 512);

  const rand = mulberry32(42);
  // Subtle wood planks
  for (let p = 0; p < 4; p++) {
    const y0 = p * 128;
    ctx.fillStyle = p % 2 === 0 ? 'rgba(210,160,108,0.14)' : 'rgba(248,224,190,0.12)';
    ctx.fillRect(0, y0, 512, 128);
    ctx.fillStyle = 'rgba(130,85,45,0.22)';
    ctx.fillRect(0, y0, 512, 2);
  }

  // Flowing wood grain streaks
  for (let i = 0; i < 160; i++) {
    const y = rand() * 512;
    const h = 1 + rand() * 3.5;
    const alpha = 0.04 + rand() * 0.08;
    ctx.fillStyle = rand() > 0.45 ? `rgba(148,96,52,${alpha})` : `rgba(255,240,218,${alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      ctx.lineTo(x, y + Math.sin(x * 0.015 + i) * 3.5);
    }
    ctx.lineTo(512, y + h);
    ctx.lineTo(0, y + h);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

export function createTileWallTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  // Cozy cream tile grout
  ctx.fillStyle = '#ece3d5';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 4;
  const tw = 512 / cols;
  const th = 512 / rows;
  const rand = mulberry32(101);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (tw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * tw + offset + 3;
      const y = r * th + 3;
      const tint = rand();
      ctx.fillStyle = tint < 0.7 ? '#fffaf0' : tint < 0.9 ? '#fdf4e3' : '#f8f2e8';
      ctx.beginPath();
      ctx.roundRect(x, y, tw - 6, th - 6, 5);
      ctx.fill();

      // Subtle glossy highlight on top edge of tile
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(x + 6, y + 4, tw - 18, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 2.2);
  return tex;
}

export function createGinghamTexture(primary = '#f6b9b1', secondary = '#fff8f2'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = primary;
  ctx.globalAlpha = 0.42;
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(i, 0, 32, 256);
    ctx.fillRect(0, i, 256, 32);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

export function createCastIronBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const img = ctx.createImageData(256, 256);
  const rand = mulberry32(777);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 110 + Math.floor(rand() * 38);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

export function createCuteLabelTexture(
  bg: string,
  accent: string,
  title: string,
  subtitle: string,
  icon: string
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Cute stripe header
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 256, 52);
  ctx.fillRect(0, 228, 256, 28);

  // Decorative dots
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let x = 18; x < 256; x += 28) {
    ctx.beginPath();
    ctx.arc(x, 26, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center cream badge
  ctx.fillStyle = '#fffdf8';
  ctx.beginPath();
  ctx.roundRect(22, 66, 212, 146, 20);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#5c3d2e';
  ctx.font = 'bold 42px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText(icon, 128, 120);

  ctx.font = 'bold 26px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText(title, 128, 162);

  ctx.fillStyle = '#9a7562';
  ctx.font = 'bold 16px "M PLUS Rounded 1c", sans-serif';
  ctx.fillText(subtitle, 128, 192);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.45, 'rgba(255,252,245,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================================
// Mouth-watering Dynamic Hotcake Surface Painter
// Paints realistic kissaten-style golden browning, fluffy porous sides,
// popping surface bubbles, or hilarious disasters (charcoal, egg-only, lumps)
// =========================================================================

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpRgb(c1: Rgb, c2: Rgb, t: number): Rgb {
  const k = Math.max(0, Math.min(1, t));
  return {
    r: Math.round(c1.r + (c2.r - c1.r) * k),
    g: Math.round(c1.g + (c2.g - c1.g) * k),
    b: Math.round(c1.b + (c2.b - c1.b) * k),
  };
}

function rgbStr(c: Rgb, alpha = 1): string {
  return `rgba(${c.r},${c.g},${c.b},${alpha})`;
}

// Color ramp from raw batter -> golden-blonde -> kissaten velvet chestnut -> dark -> charcoal
function getBrowningColor(cook: number, archetype: BatterArchetype, isTwinEgg = false): Rgb {
  const raw: Rgb =
    archetype === 'no_egg'
      ? { r: 247, g: 241, b: 224 }
      : archetype === 'milk_only'
        ? { r: 252, g: 250, b: 245 }
        : archetype === 'mix_only'
          ? { r: 248, g: 242, b: 226 }
          : isTwinEgg
            ? { r: 255, g: 223, b: 132 } // Noticeably richer golden custard yellow for Twin Egg!
            : { r: 251, g: 233, b: 184 };

  const pale: Rgb = isTwinEgg ? { r: 248, g: 199, b: 102 } : { r: 241, g: 204, b: 132 };
  const golden: Rgb = isTwinEgg ? { r: 218, g: 134, b: 44 } : { r: 208, g: 126, b: 54 };
  const kissatenPerfect: Rgb = isTwinEgg ? { r: 178, g: 90, b: 22 } : { r: 168, g: 82, b: 26 }; // Deep appetizing café chestnut!
  const darkRoast: Rgb = { r: 96, g: 43, b: 18 };
  const scorched: Rgb = { r: 42, g: 22, b: 14 };
  const charcoal: Rgb = { r: 22, g: 20, b: 20 };

  if (cook <= 0.35) return lerpRgb(raw, pale, cook / 0.35);
  if (cook <= 0.72) return lerpRgb(pale, golden, (cook - 0.35) / 0.37);
  if (cook <= 1.08) return lerpRgb(golden, kissatenPerfect, (cook - 0.72) / 0.36);
  if (cook <= 1.48) return lerpRgb(kissatenPerfect, darkRoast, (cook - 1.08) / 0.4);
  if (cook <= 1.88) return lerpRgb(darkRoast, scorched, (cook - 1.48) / 0.4);
  return lerpRgb(scorched, charcoal, (cook - 1.88) / 0.42);
}

interface Blotch {
  x: number;
  y: number;
  r: number;
  bias: number;
}

export class HotcakeSurfacePainter {
  private topCanvas: HTMLCanvasElement;
  private topCtx: CanvasRenderingContext2D;
  private bottomCanvas: HTMLCanvasElement;
  private bottomCtx: CanvasRenderingContext2D;
  private sideCanvas: HTMLCanvasElement;
  private sideCtx: CanvasRenderingContext2D;

  public topTexture: THREE.CanvasTexture;
  public bottomTexture: THREE.CanvasTexture;
  public sideTexture: THREE.CanvasTexture;

  private blotches: Blotch[] = [];
  private pores: { x: number; y: number; r: number; a: number }[] = [];
  private bubbles: { x: number; y: number; r: number; threshold: number }[] = [];
  private lumps: { x: number; y: number; r: number }[] = [];

  constructor(seed = 2026) {
    [this.topCanvas, this.topCtx] = createCanvas(512, 512);
    [this.bottomCanvas, this.bottomCtx] = createCanvas(512, 512);
    [this.sideCanvas, this.sideCtx] = createCanvas(512, 128);

    this.topTexture = new THREE.CanvasTexture(this.topCanvas);
    this.topTexture.colorSpace = THREE.SRGBColorSpace;
    this.bottomTexture = new THREE.CanvasTexture(this.bottomCanvas);
    this.bottomTexture.colorSpace = THREE.SRGBColorSpace;
    this.sideTexture = new THREE.CanvasTexture(this.sideCanvas);
    this.sideTexture.colorSpace = THREE.SRGBColorSpace;
    this.sideTexture.wrapS = THREE.RepeatWrapping;

    const rand = mulberry32(seed);
    for (let i = 0; i < 42; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * 205;
      this.blotches.push({
        x: 256 + Math.cos(ang) * dist,
        y: 256 + Math.sin(ang) * dist,
        r: 22 + rand() * 58,
        bias: rand() * 2 - 1,
      });
    }
    for (let i = 0; i < 520; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * 238;
      this.pores.push({
        x: 256 + Math.cos(ang) * dist,
        y: 256 + Math.sin(ang) * dist,
        r: 0.9 + rand() * 2.2,
        a: 0.06 + rand() * 0.14,
      });
    }
    for (let i = 0; i < 36; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * 190;
      this.bubbles.push({
        x: 256 + Math.cos(ang) * dist,
        y: 256 + Math.sin(ang) * dist,
        r: 3 + rand() * 7.5,
        threshold: 0.15 + rand() * 0.78,
      });
    }
    for (let i = 0; i < 24; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * 195;
      this.lumps.push({
        x: 256 + Math.cos(ang) * dist,
        y: 256 + Math.sin(ang) * dist,
        r: 6 + rand() * 14,
      });
    }
  }

  public update(state: CookingState, showBubblesOnSideB: boolean): void {
    const archetype = classifyBatter(state);
    this.paintFace(this.bottomCtx, state.sideACook, state, archetype, false);
    this.paintFace(this.topCtx, state.sideBCook, state, archetype, showBubblesOnSideB);
    this.paintSide(this.sideCtx, state, archetype);

    this.topTexture.needsUpdate = true;
    this.bottomTexture.needsUpdate = true;
    this.sideTexture.needsUpdate = true;
  }

  private paintFace(
    ctx: CanvasRenderingContext2D,
    cook: number,
    state: CookingState,
    archetype: BatterArchetype,
    showBubbles: boolean
  ): void {
    const cx = 256;
    const cy = 256;

    // Special visual for Egg-Only (Fried egg / Tamagoyaki!)
    if (archetype === 'egg_only') {
      this.paintEggOnlyFace(ctx, cook, state);
      return;
    }

    // Evenness: proper iron pan seasoning + cooling creates ultra-smooth kissaten velvet browning!
    const evenness =
      0.32 +
      state.oilFilmQuality * 0.42 +
      (state.cooledProperly ? 0.26 : 0) -
      (state.oilAmount < 0.08 ? 0.25 : 0);
    const clampedEven = Math.max(0.08, Math.min(1, evenness));

    // Rim color is slightly lighter & golden (signature hotcake halo!)
    const twin = state.isTwinEgg && state.eggInBowl > 0;
    const rimCook = Math.max(0, cook * 0.45);
    const centerColor = getBrowningColor(cook, archetype, twin);
    const rimColor = getBrowningColor(rimCook, archetype, twin);

    // Base radial gradient
    const grad = ctx.createRadialGradient(cx, cy, 30, cx, cy, 250);
    grad.addColorStop(0, rgbStr(centerColor));
    grad.addColorStop(0.74, rgbStr(centerColor));
    grad.addColorStop(0.89, rgbStr(lerpRgb(centerColor, rimColor, 0.72)));
    grad.addColorStop(1, rgbStr(rimColor));

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle organic browning variation (gentle velvet when evenness is high, blotchy leopard spots when low!)
    if (cook > 0.12) {
      const blotchStrength = (1 - clampedEven * 0.82) * Math.min(1, cook * 0.9);
      for (const b of this.blotches) {
        const localCook = Math.max(0, cook + b.bias * (0.58 * blotchStrength + 0.06));
        const col = getBrowningColor(localCook, archetype, twin);
        const bg = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.r);
        const alpha = (0.12 + blotchStrength * 0.48) * (cook > 1.7 ? 0.65 : 1);
        bg.addColorStop(0, rgbStr(col, alpha));
        bg.addColorStop(1, rgbStr(col, 0));
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Fine velvety Maillard micro-pores (gives genuine tactile appetizing baked texture)
    if (cook > 0.15) {
      const poreAlphaScale = Math.min(1, cook * 0.9);
      for (const p of this.pores) {
        const dark = cook > 1.55 ? 'rgba(8,5,4,' : 'rgba(110,48,14,';
        ctx.fillStyle = `${dark}${(p.a * poreAlphaScale).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle warm golden inner ring right inside the pale edge (kissaten signature!)
    if (cook >= 0.6 && cook <= 1.35 && clampedEven > 0.65) {
      ctx.strokeStyle = 'rgba(255,212,138,0.28)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(cx, cy, 206, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Unmixed flour lumps (chalky white patches if mixProgress < 0.65)
    if (state.mixProgress < 0.68 && state.mixAmount > 0.1) {
      const lumpVis = (0.68 - state.mixProgress) / 0.68;
      for (const l of this.lumps) {
        const lg = ctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, l.r);
        lg.addColorStop(0, `rgba(252,248,236,${(0.75 * lumpVis).toFixed(2)})`);
        lg.addColorStop(1, 'rgba(252,248,236,0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Stuck & torn damage when cooked without an iron-pan oil film!
    if (state.stuckDamage > 0.12 && cook > 0.18) {
      const dmg = Math.min(1, state.stuckDamage);
      const tearCount = Math.max(4, Math.round(5 + dmg * 9));
      for (let i = 0; i < tearCount; i++) {
        const b = this.blotches[(i * 3) % this.blotches.length];
        const rx = b.r * (0.55 + dmg * 0.55);
        const ry = b.r * (0.38 + dmg * 0.45);
        // Dark ragged torn crust border
        ctx.fillStyle = `rgba(92,42,16,${(0.55 * dmg).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, rx * 1.12, ry * 1.12, i * 0.7, 0, Math.PI * 2);
        ctx.fill();
        // Exposed pale ragged crumb interior where skin ripped off onto the skillet!
        ctx.fillStyle = `rgba(248,228,176,${Math.min(0.95, 0.55 + dmg * 0.45).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(b.x + 2, b.y + 1, rx * 0.92, ry * 0.85, i * 0.7, 0, Math.PI * 2);
        ctx.fill();
        // Tiny inner crumb craters
        ctx.fillStyle = `rgba(186,142,84,${(0.35 * dmg).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(b.x - rx * 0.2, b.y, rx * 0.18, 0, Math.PI * 2);
        ctx.arc(b.x + rx * 0.25, b.y + ry * 0.15, rx * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Charcoal ash cracks if burned beyond 1.9
    if (cook > 1.85) {
      const crackIntensity = Math.min(1, (cook - 1.85) / 0.55);
      ctx.strokeStyle = `rgba(62,56,54,${0.55 * crackIntensity})`;
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28);
        ctx.lineTo(cx + Math.cos(a + 0.12) * 115, cy + Math.sin(a + 0.12) * 115);
        ctx.lineTo(cx + Math.cos(a - 0.08) * 195, cy + Math.sin(a - 0.08) * 195);
        ctx.stroke();
      }
    }

    // Surface bubbles (気泡!) on raw top while cooking before flip
    if (showBubbles && cook < 0.25 && state.bubbleProgress > 0.05 && archetype !== 'mix_only') {
      for (const bub of this.bubbles) {
        if (state.bubbleProgress > bub.threshold) {
          const age = Math.min(1, (state.bubbleProgress - bub.threshold) / 0.25);
          const rad = bub.r * (0.45 + age * 0.55);
          // Tiny recessed crater shadow + glossy rim
          ctx.fillStyle = `rgba(175,135,82,${0.48 * age})`;
          ctx.beginPath();
          ctx.arc(bub.x, bub.y, rad, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(255,250,235,${0.7 * age})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(bub.x - 0.8, bub.y - 0.8, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }

  private paintEggOnlyFace(
    ctx: CanvasRenderingContext2D,
    cook: number,
    state: CookingState
  ): void {
    const cx = 256;
    const cy = 256;
    const scrambled = state.mixProgress > 0.25;

    if (scrambled) {
      // Tamagoyaki / golden yellow omelet!
      const rawYolk: Rgb = { r: 253, g: 214, b: 84 };
      const cookedYolk: Rgb = { r: 248, g: 196, b: 56 };
      const browned: Rgb = { r: 176, g: 102, b: 28 };
      const burnt: Rgb = { r: 28, g: 22, b: 18 };
      const base =
        cook < 0.8
          ? lerpRgb(rawYolk, cookedYolk, cook / 0.8)
          : cook < 1.5
            ? lerpRgb(cookedYolk, browned, (cook - 0.8) / 0.7)
            : lerpRgb(browned, burnt, (cook - 1.5) / 0.6);

      ctx.fillStyle = rgbStr(base);
      ctx.fillRect(0, 0, 512, 512);
      // Little omelet folds / brown flecks
      for (const b of this.blotches) {
        ctx.fillStyle = cook > 0.7 ? 'rgba(155,82,18,0.18)' : 'rgba(255,244,185,0.22)';
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.r * 0.8, b.r * 0.35, b.bias, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Sunny-side-up fried egg!
      const whiteBase = cook > 1.75 ? { r: 30, g: 25, b: 22 } : { r: 252, g: 248, b: 238 };
      const edgeTint = cook > 0.85 ? { r: 165, g: 92, b: 32 } : { r: 242, g: 235, b: 218 };
      const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 250);
      grad.addColorStop(0, rgbStr(whiteBase));
      grad.addColorStop(0.8, rgbStr(whiteBase));
      grad.addColorStop(1, rgbStr(edgeTint));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // Plump bright orange-yellow yolk in the center!
      const yolkCol = cook > 1.85 ? { r: 42, g: 30, b: 18 } : { r: 255, g: 178, b: 24 };
      const yGrad = ctx.createRadialGradient(cx - 14, cy - 14, 8, cx, cy, 78);
      yGrad.addColorStop(0, cook > 1.85 ? 'rgb(70,52,32)' : 'rgb(255,222,95)');
      yGrad.addColorStop(0.7, rgbStr(yolkCol));
      yGrad.addColorStop(1, 'rgba(225,130,10,0)');
      ctx.fillStyle = yGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 78, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private paintSide(
    ctx: CanvasRenderingContext2D,
    state: CookingState,
    archetype: BatterArchetype
  ): void {
    const avgCook = (state.sideACook + state.sideBCook) * 0.5;
    const maxCook = Math.max(state.sideACook, state.sideBCook);
    const twin = state.isTwinEgg && state.eggInBowl > 0;

    let crumb: Rgb =
      archetype === 'egg_only'
        ? { r: 252, g: 214, b: 92 }
        : archetype === 'no_egg'
          ? { r: 245, g: 236, b: 212 }
          : twin
            ? { r: 255, g: 216, b: 118 } // Richer custard-yellow fluffy side crumb!
            : { r: 250, g: 226, b: 164 };

    if (maxCook > 1.55) {
      crumb = lerpRgb(crumb, { r: 34, g: 26, b: 22 }, (maxCook - 1.55) / 0.65);
    } else if (avgCook > 0.4) {
      const warmTarget = twin ? { r: 248, g: 196, b: 92 } : { r: 242, g: 204, b: 126 };
      crumb = lerpRgb(crumb, warmTarget, Math.min(1, (avgCook - 0.4) * 0.8));
    }

    const topEdge = getBrowningColor(state.sideBCook * 0.55, archetype, twin);
    const botEdge = getBrowningColor(state.sideACook * 0.55, archetype, twin);

    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, rgbStr(topEdge));
    grad.addColorStop(0.2, rgbStr(crumb));
    grad.addColorStop(0.8, rgbStr(crumb));
    grad.addColorStop(1, rgbStr(botEdge));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    // Delicate fluffy sponge air pockets along the side!
    const rand = mulberry32(999);
    for (let i = 0; i < 240; i++) {
      const x = rand() * 512;
      const y = 16 + rand() * 96;
      const rx = 1.2 + rand() * 3.2;
      const ry = 0.8 + rand() * 2.0;
      ctx.fillStyle = maxCook > 1.7 ? 'rgba(10,8,8,0.35)' : 'rgba(176,126,64,0.16)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
