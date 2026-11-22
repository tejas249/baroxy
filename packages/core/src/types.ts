export interface DesignBrief {
  name: string;
  industry: string;
  audience: string;
  mood: string[];
  references?: string[];
  /** Optional "take" number. 0/undefined is the default result; higher values deterministically give a different preset for the same brief. */
  variant?: number;
}

export interface FontPairing {
  name: string;
  heading: { family: string; weights: number[]; googleFontUrl: string };
  body: { family: string; weights: number[]; googleFontUrl: string };
  personality: string;
}

export type ColorHarmony = "complementary" | "analogous" | "triadic" | "monochrome-accent" | "preset";

export interface ColorSystem {
  baseHue: number;
  harmony: ColorHarmony;
  /** Whether the palette is designed for a light or a dark canvas. */
  mode: "light" | "dark";
  /** Page canvas colour. */
  background: string;
  /** Raised surface (cards, panels, inputs). */
  surface: string;
  /** Primary body text. */
  text: string;
  /** Secondary / muted text. */
  muted: string;
  /** Hairlines and component borders. */
  border: string;
  primary: string;
  /** Readable text colour to place on top of `primary`. */
  onPrimary: string;
  secondary: string;
  accent: string;
  /** 10 steps, lightest to darkest, tinted toward baseHue instead of pure gray. */
  neutral: string[];
  success: string;
  warning: string;
  danger: string;
}

export type SurfaceStyle = "flat" | "soft" | "glass" | "brutal" | "gradient";

export type TonalStep = "50" | "100" | "200" | "300" | "400" | "500" | "600" | "700" | "800" | "900" | "950";
/** An 11-step tonal scale, lightest to darkest, with the brand colour kept exactly at its natural step. */
export type TonalScale = Record<TonalStep, string>;

export interface TypeScaleStep {
  step: string;
  /** CSS font-size; larger steps are fluid `clamp()` values. */
  size: string;
  lineHeight: string;
  tracking: string;
}

/** Everything derived from the palette and style: scales, states, depth, gradients and type scale. */
export interface DesignTokens {
  scales: { primary: TonalScale; secondary: TonalScale; accent: TonalScale };
  states: {
    primaryHover: string;
    primaryActive: string;
    primarySubtle: string;
    primaryRing: string;
    secondaryHover: string;
    accentSubtle: string;
    selection: string;
    /** Primary tuned to read as text/links on the canvas (>= 4.5:1). */
    link: string;
    /** Accent tuned to stay visible as a focus ring on the canvas (>= 3:1). */
    focusRing: string;
  };
  surface: { style: SurfaceStyle; borderWidth: string; blur: string; noise: boolean; description: string };
  elevation: { none: string; sm: string; md: string; lg: string; xl: string };
  gradients: { brand: string; subtle: string; glow: string; mesh: string };
  typeScale: TypeScaleStep[];
}

export interface SpacingSystem {
  name: string;
  /** rem values */
  scale: number[];
  radius: { sm: string; md: string; lg: string; full: string };
}

export interface MotionSystem {
  name: string;
  easing: string;
  durations: { fast: string; base: string; slow: string };
}

/** A complete, curated design identity the generator can start from. */
export interface DesignPreset {
  id: string;
  name: string;
  /** The design language this preset is inspired by (never a verbatim copy). */
  inspiredBy: string;
  moods: string[];
  industries: string[];
  colors: ColorSystem;
  typography: FontPairing;
  spacing: SpacingSystem;
  motion: MotionSystem;
  /** How surfaces are built: flat borders, soft layered shadows, glass, hard offsets or glowing gradients. */
  surface: SurfaceStyle;
}

export interface DesignDNA {
  brief: DesignBrief;
  /** Deterministic seed derived from the brief — same brief always reproduces the same DNA. */
  seed: number;
  /**
   * The @baroxy/core version that produced this DNA. Determinism is guaranteed *within* a
   * version — a later version may expand the font/spacing/motion/signature-detail pools and
   * shift the output for the same brief. Pin this exact core version if you need to reproduce
   * this DNA again later. See CHANGELOG.md.
   */
  coreVersion: string;
  /** The curated preset this DNA was built from. */
  preset: { id: string; name: string; inspiredBy: string };
  /** Plain-language reason this preset fits the brief. */
  rationale: string;
  typography: FontPairing;
  colors: ColorSystem;
  spacing: SpacingSystem;
  motion: MotionSystem;
  signatureDetails: string[];
  forbidden: string[];
  /** Derived design tokens (tonal scales, states, elevation, gradients, type scale). Added in core 0.5. */
  tokens: DesignTokens;
}
