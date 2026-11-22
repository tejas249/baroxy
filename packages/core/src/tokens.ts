import type { ColorSystem, DesignTokens, FontPairing, SpacingSystem, SurfaceStyle, TypeScaleStep } from "./types.js";
import { hexToOklch, mixHex, oklchToHex, rgba, shiftHue } from "./oklch.js";
import { tonalScale } from "./scales.js";
import { contrast } from "./presets.js";

const SURFACE_INFO: Record<SurfaceStyle, { borderWidth: string; blur: string; noise: boolean; description: string }> = {
  flat: { borderWidth: "1px", blur: "0px", noise: false, description: "Flat planes separated by hairline borders. Depth comes from contrast and spacing, not shadows." },
  soft: { borderWidth: "1px", blur: "0px", noise: false, description: "Soft, layered, colour-tinted shadows and generous radii. Cards float gently above the canvas." },
  glass: { borderWidth: "1px", blur: "18px", noise: true, description: "Translucent panels with backdrop blur, a bright top edge and a hint of grain." },
  brutal: { borderWidth: "2px", blur: "0px", noise: false, description: "Thick outlines and hard offset shadows with no blur. Loud, graphic and deliberate." },
  gradient: { borderWidth: "1px", blur: "0px", noise: false, description: "Soft shadows plus coloured glows and gradient fills on key surfaces." },
};

/** Moves a colour's OKLCH lightness away from the canvas until it reaches the contrast minimum. */
function ensureVisible(fg: string, bg: string, dark: boolean, min: number): string {
  const c = hexToOklch(fg);
  let out = fg;
  for (let step = 0; step <= 40 && contrast(out, bg) < min; step++) {
    const L = dark ? Math.min(0.98, c.L + step * 0.02) : Math.max(0.05, c.L - step * 0.02);
    out = oklchToHex({ ...c, L });
  }
  return out;
}

function elevation(c: ColorSystem, style: SurfaceStyle): DesignTokens["elevation"] {
  const dark = c.mode === "dark";
  // Shadows are tinted toward the brand instead of pure black, which reads as more polished.
  const ink = dark ? "#000000" : mixHex(c.text, c.primary, 0.25);
  const a = (x: number) => rgba(ink, dark ? Math.min(0.9, x * 2.4) : x);
  switch (style) {
    case "flat":
      return {
        none: "none",
        sm: `0 0 0 1px ${c.border}`,
        md: `0 0 0 1px ${c.border}, 0 1px 2px ${a(0.06)}`,
        lg: `0 0 0 1px ${c.border}, 0 4px 12px ${a(0.08)}`,
        xl: `0 0 0 1px ${c.border}, 0 12px 28px ${a(0.12)}`,
      };
    case "brutal":
      return {
        none: "none",
        sm: `2px 2px 0 0 ${c.text}`,
        md: `4px 4px 0 0 ${c.text}`,
        lg: `6px 6px 0 0 ${c.text}`,
        xl: `10px 10px 0 0 ${c.text}`,
      };
    case "glass": {
      const edge = dark ? "rgba(255, 255, 255, 0.08)" : "rgba(255, 255, 255, 0.7)";
      return {
        none: "none",
        sm: `inset 0 1px 0 ${edge}, 0 1px 2px ${a(0.08)}`,
        md: `inset 0 1px 0 ${edge}, 0 4px 16px ${a(0.1)}`,
        lg: `inset 0 1px 0 ${edge}, 0 12px 32px ${a(0.14)}`,
        xl: `inset 0 1px 0 ${edge}, 0 24px 56px ${a(0.2)}`,
      };
    }
    case "gradient": {
      const glow = rgba(c.primary, dark ? 0.35 : 0.28);
      return {
        none: "none",
        sm: `0 1px 2px ${a(0.06)}, 0 2px 6px ${a(0.05)}`,
        md: `0 2px 4px ${a(0.05)}, 0 10px 24px -8px ${glow}`,
        lg: `0 4px 8px ${a(0.06)}, 0 18px 40px -12px ${glow}`,
        xl: `0 8px 16px ${a(0.08)}, 0 32px 64px -16px ${glow}`,
      };
    }
    default:
      return {
        none: "none",
        sm: `0 1px 2px ${a(0.06)}, 0 1px 1px ${a(0.04)}`,
        md: `0 1px 2px ${a(0.05)}, 0 4px 8px ${a(0.06)}, 0 12px 24px -8px ${a(0.08)}`,
        lg: `0 2px 4px ${a(0.05)}, 0 8px 16px ${a(0.07)}, 0 24px 48px -12px ${a(0.1)}`,
        xl: `0 4px 8px ${a(0.06)}, 0 16px 32px ${a(0.08)}, 0 40px 80px -16px ${a(0.14)}`,
      };
  }
}

function typeScale(spacing: SpacingSystem, typography: FontPairing): TypeScaleStep[] {
  const editorial = /editorial|generous/i.test(spacing.name) || /serif|literary|editorial/i.test(typography.personality);
  const ratio = editorial ? 1.333 : /tight|compact|sharp/i.test(spacing.name) ? 1.2 : 1.25;
  const names = ["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl", "5xl"];
  return names.map((step, i) => {
    const n = i - 2; // "base" is 1rem
    const rem = 1 * ratio ** n;
    const round = (v: number) => (Math.round(v * 1000) / 1000).toString();
    const big = n >= 3;
    const size = big ? `clamp(${round(Math.max(1.25, rem * 0.62))}rem, ${round(rem * 0.6)}rem + ${round(rem * 1.1)}vw, ${round(rem)}rem)` : `${round(rem)}rem`;
    return {
      step,
      size,
      lineHeight: n <= 0 ? "1.6" : n <= 2 ? "1.35" : n <= 4 ? "1.15" : editorial ? "1.04" : "1.08",
      tracking: n >= 4 ? "-0.03em" : n >= 2 ? "-0.015em" : "0",
    };
  });
}

export function deriveTokens(colors: ColorSystem, style: SurfaceStyle, spacing: SpacingSystem, typography: FontPairing): DesignTokens {
  const primary = tonalScale(colors.primary);
  const secondary = tonalScale(colors.secondary);
  const accent = tonalScale(colors.accent);
  const dark = colors.mode === "dark";
  const p = hexToOklch(colors.primary);
  const lift = (d: number) => oklchToHex({ ...p, L: Math.min(0.97, Math.max(0.12, p.L + d)) });

  // Hover moves toward the opposite of the canvas; active goes a step further.
  const primaryHover = lift(dark ? 0.05 : -0.05);
  const primaryActive = lift(dark ? 0.09 : -0.09);
  const info = SURFACE_INFO[style];

  return {
    scales: { primary, secondary, accent },
    states: {
      primaryHover,
      primaryActive,
      primarySubtle: dark ? mixHex(colors.background, colors.primary, 0.18) : mixHex(colors.background, colors.primary, 0.1),
      primaryRing: rgba(colors.primary, 0.4),
      secondaryHover: oklchToHex({ ...hexToOklch(colors.secondary), L: Math.min(0.97, Math.max(0.12, hexToOklch(colors.secondary).L + (dark ? 0.05 : -0.05))) }),
      accentSubtle: dark ? mixHex(colors.background, colors.accent, 0.16) : mixHex(colors.background, colors.accent, 0.12),
      selection: rgba(colors.accent, 0.3),
      link: ensureVisible(colors.primary, colors.background, dark, 4.5),
      focusRing: ensureVisible(colors.accent, colors.background, dark, 3),
    },
    surface: { style, ...info },
    elevation: elevation(colors, style),
    gradients: {
      // Analogous (a small hue shift), not primary-to-accent, so the gradient never turns into
      // the default indigo-to-violet tell.
      brand: `linear-gradient(135deg, ${primary["600"]} 0%, ${shiftHue(primary["400"], 24)} 100%)`,
      subtle: `linear-gradient(180deg, ${colors.background} 0%, ${colors.surface} 100%)`,
      glow: `radial-gradient(60% 60% at 50% 0%, ${rgba(colors.primary, dark ? 0.28 : 0.18)} 0%, transparent 70%)`,
      mesh: `radial-gradient(40% 50% at 15% 10%, ${rgba(colors.primary, dark ? 0.3 : 0.2)} 0%, transparent 60%), radial-gradient(35% 45% at 85% 20%, ${rgba(colors.accent, dark ? 0.24 : 0.18)} 0%, transparent 60%)`,
    },
    typeScale: typeScale(spacing, typography),
  };
}
