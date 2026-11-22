import type { DesignDNA, TonalScale } from "./types.js";
import { TONAL_STEPS } from "./scales.js";

function scaleLines(prefix: string, scale: TonalScale, indent = "  "): string {
  return TONAL_STEPS.map((step) => `${indent}--${prefix}-${step}: ${scale[step]};`).join("\n");
}

/** Contract sections for the derived tokens; empty for a DNA saved before tokens existed. */
function tokenSections(dna: DesignDNA): string {
  const t = dna.tokens;
  if (!t) return "";
  const scaleRow = (name: string, sc: TonalScale) => `- ${name}: ${TONAL_STEPS.map((st) => `${st} \`${sc[st]}\``).join(" · ")}`;
  return `
### Tonal scales — use these steps, never invent new shades
${scaleRow("Primary", t.scales.primary)}
${scaleRow("Secondary", t.scales.secondary)}
${scaleRow("Accent", t.scales.accent)}
- Hover \`${t.states.primaryHover}\` · Active \`${t.states.primaryActive}\` · Subtle background \`${t.states.primarySubtle}\`
- Link/text color on the canvas: \`${t.states.link}\` · Focus ring: \`${t.states.focusRing}\` (2px, 2px offset)

### Surface & depth — "${t.surface.style}"
- ${t.surface.description}
- Border width: ${t.surface.borderWidth}${t.surface.blur !== "0px" ? ` · Backdrop blur: ${t.surface.blur}` : ""}${t.surface.noise ? " · Add a faint grain overlay" : ""}
- Elevation sm: \`${t.elevation.sm}\`
- Elevation md: \`${t.elevation.md}\`
- Elevation lg: \`${t.elevation.lg}\`
- Brand gradient: \`${t.gradients.brand}\`
- Glow: \`${t.gradients.glow}\`

### Type scale (fluid)
${t.typeScale.map((s) => `- ${s.step}: \`${s.size}\` / line-height ${s.lineHeight} / tracking ${s.tracking}`).join("\n")}
`;
}

export function toStyleContractMarkdown(dna: DesignDNA): string {
  const { brief, typography, colors, spacing, motion, signatureDetails, forbidden, preset, rationale } = dna;
  return `<!-- BAROXY DESIGN DNA — generated for "${brief.name}", seed ${dna.seed}, @baroxy/core@${dna.coreVersion} -->
<!-- This block is binding. Any coding agent working on this project must follow it exactly. -->
<!-- Determinism is guaranteed within this core version, not across versions — pin @baroxy/core@${dna.coreVersion} to reproduce this exact DNA later. -->

## Design DNA: ${brief.name}

**Industry:** ${brief.industry} · **Audience:** ${brief.audience} · **Mood:** ${brief.mood.join(", ") || "unspecified"}

### Preset — "${preset.name}"
- Inspired by: ${preset.inspiredBy}
- Why this one: ${rationale}
- Canvas: **${colors.mode} mode** — build the default theme on \`${colors.background}\`, not the opposite.

### Typography — "${typography.name}"
- Heading: **${typography.heading.family}** (weights: ${typography.heading.weights.join(", ")})
- Body: **${typography.body.family}** (weights: ${typography.body.weights.join(", ")})
- Personality: ${typography.personality}
- Google Fonts: ${typography.heading.googleFontUrl}${typography.body.googleFontUrl !== typography.heading.googleFontUrl ? ` / ${typography.body.googleFontUrl}` : ""}

### Color system — ${colors.mode} canvas
- Background: \`${colors.background}\` · Surface: \`${colors.surface}\` · Border: \`${colors.border}\`
- Text: \`${colors.text}\` · Muted text: \`${colors.muted}\`
- Primary: \`${colors.primary}\` (text on it: \`${colors.onPrimary}\`)
- Secondary: \`${colors.secondary}\`
- Accent: \`${colors.accent}\`
- Neutral scale: ${colors.neutral.map((c) => `\`${c}\``).join(", ")}
- Success / Warning / Danger: \`${colors.success}\` / \`${colors.warning}\` / \`${colors.danger}\`

${tokenSections(dna)}
### Spacing & radius — "${spacing.name}"
- Scale (rem): ${spacing.scale.join(", ")}
- Radius: sm ${spacing.radius.sm}, md ${spacing.radius.md}, lg ${spacing.radius.lg}, full ${spacing.radius.full}

### Motion — "${motion.name}"
- Easing: \`${motion.easing}\`
- Durations: fast ${motion.durations.fast}, base ${motion.durations.base}, slow ${motion.durations.slow}

### Signature details (mandatory — do not design these away)
${signatureDetails.map((d) => `- ${d}`).join("\n")}

### Forbidden — the tells that make an app look AI-generated
${forbidden.map((f) => `- ${f}`).join("\n")}

---
Generated with \`@baroxy/core@${dna.coreVersion}\`. A given core version always maps this brief to this DNA; a later version may expand its pools and produce a different one. Pin \`@baroxy/core@${dna.coreVersion}\` (and the matching \`@baroxy/cli\`/\`@baroxy/mcp-server\`) if you need to reproduce this exact result again.
`;
}

function cssTokenVars(dna: DesignDNA): string {
  const t = dna.tokens;
  if (!t) return "";
  const type = t.typeScale
    .map((s) => `  --text-${s.step}: ${s.size};\n  --leading-${s.step}: ${s.lineHeight};\n  --tracking-${s.step}: ${s.tracking};`)
    .join("\n");
  return `
${scaleLines("color-primary", t.scales.primary)}
${scaleLines("color-secondary", t.scales.secondary)}
${scaleLines("color-accent", t.scales.accent)}

  --color-primary-hover: ${t.states.primaryHover};
  --color-primary-active: ${t.states.primaryActive};
  --color-primary-subtle: ${t.states.primarySubtle};
  --color-secondary-hover: ${t.states.secondaryHover};
  --color-accent-subtle: ${t.states.accentSubtle};
  --color-link: ${t.states.link};
  --color-selection: ${t.states.selection};
  --focus-ring: ${t.states.focusRing};

  --surface-border-width: ${t.surface.borderWidth};
  --surface-blur: ${t.surface.blur};
  --shadow-none: ${t.elevation.none};
  --shadow-sm: ${t.elevation.sm};
  --shadow-md: ${t.elevation.md};
  --shadow-lg: ${t.elevation.lg};
  --shadow-xl: ${t.elevation.xl};

  --gradient-brand: ${t.gradients.brand};
  --gradient-subtle: ${t.gradients.subtle};
  --gradient-glow: ${t.gradients.glow};
  --gradient-mesh: ${t.gradients.mesh};

${type}
`;
}

export function toCSSVariables(dna: DesignDNA): string {
  const { colors, spacing, motion, typography } = dna;
  const neutralVars = colors.neutral.map((c, i) => `  --color-neutral-${i + 1}: ${c};`).join("\n");
  const spacingVars = spacing.scale.map((v, i) => `  --space-${i + 1}: ${v}rem;`).join("\n");
  return `:root {
  --font-heading: "${typography.heading.family}", sans-serif;
  --font-body: "${typography.body.family}", sans-serif;

  --color-bg: ${colors.background};
  --color-surface: ${colors.surface};
  --color-text: ${colors.text};
  --color-muted: ${colors.muted};
  --color-border: ${colors.border};
  --color-on-primary: ${colors.onPrimary};
  color-scheme: ${colors.mode};

  --color-primary: ${colors.primary};
  --color-secondary: ${colors.secondary};
  --color-accent: ${colors.accent};
  --color-success: ${colors.success};
  --color-warning: ${colors.warning};
  --color-danger: ${colors.danger};
${neutralVars}
${cssTokenVars(dna)}
${spacingVars}

  --radius-sm: ${spacing.radius.sm};
  --radius-md: ${spacing.radius.md};
  --radius-lg: ${spacing.radius.lg};
  --radius-full: ${spacing.radius.full};

  --ease: ${motion.easing};
  --duration-fast: ${motion.durations.fast};
  --duration-base: ${motion.durations.base};
  --duration-slow: ${motion.durations.slow};
}
`;
}

function tailwindScales(dna: DesignDNA): string {
  const t = dna.tokens;
  if (!t) return "";
  const block = (name: string, sc: TonalScale) =>
    `\n    ${name}: {\n      DEFAULT: "${dna.colors[name as "primary" | "secondary" | "accent"]}",\n${TONAL_STEPS.map((st) => `      ${st}: "${sc[st]}",`).join("\n")}\n    },`;
  // Spread after the flat colours so each brand colour becomes a full scale with a DEFAULT.
  return `\n    ...{${block("primary", t.scales.primary)}${block("secondary", t.scales.secondary)}${block("accent", t.scales.accent)}\n    },\n    link: "${t.states.link}",\n    "focus-ring": "${t.states.focusRing}",`;
}

function tailwindDepth(dna: DesignDNA): string {
  const t = dna.tokens;
  if (!t) return "";
  return `
  boxShadow: {
    sm: "${t.elevation.sm}",
    DEFAULT: "${t.elevation.md}",
    md: "${t.elevation.md}",
    lg: "${t.elevation.lg}",
    xl: "${t.elevation.xl}",
  },
  backgroundImage: {
    "brand-gradient": "${t.gradients.brand}",
    "glow": "${t.gradients.glow}",
    "mesh": "${t.gradients.mesh}",
  },
  fontSize: {
${t.typeScale.map((s) => `    "${s.step}": ["${s.size}", { lineHeight: "${s.lineHeight}", letterSpacing: "${s.tracking}" }],`).join("\n")}
  },`;
}

export function toTailwindTokens(dna: DesignDNA): string {
  const { colors, spacing, motion, typography } = dna;
  return `/** Baroxy Design DNA — merge into tailwind.config.js theme.extend */
export const baroxyTokens = {
  fontFamily: {
    heading: ["${typography.heading.family}", "sans-serif"],
    body: ["${typography.body.family}", "sans-serif"],
  },
  colors: {
    background: "${colors.background}",
    surface: "${colors.surface}",
    text: "${colors.text}",
    muted: "${colors.muted}",
    border: "${colors.border}",
    "on-primary": "${colors.onPrimary}",
    primary: "${colors.primary}",
    secondary: "${colors.secondary}",
    accent: "${colors.accent}",
    success: "${colors.success}",
    warning: "${colors.warning}",
    danger: "${colors.danger}",
    neutral: {
${colors.neutral.map((c, i) => `      ${(i + 1) * 100}: "${c}",`).join("\n")}
    },${tailwindScales(dna)}
  },${tailwindDepth(dna)}
  borderRadius: {
    sm: "${spacing.radius.sm}",
    md: "${spacing.radius.md}",
    lg: "${spacing.radius.lg}",
    full: "${spacing.radius.full}",
  },
  transitionTimingFunction: {
    DEFAULT: "${motion.easing}",
  },
  transitionDuration: {
    fast: "${motion.durations.fast}",
    DEFAULT: "${motion.durations.base}",
    slow: "${motion.durations.slow}",
  },
};
`;
}

/**
 * Ready-to-use component styles (buttons, inputs, cards, badges) built on the tokens, so the
 * surface style, depth and focus treatment carry through to real UI. Import after tokens.css.
 */
export function toComponentCSS(dna: DesignDNA): string {
  const t = dna.tokens;
  const style = t?.surface.style ?? "soft";
  const border = style === "brutal" ? "var(--surface-border-width, 2px) solid var(--color-text)" : "1px solid var(--color-border)";
  const cardBg =
    style === "glass"
      ? "color-mix(in srgb, var(--color-surface) 62%, transparent)"
      : style === "gradient"
        ? "var(--color-surface)"
        : "var(--color-surface)";
  const glass = style === "glass" ? "\n  backdrop-filter: blur(var(--surface-blur, 18px)) saturate(1.2);\n  -webkit-backdrop-filter: blur(var(--surface-blur, 18px)) saturate(1.2);" : "";
  const primaryBg = style === "gradient" ? "var(--gradient-brand)" : "var(--color-primary)";
  const lift = style === "brutal" ? "translate(-2px, -2px)" : "translateY(-1px)";
  return `/* Baroxy components for "${dna.brief.name}" (${dna.preset.name}, ${style} surfaces). Requires tokens.css. */
:where(.btn, .input, .card, .badge) { font-family: var(--font-body); box-sizing: border-box; }

.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem;
  padding: 0.65em 1.25em; border: ${border}; border-radius: var(--radius-md);
  font-weight: 600; font-size: var(--text-sm, 0.875rem); line-height: 1.2; cursor: pointer;
  transition: transform var(--duration-base) var(--ease), box-shadow var(--duration-base) var(--ease), background var(--duration-base) var(--ease);
}
.btn:hover { transform: ${lift}; box-shadow: var(--shadow-md); }
.btn:active { transform: none; box-shadow: var(--shadow-sm); }
.btn:focus-visible, .input:focus-visible, .card:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; box-shadow: none; }

.btn-primary { background: ${primaryBg}; color: var(--color-on-primary); border-color: ${style === "brutal" ? "var(--color-text)" : "transparent"}; box-shadow: var(--shadow-sm); }
.btn-primary:hover { background: ${style === "gradient" ? "var(--gradient-brand)" : "var(--color-primary-hover)"}; }
.btn-primary:active { background: var(--color-primary-active); }
.btn-secondary { background: var(--color-surface); color: var(--color-text); }
.btn-ghost { background: transparent; color: var(--color-link); border-color: transparent; box-shadow: none; }
.btn-ghost:hover { background: var(--color-primary-subtle); box-shadow: none; }

.input {
  width: 100%; padding: 0.7em 0.9em; border: ${border}; border-radius: var(--radius-md);
  background: var(--color-bg); color: var(--color-text); font-size: var(--text-base, 1rem);
  transition: box-shadow var(--duration-base) var(--ease), border-color var(--duration-base) var(--ease);
}
.input::placeholder { color: var(--color-muted); }
.input:focus { border-color: var(--focus-ring); box-shadow: 0 0 0 3px color-mix(in srgb, var(--focus-ring) 25%, transparent); outline: none; }

.card {
  background: ${cardBg}; border: ${border}; border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md); padding: var(--space-5, 1.5rem);${glass}
}
.card-interactive { transition: transform var(--duration-base) var(--ease), box-shadow var(--duration-base) var(--ease); }
.card-interactive:hover { transform: ${lift}; box-shadow: var(--shadow-lg); }

.badge {
  display: inline-flex; align-items: center; padding: 0.2em 0.7em; border-radius: var(--radius-full);
  background: var(--color-primary-subtle); color: var(--color-link);
  font-size: var(--text-xs, 0.75rem); font-weight: 600; letter-spacing: 0.02em;
}

::selection { background: var(--color-selection); }
@media (prefers-reduced-motion: reduce) { .btn, .card-interactive, .input { transition: none; } .btn:hover, .card-interactive:hover { transform: none; } }
`;
}
