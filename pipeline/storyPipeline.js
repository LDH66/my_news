/**
 * pipeline/storyPipeline.js
 * Coordinates fetching raw stories across providers, drafting with LLM1 (Writer),
 * auditing accuracy with LLM2 (Editor), and returning cleared stories.
 */

const fs = require("fs/promises");
const path = require("path");

const CATEGORIES = ["Technology", "Business", "Science", "Economics", "Markets"];

function parseEditorJson(rawText) {
  const cleaned = String(rawText || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const candidate = start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned;

  try {
    return JSON.parse(candidate);
  } catch {
    const sanitized = candidate.replace(/[\u0000-\u001F]+/g, (ch) => {
      if (ch === "\n") return "\\n";
      if (ch === "\r") return "\\r";
      if (ch === "\t") return "\\t";
      return "";
    });
    return JSON.parse(sanitized);
  }
}

function buildSourceText(rawStory) {
  return [
    rawStory.title ? `Title: ${rawStory.title}` : "",
    rawStory.description ? `Summary: ${rawStory.description}` : "",
    rawStory.content ? `Content: ${rawStory.content}` : "",
    rawStory.url ? `Source URL: ${rawStory.url}` : ""
  ]
    .filter(Boolean)
    .join("\n");
}

async function draftStory({ callLLM1, rawStory, category, feedback }) {
  const systemPrompt = [
    "You are a concise, factual news writer.",
    "Write a clear, accurate news brief strictly grounded in the provided source text.",
    "Do not invent facts, numbers, quotes, or dates not present in the source.",
    "Return valid JSON only with keys: \"headline\", \"summary\", \"script\"."
  ].join(" ");

  const userPrompt = [
    `Category: ${category}`,
    feedback ? `Editor feedback to fix: ${feedback}` : "",
    "Source material:",
    buildSourceText(rawStory)
  ]
    .filter(Boolean)
    .join("\n\n");

  const responseText = await callLLM1({ systemPrompt, userPrompt });
  const parsed = parseEditorJson(responseText);

  return {
    headline: String(parsed.headline || rawStory.title || "").trim(),
    summary: String(parsed.summary || rawStory.description || "").trim(),
    script: String(parsed.script || parsed.summary || rawStory.description || "").trim()
  };
}

async function auditWithEditor({ callLLM2, rawStory, draft, category }) {
  const systemPrompt = [
    "You are a strict fact-checking news editor.",
    "Score how accurately the draft reflects the source text on a scale from 0 to 100.",
    "Penalize any unsupported claims, exaggerations, or omissions of key facts.",
    "Return valid JSON only with keys: \"score\" (number 0-100), \"passed\" (boolean), \"feedback\" (string)."
  ].join(" ");

  const userPrompt = [
    `Category: ${category}`,
    "Original Source:",
    buildSourceText(rawStory),
    "Draft to Audit:",
    JSON.stringify(draft, null, 2)
  ].join("\n\n");

  const editorRawText = await callLLM2({ systemPrompt, userPrompt });
  const audit = parseEditorJson(editorRawText);

  const score = Number(audit.score);
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 0;

  return {
    score: safeScore,
    feedback: String(audit.feedback || "").trim()
  };
}

async function verifyAndClearStory({ rawStory, category, callLLM1, callLLM2, threshold, maxIterations }) {
  let feedback = "";
  let bestDraft = null;
  let bestScore = 0;

  for (let attempt = 1; attempt <= maxIterations; attempt += 1) {
    const draft = await draftStory({ callLLM1, rawStory, category, feedback });
    const audit = await auditWithEditor({ callLLM2, rawStory, draft, category });

    if (audit.score >= bestScore) {
      bestScore = audit.score;
      bestDraft = draft;
    }

    if (audit.score >= threshold) {
      return {
        cleared: true,
        story: {
          id: rawStory.id,
          title: draft.headline,
          summary: draft.summary,
          script: draft.script,
          url: rawStory.url || "",
          image: rawStory.image || "",
          category,
          publishedAt: rawStory.publishedAt || null,
          accuracyScore: audit.score,
          audioUrl: ""
        }
      };
    }

    feedback = audit.feedback || `Accuracy score ${audit.score} was below ${threshold}. Tighten alignment with the source.`;
  }

  return {
    cleared: false,
    story: bestDraft
      ? {
          id: rawStory.id,
          title: bestDraft.headline,
          summary: bestDraft.summary,
          script: bestDraft.script,
          url: rawStory.url || "",
          image: rawStory.image || "",
          category,
          publishedAt: rawStory.publishedAt || null,
          accuracyScore: bestScore,
          audioUrl: ""
        }
      : null
  };
}

async function runMyNewsPipeline({
  providerFetchers = [],
  callLLM1,
  callLLM2,
  storiesPerCategory = 20,
  threshold = 95,
  maxIterations = 4,
  outputFilePath = null
}) {
  const byCategory = {};
  const clearedFlat = [];
  const seenIds = new Set();

  for (const category of CATEGORIES) {
    const rawItems = [];

    for (const fetcher of providerFetchers) {
      try {
        const items = await fetcher(category, storiesPerCategory);
        if (Array.isArray(items)) {
          rawItems.push(...items);
        }
      } catch (err) {
        console.warn(`Fetcher failed for ${category}:`, err.message || err);
      }
    }

    const deduped = [];
    for (const item of rawItems) {
      if (!item || !item.title && !item.description && !item.content) continue;
      const key = `${category}::${item.id || item.url || item.title}`;
      if (seenIds.has(key)) continue;
      seenIds.add(key);
      deduped.push(item);
      if (deduped.length >= storiesPerCategory) break;
    }

    const results = await Promise.all(
      deduped.map((rawStory) =>
        verifyAndClearStory({
          rawStory,
          category,
          callLLM1,
          callLLM2,
          threshold,
          maxIterations
        })
      )
    );

    const clearedForCat = results
      .filter((r) => r.cleared && r.story)
      .map((r) => r.story);

    byCategory[category] = clearedForCat;
    clearedFlat.push(...clearedForCat);
  }

  const repo = {
    generatedAt: new Date().toISOString(),
    threshold,
    byCategory,
    clearedFlat
  };

  if (outputFilePath) {
    await fs.mkdir(path.dirname(outputFilePath), { recursive: true });
    await fs.writeFile(outputFilePath, JSON.stringify(repo, null, 2), "utf8");
  }

  return repo;
}

module.exports = {
  runMyNewsPipeline,
  parseEditorJson
};
