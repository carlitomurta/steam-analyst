import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";
import { config } from "../../../config.ts";
import { finishedWithSuggestions } from "../../../lib/agent/stop-conditions.ts";
import { recentClicks } from "../../../lib/agent/ui-context.ts";
import { getModel } from "../../../lib/llm.ts";
import { withPreferred } from "../../../lib/model-label.ts";
import { createTools } from "../../../lib/tools/index.ts";
import { getSystemPrompt } from "../../../prompts/v1/system.ts";
import { isAllowedRequestContext } from "../request-context.ts";

export const runtime = "nodejs"; // the stdio MCP server needs to spawn a process
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!isAllowedRequestContext(req)) {
    return Response.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 },
    );
  }

  // locale comes from the UI language picker (pt-BR, en or es)
  // uiContext = drill-downs the user opened by clicking charts (validated in recentClicks)
  const {
    messages,
    locale,
    uiContext,
    model,
  }: {
    messages: UIMessage[];
    locale?: string;
    uiContext?: unknown;
    model?: unknown;
  } = await req.json();
  const clicks = recentClicks(
    uiContext,
    new Set(messages.map((message) => message.id)),
  );
  const tools = await createTools();

  const result = streamText({
    // the model picked in the composer goes first; the rest of config.ts stays as fallback
    ...getModel(withPreferred(config.llm.models, model)),
    system: getSystemPrompt(locale, clicks),
    messages: await convertToModelMessages(messages, { tools }),
    tools,
    temperature: config.llm.temperature,
    // the agent loop: a SQL error goes back to the model, which fixes it and retries
    // stops at the step limit OR once it has commented and suggested next steps
    stopWhen: [stepCountIs(config.llm.maxSteps), finishedWithSuggestions],
    // cancel button in the browser -> req.signal -> LLM, tools and ClickHouse queries
    abortSignal: req.signal,
  });

  return result.toUIMessageStreamResponse({
    onError: (error) =>
      error instanceof Error ? error.message : String(error),
  });
}
