import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { syncVideoCatalog } from "./sync-catalog.mjs";

const VIDEO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE_ROOT = join(VIDEO_ROOT, "..");
const CHAPTERS_DIR = join(SITE_ROOT, "src", "data", "chapters");
const DIST_DIR = join(VIDEO_ROOT, "dist-pages");

const allChapterIds = readdirSync(CHAPTERS_DIR)
  .filter((f) => /^\d{2}-.+\.json$/.test(f))
  .sort()
  .map((f) => f.replace(/\.json$/, ""));

const args = process.argv.slice(2);
const skipExisting = !args.includes("--force");

let targets = [];
if (args.includes("--inner")) {
  targets = allChapterIds.slice(0, 7);
} else if (args.includes("--outer")) {
  targets = allChapterIds.slice(7, 22);
} else if (args.includes("--misc")) {
  targets = allChapterIds.slice(22);
} else if (args.includes("--all")) {
  targets = allChapterIds;
} else {
  const explicit = args.filter((a) => !a.startsWith("--"));
  targets = explicit.length > 0 ? explicit : allChapterIds;
}

console.log(`[batch] Target chapters (${targets.length}): ${targets.join(", ")}`);

let completed = 0;
let skipped = 0;
const failed = [];

for (const id of targets) {
  const outMp4 = join(VIDEO_ROOT, "out", `${id}.mp4`);
  const distMp4 = join(DIST_DIR, `${id}.mp4`);
  if (skipExisting && existsSync(outMp4) && existsSync(distMp4)) {
    const sizeMB = statSync(distMp4).size / (1024 * 1024);
    if (sizeMB > 0.5 && sizeMB < 25) {
      console.log(`[batch] Skip existing ${id} (${sizeMB.toFixed(2)} MB)`);
      skipped++;
      continue;
    }
  }

  console.log(`\n[batch] === Rendering ${id} (${completed + skipped + 1}/${targets.length}) ===`);
  const res = spawnSync("node", ["scripts/render-chapter.mjs", id], {
    cwd: VIDEO_ROOT,
    stdio: "inherit",
  });

  if (res.status !== 0) {
    console.error(`[batch] FAILED: ${id}`);
    failed.push(id);
    continue;
  }

  completed++;
  syncVideoCatalog();
}

const catalog = syncVideoCatalog();

// Write a minimal index.html in dist-pages/ for Cloudflare Pages verification & CC0 attribution
if (existsSync(DIST_DIR)) {
  const readyList = Object.values(catalog.chapters)
    .filter((c) => c.ready)
    .map(
      (c) =>
        `<li><strong>${c.chapterId}</strong> 《${c.title}》 — ${c.durationSec}s · ${c.sizeMB} MB · <a href="./${c.videoFile}">MP4</a> · <a href="./${c.vttFile}">VTT</a></li>`
    )
    .join("\n");

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>庄子水墨原文精讲视频静态节点</title>
  <style>body{font-family:serif;max-width:760px;margin:2rem auto;padding:0 1rem;background:#faf8f4;color:#231c14;line-height:1.8}a{color:#8e5431}</style>
</head>
<body>
  <h1>庄子水墨原文精讲视频节点</h1>
  <p>已就绪：${catalog.readyCount} / ${catalog.totalChapters} 篇。古画底图均源自克利夫兰艺术博物馆 CC0 1.0 公版开放藏品。</p>
  <ul>${readyList}</ul>
</body>
</html>
`;
  writeFileSync(join(DIST_DIR, "index.html"), html, "utf8");
}

console.log(
  `\n[batch] Done: ${completed} rendered, ${skipped} skipped, ${failed.length} failed` +
    (failed.length ? ` (${failed.join(", ")})` : "")
);
process.exit(failed.length > 0 ? 1 : 0);
