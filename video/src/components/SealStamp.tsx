import React from "react";

import { THEME } from "../theme";

interface SealStampProps {
  text: string;
  size?: number;
}

export const SealStamp: React.FC<SealStampProps> = ({ text, size = 34 }) => {
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "5px 10px",
        border: `2px solid ${THEME.vermilion}`,
        borderRadius: 4,
        color: THEME.vermilion,
        fontFamily: THEME.fontClassical,
        fontSize: size * 0.44,
        fontWeight: 700,
        letterSpacing: "0.2em",
        backgroundColor: "rgba(184, 59, 46, 0.05)",
        boxShadow: "inset 0 0 0 1px rgba(184, 59, 46, 0.2)",
        lineHeight: 1.15,
      }}
    >
      {text}
    </div>
  );
};
