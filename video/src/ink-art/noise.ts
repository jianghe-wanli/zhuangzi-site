// 确定性伪随机与 1D/2D 分形布朗运动（FBM），用于水墨山脊、云气、宣纸纤维与笔触抖动

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash1(n: number, seed: number): number {
  const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function noise1D(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash1(i, seed) * (1 - u) + hash1(i + 1, seed) * u;
}

export function fbm1D(x: number, seed: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    value += amp * noise1D(x * freq, seed + o * 17.3);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return value / norm;
}

export function drawPaperTexture(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 42) {
  // 温暖宣纸底色
  const bg = ctx.createRadialGradient(w * 0.48, h * 0.42, 60, w * 0.5, h * 0.5, w * 0.78);
  bg.addColorStop(0, "#F8F3E8");
  bg.addColorStop(0.58, "#EFE7D6");
  bg.addColorStop(1, "#DFD3BC");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 宣纸细微纤维与墨点肌理
  const rand = mulberry32(seed);
  ctx.save();
  for (let i = 0; i < 900; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 6 + rand() * 26;
    const ang = rand() * Math.PI * 2;
    ctx.strokeStyle = rand() > 0.5 ? "rgba(120, 98, 72, 0.035)" : "rgba(255, 252, 244, 0.08)";
    ctx.lineWidth = 0.5 + rand() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  // 柔和茶色晕染斑块（古纸岁月感）
  for (let i = 0; i < 14; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 90 + rand() * 220;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(155, 128, 92, 0.045)");
    g.addColorStop(1, "rgba(155, 128, 92, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawInkMist(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  alpha: number,
  seed: number,
  puffs = 12
) {
  const rand = mulberry32(seed);
  ctx.save();
  for (let i = 0; i < puffs; i++) {
    const ox = (rand() - 0.5) * rx * 1.4;
    const oy = (rand() - 0.5) * ry * 1.1;
    const pr = (0.35 + rand() * 0.65) * Math.max(rx, ry) * 0.65;
    const g = ctx.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, pr);
    g.addColorStop(0, `rgba(${color}, ${alpha * (0.45 + rand() * 0.55)})`);
    g.addColorStop(0.55, `rgba(${color}, ${alpha * 0.22})`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawMountainLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: {
    baseY: number;
    amplitude: number;
    freq: number;
    seed: number;
    topColor: string;
    bottomColor: string;
    ridgeInk?: string;
    cunStrokes?: boolean;
    xOffset?: number;
  }
) {
  const { baseY, amplitude, freq, seed, topColor, bottomColor, ridgeInk, cunStrokes, xOffset = 0 } = opts;
  const pts: Array<{ x: number; y: number }> = [];
  const step = 6;
  for (let x = -20; x <= w + 20; x += step) {
    const n1 = fbm1D((x + xOffset) * freq, seed, 5);
    // 尖峰塑形：让山峰既有险峻又有平缓起伏
    const ridge = 1 - Math.abs(n1 * 2 - 1);
    const shaped = Math.pow(ridge, 1.35) * 0.65 + n1 * 0.35;
    const y = baseY - shaped * amplitude;
    pts.push({ x, y });
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0]!.x, h + 10);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.lineTo(pts[pts.length - 1]!.x, h + 10);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, baseY - amplitude, 0, Math.min(h, baseY + amplitude * 0.75));
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.65, bottomColor);
  grad.addColorStop(1, "rgba(244, 239, 227, 0)");
  ctx.fillStyle = grad;
  ctx.fill();

  // 山脊浓墨勾勒
  if (ridgeInk) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i]!.x, pts[i]!.y);
      else ctx.lineTo(pts[i]!.x, pts[i]!.y);
    }
    ctx.strokeStyle = ridgeInk;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // 披麻皴（细密斜向墨笔肌理）
  if (cunStrokes) {
    const rand = mulberry32(Math.floor(seed * 997));
    ctx.save();
    ctx.clip();
    for (let i = 4; i < pts.length - 4; i += 2) {
      const p = pts[i]!;
      const slope = pts[i + 1]!.y - pts[i - 1]!.y;
      const count = 2 + Math.floor(rand() * 3);
      for (let k = 0; k < count; k++) {
        const sx = p.x + (rand() - 0.5) * 14;
        const sy = p.y + 6 + rand() * amplitude * 0.42;
        const len = 18 + rand() * 36;
        const dir = slope >= 0 ? 0.55 : -0.55;
        ctx.strokeStyle = `rgba(34, 30, 26, ${0.05 + rand() * 0.11})`;
        ctx.lineWidth = 0.8 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + dir * len * 0.5, sy + len * 0.45, sx + dir * len, sy + len);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawBrushStroke(
  ctx: CanvasRenderingContext2D,
  points: Array<{ x: number; y: number; w: number }>,
  color: string,
  dryness = 0.25,
  seed = 1
) {
  if (points.length < 2) return;
  const rand = mulberry32(seed);
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(2, Math.ceil(dist / 2.2));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const r = (a.w + (b.w - a.w) * t) * 0.5;
      if (dryness > 0 && rand() < dryness * 0.35) continue;
      ctx.beginPath();
      ctx.ellipse(
        x + (rand() - 0.5) * r * 0.22,
        y + (rand() - 0.5) * r * 0.22,
        Math.max(0.6, r * (0.85 + rand() * 0.3)),
        Math.max(0.6, r * (0.7 + rand() * 0.35)),
        rand() * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
  ctx.restore();
}
