import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";

import { THEME } from "../theme";
import type { SubtitleCue } from "../types";

interface SubtitleBarProps {
  subtitles: SubtitleCue[];
}

export const SubtitleBar: React.FC<SubtitleBarProps> = ({ subtitles }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const active = subtitles.find((c) => t >= c.startSec && t <= c.endSec);
  if (!active) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: 64,
        right: 64,
        bottom: 34,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          maxWidth: 1060,
          padding: "10px 26px",
          borderRadius: 8,
          backgroundColor: THEME.subtitleBg,
          color: THEME.subtitleText,
          fontFamily: THEME.fontBody,
          fontSize: 22,
          lineHeight: 1.45,
          letterSpacing: "0.04em",
          textAlign: "center",
          boxShadow: "0 6px 20px rgba(0, 0, 0, 0.22)",
        }}
      >
        {active.text}
      </div>
    </div>
  );
};
