import type { TonalScale, TonalStep } from "./types.js";
import { hexToOklch, oklchToHex } from "./oklch.js";

export const TONAL_STEPS: readonly TonalStep[] = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"];

const L_LIGHTEST = 0.975;
const L_DARKEST = 0.23;

/**
 * Builds an 11-step tonal scale around a brand colour. The brand colour sits exactly at its
 * natural step (the one nearest its own lightness); lighter and darker steps interpolate
 * lightness evenly and taper chroma toward the extremes so tints stay clean and shades stay rich.
 */
export function tonalScale(hex: string): TonalScale {
  const base = hexToOklch(hex);
  const targets = [0.975, 0.95, 0.9, 0.83, 0.74, 0.64, 0.55, 0.47, 0.39, 0.31, 0.23];
  let anchor = 0;
  for (let i = 1; i < targets.length; i++) {
    if (Math.abs(targets[i] - base.L) < Math.abs(targets[anchor] - base.L)) anchor = i;
  }
  // Never anchor on an extreme step, so both sides always have room to interpolate.
  anchor = Math.min(9, Math.max(1, anchor));

  const out = {} as TonalScale;
  TONAL_STEPS.forEach((step, i) => {
    if (i === anchor) {
      out[step] = "#" + hex.replace("#", "").toLowerCase().padEnd(6, "0").slice(0, 6);
      return;
    }
    const lighter = i < anchor;
    const span = lighter ? anchor : TONAL_STEPS.length - 1 - anchor;
    const t = (lighter ? anchor - i : i - anchor) / span; // 0 at the anchor, 1 at the end
    const end = lighter ? Math.max(L_LIGHTEST, base.L + 0.04) : Math.min(L_DARKEST, base.L - 0.04);
    const L = base.L + (end - base.L) * t;
    const taper = lighter ? 1 - 0.88 * t ** 1.2 : 1 - 0.5 * t ** 1.4;
    out[step] = oklchToHex({ L, C: base.C * taper, h: base.h });
  });
  return out;
}
