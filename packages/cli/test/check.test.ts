import { describe, expect, it } from "vitest";
import { generateDesignDNA } from "@baroxy/core";
import { checkSource, hueOf, normalizeHex } from "../src/check.js";
import { agentBlock, upsertBlock } from "../src/setup.js";

const dna = generateDesignDNA({ name: "Acme", industry: "fintech", audience: "founders", mood: ["bold"], references: [] });

describe("checkSource", () => {
  it("accepts palette colors and white/black", () => {
    const css = `a { color: ${dna.colors.primary}; background: #fff; border-color: ${dna.colors.border.toUpperCase()}; }`;
    expect(checkSource("a.css", css, dna)).toEqual([]);
  });

  it("flags a color outside the palette", () => {
    const v = checkSource("a.css", "a { color: #123abc; }", dna);
    expect(v).toHaveLength(1);
    expect(v[0].rule).toBe("off-palette-color");
    expect(v[0].line).toBe(1);
  });

  it("flags banned default fonts but not the DNA's own", () => {
    const bad = checkSource("a.css", 'body { font-family: "Inter", sans-serif; }', dna);
    expect(bad.some((x) => x.rule === "banned-font")).toBe(true);
    const ok = checkSource("a.css", `body { font-family: "${dna.typography.body.family}", sans-serif; }`, dna);
    expect(ok.some((x) => x.rule === "banned-font")).toBe(false);
  });

  it("flags indigo-to-violet gradients", () => {
    const v = checkSource("a.css", ".hero { background: linear-gradient(135deg, #6366f1, #8b5cf6); }", dna);
    expect(v.some((x) => x.rule === "purple-gradient")).toBe(true);
  });

  it("warns on rounded-xl", () => {
    const v = checkSource("a.tsx", '<div className="rounded-xl p-4" />', dna);
    expect(v[0]).toMatchObject({ rule: "default-radius", severity: "warn" });
  });

  it("honors baroxy-ignore", () => {
    expect(checkSource("a.css", "a { color: #123abc; } /* baroxy-ignore */", dna)).toEqual([]);
  });

  it("ignores URL anchors that are not colors", () => {
    expect(checkSource("a.html", '<a href="#feature">x</a>', dna)).toEqual([]);
  });
});

describe("color math", () => {
  it("normalizes and measures hue", () => {
    expect(normalizeHex("#ABC")).toBe("#aabbcc");
    expect(Math.round(hueOf("#ff0000"))).toBe(0);
    expect(hueOf("#808080")).toBe(-1);
  });
});

describe("agent file block", () => {
  const block = agentBlock("design-dna");
  it("creates a file from nothing", () => {
    expect(upsertBlock(null, block)).toBe(block);
  });
  it("appends to existing content once, and refreshes in place", () => {
    const once = upsertBlock("# Project\n", block);
    expect(once).toContain("# Project");
    expect(once.match(/baroxy:start/g)).toHaveLength(1);
    const twice = upsertBlock(once, agentBlock("other"));
    expect(twice.match(/baroxy:start/g)).toHaveLength(1);
    expect(twice).toContain("other/STYLE_CONTRACT.md");
    expect(twice).not.toContain("design-dna/STYLE_CONTRACT.md");
  });
});
