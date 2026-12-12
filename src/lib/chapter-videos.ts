import catalogData from "@/data/chapter-videos.json";

export interface VideoSegment {
  passageId?: string;
  label: string;
  startSec: number;
}

export interface ChapterVideoEntry {
  chapterId: string;
  title: string;
  ready: boolean;
  durationSec: number;
  sizeMB: number;
  videoFile: string;
  posterFile: string;
  vttFile: string;
  segments: VideoSegment[];
}

export interface ResolvedChapterVideo {
  chapterId: string;
  title: string;
  ready: boolean;
  durationSec: number;
  videoUrl: string;
  posterUrl: string;
  vttUrl: string;
  segments: VideoSegment[];
}

interface CatalogShape {
  baseUrl: string;
  totalChapters: number;
  readyCount: number;
  chapters: Record<string, ChapterVideoEntry>;
}

const catalog = catalogData as unknown as CatalogShape;

export function getVideoBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_VIDEO_BASE_URL?.trim();
  const base = envUrl && envUrl.length > 0 ? envUrl : catalog.baseUrl;
  return base.replace(/\/+$/, "");
}

export function getChapterVideo(chapterId: string): ResolvedChapterVideo | null {
  const entry = catalog.chapters[chapterId];
  if (!entry) return null;
  const base = getVideoBaseUrl();
  return {
    chapterId: entry.chapterId,
    title: entry.title,
    ready: entry.ready,
    durationSec: entry.durationSec,
    videoUrl: `${base}/${entry.videoFile}`,
    posterUrl: `${base}/${entry.posterFile}`,
    vttUrl: `${base}/${entry.vttFile}`,
    segments: entry.segments,
  };
}

export function formatVideoDuration(sec: number): string {
  if (!sec || sec <= 0) return "";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
