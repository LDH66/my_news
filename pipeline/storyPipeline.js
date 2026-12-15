/**
 * storyPipeline.js
 * Server/worker ingestion and verification pipeline for MY NEWS.
 * - Pulls up to 20 stories per category across Business, Technology, Science, Economics, and Markets.
 * - LLM1 ("Writer") drafts a ~60-word broadcast script maximizing factual fidelity and causal integrity.
 * - LLM2 ("Editor") scores Script 1 against source data and requires >95% accuracy to mark `_cleared`.
 * - Loops back to LLM1 with Editor feedback until >95% or maxAttempts is reached.
 */

const fs = require("fs/promises");
const path = require("path");

const CATEGORIES = [
  "Business",
  "Technology",
  "Science",
  "Economics",
  "Markets"
];

/**
 * Fetches up to `limit` (default 20) stories for a single category using a provided
 * provider fetcher function: `async (category, limit) => Array<RawArticle>`.
 */
async function fetchTop20ForCategory(category, fetchFromProvider, limit = 20) {
  if (!CATEGORIES.includes(category)) {
    throw new Error(`Unsupported category: ${category}`);
  }
  if (typeof fetchFromProvider !== "function") {
    throw new Error("fetchFromProvider must be an async function");
  }

  const rawItems = await fetchFromProvider(category, limit);
  const list = Array.isArray(rawItems) ? rawItems.slice(0, limit) : [];

  return list.map((item, index) => ({
    id: item.id || `${category.toLowerCase()}-${index + 1}`,
    category,
    title: (item.title || "Untitled Story").trim(),
    image: (item.image || item.urlToImage || item.image_url || "").trim(),
    sourceText: (item.content || item.description || item.summary || item.title || "").trim(),
    sourceUrl: (item.url || item.link || "").trim(),
    publishedAt: item.publishedAt || item.pubDate || null
  }));
}

/**
 * Aggregates stories across multiple free news API fetchers up to `limit` per category.
 * Pass an array of provider functions: [fetchNewsData, fetchCurrents, fetchGNews].
 */
async function fetchFromMultipleApis(category, providerFetchers, limit = 20) {
  const collected = [];
  const seenKeys = new Set();

  for (const fetcher of providerFetchers) {
    if (collected.length >= limit) break;
    try {
      const batch = await fetcher(category, limit);
      if (!Array.isArray(batch)) continue;

      for (const article of batch) {
        const dedupeKey = (article.url || article.link || article.title || "").toLowerCase().trim();
        if (!dedupeKey || seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);
        collected.push(article);
        if (collected.length >= limit) break;
      }
    } catch (err) {
      console.warn(`[${category}] Provider failed: ${err.message}`);
    }
  }

  return collected.slice(0, limit);
}

/**
 * LLM1 ("Writer"): Generates a ~60-word broadcast script from source data,
 * prioritizing fidelity (strict factual grounding) and integrity (causal narrative).
 */
async function generateWriterScript(story, editorFeedback, callLLM1) {
  const systemPrompt = [
    'You are LLM1 ("Writer") for the news channel "My News".',
    "Write a spoken broadcast news summary of approximately 60 words (target 55-65 words).",
    "FIDELITY: Every claim, number, entity, and date must come strictly from the provided source data. Do not invent facts or speculate.",
    "INTEGRITY: Preserve the exact cause-and-effect and substantive narrative from the source data.",
    "DELIVERY: Write in clear, natural spoken broadcast style suitable for a news anchor or speech synthesis."
  ].join("\n");

  const userPrompt = [
    `Category: ${story.category}`,
    `Headline: ${story.title}`,
    `Source Data:\n${story.sourceText || story.title}`,
    editorFeedback
      ? `\nEditor Revision Feedback (fix all items below):\n${editorFeedback}`
      : ""
  ]
    .filter(Boolean)
    .join("\n\n");

  const output = await callLLM1({ systemPrompt, userPrompt });
  return String(output || "").trim();
}

/**
 * LLM2 ("Editor"): Audits the candidate script against the source data
 * and returns a structured veracity score (0-100) and revision notes.
 */
async function auditWithEditor(story, candidateScript, callLLM2) {
  const systemPrompt = [
    'You are LLM2 ("Editor"), an independent fact-checking editor for "My News".',
    "Evaluate the candidate broadcast script strictly against the original source data.",
    "Check: (1) Factual fidelity—no unsupported claims, fabrications, or altered figures; (2) Causal integrity—accurate cause-and-effect narrative.",
    'Return ONLY valid JSON with this exact shape: {"accuracy": <number 0-100>, "feedback": "<concise notes>"}'
  ].join("\n");

  const userPrompt = [
    `Category: ${story.category}`,
    `Source Headline: ${story.title}`,
    `Original Source Data:\n${story.sourceText || story.title}`,
    `Candidate Script:\n${candidateScript}`
  ].join("\n\n");

  const rawResponse = await callLLM2({ systemPrompt, userPrompt });
  const jsonText = String(rawResponse || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsed = JSON.parse(jsonText);
  const accuracy = Number(parsed.accuracy);

  return {
    accuracy: Number.isFinite(accuracy) ? accuracy : 0,
    feedback: typeof parsed.feedback === "string" ? parsed.feedback.trim() : ""
  };
}

/**
 * Runs the Writer -> Editor loop until accuracy > 95% or maxIterations is reached.
 * Marks approved stories with status "_cleared".
 */
async function verifyAndClearStory(story, callLLM1, callLLM2, options = {}) {
  const threshold = typeof options.threshold === "number" ? options.threshold : 95;
  const maxIterations = typeof options.maxIterations === "number" ? options.maxIterations : 4;

  let feedback = null;
  let script = "";
  let accuracy = 0;
  let attempts = 0;

  for (let i = 1; i <= maxIterations; i++) {
    attempts = i;
    script = await generateWriterScript(story, feedback, callLLM1);
    const audit = await auditWithEditor(story, script, callLLM2);
    accuracy = audit.accuracy;

    // Strictly greater than 95% required to clear
    if (accuracy > threshold) {
      return {
        ...story,
        script,
        veracityScore: accuracy,
        status: "_cleared",
        attempts,
        clearedAt: new Date().toISOString()
      };
    }

    feedback =
      audit.feedback ||
      "Tighten factual alignment with the source text and preserve the exact causal chain.";
  }

  return {
    ...story,
    script,
    veracityScore: accuracy,
    status: "_not_cleared",
    attempts,
    editorFeedback: feedback
  };
}

/**
 * Builds the repository of `_cleared` stories across all 5 categories (up to 20 raw per category)
 * and optionally writes the output JSON file to disk.
 */
async function runMyNewsPipeline({
  providerFetchers,
  callLLM1,
  callLLM2,
  storiesPerCategory = 20,
  threshold = 95,
  maxIterations = 4,
  outputFilePath = null
}) {
  const repository = {
    channel: "My News",
    generatedAt: new Date().toISOString(),
    thresholdPercentGreaterThan: threshold,
    byCategory: {},
    clearedFlat: []
  };

  for (const category of CATEGORIES) {
    const rawStories = await fetchFromMultipleApis(
      category,
      providerFetchers,
      storiesPerCategory
    );

    const normalized = await fetchTop20ForCategory(
      category,
      async () => rawStories,
      storiesPerCategory
    );

    const evaluated = await Promise.all(
      normalized.map((story) =>
        verifyAndClearStory(story, callLLM1, callLLM2, { threshold, maxIterations })
      )
    );

    const clearedOnly = evaluated.filter((item) => item.status === "_cleared");
    repository.byCategory[category] = clearedOnly;
    repository.clearedFlat.push(...clearedOnly);
  }

  if (outputFilePath) {
    const resolved = path.resolve(outputFilePath);
    await fs.mkdir(path.dirname(resolved), { recursive: true });
    await fs.writeFile(resolved, JSON.stringify(repository, null, 2), "utf8");
  }

  return repository;
}

module.exports = {
  CATEGORIES,
  fetchTop20ForCategory,
  fetchFromMultipleApis,
  generateWriterScript,
  auditWithEditor,
  verifyAndClearStory,
  runMyNewsPipeline
};
