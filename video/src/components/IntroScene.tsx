import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

import {
  BrushVerticalColumn,
  CLASSICAL_FONT,
  InkDropCanvas,
  InkVortexCanvas,
  VermilionSeal,
} from "../ink-art/InkEffects";
import { THEME } from "../theme";

interface IntroSceneProps {
  title: string;
  category: string;
  order: number;
  summary: string;
  concepts: string[];
  durationFrames: number;
}

const CN_NUMS = [
  "", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十",
  "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
  "二十一", "二十二", "二十三", "二十四", "二十五", "二十六", "二十七", "二十八", "二十九", "三十",
  "三十一", "三十二", "三十三",
];

export const IntroScene: React.FC<IntroSceneProps> = ({
  title,
  category,
  order,
  summary,
  concepts,
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // 开场墨滴晕染 -> 墨气旋涡扩散（与参考视频一致）
  const dropEnd = Math.min(durationFrames * 0.42, 85);
  const vortexStart = Math.max(18, dropEnd - 18);
  const vortexEnd = Math.min(durationFrames, durationFrames - 6);

  const dropRadius = interpolate(frame, [0, 20, dropEnd - 10, dropEnd], [6, 52, 54, 12], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const dropSplatter = interpolate(frame, [6, 32, dropEnd - 10, dropEnd], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dropOpacity = interpolate(frame, [0, 8, dropEnd - 8, dropEnd + 10], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const vortexOpacity = interpolate(
    frame,
    [vortexStart, vortexStart + 24, vortexEnd - 24, vortexEnd],
    [0, 0.9, 0.85, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const vortexScale = interpolate(frame, [vortexStart, vortexEnd], [0.22, 1.55], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const vortexEye = interpolate(frame, [vortexStart, vortexEnd], [0.25, 1.35], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const summaryOpacity = interpolate(
    frame,
    [24, 46, Math.max(48, durationFrames - 20), durationFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const sealP = interpolate(frame, [26, 44], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.back(1.4)),
  });

  const orderLabel = `庄子${category}第${CN_NUMS[order] || order}`;
  const cleanSummary = summary.length > 74 ? `${summary.slice(0, 73)}…` : summary;

  return (
    <AbsoluteFill>
      <InkDropCanvas
        radius={dropRadius}
        splatterProgress={dropSplatter}
        opacity={dropOpacity}
        seed={order * 17 + 42}
      />
      <InkVortexCanvas
        spin={t * 1.5}
        scale={vortexScale}
        opacity={vortexOpacity}
        eyeOpen={vortexEye}
      />

      {/* 右侧竖排书法篇名 + 朱砂印 */}
      <div
        style={{
          position: "absolute",
          top: 66,
          right: 88,
          display: "flex",
          flexDirection: "row-reverse",
          alignItems: "flex-start",
          gap: 28,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
          <BrushVerticalColumn
            text={title}
            startFrame={10}
            charInterval={7}
            fontSize={86}
            letterGap={6}
            color="#181410"
            fadeOutStart={Math.max(30, durationFrames - 20)}
            fadeOutEnd={durationFrames}
          />
          <VermilionSeal
            text={category}
            size={48}
            opacity={sealP * summaryOpacity}
            scale={0.75 + 0.25 * sealP}
          />
        </div>

        <BrushVerticalColumn
          text={orderLabel}
          startFrame={22}
          charInterval={4}
          fontSize={26}
          fontFamily={CLASSICAL_FONT}
          letterGap={4}
          color="#6B5E4E"
          fadeOutStart={Math.max(30, durationFrames - 20)}
          fadeOutEnd={durationFrames}
        />
      </div>

      {/* 左下角简洁导读卡片 */}
      <div
        style={{
          position: "absolute",
          left: 72,
          bottom: 108,
          maxWidth: 520,
          opacity: summaryOpacity,
          padding: "20px 26px",
          borderRadius: 8,
          background: "rgba(247, 241, 229, 0.78)",
          borderLeft: `3px solid ${THEME.vermilion}`,
          boxShadow: "0 8px 28px rgba(40, 30, 18, 0.08)",
        }}
      >
        <div
          style={{
            fontFamily: CLASSICAL_FONT,
            fontSize: 16,
            letterSpacing: "0.18em",
            color: THEME.vermilion,
            marginBottom: 8,
          }}
        >
          卷首导读 · 原文精讲
        </div>
        <div
          style={{
            fontFamily: THEME.fontClassical,
            fontSize: 21,
            lineHeight: 1.65,
            color: THEME.textPrimary,
          }}
        >
          {cleanSummary}
        </div>
        {concepts.length > 0 && (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
            {concepts.slice(0, 4).map((c) => (
              <span
                key={c}
                style={{
                  fontFamily: CLASSICAL_FONT,
                  fontSize: 14,
                  color: THEME.accentDeep,
                  background: "rgba(142, 84, 49, 0.1)",
                  padding: "3px 10px",
                  borderRadius: 4,
                  border: "1px solid rgba(142, 84, 49, 0.22)",
                }}
              >
                {c}
              </span>
            ))}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
