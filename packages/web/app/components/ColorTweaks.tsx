"use client";

import { deriveTokens, generateDesignDNA, toStyleContractMarkdown, toCSSVariables, toTailwindTokens } from "@baroxy/core";
import type { ColorSystem } from "@baroxy/core";
import { contrastRatio } from "../../lib/exports";
import type { GenerateResult } from "./DnaPreview";

type Key = "primary" | "secondary" | "accent";
const KEYS: { key: Key; label: string }[] = [
  { key: "primary", label: "Primary" },
  { key: "secondary", label: "Secondary" },
  { key: "accent", label: "Accent" },
];

const HEX = /^#[0-9a-fA-F]{6}$/;

function readableOn(bg: string): string {
  return contrastRatio(bg, "#ffffff") >= contrastRatio(bg, "#0b0b0b") ? "#ffffff" : "#0b0b0b";
}

/** Rebuilds every export from an edited palette so downloads always match what is on screen. */
export function applyColors(result: GenerateResult, patch: Partial<Pick<ColorSystem, Key>>): GenerateResult {
  const colors: ColorSystem = { ...result.dna.colors, ...patch };
  if (patch.primary) colors.onPrimary = readableOn(patch.primary);
  // Tonal scales, states and shadows are derived from the palette, so they must follow the edit.
  const dna = {
    ...result.dna,
    colors,
    tokens: deriveTokens(colors, result.dna.tokens.surface.style, result.dna.spacing, result.dna.typography),
  };
  return { dna, markdown: toStyleContractMarkdown(dna), css: toCSSVariables(dna), tailwind: toTailwindTokens(dna) };
}

export function ColorTweaks({
  result,
  original,
  onChange,
}: {
  result: GenerateResult;
  original: GenerateResult;
  onChange: (next: GenerateResult) => void;
}) {
  const edited = KEYS.some(({ key }) => result.dna.colors[key] !== original.dna.colors[key]);
  return (
    <details className="block block--fold tweaks">
      <summary>
        <h3 className="block-title">
          <span>12</span>Make it yours
        </h3>
      </summary>
      <p className="preview-caption">
        Adjust the brand colors and every download updates to match. Text and surfaces stay as designed.
      </p>
      <div className="tweak-row">
        {KEYS.map(({ key, label }) => (
          <label key={key} className="tweak">
            <span>{label}</span>
            <input
              type="color"
              value={result.dna.colors[key]}
              onChange={(e) => HEX.test(e.target.value) && onChange(applyColors(result, { [key]: e.target.value }))}
              aria-label={`${label} color`}
            />
            <code>{result.dna.colors[key]}</code>
          </label>
        ))}
        {edited && (
          <button type="button" className="rules-copy" onClick={() => onChange(original)}>
            Reset colors
          </button>
        )}
      </div>
      {edited && (
        <p className="preview-caption">
          Edited colors apply to your downloads. Share links always use the generated palette.
        </p>
      )}
    </details>
  );
}

// Re-exported so the generator page can rebuild from the brief if ever needed.
export { generateDesignDNA };
