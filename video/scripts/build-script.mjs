import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const VIDEO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO_ROOT = join(VIDEO_ROOT, "..");

function stripMarkdown(str) {
  return (str || "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function splitSentences(text) {
  const cleaned = stripMarkdown(text);
  if (!cleaned) return [];
  const matches = cleaned.match(/[^。！？；]+[。！？；]?/g);
  return (matches || [cleaned]).map((s) => s.trim()).filter(Boolean);
}

function truncateToSentences(text, maxChars) {
  const sents = splitSentences(text);
  let acc = "";
  for (const s of sents) {
    if (acc.length + s.length > maxChars && acc.length > 0) break;
    acc += s;
  }
  if (!acc && sents[0]) {
    acc = sents[0].slice(0, maxChars - 1) + "。";
  }
  return acc;
}

function extractZhangzhi(commentary) {
  const m = (commentary || "").match(/【章旨】\s*([\s\S]*)/);
  if (!m) return "";
  return stripMarkdown(m[1]);
}

function pickTopAnnotations(annotations, maxCount = 3) {
  return (annotations || [])
    .filter((a) => a.term && a.text)
    .slice(0, maxCount)
    .map((a) => ({
      term: a.term.trim(),
      text: truncateToSentences(a.text, 58),
    }));
}

function buildOutroTakeaways(conclusion) {
  const paras = (conclusion || "")
    .split(/\n+/)
    .map((p) => stripMarkdown(p))
    .filter(Boolean);
  const takeaways = [];
  for (const p of paras) {
    takeaways.push(truncateToSentences(p, 72));
    if (takeaways.length >= 3) break;
  }
  return takeaways;
}

export function buildChapterScript(chapterId) {
  const chapterPath = join(REPO_ROOT, "src/data/chapters", `${chapterId}.json`);
  const chapter = JSON.parse(readFileSync(chapterPath, "utf8"));

  const conceptsPath = join(REPO_ROOT, "src/data/concepts/index.json");
  const conceptsJson = JSON.parse(readFileSync(conceptsPath, "utf8"));
  const conceptMap = new Map(conceptsJson.concepts.map((c) => [c.id, c.name]));

  const conceptIdSet = new Set();
  for (const p of chapter.passages || []) {
    for (const c of p.concepts || []) conceptIdSet.add(c);
  }
  const concepts = [...conceptIdSet].map((id) => conceptMap.get(id) || id).slice(0, 6);

  const passages = chapter.passages || [];
  const totalPassages = passages.length;

  // 目标总朗读字数约 1100–1300 字（约 3.5–4.5 分钟）
  const perPassageBudget = Math.max(70, Math.min(110, Math.floor(740 / Math.max(1, totalPassages))));
  const origBudget = Math.round(perPassageBudget * 0.42);
  const analysisBudget = perPassageBudget - origBudget;

  const introSpeech = `庄子${chapter.category}，《${chapter.title}》原文精讲与义理拆解。${stripMarkdown(chapter.summary)}`;

  const passageScripts = passages.map((p, idx) => {
    const num = idx + 1;
    const origExcerpt = truncateToSentences(p.original, Math.max(28, Math.min(44, origBudget)));
    const transExcerpt = truncateToSentences(p.translation, Math.max(34, Math.min(50, origBudget + 6)));
    const phaseASpeech = `第${num}节。原文说：${origExcerpt} 大意是，${transExcerpt}`;

    const topAnns = pickTopAnnotations(p.annotations, 3);
    const zhangzhi = extractZhangzhi(p.commentary);
    const keyTakeaway = truncateToSentences(zhangzhi || p.translation, 88);

    // 精讲口播：抓最关键 1 个逐字注 + 章旨拆解
    const firstAnn = topAnns[0];
    const annLine = firstAnn ? `注意“${firstAnn.term}”：${truncateToSentences(firstAnn.text, 28)}` : "";
    const zhangzhiSpeech = truncateToSentences(zhangzhi, Math.max(40, Math.min(62, analysisBudget)));
    const phaseBSpeech = [annLine, zhangzhiSpeech].filter(Boolean).join(" ");

    return {
      passageId: p.id,
      index: num,
      totalPassages,
      original: stripMarkdown(p.original),
      translation: stripMarkdown(p.translation),
      keyTakeaway,
      annotations: topAnns,
      phaseASpeech,
      phaseBSpeech,
    };
  });

  const takeaways = buildOutroTakeaways(chapter.conclusion);
  const closingLine =
    takeaways[takeaways.length - 1] || `《${chapter.title}》的精义，在于以全新视角与世界自在共处。`;
  const outroSpeech = `最后回望《${chapter.title}》全篇。${takeaways.slice(0, 2).join(" ")} 完整原文、古今译本与历代考据，欢迎在站内继续细读。`;

  const result = {
    chapterId: chapter.id,
    title: chapter.title,
    category: chapter.category,
    order: chapter.order,
    summary: stripMarkdown(chapter.summary),
    concepts,
    intro: {
      speech: introSpeech,
    },
    passages: passageScripts,
    outro: {
      takeaways,
      closingLine: truncateToSentences(closingLine, 42),
      speech: outroSpeech,
    },
  };

  const cacheDir = join(VIDEO_ROOT, ".cache", chapterId);
  mkdirSync(cacheDir, { recursive: true });
  const outPath = join(cacheDir, "script.json");
  writeFileSync(outPath, JSON.stringify(result, null, 2), "utf8");

  const totalChars =
    introSpeech.length +
    outroSpeech.length +
    passageScripts.reduce((s, p) => s + p.phaseASpeech.length + p.phaseBSpeech.length, 0);
  console.log(
    `[script] ${chapterId} (${chapter.title}): ${totalPassages} passages, ${totalChars} chars (~${Math.round(totalChars / 4.2)}s est.)`
  );
  return { outPath, result };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const chapterId = process.argv[2] || "01-xiaoyao-you";
  buildChapterScript(chapterId);
}
