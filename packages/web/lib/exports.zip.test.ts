import { describe, expect, it } from "vitest";
import { generateDesignDNA, toStyleContractMarkdown, toCSSVariables, toTailwindTokens } from "@baroxy/core";
import { exportFiles } from "./exports";

describe("export bundle", () => {
  const dna = generateDesignDNA({ name: "Acme", industry: "fintech", audience: "founders", mood: ["bold"], references: [] });
  const files = exportFiles({ dna, markdown: toStyleContractMarkdown(dna), css: toCSSVariables(dna), tailwind: toTailwindTokens(dna) });
  it("includes component styles built on the tokens", () => {
    const comp = files.find((f) => f.name.endsWith("components.css"))!;
    expect(comp.content).toContain(".btn-primary");
    expect(comp.content).toContain("--focus-ring");
  });
  it("ships tonal scales and elevation in tokens.css", () => {
    const css = files.find((f) => f.name.endsWith("tokens.css"))!.content;
    expect(css).toContain("--color-primary-500");
    expect(css).toContain("--shadow-lg");
  });
});
