import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { finishedWithSuggestions } from "../lib/agent/stop-conditions.ts";
import {
  suggestNextStepsInput,
  suggestNextStepsTool,
} from "../lib/tools/suggest-next-steps.ts";

const followUps = [
  { label: "Per year", prompt: "How did these publishers evolve per year?" },
  {
    label: "Rating",
    prompt: "What is the average rating of these publishers?",
  },
];

type Step = { text: string; toolCalls: { toolName: string }[] };
const stop = (steps: Step[]) =>
  finishedWithSuggestions({ steps } as unknown as Parameters<
    typeof finishedWithSuggestions
  >[0]);

describe("suggest_next_steps: next steps and yes/no question (no LLM)", () => {
  it("requires 2 to 3 suggestions; the yes/no question is optional", () => {
    assert.equal(
      suggestNextStepsInput.safeParse({ followUps: followUps.slice(0, 1) })
        .success,
      false,
    );
    assert.equal(suggestNextStepsInput.safeParse({ followUps }).success, true);
    assert.equal(
      suggestNextStepsInput.safeParse({
        followUps,
        question: {
          text: "Want to see it per year?",
          yesPrompt: "Show it per year",
        },
      }).success,
      true,
    );
  });

  it("returns the suggestions to the UI and only a short notice to the model", async () => {
    const input = { followUps };
    const output = await suggestNextStepsTool.execute!(input, {
      toolCallId: "t",
      messages: [],
    } as never);
    assert.deepEqual(output, input);

    const toModel = suggestNextStepsTool.toModelOutput!({
      toolCallId: "t",
      input,
      output,
    } as never);
    assert.equal((toModel as { type: string }).type, "text");
  });

  it("the loop stops once the model has commented and suggested next steps", () => {
    const chart = { text: "", toolCalls: [{ toolName: "rank_by" }] };
    const comment = {
      text: "EA leads.",
      toolCalls: [{ toolName: "suggest_next_steps" }],
    };
    assert.equal(stop([chart, comment]), true);
  });

  it("does not stop if it suggested before commenting (the model still has to write)", () => {
    const early = {
      text: "",
      toolCalls: [{ toolName: "rank_by" }, { toolName: "suggest_next_steps" }],
    };
    assert.equal(stop([early]), false);
    assert.equal(
      stop([{ text: "text", toolCalls: [{ toolName: "rank_by" }] }]),
      false,
    );
  });
});
