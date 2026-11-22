import type { DesignPreset } from "./types.js";
import { contrast } from "./presets.js";
import { hexToOklch } from "./oklch.js";

export interface AuditIssue {
  preset: string;
  rule: string;
  message: string;
}

/**
 * Objective quality checks every preset must pass. Used by the test suite and by the offline
 * preset-drafting script, so a drafted preset is only ever proposed if it clears the same bar.
 */
export function auditPreset(p: DesignPreset): AuditIssue[] {
  const c = p.colors;
  const issues: AuditIssue[] = [];
  const add = (rule: string, message: string) => issues.push({ preset: p.id, rule, message });

  const text = contrast(c.text, c.background);
  if (text < 7) add("text-contrast", `Text on background is ${text.toFixed(1)}:1 (needs 7:1).`);
  const surfaceText = contrast(c.text, c.surface);
  if (surfaceText < 7) add("surface-text-contrast", `Text on surface is ${surfaceText.toFixed(1)}:1 (needs 7:1).`);
  const muted = contrast(c.muted, c.background);
  if (muted < 4.5) add("muted-contrast", `Muted text is ${muted.toFixed(1)}:1 (needs 4.5:1).`);
  const onPrimary = contrast(c.onPrimary, c.primary);
  if (onPrimary < 4.5) add("button-contrast", `Button text on primary is ${onPrimary.toFixed(1)}:1 (needs 4.5:1).`);
  // Buttons that are barely distinguishable from the canvas need a strong outline to stay usable
  // (neo-brutalist presets do exactly that, with a text-coloured border).
  const primary = contrast(c.primary, c.background);
  const outlined = contrast(c.border, c.background) >= 7;
  if (primary < 1.5 && !outlined) add("primary-contrast", `Primary on background is ${primary.toFixed(1)}:1 and the preset has no strong outline.`);
  if (contrast(c.surface, c.background) < 1.01 && contrast(c.border, c.background) < 1.08) {
    add("surface-separation", "Surface and border are nearly invisible against the background.");
  }

  // Brand colours that are all near-grey read as unfinished unless the preset is deliberately mono.
  const chromas = [c.primary, c.secondary, c.accent].map((h) => hexToOklch(h).C);
  if (Math.max(...chromas) < 0.04) add("dull-palette", "Every brand colour is almost grey; add one confident hue.");

  // Dark mode needs a dark canvas; light mode a light one.
  const bgL = hexToOklch(c.background).L;
  if (c.mode === "dark" && bgL > 0.35) add("mode-mismatch", "Marked dark but the background is light.");
  if (c.mode === "light" && bgL < 0.8) add("mode-mismatch", "Marked light but the background is dark.");
  return issues;
}

/** Palette duplicates across a library: same background and primary mean two presets look alike. */
export function findDuplicatePalettes(presets: readonly DesignPreset[]): string[] {
  const seen = new Map<string, string>();
  const dupes: string[] = [];
  for (const p of presets) {
    const key = `${p.colors.background}|${p.colors.primary}`.toLowerCase();
    const other = seen.get(key);
    if (other) dupes.push(`${p.id} duplicates ${other}`);
    else seen.set(key, p.id);
  }
  return dupes;
}
