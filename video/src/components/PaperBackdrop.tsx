import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

import { THEME } from "../theme";

export const PaperBackdrop: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const driftX = interpolate(frame, [0, durationInFrames], [0, -60]);
  const driftY = Math.sin(frame / 120) * 8;

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(155deg, ${THEME.bgPrimary} 0%, ${THEME.bgSecondary} 100%)`,
        overflow: "hidden",
      }}
    >
      {/* 淡墨远山与云气剪影 */}
      <svg
        width="1400"
        height="720"
        viewBox="0 0 1400 720"
        style={{
          position: "absolute",
          left: driftX,
          top: driftY,
          opacity: 0.22,
          pointerEvents: "none",
        }}
      >
        <defs>
          <radialGradient id="inkGlow1" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#8E5431" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#8E5431" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="inkGlow2" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#416353" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#416353" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="mountainFar" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#665747" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#FAF8F4" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="mountainNear" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#416353" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FAF8F4" stopOpacity="0" />
          </linearGradient>
        </defs>
        <ellipse cx="1050" cy="140" rx="340" ry="180" fill="url(#inkGlow1)" />
        <ellipse cx="260" cy="540" rx="320" ry="160" fill="url(#inkGlow2)" />
        <path
          d="M0 590 Q180 490 360 545 T760 510 T1160 540 T1400 500 L1400 720 L0 720 Z"
          fill="url(#mountainFar)"
        />
        <path
          d="M0 640 Q220 570 460 615 T940 585 T1400 620 L1400 720 L0 720 Z"
          fill="url(#mountainNear)"
        />
      </svg>

      {/* 古籍双线版框 */}
      <div
        style={{
          position: "absolute",
          inset: 18,
          border: `1px solid ${THEME.borderStrong}`,
          borderRadius: 4,
          pointerEvents: "none",
          opacity: 0.75,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 23,
          border: `1px solid ${THEME.border}`,
          borderRadius: 2,
          pointerEvents: "none",
          opacity: 0.65,
        }}
      />
    </AbsoluteFill>
  );
};
