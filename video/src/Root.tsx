import "./fonts.css";

import React from "react";
import { Composition } from "remotion";

import { ChapterVideo } from "./ChapterVideo";
import { InkArtScene, type InkSceneId } from "./ink-art/InkScenes";
import { InkScrollDemo } from "./ink-art/InkScrollDemo";
import { VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH } from "./theme";
import type { ChapterVideoProps } from "./types";

const defaultProps: ChapterVideoProps = {
  chapterId: "01-xiaoyao-you",
  title: "逍遥游",
  category: "内篇",
  order: 1,
  summary: "庄子开篇，阐述『无所待』的绝对自由境界。",
  concepts: ["化", "逍遥", "道"],
  fps: VIDEO_FPS,
  totalFrames: 300,
  audioFile: "",
  intro: { startFrame: 0, durationFrames: 120, hook: "" },
  passages: [],
  outro: {
    startFrame: 120,
    durationFrames: 180,
    takeaways: [],
    closingLine: "乘天地之正，御六气之辩，以游无穷。",
  },
  subtitles: [],
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="ChapterVideo"
        component={ChapterVideo}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
        fps={VIDEO_FPS}
        durationInFrames={defaultProps.totalFrames}
        defaultProps={defaultProps}
        calculateMetadata={({ props }) => ({
          durationInFrames: Math.max(30, props.totalFrames),
          fps: props.fps || VIDEO_FPS,
        })}
      />
      <Composition
        id="InkArtPreview"
        component={InkArtScene}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
        fps={VIDEO_FPS}
        durationInFrames={60}
        defaultProps={{ sceneId: "beiming-kunpeng" as InkSceneId }}
      />
      <Composition
        id="InkScrollDemo"
        component={InkScrollDemo}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
        fps={VIDEO_FPS}
        durationInFrames={930}
      />
    </>
  );
};
