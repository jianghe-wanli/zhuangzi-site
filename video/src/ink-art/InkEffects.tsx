import React, { useEffect, useRef } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import "../calligraphy.css";
import { VIDEO_HEIGHT, VIDEO_WIDTH } from "../theme";
import { mulberry32 } from "./noise";
import paintingsManifest from "./paintings-manifest.json";

export const CALLIGRAPHY_FONT = '"Ma Shan Zheng", "Zhuangzi Serif", serif';
export const CLASSICAL_FONT = '"ZCOOL XiaoWei", "Zhuangzi Serif", serif';

export interface PaintingAsset {
  id: string;
  file: string;
  style: string;
  mood: string;
  width: number;
  height: number;
  isWideScroll: boolean;
  cmaId: number;
  title: string;
  date: string;
  license: string;
}

// Filter to the sharpest HD paintings (height >= 700px) so 720p video never blurs
export const HD_PAINTINGS: PaintingAsset[] = (paintingsManifest as PaintingAsset[]).filter(
  (p) => p.height >= 700
);

// Chapter-specific opening painting preferences by chapter order (1..33)
const CHAPTER_PREFERRED: Record<number, string[]> = {
  1: ["wuling-stream", "immortal-peaks", "flying-geese", "green-cliff"], // 逍遥游
  2: ["misty-river", "green-cliff", "immortal-peaks", "spring-landscape"], // 齐物论
  3: ["herdboy-buffalo", "daoist-crane", "spring-landscape", "wuling-stream"], // 养生主
  4: ["tao-yuanming", "green-cliff", "daochang-mountain", "wuling-stream"], // 人间世
  5: ["daoist-crane", "grotto-mountain", "seasonal-landscape", "immortal-peaks"], // 德充符
  6: ["immortal-peaks", "daoist-crane", "misty-river", "flying-geese"], // 大宗师
  7: ["spring-landscape", "wuling-stream", "tao-yuanming", "green-cliff"], // 应帝王
  9: ["herdboy-buffalo", "spring-landscape", "seasonal-landscape", "misty-river"], // 马蹄
  17: ["wuling-stream", "misty-river", "flying-geese", "immortal-peaks"], // 秋水
};

export function pickPaintingForPassage(
  chapterOrder: number,
  passageIndex: number
): PaintingAsset {
  const pool = HD_PAINTINGS;
  const preferredIds = CHAPTER_PREFERRED[chapterOrder];
  if (preferredIds && passageIndex < preferredIds.length) {
    const hit = pool.find((p) => p.id === preferredIds[passageIndex]);
    if (hit) return hit;
  }
  const offset = (chapterOrder * 3 + passageIndex * 5) % pool.length;
  return pool[offset] ?? pool[0];
}

export const XuanPaperBackdrop: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 78% 72% at 50% 48%, #F4EDDE 0%, #E7DEC9 56%, #CFC2A8 100%)",
      }}
    />
  );
};

export const InkDropCanvas: React.FC<{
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

    const bleedR = radius * 1.62;
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.65, cx, cy, bleedR);
    grad.addColorStop(0, "rgba(26, 24, 22, 0.55)");
    grad.addColorStop(0.5, "rgba(38, 35, 31, 0.20)");
    grad.addColorStop(1, "rgba(38, 35, 31, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, bleedR, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 84; i++) {
      const a = (i / 84) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const len = radius * (1.02 + rand() * 0.42);
      ctx.strokeStyle = `rgba(32, 29, 26, ${0.12 + rand() * 0.24})`;
      ctx.lineWidth = 0.7 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * radius * 0.85, cy + Math.sin(a) * radius * 0.85);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.stroke();
    }

    ctx.fillStyle = "#242220";
    ctx.beginPath();
    const pts = 44;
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

    if (splatterProgress > 0.01) {
      for (let i = 0; i < 22; i++) {
        const a = rand() * Math.PI * 2;
        const maxDist = radius * (1.7 + rand() * 4.4);
        const dist = radius * 0.9 + (maxDist - radius * 0.9) * splatterProgress;
        const rx = (2.2 + rand() * 6.2) * (0.65 + 0.35 * splatterProgress);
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

  if (opacity <= 0.005) return null;
  return (
    <canvas
      ref={ref}
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    />
  );
};

export const InkVortexCanvas: React.FC<{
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

    const ringGrad = ctx.createRadialGradient(
      0,
      0,
      Math.max(8, 52 * scale * eyeOpen),
      0,
      0,
      430 * scale
    );
    ringGrad.addColorStop(0, "rgba(244, 237, 222, 0)");
    ringGrad.addColorStop(0.24, "rgba(32, 30, 28, 0.28)");
    ringGrad.addColorStop(0.58, "rgba(38, 35, 31, 0.16)");
    ringGrad.addColorStop(1, "rgba(38, 35, 31, 0)");
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 490 * scale, 340 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 96; i++) {
      const t = i / 96;
      const rx = (58 + t * 440 + (rand() - 0.5) * 34) * scale;
      const ry = rx * (0.58 + rand() * 0.16);
      const baseAngle = rand() * Math.PI * 2;
      const dir = i % 7 === 0 ? -0.45 : 1;
      const speed = 0.7 + (1 - t) * 1.4;
      const rot = baseAngle + spin * speed * dir;
      const arcStart = rand() * Math.PI * 2;
      const arcLen = Math.PI * (0.65 + rand() * 1.15);
      const alpha =
        (0.12 + (1 - Math.abs(t - 0.4) * 1.25) * 0.36) * (0.55 + rand() * 0.6);

      ctx.save();
      ctx.rotate(rot);
      ctx.strokeStyle = `rgba(22, 20, 18, ${Math.max(0.04, Math.min(0.52, alpha))})`;
      ctx.lineWidth = 1.0 + rand() * 3.8 * (1 - t * 0.42);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, arcStart, arcStart + arcLen);
      ctx.stroke();
      ctx.restore();
    }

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

  if (opacity <= 0.005) return null;
  return (
    <canvas
      ref={ref}
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    />
  );
};

export const BrushVerticalColumn: React.FC<{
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
  charInterval = 6,
  fontSize = 44,
  color = "#1C1814",
  fontFamily = CALLIGRAPHY_FONT,
  letterGap = 5,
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
        const p = interpolate(frame, [cf, cf + 14], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        });
        const blurPx = (1 - p) * 8;
        const scale = 1.12 - 0.12 * p;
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
              textShadow: "0 1px 6px rgba(244, 237, 222, 0.7)",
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

export const VermilionSeal: React.FC<{
  text: string;
  size?: number;
  opacity?: number;
  scale?: number;
}> = ({ text, size = 54, opacity = 1, scale = 1 }) => {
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
 * 全屏古画运镜背景（支持横卷慢移、水墨山水倒影、进入/淡出动效）
 */
export const PaintingBackdrop: React.FC<{
  painting: PaintingAsset;
  durationFrames: number;
  enableFlipEntry?: boolean;
  enableWaterReflection?: boolean;
}> = ({
  painting,
  durationFrames,
  enableFlipEntry = false,
  enableWaterReflection = false,
}) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(
    frame,
    [Math.max(24, durationFrames - 20), durationFrames],
    [1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }
  );
  const opacity = Math.min(fadeIn, fadeOut);

  const flipP = enableFlipEntry
    ? interpolate(frame, [0, 28], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      })
    : 1;
  const rotDeg = enableFlipEntry ? (1 - flipP) * -180 : 0;
  const rotScale = enableFlipEntry ? 1 + Math.sin(flipP * Math.PI) * 0.85 : 1;
  const blurPx = enableFlipEntry
    ? Math.sin(flipP * Math.PI) * 7
    : interpolate(frame, [0, 18], [6, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  const panProgress = interpolate(frame, [0, Math.max(1, durationFrames)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  if (painting.isWideScroll) {
    const scrollX = -panProgress * 460;
    const scale = 1.04 + panProgress * 0.08;
    return (
      <AbsoluteFill
        style={{
          opacity,
          transform: `rotate(${rotDeg.toFixed(2)}deg) scale(${rotScale.toFixed(3)})`,
          filter: blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : undefined,
        }}
      >
        <Img
          src={staticFile(painting.file)}
          style={{
            height: "100%",
            width: "auto",
            minWidth: "152%",
            objectFit: "cover",
            transform: `translateX(${scrollX.toFixed(1)}px) scale(${scale.toFixed(3)})`,
            transformOrigin: "left center",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 88% 84% at 55% 50%, rgba(244,237,222,0) 46%, rgba(42,34,24,0.34) 100%)",
          }}
        />
      </AbsoluteFill>
    );
  }

  const panScale = 1.05 + panProgress * 0.1;
  const panX = 18 - panProgress * 36;
  const panY = 8 - panProgress * 16;

  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `rotate(${rotDeg.toFixed(2)}deg) scale(${rotScale.toFixed(3)})`,
        filter: blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : undefined,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: enableWaterReflection ? "75%" : "100%",
          overflow: "hidden",
        }}
      >
        <Img
          src={staticFile(painting.file)}
          style={{
            width: "100%",
            height: enableWaterReflection ? "122%" : "100%",
            objectFit: "cover",
            objectPosition: "50% 42%",
            transform: `translate(${panX.toFixed(1)}px, ${panY.toFixed(1)}px) scale(${panScale.toFixed(3)})`,
          }}
        />
      </div>

      {enableWaterReflection && (
        <>
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: "26%",
              overflow: "hidden",
              background: "#DDD3BE",
            }}
          >
            <Img
              src={staticFile(painting.file)}
              style={{
                width: "100%",
                height: "230%",
                objectFit: "cover",
                objectPosition: "50% 56%",
                transform: `scaleY(-1) translateX(${(panX + Math.sin(frame * 0.1) * 2.5).toFixed(1)}px) scale(${panScale.toFixed(3)})`,
                opacity: 0.66,
                filter: "blur(1.4px) sepia(0.16) contrast(0.92)",
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(180deg, rgba(235, 226, 207, 0.85) 0%, rgba(226, 217, 198, 0.22) 42%, rgba(196, 186, 166, 0.48) 100%)",
              }}
            />
          </div>
          <div
            style={{
              position: "absolute",
              top: "70%",
              left: 0,
              right: 0,
              height: "10%",
              background:
                "linear-gradient(180deg, rgba(240,233,218,0) 0%, rgba(240,233,218,0.82) 52%, rgba(240,233,218,0) 100%)",
            }}
          />
        </>
      )}

      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 88% 86% at 58% 50%, rgba(244,237,222,0) 45%, rgba(42,34,24,0.3) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};
