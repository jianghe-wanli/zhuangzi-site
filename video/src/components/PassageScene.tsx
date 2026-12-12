import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";

import {
  BrushVerticalColumn,
  CLASSICAL_FONT,
  PaintingBackdrop,
  pickPaintingForPassage,
} from "../ink-art/InkEffects";
import { THEME } from "../theme";
import type { PassageSceneData } from "../types";

interface PassageSceneProps {
  chapterOrder: number;
  chapterTitle: string;
  category: string;
  passage: PassageSceneData;
  globalProgress: number;
}

/** 从原文中提取前 1-2 个短句作为右上角竖排书法金句 */
function extractCalligraphyLines(original: string): [string, string?] {
  const clauses = original
    .split(/[，。！？；：、“”‘’「」『』]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
  if (clauses.length === 0) return [original.slice(0, 8)];
  const l1 = clauses[0].slice(0, 8);
  const l2 = clauses[1] ? clauses[1].slice(0, 8) : undefined;
  return [l1, l2];
}

export const PassageScene: React.FC<PassageSceneProps> = ({
  chapterOrder,
  chapterTitle,
  category,
  passage,
  globalProgress,
}) => {
  const frame = useCurrentFrame();
  const { durationFrames, phaseSplitFrame } = passage;

  const painting = pickPaintingForPassage(chapterOrder, passage.index - 1);
  const enableFlip = passage.index > 1 && passage.index % 3 === 0;
  const enableWater = !painting.isWideScroll && (painting.mood === "water" || passage.index % 2 === 1);

  const [callig1, callig2] = extractCalligraphyLines(passage.original);

  // 面板整体淡入淡出
  const panelOpacity = interpolate(
    frame,
    [10, 26, Math.max(28, durationFrames - 18), durationFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Phase A (原文) -> Phase B (白话译文 + 逐字注 + 章旨) 柔和切换
  const isAnalysisPhase = frame >= phaseSplitFrame;
  const origOpacity = interpolate(
    frame,
    [Math.max(0, phaseSplitFrame - 12), phaseSplitFrame],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const analysisOpacity = interpolate(
    frame,
    [phaseSplitFrame, phaseSplitFrame + 14],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const origText =
    passage.original.length > 155
      ? `${passage.original.slice(0, 154)}…`
      : passage.original;
  const transText =
    passage.translation.length > 138
      ? `${passage.translation.slice(0, 137)}…`
      : passage.translation;

  return (
    <AbsoluteFill>
      {/* 1. 全屏 CC0 公版古画动态运镜（含水波倒影 / 180° 翻转转场） */}
      <PaintingBackdrop
        painting={painting}
        durationFrames={durationFrames}
        enableFlipEntry={enableFlip}
        enableWaterReflection={enableWater}
      />

      {/* 2. 右上角柔雾衬底 + 竖排毛笔行楷金句 */}
      <div
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          width: 340,
          height: 440,
          background:
            "radial-gradient(ellipse 82% 80% at 76% 36%, rgba(244, 237, 222, 0.78) 0%, rgba(244, 237, 222, 0.34) 55%, rgba(244, 237, 222, 0) 100%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 44,
          right: 54,
          display: "flex",
          flexDirection: "row-reverse",
          gap: 16,
        }}
      >
        <BrushVerticalColumn
          text={callig1}
          startFrame={16}
          charInterval={5}
          fontSize={42}
          fadeOutStart={Math.max(28, durationFrames - 18)}
          fadeOutEnd={durationFrames}
        />
        {callig2 && (
          <BrushVerticalColumn
            text={callig2}
            startFrame={42}
            charInterval={5}
            fontSize={42}
            fadeOutStart={Math.max(28, durationFrames - 18)}
            fadeOutEnd={durationFrames}
          />
        )}
      </div>

      {/* 3. 左上角极简章节进度标 */}
      <div
        style={{
          position: "absolute",
          top: 30,
          left: 48,
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "7px 16px",
          borderRadius: 6,
          background: "rgba(247, 241, 229, 0.86)",
          border: "1px solid rgba(185, 165, 134, 0.45)",
          opacity: panelOpacity,
        }}
      >
        <span
          style={{
            fontFamily: CLASSICAL_FONT,
            fontSize: 16,
            color: THEME.vermilion,
            letterSpacing: "0.08em",
          }}
        >
          {category} · 《{chapterTitle}》
        </span>
        <span style={{ color: "#C5B49A" }}>|</span>
        <span
          style={{
            fontFamily: CLASSICAL_FONT,
            fontSize: 15,
            color: THEME.textSecondary,
          }}
        >
          第 {passage.index} / {passage.totalPassages} 节
        </span>
      </div>

      {/* 4. 左侧宣纸精讲浮层（保留右侧与下方古画呼吸空间） */}
      <div
        style={{
          position: "absolute",
          top: 90,
          left: 48,
          width: 650,
          maxHeight: 505,
          opacity: panelOpacity,
          padding: "24px 30px",
          borderRadius: 10,
          background: "rgba(248, 243, 232, 0.88)",
          border: "1px solid rgba(196, 178, 148, 0.65)",
          borderLeft: `4px solid ${isAnalysisPhase ? THEME.bamboo : THEME.vermilion}`,
          boxShadow: "0 12px 34px rgba(32, 24, 14, 0.16)",
        }}
      >
        {/* Phase A: 原文精读 */}
        {origOpacity > 0.01 && (
          <div style={{ opacity: origOpacity }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 14,
              }}
            >
              <span
                style={{
                  fontFamily: CLASSICAL_FONT,
                  fontSize: 16,
                  color: THEME.vermilion,
                  letterSpacing: "0.18em",
                }}
              >
                原文精读
              </span>
              <span
                style={{
                  fontFamily: CLASSICAL_FONT,
                  fontSize: 13,
                  color: THEME.textMuted,
                }}
              >
                古画：{painting.title.slice(0, 36)}
              </span>
            </div>
            <div
              style={{
                fontFamily: THEME.fontClassical,
                fontSize: origText.length > 105 ? 24 : 27,
                lineHeight: 1.72,
                color: "#1B1611",
                letterSpacing: "0.04em",
              }}
            >
              {origText}
            </div>
          </div>
        )}

        {/* Phase B: 白话译文 + 逐字注 + 章旨点睛 */}
        {analysisOpacity > 0.01 && (
          <div
            style={{
              opacity: analysisOpacity,
              position: origOpacity > 0.01 ? "absolute" : "relative",
              inset: origOpacity > 0.01 ? "24px 30px" : undefined,
            }}
          >
            <div
              style={{
                fontFamily: CLASSICAL_FONT,
                fontSize: 16,
                color: THEME.bamboo,
                letterSpacing: "0.18em",
                marginBottom: 10,
              }}
            >
              白话译文与注疏拆解
            </div>
            <div
              style={{
                fontFamily: THEME.fontBody,
                fontSize: 19,
                lineHeight: 1.62,
                color: THEME.textPrimary,
                marginBottom: 14,
              }}
            >
              {transText}
            </div>

            {passage.annotations.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  padding: "10px 14px",
                  borderRadius: 6,
                  background: "rgba(235, 226, 208, 0.58)",
                  marginBottom: 12,
                }}
              >
                {passage.annotations.slice(0, 3).map((ann, idx) => (
                  <div
                    key={idx}
                    style={{
                      fontFamily: THEME.fontBody,
                      fontSize: 15,
                      lineHeight: 1.48,
                      color: THEME.textSecondary,
                    }}
                  >
                    <span style={{ color: THEME.accentDeep, fontWeight: 600 }}>
                      【{ann.term}】
                    </span>
                    {ann.text.length > 48 ? `${ann.text.slice(0, 47)}…` : ann.text}
                  </div>
                ))}
              </div>
            )}

            {passage.keyTakeaway && (
              <div
                style={{
                  fontFamily: THEME.fontBody,
                  fontSize: 16,
                  lineHeight: 1.55,
                  color: "#2C2218",
                  paddingLeft: 12,
                  borderLeft: `3px solid ${THEME.gold}`,
                }}
              >
                <span style={{ color: THEME.vermilion, fontWeight: 600 }}>义理点睛：</span>
                {passage.keyTakeaway.length > 68
                  ? `${passage.keyTakeaway.slice(0, 67)}…`
                  : passage.keyTakeaway}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 顶部细进度金线 */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: "rgba(191, 160, 94, 0.22)",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${Math.min(100, Math.max(0, globalProgress * 100)).toFixed(2)}%`,
            background: "linear-gradient(90deg, #8E5431, #BFA05E)",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
