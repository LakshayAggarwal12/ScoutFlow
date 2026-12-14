import { prisma } from "../config/prisma.js";

export async function logStep(taskId, step, status, message = null, metadata = null) {
  return prisma.executionLog.create({
    data: { taskId, step, status, message, metadata: metadata || undefined },
  });
}

export async function logStepsBatch(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return { count: 0 };
  return prisma.executionLog.createMany({
    data: entries.map(({ taskId, step, status, message = null, metadata = null }) => ({
      taskId,
      step,
      status,
      message,
      metadata: metadata || undefined,
    })),
  });
}