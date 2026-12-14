import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { buildChapterScript } from "./build-script.mjs";

const VIDEO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MAX_BYTES = 24 * 1024 * 1024; // 保守控制在 24 MB 以内（Cloudflare Pages 单文件上限 25 MB）

function findChrome() {
  const candidates = [
    process.env.REMOTION_CHROME_EXECUTABLE,
    "/home/ubuntu/.local/bin/google-chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return null;
}

function run(cmd, args, opts = {}) {
  console.log(`$ ${cmd} ${args.join(" ")}`);
  execFileSync(cmd, args, { stdio: "inherit", cwd: VIDEO_ROOT, ...opts });
}

function main() {
  const chapterId = process.argv[2] || "01-xiaoyao-you";
  const skipTts = process.argv.includes("--skip-tts");

  mkdirSync(join(VIDEO_ROOT, "out"), { recursive: true });

  // 1. 生成脚本
  buildChapterScript(chapterId);

  // 2. 生成 TTS 音频 + props.json + WebVTT
  if (!skipTts) {
    run("python3", ["scripts/gen-tts.py", chapterId]);
  }

  const propsPath = join(VIDEO_ROOT, ".cache", chapterId, "props.json");
  const outMp4 = join(VIDEO_ROOT, "out", `${chapterId}.mp4`);
  const outPoster = join(VIDEO_ROOT, "out", `${chapterId}.jpg`);

  // 3. Remotion 渲染 MP4
  const chrome = findChrome();
  const remotionArgs = [
    "remotion",
    "render",
    "src/index.ts",
    "ChapterVideo",
    outMp4,
    `--props=${propsPath}`,
    "--codec=h264",
    "--image-format=jpeg",
    "--jpeg-quality=92",
    "--crf=28",
    "--audio-bitrate=64k",
    "--pixel-format=yuv420p",
    "--concurrency=100%",
  ];
  if (chrome) remotionArgs.push(`--browser-executable=${chrome}`);
  run("npx", remotionArgs);

  // 4. 体积守门：超过 24 MB 自动重压；未超过也做 faststart remux 便于流式起播
  let sizeBytes = statSync(outMp4).size;
  console.log(`[render] Initial MP4 size: ${(sizeBytes / 1024 / 1024).toFixed(2)} MB`);
  const tmpMp4 = join(VIDEO_ROOT, ".cache", chapterId, `${chapterId}.faststart.mp4`);
  if (sizeBytes > MAX_BYTES) {
    run("ffmpeg", [
      "-y",
      "-v",
      "error",
      "-i",
      outMp4,
      "-c:v",
      "libx264",
      "-crf",
      "29",
      "-preset",
      "medium",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-c:a",
      "aac",
      "-b:a",
      "64k",
      tmpMp4,
    ]);
    run("mv", [tmpMp4, outMp4]);
    sizeBytes = statSync(outMp4).size;
    console.log(`[render] Re-encoded MP4 size: ${(sizeBytes / 1024 / 1024).toFixed(2)} MB`);
  } else {
    run("ffmpeg", [
      "-y",
      "-v",
      "error",
      "-i",
      outMp4,
      "-c",
      "copy",
      "-movflags",
      "+faststart",
      tmpMp4,
    ]);
    run("mv", [tmpMp4, outMp4]);
    sizeBytes = statSync(outMp4).size;
  }

  // 5. 提取封面图（取第一节古画已展开的瞬间）
  const propsData = JSON.parse(readFileSync(propsPath, "utf8"));
  const firstPassageSec =
    propsData.passages && propsData.passages[0]
      ? (propsData.passages[0].startFrame / (propsData.fps || 24) + 2.2).toFixed(2)
      : "2.5";
  run("ffmpeg", [
    "-y",
    "-v",
    "error",
    "-ss",
    firstPassageSec,
    "-i",
    outMp4,
    "-frames:v",
    "1",
    "-q:v",
    "3",
    outPoster,
  ]);

  // 6. 写回最终文件大小到 meta.json
  const metaPath = join(VIDEO_ROOT, "out", `${chapterId}.meta.json`);
  if (existsSync(metaPath)) {
    const meta = JSON.parse(readFileSync(metaPath, "utf8"));
    meta.sizeBytes = sizeBytes;
    meta.sizeMB = Number((sizeBytes / 1024 / 1024).toFixed(2));
    writeFileSync(metaPath, JSON.stringify(meta, null, 2), "utf8");
  }

  // 7. 同步到独立 Cloudflare Pages 发布目录 video/dist-pages/
  const distDir = join(VIDEO_ROOT, "dist-pages");
  mkdirSync(distDir, { recursive: true });
  copyFileSync(outMp4, join(distDir, `${chapterId}.mp4`));
  copyFileSync(outPoster, join(distDir, `${chapterId}.jpg`));
  const outVtt = join(VIDEO_ROOT, "out", `${chapterId}.vtt`);
  if (existsSync(outVtt)) {
    copyFileSync(outVtt, join(distDir, `${chapterId}.vtt`));
  }
  writeFileSync(
    join(distDir, "_headers"),
    `/*\n  Access-Control-Allow-Origin: *\n  Cross-Origin-Resource-Policy: cross-origin\n  Cache-Control: public, max-age=31536000, immutable\n`,
    "utf8"
  );
  writeFileSync(
    join(distDir, "_routes.json"),
    JSON.stringify({ version: 1, include: ["/*"], exclude: [] }, null, 2) + "\n",
    "utf8"
  );
  const sizes = {};
  for (const f of readdirSync(distDir)) {
    if (f.endsWith(".mp4")) {
      sizes[f] = statSync(join(distDir, f)).size;
    }
  }
  writeFileSync(join(distDir, "sizes.json"), JSON.stringify(sizes, null, 2) + "\n", "utf8");

  console.log(
    `[done] ${chapterId}: ${outMp4} (${(sizeBytes / 1024 / 1024).toFixed(2)} MB), poster: ${outPoster}`
  );
}

main();
