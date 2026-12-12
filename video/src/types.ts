export interface SubtitleCue {
  startSec: number;
  endSec: number;
  text: string;
}

export interface AnnotationItem {
  term: string;
  text: string;
}

export interface PassageSceneData {
  passageId: string;
  index: number;
  totalPassages: number;
  original: string;
  translation: string;
  keyTakeaway: string;
  annotations: AnnotationItem[];
  startFrame: number;
  durationFrames: number;
  phaseSplitFrame: number;
}

export interface ChapterVideoProps {
  [key: string]: unknown;
  chapterId: string;
  title: string;
  category: string;
  order: number;
  summary: string;
  concepts: string[];
  fps: number;
  totalFrames: number;
  audioFile: string;
  intro: {
    startFrame: number;
    durationFrames: number;
    hook: string;
  };
  passages: PassageSceneData[];
  outro: {
    startFrame: number;
    durationFrames: number;
    takeaways: string[];
    closingLine: string;
  };
  subtitles: SubtitleCue[];
}
