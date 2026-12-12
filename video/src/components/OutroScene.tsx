import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

import {
  BrushVerticalColumn,
  CLASSICAL_FONT,
  InkDropCanvas,
  InkVortexCanvas,
  VermilionSeal,
} from "../ink-art/InkEffects";

interface OutroSceneProps {
  title: string;
  category: string;
  takeaways: string[];
  closingLine: string;
  durationFrames: number;
}

export const OutroScene: React.FC<OutroSceneProps> = ({
  title,
  category,
  takeaways,
  closingLine,
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // 前 32% 帧：枯笔墨气旋涡回聚成墨滴
  const vortexEnd = Math.min(Math.round(durationFrames * 0.34), 64);
  const vortexOpacity = interpolate(frame, [0, 14, vortexEnd - 14, vortexEnd], [0, 0.88, 0.82, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const vortexScale = interpolate(frame, [0, vortexEnd], [1.45, 0.16], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  const dropStart = Math.max(10, vortexEnd - 22);
  const dropEnd = vortexEnd + 18;
  const dropOpacity = interpolate(frame, [dropStart, dropStart + 10, dropEnd - 10, dropEnd], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dropRadius = interpolate(frame, [dropStart, dropStart + 16, dropEnd], [14, 48, 4], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // 终章书法落款页（与参考视频收尾同款布局）
  const cardStart = dropEnd - 8;
  const cardOpacity = interpolate(frame, [cardStart, cardStart + 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const sealP = interpolate(frame, [cardStart + 26, cardStart + 44], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.back(1.4)),
  });

  const cleanClosing = closingLine.replace(/[，。！？；：、《》「」『』“”‘’""（）()]/g, "").slice(0, 14);
  const rightLine1 = cleanClosing.slice(0, 7) || title;
  const rightLine2 = cleanClosing.slice(7, 14);

  const leftTakeaway = (takeaways[0] || "乘物游心顺应自然")
    .replace(/[，。！？；：、《》「」『』“”‘’""（）()]/g, "")
    .slice(0, 14);
  const leftLine1 = leftTakeaway.slice(0, 7);
  const leftLine2 = leftTakeaway.slice(7, 14);

  return (
    <AbsoluteFill>
      <InkVortexCanvas
        spin={-t * 1.8}
        scale={vortexScale}
        opacity={vortexOpacity}
        eyeOpen={0.72}
      />
      <InkDropCanvas
        radius={dropRadius}
        splatterProgress={0}
        opacity={dropOpacity}
        seed={99}
      />

      {cardOpacity > 0.005 && (
        <AbsoluteFill
          style={{
            opacity: cardOpacity,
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
              gap: 84,
            }}
          >
            {/* 左侧竖排本篇精义 */}
            <div
              style={{
                display: "flex",
                flexDirection: "row-reverse",
                gap: 16,
                alignItems: "flex-start",
              }}
            >
              {leftLine1 && (
                <BrushVerticalColumn
                  text={leftLine1}
                  startFrame={cardStart + 14}
                  charInterval={4}
                  fontSize={30}
                  letterGap={4}
                  color="#2E2720"
                />
              )}
              {leftLine2 && (
                <BrushVerticalColumn
                  text={leftLine2}
                  startFrame={cardStart + 28}
                  charInterval={4}
                  fontSize={30}
                  letterGap={4}
                  color="#2E2720"
                />
              )}
              <BrushVerticalColumn
                text="公版古画水墨典藏"
                startFrame={cardStart + 36}
                charInterval={3}
                fontSize={18}
                fontFamily={CLASSICAL_FONT}
                letterGap={3}
                color="#7B6E5E"
              />
            </div>

            {/* 居中大字篇名 + 朱砂印「庄子」 */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 24,
              }}
            >
              <BrushVerticalColumn
                text={title}
                startFrame={cardStart + 4}
                charInterval={10}
                fontSize={92}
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

            {/* 右侧竖排结语 */}
            <div
              style={{
                display: "flex",
                flexDirection: "row-reverse",
                gap: 16,
                alignItems: "flex-start",
              }}
            >
              <BrushVerticalColumn
                text={rightLine1}
                startFrame={cardStart + 10}
                charInterval={4}
                fontSize={30}
                letterGap={4}
                color="#2E2720"
              />
              {rightLine2 && (
                <BrushVerticalColumn
                  text={rightLine2}
                  startFrame={cardStart + 22}
                  charInterval={4}
                  fontSize={30}
                  letterGap={4}
                  color="#2E2720"
                />
              )}
              <BrushVerticalColumn
                text={`庄子${category}`}
                startFrame={cardStart + 32}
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
    </AbsoluteFill>
  );
};
