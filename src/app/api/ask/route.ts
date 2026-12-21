import { after } from "next/server";
import { getAskQuestion } from "@/modules/ask/infrastructure/container";
import { createAskHandler } from "./handle-ask";

export const runtime = "nodejs";
// The LLM call has a 25 s deadline (AnthropicLlmGateway); this leaves room to close the stream.
export const maxDuration = 30;

export const POST = createAskHandler({
  getAskQuestion: () => getAskQuestion(),
  env: process.env,
  waitUntil: (task) => after(task),
});
