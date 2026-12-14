import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { parseRequirement, planWorkflow } from "./aiClient.js";
import { StructuredRequirementSchema } from "./schemas.js";
import { saveStructuredRequirement, updateTaskStatus, isCancelRequested } from "./taskService.js";
import { saveWorkflow, markWorkflowStatus } from "./workflowService.js";
import { discoverCandidates, fetchCandidateBatch, persistSources } from "./collectionService.js";
import { collectDemo } from "../collectors/index.js";
import { extractSourceBatch, finalizePipeline } from "./pipelineService.js";
import { logStep, logStepsBatch } from "./logService.js";
import { AppError } from "../utils/AppError.js";

class TaskCancelledError extends Error {}

async function checkpoint(taskId) {
  if (await isCancelRequested(taskId)) {
    throw new TaskCancelledError("Cancelled by user");
  }
}

// Full orchestration for a task run. Invoked by the BullMQ worker
// (src/queue/taskWorker.js), one job per run/rerun. Cooperative cancellation:
// checks the task's `cancelRequested` flag between stages rather than being
// killed mid-write, so a cancel never leaves a half-written dataset.
//
// `bullJob`, when provided, lets this function tell whether the current
// attempt is the job's last one - an error on a non-final attempt is left
// for BullMQ's own retry/backoff rather than being recorded as a hard
// task failure, so a transient AI-service hiccup doesn't need a manual
// "Retry" click.
export async function executeTask(taskId, { bullJob } = {}) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) throw new AppError("Task not found", 404);

  try {
    await checkpoint(taskId);
    await updateTaskStatus(taskId, "PLANNING");
    await logStep(taskId, "REQUIREMENT", "RUNNING", "Parsing natural-language requirement");

    const aiRequirement = await parseRequirement(task.prompt);
    const parsedReq = StructuredRequirementSchema.safeParse(aiRequirement);
    if (!parsedReq.success) {
      throw new AppError("AI requirement parsing failed validation", 422, parsedReq.error.flatten());
    }
    const structuredRequirement = parsedReq.data;
    await saveStructuredRequirement(taskId, structuredRequirement);
    await logStep(taskId, "REQUIREMENT", "COMPLETED", "Requirement understood", structuredRequirement);

    await checkpoint(taskId);
    await logStep(taskId, "PLANNING", "RUNNING", "Generating workflow plan");
    const aiWorkflow = await planWorkflow(structuredRequirement);
    const workflow = await saveWorkflow(taskId, aiWorkflow);
    await logStep(taskId, "PLANNING", "COMPLETED", "Workflow generated");

    await checkpoint(taskId);
    await markWorkflowStatus(workflow.id, "RUNNING");
    await updateTaskStatus(taskId, "RUNNING");

    await logStep(taskId, "COLLECTION", "RUNNING", "Discovering and collecting sources");
    const {
      immediateAttempts,
      candidateUrls,
      usedMockData: isDemo,
      bufferedLogs,
    } = await discoverCandidates(taskId, structuredRequirement);
    await logStepsBatch(bufferedLogs);

    const freshTask = await prisma.task.findUnique({ where: { id: taskId } });
    const workflowSteps = workflow?.definition?.steps || aiWorkflow?.steps || [];
    const planNote = (type) => {
      const step = (workflowSteps || []).find((s) => s.type === type);
      return step?.purpose ? ` — ${step.purpose}` : "";
    };

    const collectedSources = [];
    const extractedItems = [];
    const extractionLogs = [];
    let usedMockData = isDemo;
    const earlyStopAt = Math.max(0, env.extractionEarlyStop || 0);

    if (immediateAttempts.length > 0) {
      const immediateSources = await persistSources(taskId, immediateAttempts);
      collectedSources.push(...immediateSources);
      const immediateExtracted = await extractSourceBatch(
        taskId,
        immediateSources,
        structuredRequirement.fields,
        extractionLogs
      );
      extractedItems.push(...immediateExtracted);
    }

    // Micro-batched pipelining: fetch 2-3 URLs, persist, and extract immediately
    // so slow hosts do not block extraction and early-stop aborts remaining URLs.
    if (!isDemo && candidateUrls.length > 0 && (earlyStopAt === 0 || extractedItems.length < earlyStopAt)) {
      const microBatchSize = Math.min(3, Math.max(1, env.fetchConcurrency));
      await logStep(taskId, "EXTRACTION", "RUNNING", `Extracting sources in micro-batches${planNote("extract")}`);
      for (let i = 0; i < candidateUrls.length; i += microBatchSize) {
        await checkpoint(taskId);
        const urlBatch = candidateUrls.slice(i, i + microBatchSize);
        const attempts = await fetchCandidateBatch(urlBatch, microBatchSize);
        const batchSources = await persistSources(taskId, attempts);
        collectedSources.push(...batchSources);

        if (batchSources.length > 0) {
          const batchExtracted = await extractSourceBatch(
            taskId,
            batchSources,
            structuredRequirement.fields,
            extractionLogs
          );
          extractedItems.push(...batchExtracted);
        }

        if (earlyStopAt > 0 && extractedItems.length >= earlyStopAt) {
          extractionLogs.push({
            taskId,
            step: "EXTRACTION",
            status: "RUNNING",
            message: `Early stop: ${extractedItems.length} candidates from ${Math.min(i + microBatchSize, candidateUrls.length)}/${candidateUrls.length} URLs (EXTRACTION_EARLY_STOP=${earlyStopAt}) — skipping remaining pages`,
          });
          break;
        }
      }
    } else if (collectedSources.length > 0) {
      await logStep(taskId, "EXTRACTION", "RUNNING", `Extracting ${collectedSources.length} sources${planNote("extract")}`);
    }

    if (collectedSources.length === 0) {
      if (env.allowDemoFallback) {
        await logStep(
          taskId,
          "COLLECTION",
          "ERROR",
          "No real sources collected - ALLOW_DEMO_FALLBACK is on, using demo data (dataset will be flagged as mock)"
        );
        const demoItems = await collectDemo(structuredRequirement);
        const demoSources = await persistSources(
          taskId,
          demoItems.map((item) => ({ item, ok: true }))
        );
        collectedSources.push(...demoSources);
        const demoExtracted = await extractSourceBatch(
          taskId,
          demoSources,
          structuredRequirement.fields,
          extractionLogs
        );
        extractedItems.push(...demoExtracted);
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

    await logStepsBatch([
      ...extractionLogs,
      {
        taskId,
        step: "COLLECTION",
        status: "COMPLETED",
        message: `${collectedSources.length} sources collected${usedMockData ? " (demo/mock data)" : ""}`,
      },
      {
        taskId,
        step: "EXTRACTION",
        status: "COMPLETED",
        message: `${extractedItems.length} records extracted from ${collectedSources.length} sources${planNote("extract")}`,
      },
    ]);

    await checkpoint(taskId);
    const { dataset, stats } = await finalizePipeline(freshTask, extractedItems, collectedSources.length, {
      usedMockData,
      workflowSteps,
    });

    await markWorkflowStatus(workflow.id, "COMPLETED");
    await updateTaskStatus(taskId, "COMPLETED");
    await logStep(taskId, "TASK", "COMPLETED", "Task completed", { datasetId: dataset.id, ...stats });

    return { dataset, stats };
  } catch (err) {
    if (err instanceof TaskCancelledError) {
      await updateTaskStatus(taskId, "CANCELLED");
      await logStep(taskId, "TASK", "CANCELLED", "Task cancelled by user");
      return null; // not a failure - stop quietly
    }

    const attemptsMade = bullJob ? bullJob.attemptsMade + 1 : 1;
    const maxAttempts = bullJob?.opts?.attempts || 1;
    const isFinalAttempt = attemptsMade >= maxAttempts;

    if (isFinalAttempt) {
      await updateTaskStatus(taskId, "FAILED");
      await logStep(taskId, "TASK", "FAILED", err.message);
    } else {
      await logStep(
        taskId,
        "TASK",
        "RETRY_SCHEDULED",
        `Attempt ${attemptsMade}/${maxAttempts} failed (${err.message}) - retrying`
      );
      await updateTaskStatus(taskId, "QUEUED");
    }
    throw err; // rethrow so BullMQ records the failure / schedules the retry
  }
}