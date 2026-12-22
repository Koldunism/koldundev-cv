import { getAnalyzeJobFit } from "@/modules/job-fit/infrastructure/container";
import { createJobFitHandler } from "./handle-job-fit";

export const runtime = "nodejs";
// The LLM call has a 50 s deadline (AnthropicJobFitGateway); p95 target < 15 s (US-01 §2).
export const maxDuration = 60;

export const POST = createJobFitHandler({
  getAnalyzeJobFit: () => getAnalyzeJobFit(),
  env: process.env,
});
