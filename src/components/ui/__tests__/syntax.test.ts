import { describe, expect, it } from "vitest";
import { tokenize } from "../syntax";

// Adjacent same-kind tokens merge (e.g. " ok"), so compare trimmed text.
const kinds = (source: string) =>
  (tokenize(source, "typescript")[0] ?? []).filter((token) => token.text.trim()).map((token) => [token.text.trim(), token.kind]);

describe("TypeScript tokenizer", () => {
  it("separates keywords, calls, strings and literals", () => {
    expect(kinds(`const res = await fetch("https://parsory.com/api/v1/scan", { ok: true });`)).toEqual([
      ["const", "tag"],
      ["res", "plain"],
      ["=", "punct"],
      ["await", "tag"],
      ["fetch", "command"],
      ["(", "punct"],
      ['"https://parsory.com/api/v1/scan"', "string"],
      [",", "punct"],
      ["{", "punct"],
      ["ok", "plain"],
      [":", "punct"],
      ["true", "literal"],
      ["});", "punct"],
    ]);
  });

  it("keeps template literals and trailing comments whole", () => {
    const line = tokenize("const url = `${base}/scan/${id}`; // poll", "typescript")[0] ?? [];
    expect(line.find((token) => token.kind === "string")?.text).toBe("`${base}/scan/${id}`");
    expect(line.at(-1)).toEqual({ text: "// poll", kind: "comment" });
  });

  it("round-trips the source text exactly", () => {
    const source = 'if (!res.ok) throw new Error(`Parsory ${res.status}`);\nconsole.log(scan.agentReadabilityScore >= 85);';
    const rebuilt = tokenize(source, "typescript")
      .map((line) => line.map((token) => token.text).join(""))
      .join("\n");
    expect(rebuilt).toBe(source);
  });
});
