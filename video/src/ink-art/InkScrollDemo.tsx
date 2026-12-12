import React, { useEffect, useRef } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import "../calligraphy.css";
import { VIDEO_HEIGHT, VIDEO_WIDTH } from "../theme";
import { mulberry32 } from "./noise";

const CALLIGRAPHY_FONT = '"Ma Shan Zheng", "Zhuangzi Serif", serif';
const CLASSICAL_FONT = '"ZCOOL XiaoWei", "Zhuangzi Serif", serif';

/**
 * 宣纸暗角底纹（参考古画宣纸暖调 + 四角微暗）
 */
const XuanPaperBackdrop: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 78% 72% at 50% 48%, #F4EDDE 0%, #E7DEC9 56%, #CFC2A8 100%)",
      }}
    >
      {/* 极淡纸纤维噪点层 */}
      <svg
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
        style={{ position: "absolute", inset: 0, opacity: 0.14, mixBlendMode: "multiply" }}
      >
        <filter id="xuanGrain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.65"
            numOctaves={3}
            seed={7}
          />
          <feColorMatrix
            type="matrix"
            values="0.35 0 0 0 0.25  0 0.32 0 0 0.22  0 0 0.26 0 0.16  0 0 0 0.55 0"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#xuanGrain)" />
      </svg>
    </AbsoluteFill>
  );
};

/**
 * 墨滴晕染与飞溅（支持开场扩散与收尾凝聚）
 */
const InkDropCanvas: React.FC<{
  radius: number;
  splatterProgress: number;
  opacity: number;
  seed?: number;
}> = ({ radius, splatterProgress, opacity, seed = 42 }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
    if (opacity <= 0.005 || radius <= 1) return;

    const cx = VIDEO_WIDTH * 0.5;
    const cy = VIDEO_HEIGHT * 0.5;
    const rand = mulberry32(seed);

    ctx.save();
    ctx.globalAlpha = opacity;

    // 1. 宣纸渗墨外晕（毛细纤维放射状）
    const bleedR = radius * 1.62;
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.65, cx, cy, bleedR);
    grad.addColorStop(0, "rgba(26, 24, 22, 0.55)");
    grad.addColorStop(0.5, "rgba(38, 35, 31, 0.20)");
    grad.addColorStop(1, "rgba(38, 35, 31, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, bleedR, 0, Math.PI * 2);
    ctx.fill();

    // 细密渗墨毛刺
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const len = radius * (1.02 + rand() * 0.42);
      ctx.strokeStyle = `rgba(32, 29, 26, ${0.12 + rand() * 0.25})`;
      ctx.lineWidth = 0.7 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * radius * 0.85, cy + Math.sin(a) * radius * 0.85);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.stroke();
    }

    // 2. 中心浓墨团（不规则有机边缘）
    ctx.fillStyle = "#242220";
    ctx.beginPath();
    const pts = 48;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const wobble =
        1 +
        0.045 * Math.sin(a * 5 + seed) +
        0.03 * Math.cos(a * 9 - seed * 0.5) +
        (rand() - 0.5) * 0.025;
      const r = radius * wobble;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // 墨团内缘微亮质感
    const inner = ctx.createRadialGradient(
      cx - radius * 0.2,
      cy - radius * 0.2,
      radius * 0.1,
      cx,
      cy,
      radius
    );
    inner.addColorStop(0, "rgba(58, 54, 48, 0.42)");
    inner.addColorStop(0.75, "rgba(28, 26, 24, 0.1)");
    inner.addColorStop(1, "rgba(12, 11, 10, 0.55)");
    ctx.fillStyle = inner;
    ctx.fill();

    // 3. 飞溅墨点
    if (splatterProgress > 0.01) {
      for (let i = 0; i < 24; i++) {
        const a = rand() * Math.PI * 2;
        const maxDist = radius * (1.7 + rand() * 4.4);
        const dist = radius * 0.9 + (maxDist - radius * 0.9) * splatterProgress;
        const rx = (2.2 + rand() * 6.5) * (0.65 + 0.35 * splatterProgress);
        const ry = rx * (0.42 + rand() * 0.45);
        const x = cx + Math.cos(a) * dist;
        const y = cy + Math.sin(a) * dist;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = `rgba(28, 26, 24, ${0.72 + rand() * 0.24})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }, [radius, splatterProgress, opacity, seed]);

  return (
    <canvas
      ref={ref}
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    />
  );
};

/**
 * 枯笔墨气旋涡（参考「虚化神 → 神化气」的螺旋枯笔墨圈）
 */
const InkVortexCanvas: React.FC<{
  spin: number;
  scale: number;
  opacity: number;
  eyeOpen: number;
}> = ({ spin, scale, opacity, eyeOpen }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
    if (opacity <= 0.005) return;

    const cx = VIDEO_WIDTH * 0.5;
    const cy = VIDEO_HEIGHT * 0.5;
    const rand = mulberry32(901);

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.translate(cx, cy);

    // 淡墨底晕环
    const ringGrad = ctx.createRadialGradient(
      0,
      0,
      Math.max(8, 52 * scale * eyeOpen),
      0,
      0,
      420 * scale
    );
    ringGrad.addColorStop(0, "rgba(244, 237, 222, 0)");
    ringGrad.addColorStop(0.24, "rgba(32, 30, 28, 0.28)");
    ringGrad.addColorStop(0.58, "rgba(38, 35, 31, 0.16)");
    ringGrad.addColorStop(1, "rgba(38, 35, 31, 0)");
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 480 * scale, 350 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 110 道旋转枯笔墨弧
    for (let i = 0; i < 110; i++) {
      const t = i / 110;
      const rx = (58 + t * 440 + (rand() - 0.5) * 34) * scale;
      const ry = rx * (0.58 + rand() * 0.16);
      const baseAngle = rand() * Math.PI * 2;
      const dir = i % 7 === 0 ? -0.45 : 1;
      const speed = 0.7 + (1 - t) * 1.4;
      const rot = baseAngle + spin * speed * dir;
      const arcStart = rand() * Math.PI * 2;
      const arcLen = Math.PI * (0.65 + rand() * 1.15);
      const alpha = (0.12 + (1 - Math.abs(t - 0.4) * 1.25) * 0.36) * (0.55 + rand() * 0.6);

      ctx.save();
      ctx.rotate(rot);
      ctx.strokeStyle = `rgba(22, 20, 18, ${Math.max(0.04, Math.min(0.54, alpha))})`;
      ctx.lineWidth = 1.0 + rand() * 4.0 * (1 - t * 0.42);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, arcStart, arcStart + arcLen);
      ctx.stroke();
      ctx.restore();
    }

    // 中心留白光眼
    if (eyeOpen > 0.05) {
      const eyeR = 78 * scale * eyeOpen;
      const eyeGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, eyeR);
      eyeGrad.addColorStop(0, "rgba(244, 237, 222, 0.94)");
      eyeGrad.addColorStop(0.55, "rgba(244, 237, 222, 0.55)");
      eyeGrad.addColorStop(1, "rgba(244, 237, 222, 0)");
      ctx.fillStyle = eyeGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, eyeR * 1.2, eyeR * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }, [spin, scale, opacity, eyeOpen]);

  return (
    <canvas
      ref={ref}
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    />
  );
};

/**
 * 书法竖排逐字晕染浮现（从模糊墨气渐清，如参考视频右上角题字）
 */
const BrushVerticalColumn: React.FC<{
  text: string;
  startFrame: number;
  charInterval?: number;
  fontSize?: number;
  color?: string;
  fontFamily?: string;
  letterGap?: number;
  fadeOutStart?: number;
  fadeOutEnd?: number;
}> = ({
  text,
  startFrame,
  charInterval = 9,
  fontSize = 46,
  color = "#1C1814",
  fontFamily = CALLIGRAPHY_FONT,
  letterGap = 6,
  fadeOutStart,
  fadeOutEnd,
}) => {
  const frame = useCurrentFrame();
  const colFadeOut =
    fadeOutStart !== undefined && fadeOutEnd !== undefined
      ? interpolate(frame, [fadeOutStart, fadeOutEnd], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  if (colFadeOut <= 0.01) return null;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: letterGap,
        opacity: colFadeOut,
      }}
    >
      {Array.from(text).map((ch, idx) => {
        const cf = startFrame + idx * charInterval;
        const p = interpolate(frame, [cf, cf + 18], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        });
        const blurPx = (1 - p) * 10;
        const scale = 1.14 - 0.14 * p;
        return (
          <span
            key={idx}
            style={{
              fontFamily,
              fontSize,
              lineHeight: 1.05,
              color,
              opacity: p,
              filter: blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : undefined,
              transform: `scale(${scale.toFixed(3)})`,
              textShadow: "0 1px 6px rgba(244, 237, 222, 0.65)",
              display: "block",
            }}
          >
            {ch}
          </span>
        );
      })}
    </div>
  );
};

/**
 * 朱砂篆印
 */
const VermilionSeal: React.FC<{
  text: string;
  size?: number;
  opacity?: number;
  scale?: number;
}> = ({ text, size = 56, opacity = 1, scale = 1 }) => {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: 6,
        backgroundColor: "#A93226",
        color: "#F6EFE2",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: CALLIGRAPHY_FONT,
        fontSize: Math.round(size * 0.42),
        lineHeight: 1.02,
        letterSpacing: 1,
        opacity,
        transform: `scale(${scale})`,
        boxShadow:
          "inset 0 0 0 2px rgba(246, 239, 226, 0.32), 0 2px 10px rgba(120, 30, 20, 0.28)",
      }}
    >
      {Array.from(text).map((c, i) => (
        <span key={i}>{c}</span>
      ))}
    </div>
  );
};

/**
 * 主演示：31 秒（930 帧 @ 30fps）公版古画 + 代码特效《逍遥游》样片
 */
export const InkScrollDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps; // 秒

  // ── Beat 1 (0–4.2s): 墨滴落纸晕染 + 「北冥有鱼 · 其名为鲲」
  const openDropRadius = interpolate(frame, [0, 24, 108, 138], [6, 54, 58, 12], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const openSplatter = interpolate(frame, [8, 42, 108, 132], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const openDropOpacity = interpolate(frame, [0, 10, 114, 142], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ── Beat 2 (3.6–9.2s): 枯笔墨气旋涡旋转扩散 -> 显影水墨古画
  const vortex1Opacity = interpolate(frame, [105, 135, 235, 275], [0, 0.96, 0.92, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const vortex1Scale = interpolate(frame, [105, 245, 278], [0.22, 1.18, 1.65], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const vortex1Eye = interpolate(frame, [105, 170, 250], [0.2, 0.95, 1.4], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ── Beat 3 (7.8–17.0s): 公版清代水墨《武陵溪图》显影 + 动态水波倒影 + 镜头慢推
  const inkSceneOpacity = interpolate(frame, [228, 272, 488, 526], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const inkPanScale = interpolate(frame, [228, 515], [1.04, 1.14], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const inkPanX = interpolate(frame, [228, 515], [16, -24], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const inkRevealBlur = interpolate(frame, [228, 268], [12, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ── Beat 4 (16.0–18.4s, frames 480–552): 180° 颠倒乾坤翻转转场（水墨 -> 青绿山水）
  const flipP = interpolate(frame, [480, 548], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const inkFlipAngle = flipP * 180;
  const inkFlipBlur = Math.sin(flipP * Math.PI) * 9;

  // ── Beat 5 (16.8–24.5s, frames 504–735): 公版元代青绿山水《仙山楼阁图》横卷漫游
  const bgSceneOpacity = interpolate(frame, [504, 542, 685, 730], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const bgFlipAngle = (1 - flipP) * -180;
  const bgScrollX = interpolate(frame, [510, 735], [0, -560], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const bgScale = interpolate(frame, [510, 735], [1.06, 1.14], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ── 收尾墨气旋涡回聚成墨滴 (22.6–26.4s, frames 678–792)
  const vortex2Opacity = interpolate(frame, [675, 710, 755, 785], [0, 0.9, 0.85, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const vortex2Scale = interpolate(frame, [675, 785], [1.55, 0.16], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const closeDropOpacity = interpolate(frame, [742, 765, 795, 818], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const closeDropRadius = interpolate(frame, [742, 770, 818], [14, 52, 4], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ── Beat 6 (26.2–31.0s, frames 786–930): 终章《逍遥游》书法落款 + 朱砂印
  const outroOpacity = interpolate(frame, [788, 815], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const sealP = interpolate(frame, [838, 858], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.back(1.5)),
  });

  // ── 动态水波滤镜频率（逐帧微动）
  const waveFreqY = (0.045 + Math.sin(t * 2.1) * 0.008).toFixed(4);
  const waveScale = (9 + Math.sin(t * 1.7) * 2.5).toFixed(1);

  // ── 同步字幕（仅在古画正片段落显示，开场墨滴与终章落款保持纯粹留白）
  const subtitles: Array<{ start: number; end: number; text: string }> = [
    { start: 9.4, end: 13.0, text: "庄子借鲲鹏与小雀的悬殊境界，道破世俗执念" },
    { start: 13.0, end: 16.6, text: "凡有所待，皆非真自由" },
    { start: 17.2, end: 20.6, text: "若夫乘天地之正，而御六气之辩" },
    { start: 20.6, end: 23.8, text: "以游无穷者，彼且恶乎待哉" },
  ];
  const activeSub = subtitles.find((s) => t >= s.start && t <= s.end);

  return (
    <AbsoluteFill style={{ backgroundColor: "#E7DEC9", overflow: "hidden" }}>
      <Audio src={staticFile("generated/demo-xiaoyao.mp3")} />

      {/* 宣纸暖调暗角底 */}
      <XuanPaperBackdrop />

      {/* 水波倒影 SVG 滤镜定义 */}
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <defs>
          <filter id="waterRipple" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence
              type="turbulence"
              baseFrequency={`0.012 ${waveFreqY}`}
              numOctaves={2}
              seed={3}
            />
            <feDisplacementMap
              in="SourceGraphic"
              scale={waveScale}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* ── 场景 A：公版清代水墨《武陵溪图》+ 动态水波倒影 ── */}
      {inkSceneOpacity > 0.005 && (
        <AbsoluteFill
          style={{
            opacity: inkSceneOpacity,
            transform: `rotate(${inkFlipAngle.toFixed(2)}deg) scale(${(
              1 +
              Math.sin(flipP * Math.PI) * 0.88
            ).toFixed(3)})`,
            filter:
              inkRevealBlur + inkFlipBlur > 0.2
                ? `blur(${(inkRevealBlur + inkFlipBlur).toFixed(1)}px)`
                : undefined,
          }}
        >
          {/* 上半画卷（72%） */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: "73%",
              overflow: "hidden",
            }}
          >
            <Img
              src={staticFile("paintings/scene-ink-scroll.jpg")}
              style={{
                width: "100%",
                height: "126%",
                objectFit: "cover",
                objectPosition: "50% 42%",
                transform: `translateX(${inkPanX.toFixed(1)}px) scale(${inkPanScale.toFixed(3)})`,
              }}
            />
          </div>

          {/* 下半水面倒影（27%，垂直翻转 + 实时水波扭曲） */}
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: "28%",
              overflow: "hidden",
              background: "#DDD3BE",
            }}
          >
            <Img
              src={staticFile("paintings/scene-ink-scroll.jpg")}
              style={{
                width: "100%",
                height: "240%",
                objectFit: "cover",
                objectPosition: "50% 58%",
                transform: `scaleY(-1) translateX(${inkPanX.toFixed(1)}px) scale(${inkPanScale.toFixed(3)})`,
                opacity: 0.72,
                filter: "url(#waterRipple) sepia(0.18) contrast(0.92)",
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(180deg, rgba(235, 226, 207, 0.85) 0%, rgba(226, 217, 198, 0.25) 38%, rgba(196, 186, 166, 0.45) 100%)",
              }}
            />
          </div>

          {/* 水岸微雾过渡带 */}
          <div
            style={{
              position: "absolute",
              top: "68%",
              left: 0,
              right: 0,
              height: "10%",
              background:
                "linear-gradient(180deg, rgba(240,233,218,0) 0%, rgba(240,233,218,0.82) 52%, rgba(240,233,218,0) 100%)",
            }}
          />

          {/* 右上角竖排题字 */}
          <div
            style={{
              position: "absolute",
              top: 48,
              right: 64,
              display: "flex",
              flexDirection: "row-reverse",
              gap: 18,
            }}
          >
            <BrushVerticalColumn
              text="水击三千里"
              startFrame={265}
              charInterval={7}
              fontSize={44}
              fadeOutStart={478}
              fadeOutEnd={505}
            />
            <BrushVerticalColumn
              text="绝云气负青天"
              startFrame={315}
              charInterval={7}
              fontSize={44}
              fadeOutStart={478}
              fadeOutEnd={505}
            />
          </div>
        </AbsoluteFill>
      )}

      {/* ── 场景 B：公版元代青绿山水《仙山楼阁图》横卷漫游 ── */}
      {bgSceneOpacity > 0.005 && (
        <AbsoluteFill
          style={{
            opacity: bgSceneOpacity,
            transform: `rotate(${bgFlipAngle.toFixed(2)}deg) scale(${(
              1 +
              Math.sin(flipP * Math.PI) * 0.88
            ).toFixed(3)})`,
            filter:
              inkFlipBlur > 0.2 ? `blur(${inkFlipBlur.toFixed(1)}px)` : undefined,
          }}
        >
          <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
            <Img
              src={staticFile("paintings/scene-bluegreen-scroll.jpg")}
              style={{
                height: "100%",
                width: "auto",
                minWidth: "155%",
                objectFit: "cover",
                transform: `translateX(${bgScrollX.toFixed(1)}px) scale(${bgScale.toFixed(3)})`,
                transformOrigin: "left center",
              }}
            />
          </div>

          {/* 暖金宣纸柔光叠层，柔和边缘并衬托文字 */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(ellipse 85% 85% at 50% 50%, rgba(244,237,222,0) 55%, rgba(60,48,32,0.28) 100%)",
            }}
          />

          {/* 飘逸云气微动 */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: "36%",
              background:
                "linear-gradient(180deg, rgba(245, 238, 222, 0.42) 0%, rgba(245, 238, 222, 0) 100%)",
            }}
          />

          {/* 右上角柔雾衬底（自然晕开，无生硬方框） */}
          <div
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              width: 340,
              height: 400,
              background:
                "radial-gradient(ellipse 80% 78% at 74% 38%, rgba(244, 237, 222, 0.78) 0%, rgba(244, 237, 222, 0.35) 55%, rgba(244, 237, 222, 0) 100%)",
              pointerEvents: "none",
            }}
          />

          {/* 右上角竖排题字 */}
          <div
            style={{
              position: "absolute",
              top: 48,
              right: 64,
              display: "flex",
              flexDirection: "row-reverse",
              gap: 18,
            }}
          >
            <BrushVerticalColumn
              text="乘天地之正"
              startFrame={535}
              charInterval={7}
              fontSize={44}
              fadeOutStart={675}
              fadeOutEnd={705}
            />
            <BrushVerticalColumn
              text="御六气之辩"
              startFrame={578}
              charInterval={7}
              fontSize={44}
              fadeOutStart={675}
              fadeOutEnd={705}
            />
          </div>
        </AbsoluteFill>
      )}

      {/* ── 开场墨滴 + 书法题字（Beat 1）── */}
      <InkDropCanvas
        radius={openDropRadius}
        splatterProgress={openSplatter}
        opacity={openDropOpacity}
        seed={42}
      />
      {frame < 245 && (
        <div
          style={{
            position: "absolute",
            top: 64,
            right: 76,
            display: "flex",
            flexDirection: "row-reverse",
            gap: 22,
          }}
        >
          <BrushVerticalColumn
            text="北冥有鱼"
            startFrame={14}
            charInterval={8}
            fontSize={52}
            fadeOutStart={195}
            fadeOutEnd={235}
          />
          <BrushVerticalColumn
            text="其名为鲲"
            startFrame={58}
            charInterval={8}
            fontSize={52}
            fadeOutStart={195}
            fadeOutEnd={235}
          />
          <BrushVerticalColumn
            text="化而为鹏"
            startFrame={122}
            charInterval={8}
            fontSize={52}
            fadeOutStart={195}
            fadeOutEnd={235}
          />
        </div>
      )}

      {/* ── 墨气旋涡（开场扩散 + 收尾回聚）── */}
      <InkVortexCanvas
        spin={t * 1.65}
        scale={vortex1Scale}
        opacity={vortex1Opacity}
        eyeOpen={vortex1Eye}
      />
      <InkVortexCanvas
        spin={-t * 1.9}
        scale={vortex2Scale}
        opacity={vortex2Opacity}
        eyeOpen={0.75}
      />
      <InkDropCanvas
        radius={closeDropRadius}
        splatterProgress={0}
        opacity={closeDropOpacity}
        seed={77}
      />

      {/* ── 终章落款（参考「颠倒 + 朱砂印 + 左右竖排题跋」）── */}
      {outroOpacity > 0.005 && (
        <AbsoluteFill
          style={{
            opacity: outroOpacity,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 88,
            }}
          >
            {/* 左侧竖排题跋 */}
            <div
              style={{
                display: "flex",
                flexDirection: "row-reverse",
                gap: 16,
                alignItems: "flex-start",
              }}
            >
              <BrushVerticalColumn
                text="至人无己神人无功"
                startFrame={815}
                charInterval={4}
                fontSize={30}
                letterGap={4}
                color="#2E2720"
              />
              <BrushVerticalColumn
                text="圣人无名游于无穷"
                startFrame={835}
                charInterval={4}
                fontSize={30}
                letterGap={4}
                color="#2E2720"
              />
              <BrushVerticalColumn
                text="公版古画水墨典藏"
                startFrame={855}
                charInterval={3}
                fontSize={18}
                fontFamily={CLASSICAL_FONT}
                letterGap={3}
                color="#7B6E5E"
              />
            </div>

            {/* 居中大字「逍遥游」+ 朱砂印「庄子」 */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 24,
              }}
            >
              <BrushVerticalColumn
                text="逍遥游"
                startFrame={795}
                charInterval={12}
                fontSize={96}
                letterGap={8}
                color="#171411"
              />
              <VermilionSeal
                text="庄子"
                size={54}
                opacity={sealP}
                scale={0.7 + 0.3 * sealP}
              />
            </div>

            {/* 右侧竖排题跋 */}
            <div
              style={{
                display: "flex",
                flexDirection: "row-reverse",
                gap: 16,
                alignItems: "flex-start",
              }}
            >
              <BrushVerticalColumn
                text="乘天地之正御六气之辩"
                startFrame={805}
                charInterval={3}
                fontSize={30}
                letterGap={4}
                color="#2E2720"
              />
              <BrushVerticalColumn
                text="庄子内篇第一"
                startFrame={845}
                charInterval={4}
                fontSize={20}
                fontFamily={CLASSICAL_FONT}
                letterGap={4}
                color="#7B6E5E"
              />
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* ── 底部精简水墨字幕（仅在古画正片时显示）── */}
      {activeSub && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 34,
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              padding: "10px 28px",
              borderRadius: 6,
              background: "rgba(26, 22, 18, 0.72)",
              color: "#F7F1E5",
              fontFamily: CLASSICAL_FONT,
              fontSize: 28,
              letterSpacing: 2,
              boxShadow: "0 4px 18px rgba(0, 0, 0, 0.22)",
            }}
          >
            {activeSub.text}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
