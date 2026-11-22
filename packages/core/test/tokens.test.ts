import { describe, expect, it } from "vitest";
import { generateDesignDNA } from "../src/generate.js";
import { DESIGN_PRESETS, contrast } from "../src/presets.js";
import { auditPreset, findDuplicatePalettes } from "../src/audit.js";
import { hexToOklch, oklchToHex, shiftHue } from "../src/oklch.js";
import { TONAL_STEPS, tonalScale } from "../src/scales.js";
import { deriveTokens } from "../src/tokens.js";
import { normalizeDesignDNA } from "../src/normalize.js";
import { toComponentCSS, toCSSVariables, toStyleContractMarkdown, toTailwindTokens } from "../src/format.js";

const brief = { name: "Acme", industry: "fintech", audience: "founders", mood: ["bold"], references: [] as string[] };

describe("oklch", () => {
  it("round-trips colours within rounding", () => {
    for (const hex of ["#0b6b4a", "#d97706", "#6ea8fe", "#111111", "#ffffff"]) {
      const back = oklchToHex(hexToOklch(hex));
      const a = parseInt(hex.slice(1), 16);
      const b = parseInt(back.slice(1), 16);
      for (const shift of [16, 8, 0]) expect(Math.abs(((a >> shift) & 255) - ((b >> shift) & 255))).toBeLessThanOrEqual(2);
    }
  });
  it("always returns an in-gamut hex, even for impossible chroma", () => {
    expect(oklchToHex({ L: 0.9, C: 0.4, h: 250 })).toMatch(/^#[0-9a-f]{6}$/);
  });
  it("shifts hue without changing lightness much", () => {
    const a = hexToOklch("#2f6df6");
    const b = hexToOklch(shiftHue("#2f6df6", 24));
    expect(Math.abs(a.L - b.L)).toBeLessThan(0.03);
    expect(Math.abs(a.h - b.h)).toBeGreaterThan(15);
  });
});

describe("tonalScale", () => {
  it("keeps the brand colour exactly and darkens steadily", () => {
    for (const hex of ["#0b6b4a", "#d97706", "#2f6df6", "#e8321a", "#34d3a1"]) {
      const scale = tonalScale(hex);
      expect(Object.values(scale)).toContain(hex.toLowerCase());
      const ls = TONAL_STEPS.map((s) => hexToOklch(scale[s]).L);
      for (let i = 1; i < ls.length; i++) expect(ls[i]).toBeLessThan(ls[i - 1] + 1e-6);
      expect(ls[0]).toBeGreaterThan(0.9);
      expect(ls[ls.length - 1]).toBeLessThan(0.4);
    }
  });
});

describe("design tokens", () => {
  it("are part of every generated DNA", () => {
    const dna = generateDesignDNA(brief);
    expect(dna.tokens.surface.style).toMatch(/flat|soft|glass|brutal|gradient/);
    expect(dna.tokens.typeScale).toHaveLength(9);
    expect(dna.tokens.elevation.md).not.toBe("");
  });
  it("guarantee readable links and visible focus rings in every preset", () => {
    for (const p of DESIGN_PRESETS) {
      const t = deriveTokens(p.colors, p.surface, p.spacing, p.typography);
      expect(contrast(t.states.link, p.colors.background), p.id).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.states.focusRing, p.colors.background), p.id).toBeGreaterThanOrEqual(3);
    }
  });
  it("use a hard offset shadow for brutal and a glow for gradient surfaces", () => {
    const brutal = DESIGN_PRESETS.find((p) => p.surface === "brutal")!;
    expect(deriveTokens(brutal.colors, "brutal", brutal.spacing, brutal.typography).elevation.md).toMatch(/^\d+px \d+px 0 0/);
    const grad = DESIGN_PRESETS.find((p) => p.surface === "gradient")!;
    expect(deriveTokens(grad.colors, "gradient", grad.spacing, grad.typography).elevation.lg).toContain("rgba(");
  });
  it("never builds the brand gradient from an indigo-to-violet pair", () => {
    for (const p of DESIGN_PRESETS) {
      const t = deriveTokens(p.colors, p.surface, p.spacing, p.typography);
      const hexes = t.gradients.brand.match(/#[0-9a-f]{6}/g)!;
      const hue = hexes.map((h) => hexToOklch(h).h);
      const d = Math.abs(hue[0] - hue[1]) % 360;
      expect(Math.min(d, 360 - d), p.id).toBeLessThan(40);
    }
  });
});

describe("preset library quality", () => {
  it("passes the objective audit", () => {
    const failures = DESIGN_PRESETS.flatMap((p) => auditPreset(p));
    expect(failures).toEqual([]);
  });
  it("has no duplicate palettes and a healthy mix of surface styles", () => {
    expect(findDuplicatePalettes(DESIGN_PRESETS)).toEqual([]);
    const styles = new Set(DESIGN_PRESETS.map((p) => p.surface));
    expect(styles.size).toBe(5);
  });
});

describe("output formats", () => {
  const dna = generateDesignDNA(brief);
  it("emit scales, depth and type tokens in CSS", () => {
    const css = toCSSVariables(dna);
    for (const v of ["--color-primary-500", "--shadow-md", "--gradient-brand", "--text-3xl", "--focus-ring", "--color-link"]) expect(css).toContain(v);
    expect(css).not.toContain("undefined");
    expect((css.match(/{/g) ?? []).length).toBe((css.match(/}/g) ?? []).length);
  });
  it("emit a valid Tailwind module with scales and shadows", () => {
    const tw = toTailwindTokens(dna);
    expect(tw).not.toContain("undefined");
    const tokens = new Function(`${tw.replace("export const", "const")}; return baroxyTokens;`)();
    expect(tokens.colors.primary["500"]).toBeTruthy();
    expect(tokens.colors.primary.DEFAULT).toBe(dna.colors.primary);
    expect(tokens.boxShadow.md).toBe(dna.tokens.elevation.md);
  });
  it("document the surface style in the contract", () => {
    const md = toStyleContractMarkdown(dna);
    expect(md).toContain("Tonal scales");
    expect(md).toContain(`Surface & depth — "${dna.tokens.surface.style}"`);
  });
  it("ship component CSS for every surface style", () => {
    for (const style of ["flat", "soft", "glass", "brutal", "gradient"] as const) {
      const p = DESIGN_PRESETS.find((x) => x.surface === style)!;
      const d = { ...generateDesignDNA(brief), tokens: deriveTokens(p.colors, style, p.spacing, p.typography) };
      const css = toComponentCSS(d);
      expect(css).toContain(".btn-primary");
      expect(css).toContain("focus-visible");
      expect(css).not.toContain("undefined");
      if (style === "glass") expect(css).toContain("backdrop-filter");
    }
  });
});

describe("legacy DNA", () => {
  it("gains tokens when normalized", () => {
    const { tokens, ...old } = generateDesignDNA(brief);
    void tokens;
    const fixed = normalizeDesignDNA({ ...old, coreVersion: "0.4.0" } as never);
    expect(fixed.tokens.scales.primary["500"]).toBeTruthy();
  });
});

describe("draftToPreset", () => {
  const good = {
    id: "test-draft", name: "Test Draft", inspiredBy: "tests", moods: ["calm"], industries: ["saas"], mode: "light" as const,
    palette: { background: "#f8f6f1", surface: "#ffffff", text: "#161412", muted: "#6a655c", border: "#e2ddd2" },
    brand: { primary: "#0b6b4a", secondary: "#334155", accent: "#d97706" },
    headingFont: "Fraunces", headingWeights: [600, 700], bodyFont: "Albert Sans", bodyWeights: [400, 500],
    spacing: "rf" as const, motion: "sm" as const, personality: "calm and clear",
  };
  it("builds an auditable preset from a valid draft", async () => {
    const { draftToPreset } = await import("../src/presets.js");
    expect(auditPreset(draftToPreset(good))).toEqual([]);
  });
  it("lets the audit reject a low-contrast draft", async () => {
    const { draftToPreset } = await import("../src/presets.js");
    const bad = draftToPreset({ ...good, palette: { ...good.palette, text: "#9a948a" } });
    expect(auditPreset(bad).map((i) => i.rule)).toContain("text-contrast");
  });
  it("throws on malformed colours and unknown keys", async () => {
    const { draftToPreset } = await import("../src/presets.js");
    expect(() => draftToPreset({ ...good, brand: { ...good.brand, primary: "green" } })).toThrow();
    expect(() => draftToPreset({ ...good, spacing: "zz" as never })).toThrow();
  });
});
