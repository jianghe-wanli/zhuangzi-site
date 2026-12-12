import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";

import { IntroScene } from "./components/IntroScene";
import { OutroScene } from "./components/OutroScene";
import { PassageScene } from "./components/PassageScene";
import { SubtitleBar } from "./components/SubtitleBar";
import { XuanPaperBackdrop } from "./ink-art/InkEffects";
import type { ChapterVideoProps } from "./types";

export const ChapterVideo: React.FC<ChapterVideoProps> = (props) => {
  const frame = useCurrentFrame();
  const globalProgress = props.totalFrames > 0 ? frame / props.totalFrames : 0;
  // 终章书法落款后半段隐藏底部字幕，保留纯净留白画卷感
  const hideSubtitle = frame >= props.outro.startFrame + Math.round(props.outro.durationFrames * 0.34);

  return (
    <AbsoluteFill style={{ backgroundColor: "#E7DEC9", overflow: "hidden" }}>
      <XuanPaperBackdrop />

      {props.audioFile ? <Audio src={staticFile(props.audioFile)} /> : null}

      <Sequence from={props.intro.startFrame} durationInFrames={props.intro.durationFrames}>
        <IntroScene
          title={props.title}
          category={props.category}
          order={props.order}
          summary={props.summary}
          concepts={props.concepts}
          durationFrames={props.intro.durationFrames}
        />
      </Sequence>

      {props.passages.map((p) => (
        <Sequence key={p.passageId} from={p.startFrame} durationInFrames={p.durationFrames}>
          <PassageScene
            chapterOrder={props.order}
            chapterTitle={props.title}
            category={props.category}
            passage={p}
            globalProgress={globalProgress}
          />
        </Sequence>
      ))}

      <Sequence from={props.outro.startFrame} durationInFrames={props.outro.durationFrames}>
        <OutroScene
          title={props.title}
          category={props.category}
          takeaways={props.outro.takeaways}
          closingLine={props.outro.closingLine}
          durationFrames={props.outro.durationFrames}
        />
      </Sequence>

      {!hideSubtitle && <SubtitleBar subtitles={props.subtitles} />}
    </AbsoluteFill>
  );
};
