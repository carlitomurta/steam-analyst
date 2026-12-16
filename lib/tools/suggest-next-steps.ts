import { tool } from "ai";
import { z } from "zod";

export const suggestNextStepsInput = z.object({
  followUps: z
    .array(
      z.object({
        label: z
          .string()
          .describe(
            "Short button text, in the response language (up to 6 words)",
          ),
        prompt: z
          .string()
          .describe("Full question sent on click, in the response language"),
      }),
    )
    .min(2)
    .max(3)
    .describe(
      "Interesting correlations to explore from the current result (another metric, another slice, comparison, evolution over time)",
    ),
  question: z
    .object({
      text: z
        .string()
        .describe(
          'Yes/no question to the user, e.g. "Want to see how these publishers evolved per year?"',
        ),
      yesPrompt: z
        .string()
        .describe("Full request sent if the user clicks Yes"),
    })
    .optional()
    .describe("Optional: a direct question the user answers with yes or no"),
});

export type SuggestNextStepsInput = z.infer<typeof suggestNextStepsInput>;

// Queries nothing: "executing" means drawing the buttons in the UI.
// It is the last tool of the answer (the agent loop stops after it).
export const suggestNextStepsTool = tool({
  description:
    "After showing and commenting on a chart, suggests clickable next steps and, when it makes sense, a yes/no question. Call it last, after your comment.",
  inputSchema: suggestNextStepsInput,
  execute: async (input) => input,
  toModelOutput: () => ({
    type: "text",
    value: "Suggestions shown. End the answer.",
  }),
});
