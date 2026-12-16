import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { config } from "../config.ts";
import { getEnv } from "./env.ts";

let openrouter: ReturnType<typeof createOpenRouter> | undefined;

// created on the first request, so importing this file never reads .env
const getOpenRouter = () =>
  (openrouter ??= createOpenRouter({
    apiKey: getEnv().OPENROUTER_API_KEY,
    headers: { "X-Title": config.llm.appTitle },
  }));

// Main model + automatic OpenRouter fallback (if one goes down or hits a rate limit)
export const getModel = (models: string[] = config.llm.models) => ({
  model: getOpenRouter().chat(models[0]),
  providerOptions: {
    openrouter: { models, provider: config.llm.provider },
  },
});
