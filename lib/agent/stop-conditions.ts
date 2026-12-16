import type { StopCondition, ToolSet } from "ai";

// Stops the agent loop once it has commented on the result and shown the next steps.
// Without it, suggest_next_steps would be followed by one more LLM call just to finish.
// If the model suggests before commenting, the loop goes on so it writes the comment.
export const finishedWithSuggestions: StopCondition<ToolSet> = ({ steps }) => {
  const suggested = steps
    .at(-1)
    ?.toolCalls.some((call) => call.toolName === "suggest_next_steps");
  const commented = steps.some((step) => step.text.trim().length > 0);
  return Boolean(suggested && commented);
};
