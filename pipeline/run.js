/**
 * pipeline/run.js
 * Runs the My News pipeline across:
 * - 4 News APIs: NewsData.io, NewsAPI, The Guardian, Currents
 * - 5 Categories: Technology, Business, Science, Economics, Markets (up to 20 raw per category)
 * - LLM1 (Writer): OpenAI (OPENAI_KEY)
 * - LLM2 (Editor): Google Gemini (GEMINI_API_KEY) — requires >95% accuracy for `_cleared`
 * - Voiceover: ElevenLabs TTS (ELEVENLABS_API_KEY + ELEVENLABS_VOICE_ID with built-in voice fallback)
 */

const fs = require("fs/promises");
const path = require("path");
const { runMyNewsPipeline } = require("./storyPipeline");

const REPO_ROOT = path.resolve(__dirname, "..");
const OUTPUT_JSON_PATH = path.join(REPO_ROOT, "data", "cleared_stories.json");
const AUDIO_DIR_PATH = path.join(REPO_ROOT, "audio");

const CATEGORY_CONFIG = {
  Technology: {
    newsDataCat: "technology",
    newsApiCat: "technology",
    guardianSection: "technology",
    currentsCat: "technology",
    query: "technology"
  },
  Business: {
    newsDataCat: "business",
    newsApiCat: "business",
    guardianSection: "business",
    currentsCat: "business",
    query: "business"
  },
  Science: {
    newsDataCat: "science",
    newsApiCat: "science",
    guardianSection: "science",
    currentsCat: "science",
    query: "science"
  },
  Economics: {
    newsDataCat: "business",
    newsApiCat: "business",
    guardianSection: "business",
    currentsCat: "economy",
    query: "economics inflation GDP central bank"
  },
  Markets: {
    newsDataCat: "business",
    newsApiCat: "business",
    guardianSection: "business",
    currentsCat: "finance",
    query: "stock markets equities indices trading"
  }
};

function sanitizeId(raw) {
  return String(raw || "story")
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "story";
}

function cleanImageUrl(rawUrl) {
  const val = String(rawUrl || "").trim();
  if (!val || val.toLowerCase() === "none" || val.toLowerCase() === "null") {
    return "";
  }
  return val.startsWith("http://") ? val.replace("http://", "https://") : val;
}

/**
 * 1. NewsData.io Fetcher
 */
async function fetchNewsDataIo(category, limit = 20) {
  const apiKey = process.env.NEWSDATA_API_KEY;
  if (!apiKey) return [];

  const cfg = CATEGORY_CONFIG[category] || { newsDataCat: "top", query: category };
  const url = new URL("https://newsdata.io/api/1/latest");
  url.searchParams.set("apikey", apiKey);
  url.searchParams.set("language", "en");
  url.searchParams.set("category", cfg.newsDataCat);
  if (cfg.query) url.searchParams.set("q", cfg.query);

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`NewsData.io HTTP ${res.status}`);

  const json = await res.json();
  const list = Array.isArray(json.results) ? json.results : [];

  return list.slice(0, limit).map((item, idx) => ({
    id: sanitizeId(item.article_id || `newsdata-${category}-${idx + 1}`),
    title: item.title || "",
    description: item.description || "",
    content: item.content || item.description || "",
    url: item.link || "",
    image: cleanImageUrl(item.image_url),
    publishedAt: item.pubDate || null
  }));
}

/**
 * 2. NewsAPI Fetcher (/v2/top-headlines)
 */
async function fetchNewsApi(category, limit = 20) {
  const apiKey = process.env.NEWSAPI_KEY;
  if (!apiKey) return [];

  const cfg = CATEGORY_CONFIG[category] || { newsApiCat: "business", query: "" };
  const url = new URL("https://newsapi.org/v2/top-headlines");
  url.searchParams.set("apiKey", apiKey);
  url.searchParams.set("language", "en");
  url.searchParams.set("pageSize", String(Math.min(limit, 20)));
  if (cfg.newsApiCat) url.searchParams.set("category", cfg.newsApiCat);
  if (category === "Economics" || category === "Markets") {
    url.searchParams.set("q", cfg.query);
  }

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`NewsAPI HTTP ${res.status}`);

  const json = await res.json();
  const list = Array.isArray(json.articles) ? json.articles : [];

  return list.slice(0, limit).map((item, idx) => ({
    id: sanitizeId(`newsapi-${category}-${idx + 1}`),
    title: item.title || "",
    description: item.description || "",
    content: item.content || item.description || "",
    url: item.url || "",
    image: cleanImageUrl(item.urlToImage),
    publishedAt: item.publishedAt || null
  }));
}

/**
 * 3. The Guardian Open Platform Fetcher
 */
async function fetchGuardianApi(category, limit = 20) {
  const apiKey = process.env.GUARDIAN_API_KEY;
  if (!apiKey) return [];

  const cfg = CATEGORY_CONFIG[category] || { guardianSection: "business", query: category };
  const url = new URL("https://content.guardianapis.com/search");
  url.searchParams.set("api-key", apiKey);
  url.searchParams.set("section", cfg.guardianSection);
  url.searchParams.set("page-size", String(Math.min(limit, 20)));
  url.searchParams.set("show-fields", "trailText,thumbnail,bodyText");
  if (category === "Economics" || category === "Markets") {
    url.searchParams.set("q", cfg.query);
  }

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Guardian HTTP ${res.status}`);

  const json = await res.json();
  const list = Array.isArray(json.response?.results) ? json.response.results : [];

  return list.slice(0, limit).map((item, idx) => ({
    id: sanitizeId(`guardian-${category}-${idx + 1}`),
    title: item.webTitle || "",
    description: item.fields?.trailText || "",
    content: item.fields?.bodyText || item.fields?.trailText || "",
    url: item.webUrl || "",
    image: cleanImageUrl(item.fields?.thumbnail),
    publishedAt: item.webPublicationDate || null
  }));
}

/**
 * 4. Currents News API Fetcher
 */
async function fetchCurrentsApi(category, limit = 20) {
  const apiKey = process.env.CURRENTS_API_KEY;
  if (!apiKey) return [];

  const cfg = CATEGORY_CONFIG[category] || { currentsCat: "general" };
  const url = new URL("https://api.currentsapi.services/v1/latest-news");
  url.searchParams.set("apiKey", apiKey);
  url.searchParams.set("language", "en");
  url.searchParams.set("category", cfg.currentsCat);

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Currents HTTP ${res.status}`);

  const json = await res.json();
  const list = Array.isArray(json.news) ? json.news : [];

  return list.slice(0, limit).map((item, idx) => ({
    id: sanitizeId(item.id || `currents-${category}-${idx + 1}`),
    title: item.title || "",
    description: item.description || "",
    content: item.description || "",
    url: item.url || "",
    image: cleanImageUrl(item.image),
    publishedAt: item.published || null
  }));
}

/**
 * LLM1 ("Writer"): OpenAI via OPENAI_KEY
 */
async function callOpenAIWriter({ systemPrompt, userPrompt }) {
  const apiKey = process.env.OPENAI_KEY;
  if (!apiKey) {
    throw new Error("Missing OPENAI_KEY environment variable.");
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: process.env.OPENAI_WRITER_MODEL || "gpt-4o-mini",
      temperature: 0.2,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ]
    })
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`OpenAI LLM1 HTTP ${res.status}: ${errBody}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || "";
}

/**
 * LLM2 ("Editor"): Google Gemini via GEMINI_API_KEY
 */
async function callGeminiEditor({ systemPrompt, userPrompt }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY environment variable.");
  }

  const model = (process.env.GEMINI_EDITOR_MODEL || "gemini-3.5-flash-lite").replace(/^models\//, "");
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }]
      },
      contents: [
        {
          role: "user",
          parts: [{ text: userPrompt }]
        }
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json"
      }
    })
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Gemini LLM2 HTTP ${res.status}: ${errBody}`);
  }

  const data = await res.json();
  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts
    .filter((part) => !part?.thought)
    .map((part) => part?.text || "")
    .join("");
}

/**
 * Generates an MP3 voiceover via ElevenLabs Text-to-Speech for a `_cleared` story.
 * Tries ELEVENLABS_VOICE_ID first and falls back to built-in premade voice `JBFqnCBsd6RMkjVDRZzb`
 * if the custom voice ID is unavailable or not found.
 */
async function generateElevenLabsAudio(story) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey || !story.script) return "";

  const primaryVoiceId = (process.env.ELEVENLABS_VOICE_ID || "").trim() || "JBFqnCBsd6RMkjVDRZzb";
  const fallbackVoiceId = "JBFqnCBsd6RMkjVDRZzb";
  const modelId = process.env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2";

  async function requestTts(voiceId) {
    const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`;
    return fetch(endpoint, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg"
      },
      body: JSON.stringify({
        text: story.script,
        model_id: modelId
      })
    });
  }

  let res = await requestTts(primaryVoiceId);
  if (!res.ok && primaryVoiceId !== fallbackVoiceId) {
    res = await requestTts(fallbackVoiceId);
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`ElevenLabs HTTP ${res.status}: ${errText}`);
  }

  await fs.mkdir(AUDIO_DIR_PATH, { recursive: true });
  const fileName = `${sanitizeId(story.id)}.mp3`;
  const diskFilePath = path.join(AUDIO_DIR_PATH, fileName);
  const arrayBuffer = await res.arrayBuffer();
  await fs.writeFile(diskFilePath, Buffer.from(arrayBuffer));

  return `./audio/${fileName}`;
}

async function main() {
  const providerFetchers = [
    fetchNewsDataIo,
    fetchNewsApi,
    fetchGuardianApi,
    fetchCurrentsApi
  ];

  console.log("Running My News pipeline with 4 news APIs + OpenAI (Writer) + Gemini (Editor)...");
  const repo = await runMyNewsPipeline({
    providerFetchers,
    callLLM1: callOpenAIWriter,
    callLLM2: callGeminiEditor,
    storiesPerCategory: 20,
    threshold: 95,
    maxIterations: 4,
    outputFilePath: null
  });

  for (const story of repo.clearedFlat) {
    try {
      story.audioUrl = await generateElevenLabsAudio(story);
    } catch (err) {
      console.warn(`ElevenLabs audio failed for [${story.id}]: ${err.message}`);
      story.audioUrl = "";
    }
  }

  for (const category of Object.keys(repo.byCategory)) {
    const updatedMap = new Map(repo.clearedFlat.map((s) => [s.id, s]));
    repo.byCategory[category] = repo.byCategory[category].map(
      (item) => updatedMap.get(item.id) || item
    );
  }

  await fs.mkdir(path.dirname(OUTPUT_JSON_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_JSON_PATH, JSON.stringify(repo, null, 2), "utf8");

  console.log(`Pipeline complete. Cleared stories count: ${repo.clearedFlat.length}`);
  console.log(`Saved repository to ${OUTPUT_JSON_PATH}`);
}

main().catch((err) => {
  console.error("Pipeline error:", err);
  process.exit(1);
});
