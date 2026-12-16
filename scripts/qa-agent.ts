// End-to-end QA of the agent: runs full conversations (same loop as /api/chat) and reports
// which tools ran, which charts came out, invalid tool inputs and SQL failures.
// Not part of npm test: it calls the LLM. usage: npm run qa [-- en|es] [-- --only=<index>]
import { generateText, stepCountIs, type ModelMessage } from "ai";
import { setTimeout as sleep } from "node:timers/promises";
import { config } from "../config.ts";
import { finishedWithSuggestions } from "../lib/agent/stop-conditions.ts";
import { getMessages, isLocale } from "../lib/i18n/index.ts";
import { getModel } from "../lib/llm.ts";
import { createTools } from "../lib/tools/index.ts";
import { getSystemPrompt } from "../prompts/v1/system.ts";

const args = process.argv.slice(2);
const locale = args.find(isLocale) ?? "pt-BR";
const only = args.find((a) => a.startsWith("--only="))?.split("=")[1];

// every default suggestion, plus multi-turn conversations that depend on the thread context
type Click = Parameters<typeof getSystemPrompt>[1];
const conversations: { name: string; turns: string[]; clicks?: Click }[] = [
  ...getMessages(locale).suggestions.map((s) => ({
    name: `suggestion: ${s.title}`,
    turns: [s.prompt],
  })),
  {
    name: "follow-up reuses the previous filters",
    turns: [
      "Which genres have the most estimated owners?",
      "Now only for games released from 2020 on, as a pie chart",
    ],
  },
  {
    name: "follow-up on free SQL",
    turns: [
      "What's the best month to launch an indie game? Compare releases and average adjusted rating by month",
      "And for RPGs?",
    ],
  },
  {
    // what the UI sends after the user clicks a bar (drill-down without the LLM)
    name: "question about what the user clicked",
    turns: [
      "Which genres have the most estimated owners?",
      "What do these games have in common?",
    ],
    clicks: [
      {
        label: "Top games · Genre: Strategy",
        filters: { genre: "Strategy" },
        games: [
          "Sid Meier's Civilization VI",
          "Age of Empires II: Definitive Edition",
          "Stellaris",
          "Hearts of Iron IV",
          "Total War: WARHAMMER III",
        ],
      },
    ],
  },
];

type Report = {
  conversation: string;
  turn: number;
  tools: string;
  invalidInputs: number;
  sqlFailures: number;
  commented: boolean;
  ms: number;
};

const reports: Report[] = [];

for (const [index, { name, turns, clicks }] of conversations.entries()) {
  if (only !== undefined && String(index) !== only) continue;
  const messages: ModelMessage[] = [];
  for (const [turn, question] of turns.entries()) {
    messages.push({ role: "user", content: question });
    const startedAt = performance.now();
    try {
      const tools = await createTools();
      const result = await generateText({
        ...getModel(),
        // clicks happen after the first answer, like in the UI
        system: getSystemPrompt(locale, turn > 0 ? clicks : []),
        messages,
        tools,
        temperature: config.llm.temperature,
        stopWhen: [stepCountIs(config.llm.maxSteps), finishedWithSuggestions],
      });
      messages.push(...result.response.messages);

      const parts = result.steps.flatMap((step) => step.content);
      const calls = parts.flatMap((p) => (p.type === "tool-call" ? [p] : []));
      // invalid tool input: the SDK reports a tool-error (and marks the call as invalid)
      const invalid = parts.flatMap((p) =>
        p.type === "tool-error"
          ? [{ toolName: p.toolName, detail: String(p.error) }]
          : [],
      );
      const sqlFailures = parts.filter(
        (p) =>
          p.type === "tool-result" &&
          p.toolName === "run_query" &&
          (p.output as { ok?: boolean }).ok === false,
      ).length;
      const describe = (call: (typeof calls)[number]) => {
        const input = call.input as {
          variant?: string;
          chart?: { type?: string; drilldown?: { by?: string } };
        };
        const drill = input.chart?.drilldown?.by;
        const kind = input.chart?.type
          ? `${input.chart.type}${drill ? `, click=${drill}` : ""}`
          : input.variant;
        return kind ? `${call.toolName}(${kind})` : call.toolName;
      };

      for (const { toolName, detail } of invalid) {
        console.log(`   ⚠️  invalid ${toolName}: ${detail.slice(0, 300)}`);
      }
      const report: Report = {
        conversation: name,
        turn: turn + 1,
        tools: calls.map(describe).join(" → "),
        invalidInputs: invalid.length,
        sqlFailures,
        commented: result.steps.some((s) => s.text.trim().length > 0),
        ms: Math.round(performance.now() - startedAt),
      };
      reports.push(report);
      const ok = !report.invalidInputs && !report.sqlFailures;
      console.log(
        `${ok ? "✅" : "⚠️ "} [${name} #${turn + 1}] ${report.tools || "(no tools)"}`,
      );
      for (const call of calls.filter((c) => c.toolName === "run_query")) {
        const sql = (call.input as { query?: string }).query ?? "";
        console.log(`   SQL: ${sql.replace(/\s+/g, " ").slice(0, 220)}`);
      }
    } catch (error) {
      console.log(
        `💥 [${name} #${turn + 1}] ${error instanceof Error ? error.message.slice(0, 200) : error}`,
      );
      break;
    }
    await sleep(1500); // free models are rate limited
  }
}

console.table(reports);
process.exit(0);
