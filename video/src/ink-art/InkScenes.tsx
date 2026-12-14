import React, { useEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";

import { THEME, VIDEO_HEIGHT, VIDEO_WIDTH } from "../theme";
import { drawInkMist, drawMountainLayer, drawPaperTexture, fbm1D, mulberry32 } from "./noise";

export type InkSceneId = "beiming-kunpeng" | "fuyao-jiuwanli" | "yufang-tiaojiu" | "dashu-wuyong";

const SCENE_META: Record<
  InkSceneId,
  { title: string; subtitle: string; seal: string; quote: string }
> = {
  "beiming-kunpeng": {
    title: "逍遥游",
    subtitle: "北冥有鱼 · 化而为鹏",
    seal: "庄子",
    quote: "怒而飞，其翼若垂天之云",
  },
  "fuyao-jiuwanli": {
    title: "扶摇九万",
    subtitle: "水击三千里 · 去以六月息",
    seal: "内篇",
    quote: "天之苍苍，其正色邪",
  },
  "yufang-tiaojiu": {
    title: "小大之辨",
    subtitle: "蜩与学鸠 · 抢榆枋而止",
    seal: "齐物",
    quote: "小知不及大知，小年不及大年",
  },
  "dashu-wuyong": {
    title: "无用大用",
    subtitle: "树之无何有之乡 · 广莫之野",
    seal: "逍遥",
    quote: "彷徨乎无为其侧，逍遥乎寝卧其下",
  },
};

/** 柔和的马远《水图》风格水墨波涛 */
function drawClassicalWaves(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  horizonY: number,
  frame: number
) {
  ctx.save();
  // 海面墨韵渐变
  const seaGrad = ctx.createLinearGradient(0, horizonY - 20, 0, h);
  seaGrad.addColorStop(0, "rgba(48, 62, 68, 0.04)");
  seaGrad.addColorStop(0.28, "rgba(40, 52, 58, 0.18)");
  seaGrad.addColorStop(0.7, "rgba(28, 34, 38, 0.42)");
  seaGrad.addColorStop(1, "rgba(20, 24, 28, 0.64)");
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, horizonY - 20, w, h - horizonY + 20);

  // 分层水平浪脊（近浓远淡、近宽远密，不交叉）
  const layers = 9;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const yBase = horizonY + Math.pow(t, 1.35) * (h - horizonY - 12);
    const amp = 4 + t * 18;
    const freq = 0.012 - t * 0.0055;
    const speed = 0.35 + t * 0.85;

    ctx.beginPath();
    ctx.moveTo(-20, h + 10);
    for (let x = -20; x <= w + 20; x += 10) {
      const n = fbm1D((x + frame * speed * 2) * freq, 40 + i * 5.3, 4);
      const swell = Math.sin(x * freq * 1.4 + i * 2.1 + frame * 0.02 * speed) * amp * 0.55;
      const y = yBase + (n - 0.5) * amp * 1.8 + swell;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w + 20, h + 10);
    ctx.closePath();

    const waveGrad = ctx.createLinearGradient(0, yBase - amp, 0, yBase + 42 + t * 30);
    waveGrad.addColorStop(0, `rgba(26, 32, 36, ${(0.1 + t * 0.28).toFixed(3)})`);
    waveGrad.addColorStop(0.5, `rgba(34, 42, 46, ${(0.05 + t * 0.12).toFixed(3)})`);
    waveGrad.addColorStop(1, "rgba(34, 42, 46, 0)");
    ctx.fillStyle = waveGrad;
    ctx.fill();

    // 柔和留白水光
    ctx.beginPath();
    for (let x = -20; x <= w + 20; x += 10) {
      const n = fbm1D((x + frame * speed * 2) * freq, 40 + i * 5.3, 4);
      const swell = Math.sin(x * freq * 1.4 + i * 2.1 + frame * 0.02 * speed) * amp * 0.55;
      const y = yBase + (n - 0.5) * amp * 1.8 + swell;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(248, 243, 232, ${(0.18 + t * 0.25).toFixed(2)})`;
    ctx.lineWidth = 0.8 + t * 1.3;
    ctx.stroke();
  }
  ctx.restore();
}

/** 写意泼墨巨鹏（优雅曲线羽翼 + 墨韵晕染，无机械锯齿感） */
function drawCalligraphicPeng(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  tilt: number,
  frame: number,
  opacity = 1
) {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  const flap = Math.sin(frame * 0.05) * 10;

  // 翼周垂天墨云
  drawInkMist(ctx, -30, 12, 360, 85, "36, 40, 44", 0.18, 88, 14);
  drawInkMist(ctx, 80, -24, 300, 75, "50, 62, 68", 0.14, 99, 12);

  // 左巨翼（整片写意浓淡墨弧面 + 柔和飞羽尾梢）
  const leftGrad = ctx.createLinearGradient(-40, 0, -420, -40);
  leftGrad.addColorStop(0, "rgba(22, 20, 18, 0.92)");
  leftGrad.addColorStop(0.55, "rgba(32, 30, 28, 0.78)");
  leftGrad.addColorStop(1, "rgba(48, 46, 44, 0.25)");
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(-8, 4);
  ctx.bezierCurveTo(-110, -72 + flap * 0.3, -255, -108 + flap * 0.8, -430, -54 + flap);
  ctx.bezierCurveTo(-360, -22 + flap * 0.8, -280, -14 + flap * 0.6, -240, 8 + flap * 0.4);
  ctx.bezierCurveTo(-170, 26 + flap * 0.2, -90, 32, -16, 26);
  ctx.closePath();
  ctx.fill();

  // 左翼柔和次级飞羽（顺弧线收束）
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    ctx.fillStyle = `rgba(28, 26, 24, ${(0.52 - t * 0.12).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(-250 - t * 45, -34 - t * 10 + flap * (0.7 + t * 0.1));
    ctx.quadraticCurveTo(
      -355 - t * 38,
      -26 + t * 18 + flap * 0.9,
      -445 - t * 24,
      -12 + t * 30 + flap
    );
    ctx.quadraticCurveTo(
      -350 - t * 30,
      -14 + t * 18 + flap * 0.85,
      -235 - t * 40,
      -18 - t * 6 + flap * 0.65
    );
    ctx.closePath();
    ctx.fill();
  }

  // 右巨翼（向高空舒展）
  const rightGrad = ctx.createLinearGradient(20, 0, 440, -140);
  rightGrad.addColorStop(0, "rgba(20, 18, 16, 0.94)");
  rightGrad.addColorStop(0.58, "rgba(30, 28, 26, 0.80)");
  rightGrad.addColorStop(1, "rgba(48, 46, 44, 0.24)");
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(8, -2);
  ctx.bezierCurveTo(115, -92 + flap * 0.3, 265, -165 + flap * 0.8, 445, -134 + flap);
  ctx.bezierCurveTo(375, -90 + flap * 0.8, 290, -68 + flap * 0.5, 220, -32 + flap * 0.35);
  ctx.bezierCurveTo(145, -2 + flap * 0.2, 72, 16, 10, 20);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    ctx.fillStyle = `rgba(26, 24, 22, ${(0.5 - t * 0.12).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(255 + t * 45, -96 - t * 12 + flap * 0.7);
    ctx.quadraticCurveTo(
      365 + t * 36,
      -96 + t * 16 + flap * 0.9,
      462 + t * 22,
      -88 + t * 28 + flap
    );
    ctx.quadraticCurveTo(
      355 + t * 28,
      -82 + t * 16 + flap * 0.85,
      238 + t * 40,
      -76 - t * 8 + flap * 0.65
    );
    ctx.closePath();
    ctx.fill();
  }

  // 鹏身、修长昂首与飘逸尾羽
  ctx.fillStyle = "rgba(18, 16, 14, 0.95)";
  ctx.beginPath();
  ctx.moveTo(88, -32); // 尖喙
  ctx.quadraticCurveTo(60, -34, 42, -16);
  ctx.quadraticCurveTo(14, 0, -24, 16);
  ctx.quadraticCurveTo(-86, 46, -188, 92); // 飘逸尾羽尖
  ctx.quadraticCurveTo(-112, 68, -42, 40);
  ctx.quadraticCurveTo(12, 24, 48, 2);
  ctx.quadraticCurveTo(68, -14, 88, -32);
  ctx.closePath();
  ctx.fill();

  // 淡墨长尾飘带
  ctx.strokeStyle = "rgba(38, 36, 34, 0.36)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-78, 44);
  ctx.bezierCurveTo(-135, 76, -185, 92, -245, 108);
  ctx.stroke();

  ctx.restore();
}

function renderBeimingKunpeng(ctx: CanvasRenderingContext2D, w: number, h: number, frame: number) {
  drawPaperTexture(ctx, w, h, 11);

  // 朱砂淡日（清雅不刺眼）
  const sunX = w * 0.76;
  const sunY = h * 0.22;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 82);
  sunGlow.addColorStop(0, "rgba(184, 59, 46, 0.52)");
  sunGlow.addColorStop(0.52, "rgba(184, 59, 46, 0.36)");
  sunGlow.addColorStop(0.64, "rgba(184, 59, 46, 0.08)");
  sunGlow.addColorStop(1, "rgba(184, 59, 46, 0)");
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 82, 0, Math.PI * 2);
  ctx.fill();

  // 远山三叠 + 云带留白
  drawMountainLayer(ctx, w, h, {
    baseY: 485,
    amplitude: 180,
    freq: 0.0021,
    seed: 1.4,
    topColor: "rgba(65, 99, 83, 0.26)",
    bottomColor: "rgba(65, 99, 83, 0.04)",
    xOffset: frame * 0.12,
  });
  drawInkMist(ctx, w * 0.45, 465, 580, 68, "248, 243, 232", 0.72, 19, 16);
  drawMountainLayer(ctx, w, h, {
    baseY: 530,
    amplitude: 145,
    freq: 0.0029,
    seed: 4.8,
    topColor: "rgba(44, 50, 52, 0.44)",
    bottomColor: "rgba(44, 50, 52, 0.08)",
    xOffset: frame * 0.24,
  });
  drawInkMist(ctx, w * 0.55, 520, 620, 56, "248, 243, 232", 0.7, 25, 16);

  // 古画海浪
  drawClassicalWaves(ctx, w, h, 515, frame);

  // 巨鹏展翅
  drawCalligraphicPeng(ctx, w * 0.49, h * 0.35, 0.86, -0.06, frame);
}

function renderFuyaoJiuwanli(ctx: CanvasRenderingContext2D, w: number, h: number, frame: number) {
  drawPaperTexture(ctx, w, h, 23);

  // 天之苍苍：上方极淡石青墨韵
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, "rgba(48, 76, 88, 0.28)");
  sky.addColorStop(0.45, "rgba(65, 99, 83, 0.1)");
  sky.addColorStop(1, "rgba(248, 243, 232, 0)");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h * 0.75);

  // 极远山海（高空俯瞰）
  drawMountainLayer(ctx, w, h, {
    baseY: 645,
    amplitude: 85,
    freq: 0.0038,
    seed: 12.1,
    topColor: "rgba(48, 56, 60, 0.38)",
    bottomColor: "rgba(48, 56, 60, 0.06)",
  });
  drawClassicalWaves(ctx, w, h, 615, frame);

  // 宽阔泼墨云气旋（写意云龙风势，而非细铁丝螺旋）
  ctx.save();
  for (let band = 0; band < 7; band++) {
    const t = band / 6;
    const cy = h * 0.86 - t * h * 0.62;
    const cx = w * 0.48 + Math.sin(t * 2.8 + 0.5) * 75 + t * 55;
    const rx = 110 + t * 240;
    const ry = 28 + t * 34;

    // 淡墨气流弧
    drawInkMist(ctx, cx, cy, rx, ry, "42, 52, 58", 0.13 + (1 - t) * 0.08, 310 + band, 10);
    // 留白云带
    drawInkMist(ctx, cx - rx * 0.22, cy - 12, rx * 0.9, ry * 0.75, "248, 243, 232", 0.65, 340 + band, 10);

    // 柔和风势飞白弧线
    ctx.strokeStyle = `rgba(38, 44, 48, ${(0.22 - t * 0.08).toFixed(3)})`;
    ctx.lineWidth = 2.6 - t * 1.1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.82, ry * 0.62, -0.14, Math.PI * 0.15, Math.PI * 1.15);
    ctx.stroke();
  }
  ctx.restore();

  // 乘风直上之大鹏
  drawCalligraphicPeng(ctx, w * 0.56, h * 0.25, 0.62, -0.18, frame);
}

/** 自然分叉墨枝（锥形曲线 + 节疤粗细变化，非圆点串） */
function drawInkBranch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  depth: number,
  rand: () => number,
  gnarled: boolean,
  tips: Array<{ x: number; y: number; r: number }>
) {
  if (depth <= 0 || length < 12) return;

  const segs = 5;
  let cx = x;
  let cy = y;
  let ca = angle;
  let cw = width;

  for (let i = 0; i < segs; i++) {
    ca += (rand() - 0.5) * (gnarled ? 0.34 : 0.16);
    const nx = cx + Math.cos(ca) * (length / segs);
    const ny = cy + Math.sin(ca) * (length / segs);
    const nw = cw * 0.88;

    const px = -Math.sin(ca);
    const py = Math.cos(ca);

    ctx.fillStyle = depth >= 3 ? "rgba(26, 22, 18, 0.92)" : "rgba(38, 34, 30, 0.82)";
    ctx.beginPath();
    ctx.moveTo(cx + px * cw * 0.5, cy + py * cw * 0.5);
    ctx.lineTo(nx + px * nw * 0.5, ny + py * nw * 0.5);
    ctx.lineTo(nx - px * nw * 0.5, ny - py * nw * 0.5);
    ctx.lineTo(cx - px * cw * 0.5, cy - py * cw * 0.5);
    ctx.closePath();
    ctx.fill();

    cx = nx;
    cy = ny;
    cw = nw;
  }

  if (depth <= 2) {
    tips.push({ x: cx, y: cy, r: 26 + rand() * 26 });
  }

  const count = depth >= 4 ? 3 : 2;
  for (let b = 0; b < count; b++) {
    const spread = gnarled
      ? (b - (count - 1) / 2) * 0.68 + (rand() - 0.5) * 0.28
      : (b === 0 ? -0.4 : 0.36) + (rand() - 0.5) * 0.2;
    drawInkBranch(
      ctx,
      cx,
      cy,
      ca + spread,
      length * (0.65 + rand() * 0.15),
      cw * 0.82,
      depth - 1,
      rand,
      gnarled,
      tips
    );
  }
}

function renderYufangTiaojiu(ctx: CanvasRenderingContext2D, w: number, h: number, frame: number) {
  drawPaperTexture(ctx, w, h, 37);

  // 左上方极淡远空大鹏翼影（小大尺度对比）
  drawCalligraphicPeng(ctx, w * 0.34, h * 0.23, 0.4, -0.1, frame, 0.15);

  // 远山极淡青黛留白
  drawMountainLayer(ctx, w, h, {
    baseY: 635,
    amplitude: 110,
    freq: 0.0022,
    seed: 22.3,
    topColor: "rgba(65, 99, 83, 0.18)",
    bottomColor: "rgba(65, 99, 83, 0.02)",
  });

  // 右侧伸出的榆枋古枝
  const rand = mulberry32(707);
  const tips: Array<{ x: number; y: number; r: number }> = [];
  drawInkBranch(ctx, w + 18, h * 0.6, Math.PI + 0.14, 240, 26, 4, rand, false, tips);

  // 写意墨叶与淡竹青晕染
  for (const tip of tips) {
    drawInkMist(ctx, tip.x, tip.y, tip.r * 1.4, tip.r * 0.9, "58, 86, 72", 0.12, Math.floor(tip.x), 4);
    for (let k = 0; k < 6; k++) {
      const lx = tip.x + (rand() - 0.5) * tip.r * 2.0;
      const ly = tip.y + (rand() - 0.5) * tip.r * 1.5;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle =
        rand() > 0.4
          ? `rgba(46, 72, 60, ${(0.24 + rand() * 0.36).toFixed(2)})`
          : `rgba(34, 32, 28, ${(0.24 + rand() * 0.32).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.quadraticCurveTo(0, -6.5, 14, 0);
      ctx.quadraticCurveTo(0, 6.5, -14, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  // 枝头两只写意小雀仰望远鹏
  const drawInkBird = (x: number, y: number, s: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-s, s);
    // 腹羽淡墨
    ctx.fillStyle = "rgba(64, 58, 52, 0.55)";
    ctx.beginPath();
    ctx.ellipse(-2, 4, 17, 11, -0.25, 0, Math.PI * 2);
    ctx.fill();
    // 背羽浓墨
    ctx.fillStyle = "rgba(24, 20, 18, 0.9)";
    ctx.beginPath();
    ctx.ellipse(2, -3, 18, 9, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // 头部仰视
    ctx.beginPath();
    ctx.arc(16, -12, 8.2, 0, Math.PI * 2);
    ctx.fill();
    // 尖喙
    ctx.beginPath();
    ctx.moveTo(22, -14);
    ctx.lineTo(31, -18);
    ctx.lineTo(23, -10);
    ctx.closePath();
    ctx.fill();
    // 俏尾
    ctx.strokeStyle = "rgba(22, 18, 16, 0.88)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-15, 4);
    ctx.lineTo(-34, 15);
    ctx.stroke();
    ctx.restore();
  };
  drawInkBird(w * 0.72, h * 0.52, 1.05);
  drawInkBird(w * 0.62, h * 0.45, 0.9);
}

function renderDashuWuyong(ctx: CanvasRenderingContext2D, w: number, h: number) {
  drawPaperTexture(ctx, w, h, 59);

  // 广莫之野：远山叠翠与浩渺雾岚
  drawMountainLayer(ctx, w, h, {
    baseY: 485,
    amplitude: 130,
    freq: 0.0017,
    seed: 9.2,
    topColor: "rgba(65, 99, 83, 0.24)",
    bottomColor: "rgba(65, 99, 83, 0.03)",
  });
  drawInkMist(ctx, w * 0.5, 485, 640, 72, "248, 243, 232", 0.74, 501, 16);
  drawMountainLayer(ctx, w, h, {
    baseY: 565,
    amplitude: 95,
    freq: 0.0026,
    seed: 15.6,
    topColor: "rgba(56, 52, 46, 0.3)",
    bottomColor: "rgba(56, 52, 46, 0.04)",
  });
  drawInkMist(ctx, w * 0.5, 575, 620, 62, "248, 243, 232", 0.68, 505, 14);

  // 柔和墨坡（无尖锐斜线）
  const hillGrad = ctx.createLinearGradient(0, 565, 0, h);
  hillGrad.addColorStop(0, "rgba(68, 60, 48, 0.24)");
  hillGrad.addColorStop(0.55, "rgba(48, 42, 34, 0.42)");
  hillGrad.addColorStop(1, "rgba(32, 28, 22, 0.58)");
  ctx.fillStyle = hillGrad;
  ctx.beginPath();
  ctx.moveTo(0, 615);
  ctx.bezierCurveTo(w * 0.28, 555, w * 0.55, 565, w * 0.78, 605);
  ctx.quadraticCurveTo(w * 0.92, 622, w, 600);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // 盘根大樗：树根扎入土坡（宽大根盘 + 盘曲苍干）
  ctx.fillStyle = "rgba(26, 22, 18, 0.92)";
  ctx.beginPath();
  ctx.moveTo(w * 0.34, 622); // 左展老根
  ctx.quadraticCurveTo(w * 0.38, 588, w * 0.385, 520);
  ctx.bezierCurveTo(w * 0.37, 468, w * 0.41, 425, w * 0.415, 375);
  ctx.lineTo(w * 0.448, 378);
  ctx.bezierCurveTo(w * 0.455, 430, w * 0.428, 478, w * 0.442, 535);
  ctx.quadraticCurveTo(w * 0.458, 592, w * 0.5, 625); // 右展老根
  ctx.quadraticCurveTo(w * 0.42, 636, w * 0.34, 622);
  ctx.closePath();
  ctx.fill();

  // 树根周围苔石
  ctx.fillStyle = "rgba(44, 40, 34, 0.65)";
  ctx.beginPath();
  ctx.ellipse(w * 0.35, 622, 46, 16, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.55, 606, 42, 14, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // 扭曲虬枝与繁茂墨叶云冠
  const rand = mulberry32(909);
  const tips: Array<{ x: number; y: number; r: number }> = [];
  drawInkBranch(ctx, w * 0.42, 385, -Math.PI * 0.72, 132, 26, 4, rand, true, tips);
  drawInkBranch(ctx, w * 0.432, 388, -Math.PI * 0.46, 142, 24, 4, rand, true, tips);
  drawInkBranch(ctx, w * 0.445, 408, -Math.PI * 0.16, 148, 24, 4, rand, true, tips);

  // 柔和墨团叶冠 + 写意点苔
  for (const tip of tips) {
    drawInkMist(ctx, tip.x, tip.y, tip.r * 2.1, tip.r * 1.15, "36, 54, 44", 0.22, Math.floor(tip.x + tip.y), 6);
    for (let k = 0; k < 12; k++) {
      const lx = tip.x + (rand() - 0.5) * tip.r * 2.9;
      const ly = tip.y + (rand() - 0.5) * tip.r * 1.6;
      ctx.fillStyle =
        rand() > 0.35
          ? `rgba(30, 38, 32, ${(0.28 + rand() * 0.42).toFixed(2)})`
          : `rgba(60, 92, 76, ${(0.22 + rand() * 0.32).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 8 + rand() * 10, 3.5 + rand() * 4, (rand() - 0.5) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 树下宽袍隐士（坐卧石旁，写意长袖与发髻）
  ctx.save();
  ctx.translate(w * 0.55, 594);
  // 宽袍大袖
  ctx.fillStyle = "rgba(30, 26, 22, 0.85)";
  ctx.beginPath();
  ctx.moveTo(-22, 4);
  ctx.quadraticCurveTo(-14, -22, 0, -24);
  ctx.quadraticCurveTo(16, -20, 24, 2);
  ctx.quadraticCurveTo(4, 10, -22, 4);
  ctx.closePath();
  ctx.fill();
  // 头部与发髻
  ctx.beginPath();
  ctx.arc(1, -31, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-2, -37, 2.8, 0, Math.PI * 2);
  ctx.fill();
  // 留白衣褶一笔
  ctx.strokeStyle = "rgba(248, 243, 232, 0.55)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-4, -20);
  ctx.quadraticCurveTo(4, -8, 12, 2);
  ctx.stroke();
  ctx.restore();
}

/** 绝对不重叠的竖排单字列 */
const VerticalColumn: React.FC<{
  text: string;
  fontSize: number;
  color: string;
  gap?: number;
  fontWeight?: number;
}> = ({ text, fontSize, color, gap = 6, fontWeight = 400 }) => (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap,
      fontFamily: THEME.fontClassical,
      fontSize,
      fontWeight,
      color,
      lineHeight: 1.05,
      textShadow: "0 2px 10px rgba(248, 243, 232, 0.9)",
    }}
  >
    {[...text].map((ch, idx) => (
      <span key={idx}>{ch}</span>
    ))}
  </div>
);

export const InkArtScene: React.FC<{ sceneId: InkSceneId }> = ({ sceneId }) => {
  const frame = useCurrentFrame();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const meta = SCENE_META[sceneId];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
    if (sceneId === "beiming-kunpeng") renderBeimingKunpeng(ctx, VIDEO_WIDTH, VIDEO_HEIGHT, frame);
    else if (sceneId === "fuyao-jiuwanli") renderFuyaoJiuwanli(ctx, VIDEO_WIDTH, VIDEO_HEIGHT, frame);
    else if (sceneId === "yufang-tiaojiu") renderYufangTiaojiu(ctx, VIDEO_WIDTH, VIDEO_HEIGHT, frame);
    else renderDashuWuyong(ctx, VIDEO_WIDTH, VIDEO_HEIGHT);
  }, [sceneId, frame]);

  return (
    <AbsoluteFill>
      {/* 宣纸晕染滤镜：让边缘自然微渗入宣纸 */}
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <filter id="inkBleed" x="-2%" y="-2%" width="104%" height="104%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
        <canvas
          ref={canvasRef}
          width={VIDEO_WIDTH}
          height={VIDEO_HEIGHT}
          style={{
            width: "100%",
            height: "100%",
            transform: "scale(1.015)",
            filter: "url(#inkBleed)",
          }}
        />
      </div>

      {/* 古画细框 */}
      <div
        style={{
          position: "absolute",
          inset: 18,
          border: "1px solid rgba(112, 61, 32, 0.24)",
          pointerEvents: "none",
        }}
      />

      {/* 左上竖排题跋 + 朱砂印（零重叠） */}
      <div
        style={{
          position: "absolute",
          top: 44,
          left: 48,
          display: "flex",
          flexDirection: "row-reverse",
          alignItems: "flex-start",
          gap: 18,
          pointerEvents: "none",
        }}
      >
        <VerticalColumn text={meta.title} fontSize={50} color="#1E1915" gap={8} fontWeight={700} />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
            marginTop: 6,
          }}
        >
          <VerticalColumn text={meta.subtitle} fontSize={17} color="#52463A" gap={4} />
          <div
            style={{
              padding: "6px 6px",
              border: `2px solid ${THEME.vermilion}`,
              borderRadius: 3,
              backgroundColor: "rgba(184, 59, 46, 0.08)",
            }}
          >
            <VerticalColumn text={meta.seal} fontSize={15} color={THEME.vermilion} gap={2} fontWeight={700} />
          </div>
        </div>
      </div>

      {/* 右下原文题句 */}
      <div
        style={{
          position: "absolute",
          right: 44,
          bottom: 34,
          padding: "8px 20px",
          backgroundColor: "rgba(248, 243, 232, 0.78)",
          borderRight: `3px solid ${THEME.vermilion}`,
          fontFamily: THEME.fontClassical,
          fontSize: 21,
          color: "#231C14",
          letterSpacing: "0.14em",
        }}
      >
        {meta.quote}
      </div>
    </AbsoluteFill>
  );
};
