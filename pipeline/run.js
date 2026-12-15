/**
 * run.js
 * Executable runner for MY NEWS story ingestion and >95% veracity verification.
 * Usage:
 *   CURRENTS_API_KEY=... NEWSDATA_API_KEY=... LLM1_API_KEY=... LLM2_API_KEY=... node run.js
 */

const path = require("path");
const { runMyNewsPipeline } = require("./storyPipeline");

// Map My News categories to provider category/query parameters
const CATEGORY_MAP = {
  Business: {
    currentsCategory: "business",
    newsDataCategory: "business",
    query: "business"
  },
  Technology: {
    currentsCategory: "technology",
    newsDataCategory: "technology",
    query: "technology"
  },
  Science: {
    currentsCategory: "science",
    newsDataCategory: "science",
    query: "science"
  },
  Economics: {
    currentsCategory: "economy",
    newsDataCategory: "business",
    query: "economics inflation GDP"
  },
  Markets: {
    currentsCategory: "finance",
    newsDataCategory: "business",
    query: "stock markets equities"
  }
};

/**
 * Provider 1: Currents API (/v1/latest-news)
 * Returns normalized raw articles for a category.
 */
async function fetchCurrentsNews(category, limit = 20) {
  const apiKey = process.env.CURRENTS_API_KEY;
  if (!apiKey) return [];

  const cfg = CATEGORY_MAP[category] || { currentsCategory: "general" };
  const url = new URL("https://api.currentsapi.services/v1/latest-news");
  url.searchParams.set("apiKey", apiKey);
  url.searchParams.set("language", "en");
  url.searchParams.set("category", cfg.currentsCategory);

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Currents HTTP ${res.status}`);
  }

  const json = await res.json();
  const articles = Array.isArray(json.news) ? json.news : [];

  return articles.slice(0, limit).map((a, i) => ({
    id: a.id || `currents-${category.toLowerCase()}-${i + 1}`,
    title: a.title || "",
    description: a.description || "",
    content: a.description || "",
    url: a.url || "",
    image: a.image && a.image !== "None" ? a.image : "",
    publishedAt: a.published || null
  }));
}

/**
 * Provider 2: NewsData.io (/api/1/latest)
 * Returns normalized raw articles for a category.
 */
async function fetchNewsDataIo(category, limit = 20) {
  const apiKey = process.env.NEWSDATA_API_KEY;
  if (!apiKey) return [];

  const cfg = CATEGORY_MAP[category] || { newsDataCategory: "top", query: category };
  const url = new URL("https://newsdata.io/api/1/latest");
  url.searchParams.set("apikey", apiKey);
  url.searchParams.set("language", "en");
  url.searchParams.set("category", cfg.newsDataCategory);
  if (cfg.query) {
    url.searchParams.set("q", cfg.query);
  }

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`NewsData.io HTTP ${res.status}`);
  }

  const json = await res.json();
  const articles = Array.isArray(json.results) ? json.results : [];

  return articles.slice(0, limit).map((a, i) => ({
    id: a.article_id || `newsdata-${category.toLowerCase()}-${i + 1}`,
    title: a.title || "",
    description: a.description || "",
    content: a.content || a.description || "",
    url: a.link || "",
    image: a.image_url || "",
    publishedAt: a.pubDate || null
  }));
}

/**
 * LLM1 ("Writer"): Drafts ~60-word broadcast script from source text.
 * Replace the endpoint/model below with your chosen LLM1 provider.
 */
async function callLLM1({ systemPrompt, userPrompt }) {
  const apiKey = process.env.LLM1_API_KEY;
  if (!apiKey) {
    throw new Error("Missing LLM1_API_KEY environment variable.");
  }

  // Example OpenAI-compatible Chat Completions call — swap URL/headers/body for your LLM1 provider
  const res = await fetch(process.env.LLM1_ENDPOINT || "https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: process.env.LLM1_MODEL || "gpt-4o-mini",
      temperature: 0.2,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ]
    })
  });

  if (!res.ok) {
    throw new Error(`LLM1 HTTP ${res.status}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || "";
}

/**
 * LLM2 ("Editor"): Audits candidate script against source data and returns JSON:
 * {"accuracy": <number 0-100>, "feedback": "<string>"}
 * Must be a DIFFERENT LLM API/model than LLM1.
 */
async function callLLM2({ systemPrompt, userPrompt }) {
  const apiKey = process.env.LLM2_API_KEY;
  if (!apiKey) {
    throw new Error("Missing LLM2_API_KEY environment variable.");
  }

  // Example second-provider endpoint — swap URL/headers/body for your second LLM API
  const res = await fetch(process.env.LLM2_ENDPOINT || "https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: process.env.LLM2_MODEL || "claude-3-5-haiku-latest",
      max_tokens: 300,
      temperature: 0,
      system: systemPrompt,
      messages: [
        { role: "user", content: userPrompt }
      ]
    })
  });

  if (!res.ok) {
    throw new Error(`LLM2 HTTP ${res.status}`);
  }

  const data = await res.json();
  return data.content?.[0]?.text || "";
}

async function main() {
  const outputPath = path.join(__dirname, "cleared_stories.json");

  console.log("Starting My News pipeline (Business, Technology, Science, Economics, Markets)...");
  const repo = await runMyNewsPipeline({
    providerFetchers: [fetchCurrentsNews, fetchNewsDataIo],
    callLLM1,
    callLLM2,
    storiesPerCategory: 20,
    threshold: 95,
    maxIterations: 4,
    outputFilePath: outputPath
  });

  console.log(`Done. Total _cleared stories: ${repo.clearedFlat.length}`);
  console.log(`Saved to: ${outputPath}`);
}

main().catch((err) => {
  console.error("Pipeline failed:", err);
  process.exit(1);
});
