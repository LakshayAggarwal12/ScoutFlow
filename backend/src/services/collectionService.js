import { prisma } from "../config/prisma.js";
import { collectDemo, collectFromUrl, searchSources, collectFromRemotive } from "../collectors/index.js";
import { env } from "../config/env.js";
import { logStep, logStepsBatch } from "./logService.js";
import { mapWithConcurrency } from "../utils/concurrency.js";
import { AppError } from "../utils/AppError.js";

function mapFetchedResultsToAttempts(fetched, candidateUrls) {
  const attempts = [];
  fetched.forEach((result, idx) => {
    if (result.status === "fulfilled") {
      attempts.push({ item: result.value, ok: true });
    } else {
      // Fetch failed (JS wall / bot wall / timeout) but Serper's snippet
      // often already names the entities - keep it as a minimal source so
      // extraction can still read SOMETHING instead of dropping the URL.
      const candidate = candidateUrls[idx];
      const snippet = (candidate.snippet || "").trim();
      const title = (candidate.title || "").trim();
      if (snippet.length >= 80 || title.length >= 10) {
        const headerParts = [];
        if (title) headerParts.push(`Search result title: ${title}`);
        if (snippet) headerParts.push(`Search snippet: ${snippet}`);
        if (candidate.date) headerParts.push(`Published: ${candidate.date}`);
        headerParts.push(`Source page: ${candidate.url} (full page could not be fetched: ${result.reason?.message || "fetch failed"}; extracting from search snippet)`);
        attempts.push({
          item: { sourceUrl: candidate.url, sourceType: "search-snippet", rawContent: headerParts.join("\n") },
          ok: true,
        });
      } else {
        attempts.push({
          item: { sourceUrl: candidate.url, sourceType: "http" },
          ok: false,
          error: result.reason?.message,
        });
      }
    }
  });
  return attempts;
}

// Discovers candidate URLs and immediate structured sources (Remotive / Demo)
// with Remotive + Serper search running concurrently, returning candidates for
// micro-batched fetch+extraction pipelining.
export async function discoverCandidates(taskId, structuredRequirement) {
  if (env.demoMode) {
    const items = await collectDemo(structuredRequirement);
    return {
      immediateAttempts: items.map((item) => ({ item, ok: true })),
      candidateUrls: [],
      usedMockData: true,
      bufferedLogs: [],
    };
  }

  const immediateAttempts = [];
  let candidateUrls = [];
  const bufferedLogs = [];

  const remotivePromise =
    structuredRequirement.entity === "job"
      ? collectFromRemotive(structuredRequirement)
          .then((remotiveItems) => {
            remotiveItems.forEach((item) => immediateAttempts.push({ item, ok: true }));
            bufferedLogs.push({
              taskId,
              step: "COLLECTION",
              status: "RUNNING",
              message: `Remotive API returned ${remotiveItems.length} sources`,
            });
          })
          .catch((err) => {
            bufferedLogs.push({
              taskId,
              step: "COLLECTION",
              status: "ERROR",
              message: `Remotive collector failed: ${err.message}`,
            });
          })
      : Promise.resolve();

  const variants = buildSearchVariants(structuredRequirement);
  bufferedLogs.push({
    taskId,
    step: "COLLECTION",
    status: "RUNNING",
    message: `Searching ${variants.length} query variant(s): ${variants.join(" | ")}`,
  });

  const requestedLimit = Math.min(Math.max(structuredRequirement.limit || 20, 10), 40);
  const targetUrls = env.maxSources > 0 ? Math.min(requestedLimit, env.maxSources) : requestedLimit;

  const searchPromise = searchSources(variants, {
    limit: targetUrls,
    maxQueries: env.searchMaxQueries,
    pagesPerQuery: env.searchPagesPerQuery,
  })
    .then((urls) => {
      candidateUrls = urls;
    })
    .catch((err) => {
      bufferedLogs.push({
        taskId,
        step: "COLLECTION",
        status: "ERROR",
        message: `Search collector failed: ${err.message}`,
      });
    });

  await Promise.all([remotivePromise, searchPromise]);

  return { immediateAttempts, candidateUrls, usedMockData: false, bufferedLogs };
}

export async function fetchCandidateBatch(candidateBatch, concurrency = env.fetchConcurrency) {
  if (!candidateBatch || candidateBatch.length === 0) return [];
  const fetched = await mapWithConcurrency(candidateBatch, concurrency, (candidate) =>
    collectFromUrl(candidate.url, {
      fallbackContext: { title: candidate.title, snippet: candidate.snippet, date: candidate.date },
    })
  );
  return mapFetchedResultsToAttempts(fetched, candidateBatch);
}

// Orchestrates source discovery + retrieval for a task. Tries real,
// permitted collectors first (multi-source: a public jobs API plus a
// multi-variant/paginated search pass), persists a Source row for every
// attempt - including failed ones, so source health is visible - and only
// falls back to demo data when ALLOW_DEMO_FALLBACK permits it. Returns
// `usedMockData` so the dataset can be labeled honestly in the UI.
export async function collectSources(taskId, structuredRequirement) {
  const { immediateAttempts, candidateUrls, usedMockData: isDemo, bufferedLogs } = await discoverCandidates(
    taskId,
    structuredRequirement
  );
  await logStepsBatch(bufferedLogs);

  if (isDemo) {
    const sources = await persistSources(taskId, immediateAttempts);
    return { sources, usedMockData: true };
  }

  const fetchedAttempts = await fetchCandidateBatch(candidateUrls, env.fetchConcurrency);
  const attempts = [...immediateAttempts, ...fetchedAttempts];

  let sources = await persistSources(taskId, attempts);
  let usedMockData = false;

  if (sources.length === 0) {
    if (env.allowDemoFallback) {
      await logStep(
        taskId,
        "COLLECTION",
        "ERROR",
        "No real sources collected - ALLOW_DEMO_FALLBACK is on, using demo data (dataset will be flagged as mock)"
      );
      const demoItems = await collectDemo(structuredRequirement);
      sources = await persistSources(
        taskId,
        demoItems.map((item) => ({ item, ok: true }))
      );
      usedMockData = true;
    } else {
      await logStep(
        taskId,
        "COLLECTION",
        "ERROR",
        "No real sources collected and ALLOW_DEMO_FALLBACK=false - failing instead of returning demo data"
      );
      throw new AppError(
        "Collection produced no usable sources - check SERPER_API_KEY, API quota, and source availability",
        502
      );
    }
  }

  return { sources, usedMockData };
}

// Query fan-out: one generic query per run was the main reason discovery
// stalled at ~10 URLs. Generate a few focused variants from the structured
// requirement instead (the search collector dedupes their results).
export function buildSearchVariants(req = {}) {
  const keywords = (req.keywords || []).join(" ").trim();
  const location = (req.location || "").trim();
  const entity = (req.entity || "record").trim();
  const clean = (s) => String(s).replace(/\s+/g, " ").trim();

  const variants = [
    clean([keywords, entity, location].join(" ")),
    clean([entity, location, keywords].join(" ")),
  ];
  if (location) variants.push(clean(`${keywords} in ${location}`));

  if (entity === "company" || entity === "startup") {
    if (location) variants.push(clean(`list of ${keywords || "top"} startups in ${location}`));
    variants.push(clean(`${keywords || "top"} ${entity} directory ${location}`));
    variants.push(clean(`best ${keywords} companies ${location ? `in ${location}` : ""}`));
  } else if (entity === "job") {
    variants.push(clean(`${keywords} jobs ${location ? `in ${location}` : ""}`));
  }

  return [...new Set(variants.filter(Boolean))];
}

// Single batch INSERT round-trip via createManyAndReturn instead of N sequential creates.
export async function persistSources(taskId, attempts) {
  if (!attempts || attempts.length === 0) return [];
  const now = new Date();
  const rows = await prisma.source.createManyAndReturn({
    data: attempts.map(({ item, ok, error }) => ({
      taskId,
      url: item.sourceUrl || "unknown",
      type: item.sourceType || "unknown",
      status: ok ? "COLLECTED" : "FAILED",
      errorMessage: error || null,
      checkedAt: now,
      metadata: ok ? { rawContentPreview: item.rawContent?.slice(0, 500) } : undefined,
    })),
  });

  const sources = [];
  for (let i = 0; i < attempts.length; i++) {
    if (attempts[i].ok) sources.push({ source: rows[i], raw: attempts[i].item });
  }
  return sources;
}