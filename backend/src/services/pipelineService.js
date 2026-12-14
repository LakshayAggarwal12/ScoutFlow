import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { normalizeRecordFields, locationMatchesRequirement } from "../utils/normalize.js";
import { buildDedupeKey } from "../utils/dedupe.js";
import { validateRecord } from "../utils/validate.js";
import { extractRecords } from "./extractionService.js";
import { enrichRecords } from "./aiClient.js";
import { logStep, logStepsBatch } from "./logService.js";
import { mapWithConcurrency } from "../utils/concurrency.js";

const ENRICH_BATCH_SIZE = 4;

export async function extractSourceBatch(taskId, sources, requestedFields, bufferedLogs = null) {
  if (!sources || sources.length === 0) return [];
  const extractedItems = [];
  const worker = async ({ source, raw }) => {
    try {
      const records = await extractRecords(raw, requestedFields);
      return { source, records, extractError: null };
    } catch (err) {
      const errLog = {
        taskId,
        step: "EXTRACTION",
        status: "ERROR",
        message: `Source ${source.url} failed: ${err.message}`,
      };
      if (bufferedLogs) bufferedLogs.push(errLog);
      else await logStep(taskId, errLog.step, errLog.status, errLog.message);
      return {
        source,
        records: [Object.fromEntries(requestedFields.map((f) => [f, null]))],
        extractError: err.message,
      };
    }
  };

  const results = await mapWithConcurrency(sources, env.extractionConcurrency, worker);
  for (const result of results) {
    if (result.status === "rejected") {
      const crashLog = {
        taskId,
        step: "EXTRACTION",
        status: "ERROR",
        message: `Extraction worker crashed: ${result.reason?.message}`,
      };
      if (bufferedLogs) bufferedLogs.push(crashLog);
      else await logStep(taskId, crashLog.step, crashLog.status, crashLog.message);
      continue;
    }
    const { source, records, extractError } = result.value;
    for (const extracted of records) {
      extractedItems.push({ source, extracted, extractError });
    }
  }
  return extractedItems;
}

function scoreRecord(normalized, requestedFields, extractError) {
  const { status, errors } = validateRecord(normalized, requestedFields);
  if (extractError) {
    return { status: "INVALID", errors: [...errors, `extraction failed: ${extractError}`], confidence: 0.0 };
  }
  let confidence = 1.0;
  if (status === "INVALID") confidence = 0.0;
  else if (status === "PARTIAL") confidence = Math.max(0.1, 1.0 - errors.length * 0.2);
  return { status, errors, confidence };
}

export async function finalizePipeline(
  task,
  extractedItems,
  discoveredCount,
  { usedMockData = false, workflowSteps = [] } = {}
) {
  const requirement = task.structuredRequirement || {};
  const requestedFields = requirement.fields || [];

  const planNote = (type) => {
    const step = (workflowSteps || []).find((s) => s.type === type);
    return step?.purpose ? ` — ${step.purpose}` : "";
  };

  const previousDataset = await prisma.dataset.findFirst({
    where: { taskId: task.id },
    orderBy: { version: "desc" },
  });
  const version = (previousDataset?.version || 0) + 1;

  const dataset = await prisma.dataset.create({
    data: {
      taskId: task.id,
      name: `${requirement.entity || "task"}-dataset`,
      version,
      usedMockData,
    },
  });

  const stats = {
    discovered: discoveredCount,
    extracted: extractedItems.length,
    valid: 0,
    invalid: 0,
    partial: 0,
    duplicates: 0,
    filtered: 0,
    overLimit: 0,
    final: 0,
  };

  const stageLogs = [];

  // --- Normalization ---
  const normalizedItems = extractedItems.map(({ source, extracted, extractError }) => ({
    source,
    extractError,
    normalized: normalizeRecordFields(extracted, new Date()),
  }));
  stageLogs.push({
    taskId: task.id,
    step: "NORMALIZATION",
    status: "COMPLETED",
    message: `${normalizedItems.length} records normalized${planNote("normalize")}`,
  });

  // --- Requirement filter (location) ---
  let filterableItems = normalizedItems;
  if (requirement.location) {
    filterableItems = normalizedItems.filter((item) => {
      const keep = locationMatchesRequirement(item.normalized.location, requirement.location);
      if (!keep) stats.filtered += 1;
      return keep;
    });
    stageLogs.push({
      taskId: task.id,
      step: "FILTER",
      status: "COMPLETED",
      message: `Location requirement "${requirement.location}": ${stats.filtered} record(s) filtered out, ${filterableItems.length} kept${planNote("filter")}`,
    });
  }

  // --- Deduplication ---
  const keyToIndex = new Map();
  const deduped = [];
  for (const item of filterableItems) {
    const dedupeKey = buildDedupeKey(item.normalized);
    if (dedupeKey && keyToIndex.has(dedupeKey)) {
      stats.duplicates += 1;
      const existing = deduped[keyToIndex.get(dedupeKey)];
      for (const [field, value] of Object.entries(item.normalized)) {
        if (value === null || value === undefined || value === "") continue;
        const current = existing.normalized[field];
        if (current === null || current === undefined || current === "") {
          existing.normalized[field] = value;
        }
      }
      continue;
    }
    if (dedupeKey) keyToIndex.set(dedupeKey, deduped.length);
    deduped.push({ ...item, dedupeKey, normalized: { ...item.normalized } });
  }
  stageLogs.push({
    taskId: task.id,
    step: "DEDUPLICATION",
    status: "COMPLETED",
    message: `${stats.duplicates} duplicate(s) merged into existing records`,
    metadata: { remaining: deduped.length },
  });

  // --- Limit enforcement (before enrichment so discarded candidates aren't enriched) ---
  let candidates = deduped;
  if (requirement.limit && candidates.length > requirement.limit) {
    candidates = candidates
      .map((item) => ({ item, score: scoreRecord(item.normalized, requestedFields, item.extractError) }))
      .sort((a, b) => b.score.confidence - a.score.confidence)
      .slice(0, requirement.limit)
      .map(({ item }) => item);
    stats.overLimit = deduped.length - candidates.length;
    stageLogs.push({
      taskId: task.id,
      step: "FILTER",
      status: "COMPLETED",
      message: `Limit ${requirement.limit} enforced: ${stats.overLimit} extra candidate(s) not stored${planNote("filter")}`,
    });
  }

  // --- Post-dedup Enrichment (small batches over RENDER_EXTERNAL_URL) ---
  if (!usedMockData && requestedFields.length > 0) {
    const needsEnrich = candidates.filter(
      (item) =>
        !item.extractError &&
        item.normalized.company_name &&
        requestedFields.some((f) => {
          const v = item.normalized[f];
          return v === null || v === undefined || v === "";
        })
    );

    for (let i = 0; i < needsEnrich.length; i += ENRICH_BATCH_SIZE) {
      const batch = needsEnrich.slice(i, i + ENRICH_BATCH_SIZE);
      try {
        const enriched = await enrichRecords(
          batch.map((item) => item.normalized),
          requestedFields
        );
        batch.forEach((item, idx) => {
          const updated = enriched?.[idx];
          if (!updated || typeof updated !== "object") return;
          for (const field of requestedFields) {
            const current = item.normalized[field];
            const incoming = updated[field];
            if ((current === null || current === undefined || current === "") && incoming !== null && incoming !== undefined && incoming !== "") {
              item.normalized[field] = incoming;
            }
          }
          item.normalized = normalizeRecordFields(item.normalized, new Date());
        });
      } catch (err) {
        stageLogs.push({
          taskId: task.id,
          step: "EXTRACTION",
          status: "ERROR",
          message: `Post-dedup enrichment batch skipped: ${err.message}`,
        });
      }
    }
  }

  // --- Validation ---
  const validated = candidates.map((item) => {
    const { status, errors, confidence } = scoreRecord(item.normalized, requestedFields, item.extractError);
    if (status === "VALID") stats.valid += 1;
    else if (status === "INVALID") stats.invalid += 1;
    else stats.partial += 1;
    return { ...item, status, errors, confidence };
  });
  stageLogs.push({
    taskId: task.id,
    step: "VALIDATION",
    status: "COMPLETED",
    message: `${stats.valid} valid, ${stats.partial} partial, ${stats.invalid} invalid${planNote("validate")}`,
  });

  const toInsert = validated.map((item) => ({
    datasetId: dataset.id,
    sourceId: item.source.id,
    data: item.normalized,
    validationStatus: item.status,
    validationErrors: item.errors.length ? item.errors : undefined,
    confidence: item.confidence,
    dedupeKey: item.dedupeKey,
  }));

  // --- Storage --- (bulk createMany, no N+1 writes)
  if (toInsert.length > 0) {
    await prisma.record.createMany({ data: toInsert });
  }
  stats.final = toInsert.length;
  stageLogs.push({
    taskId: task.id,
    step: "STORAGE",
    status: "COMPLETED",
    message: `${stats.final} records stored (INVALID records included for transparency)`,
  });

  await logStepsBatch(stageLogs);
  await logStep(task.id, "PIPELINE", "COMPLETED", "Pipeline finished", stats);
  return { dataset, stats };
}

export async function runPipeline(task, sources, { usedMockData = false, workflowSteps = [] } = {}) {
  const requirement = task.structuredRequirement || {};
  const requestedFields = requirement.fields;

  const planNote = (type) => {
    const step = (workflowSteps || []).find((s) => s.type === type);
    return step?.purpose ? ` — ${step.purpose}` : "";
  };

  await logStep(task.id, "EXTRACTION", "RUNNING", `Extracting ${sources.length} sources${planNote("extract")}`);
  const extractedItems = [];
  const earlyStopAt = Math.max(0, env.extractionEarlyStop || 0);
  const bufferedLogs = [];

  if (earlyStopAt > 0 && sources.length > env.extractionConcurrency) {
    const batchSize = Math.max(1, env.extractionConcurrency);
    for (let i = 0; i < sources.length; i += batchSize) {
      const batch = sources.slice(i, i + batchSize);
      const batchItems = await extractSourceBatch(task.id, batch, requestedFields, bufferedLogs);
      extractedItems.push(...batchItems);
      if (extractedItems.length >= earlyStopAt) {
        bufferedLogs.push({
          taskId: task.id,
          step: "EXTRACTION",
          status: "RUNNING",
          message: `Early stop: ${extractedItems.length} candidates from ${i + batch.length}/${sources.length} sources (EXTRACTION_EARLY_STOP=${earlyStopAt}) — skipping remaining pages`,
        });
        break;
      }
    }
  } else {
    const allItems = await extractSourceBatch(task.id, sources, requestedFields, bufferedLogs);
    extractedItems.push(...allItems);
  }

  await logStepsBatch(bufferedLogs);
  await logStep(
    task.id,
    "EXTRACTION",
    "COMPLETED",
    `${extractedItems.length} records extracted from ${sources.length} sources${planNote("extract")}`
  );

  return finalizePipeline(task, extractedItems, sources.length, { usedMockData, workflowSteps });
}