import axios from "axios";
import { env } from "../config/env.js";

const client = axios.create({ baseURL: env.aiServiceUrl, timeout: 60000 });

export async function parseRequirement(prompt) {
  const { data } = await client.post("/ai/parse-requirement", { prompt });
  return data;
}

export async function planWorkflow(structuredRequirement) {
  const { data } = await client.post("/ai/plan-workflow", { structured_requirement: structuredRequirement });
  return data;
}

export async function extractFields(rawContent, fields) {
  // Extraction retries transient rate limits inside the AI service: keep
  // headroom above Render's cold-start/retry window without losing work.
  const { data } = await client.post(
    "/ai/extract",
    { raw_content: rawContent, fields },
    { timeout: 200000 }
  );
  return data;
}

export async function enrichRecords(records, fields) {
  if (!Array.isArray(records) || records.length === 0) return records;
  const { data } = await client.post(
    "/ai/enrich",
    { records, fields },
    { timeout: 90000 }
  );
  return data;
}