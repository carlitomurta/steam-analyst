import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

// The docs link concepts straight to the code ([`rankByInput`](./lib/tools/rank-by.ts#L16)).
// Line numbers drift as the code changes: this keeps every link pointing at what it names.
const DOCS = [
  "NOTES.md",
  "NOTES-ptbr.md",
  "PROMPT.md",
  "PROMPT-ptbr.md",
  "README.md",
];
const LINK = /\[`?([^\]`]+)`?\]\(\.\/([^)#\s]+)(?:#L(\d+))?\)/g;

const links = DOCS.flatMap((doc) =>
  [...readFileSync(doc, "utf8").matchAll(LINK)].map(([, text, path, line]) => ({
    doc,
    text: text!,
    path: path!,
    line: line ? Number(line) : undefined,
  })),
);

describe("links from the docs to the code", () => {
  it("finds links to check", () => {
    assert.ok(links.filter((l) => l.line).length >= 10);
  });

  it("every linked file or folder exists", () => {
    const missing = links.filter((l) => !existsSync(l.path));
    assert.deepEqual(
      missing.map((l) => `${l.doc}: ${l.path}`),
      [],
    );
  });

  it("every #L link points at a line that mentions what the link names", () => {
    const stale = links
      .filter((l) => l.line && existsSync(l.path))
      .filter(({ text, path, line }) => {
        const source = readFileSync(path, "utf8").split("\n")[line! - 1] ?? "";
        // "chart.drilldown" -> ["chart", "drilldown"]: one of the words must be on that line
        const words = text
          .split(/[^\p{L}\p{N}_]+/u)
          .filter((w) => w.length >= 3);
        return !words.some((w) =>
          source.toLowerCase().includes(w.toLowerCase()),
        );
      });
    assert.deepEqual(
      stale.map((l) => `${l.doc}: [${l.text}](${l.path}#L${l.line})`),
      [],
      "update the line numbers in these links",
    );
  });
});
