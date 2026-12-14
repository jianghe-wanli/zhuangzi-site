import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const VIDEO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE_ROOT = join(VIDEO_ROOT, "..");
const CHAPTERS_DIR = join(SITE_ROOT, "src", "data", "chapters");
const VIDEO_OUT_DIR = join(VIDEO_ROOT, "out");
const CATALOG_PATH = join(SITE_ROOT, "src", "data", "chapter-videos.json");

export function syncVideoCatalog() {
  const baseUrl = process.env.ZZ_VIDEO_BASE_URL || "https://zhuangzi-videos.pages.dev";
  const files = readdirSync(CHAPTERS_DIR)
    .filter((f) => /^\d{2}-.+\.json$/.test(f))
    .sort();

  const chapters = {};
  let readyCount = 0;

  for (const file of files) {
    const ch = JSON.parse(readFileSync(join(CHAPTERS_DIR, file), "utf8"));
    const metaPath = join(VIDEO_OUT_DIR, `${ch.id}.meta.json`);
    const mp4Path = join(VIDEO_OUT_DIR, `${ch.id}.mp4`);
    const hasVideo = existsSync(metaPath) && existsSync(mp4Path);

    if (hasVideo) {
      const meta = JSON.parse(readFileSync(metaPath, "utf8"));
      readyCount++;
      chapters[ch.id] = {
        chapterId: ch.id,
        title: ch.title,
        ready: true,
        durationSec: Math.round(meta.durationSec || 0),
        sizeMB: Number(meta.sizeMB || 0),
        videoFile: `${ch.id}.mp4`,
        posterFile: `${ch.id}.jpg`,
        vttFile: `${ch.id}.vtt`,
        segments: (meta.chapters || [])
          .filter((seg) => seg.id !== "intro" && seg.id !== "outro")
          .map((seg, i) => ({
            passageId: seg.id || seg.passageId,
            label: `第${i + 1}节`,
            startSec: Math.round(seg.startSec || 0),
          })),
      };
    } else {
      chapters[ch.id] = {
        chapterId: ch.id,
        title: ch.title,
        ready: false,
        durationSec: 0,
        sizeMB: 0,
        videoFile: `${ch.id}.mp4`,
        posterFile: `${ch.id}.jpg`,
        vttFile: `${ch.id}.vtt`,
        segments: [],
      };
    }
  }

  const catalog = {
    baseUrl,
    totalChapters: files.length,
    readyCount,
    chapters,
  };

  writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + "\n", "utf8");
  console.log(`[catalog] Synced ${CATALOG_PATH} (${readyCount}/${files.length} ready)`);
  return catalog;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  syncVideoCatalog();
}
