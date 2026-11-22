import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { DesignDNA } from "@baroxy/core";

export type Severity = "error" | "warn";

export interface Violation {
  file: string;
  line: number;
  rule: "off-palette-color" | "banned-font" | "purple-gradient" | "default-radius";
  severity: Severity;
  message: string;
}

const EXTENSIONS = new Set([".css", ".scss", ".sass", ".less", ".html", ".htm", ".js", ".jsx", ".ts", ".tsx", ".vue", ".svelte", ".astro", ".mdx"]);
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", ".next", ".nuxt", ".svelte-kit", ".turbo", "coverage", "design-dna", ".vercel", "out"]);
const BANNED_FONTS = ["Inter", "Roboto", "Open Sans", "Poppins"];

export function normalizeHex(hex: string): string {
  let h = hex.toLowerCase().replace("#", "");
  if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
  return `#${h.slice(0, 6)}`;
}

export function hueOf(hex: string): number {
  const h = normalizeHex(hex).slice(1);
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return -1;
  const d = max - min;
  const hue = max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return hue;
}

export function allowedColors(dna: DesignDNA): Set<string> {
  const c = dna.colors;
  const all = [c.background, c.surface, c.text, c.muted, c.border, c.primary, c.onPrimary, c.secondary, c.accent, c.success, c.warning, c.danger, ...c.neutral, "#ffffff", "#000000"];
  // Tonal-scale steps and derived states are part of the system, so they are allowed too.
  const t = dna.tokens;
  if (t) {
    for (const scale of Object.values(t.scales)) all.push(...Object.values(scale));
    all.push(t.states.primaryHover, t.states.primaryActive, t.states.primarySubtle, t.states.secondaryHover, t.states.accentSubtle, t.states.link, t.states.focusRing);
  }
  return new Set(all.map(normalizeHex));
}

function fontsInDna(dna: DesignDNA): string[] {
  return [dna.typography.heading.family, dna.typography.body.family].map((f) => f.toLowerCase());
}

const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g;

/** Checks one file's text against the Design DNA. Pure, so it is easy to test. */
export function checkSource(file: string, text: string, dna: DesignDNA): Violation[] {
  const allowed = allowedColors(dna);
  const dnaFonts = fontsInDna(dna);
  const out: Violation[] = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((line, i) => {
    const n = i + 1;
    // Lines that opt out explicitly.
    if (line.includes("baroxy-ignore")) return;

    for (const m of line.matchAll(HEX)) {
      const hex = m[0];
      // Skip things like URL fragments / anchors (#section) that happen to be hex-like words.
      if (![3, 4, 6, 8].includes(hex.length - 1)) continue;
      if (!allowed.has(normalizeHex(hex))) {
        out.push({ file, line: n, rule: "off-palette-color", severity: "error", message: `${hex} is not in the Design DNA palette. Use a token from tokens.css.` });
      }
    }

    if (/font-family|fontFamily|font:/i.test(line)) {
      for (const bad of BANNED_FONTS) {
        const re = new RegExp(`(^|[^A-Za-z])${bad.replace(" ", "\\s")}([^A-Za-z]|$)`, "i");
        if (re.test(line) && !dnaFonts.includes(bad.toLowerCase())) {
          out.push({ file, line: n, rule: "banned-font", severity: "error", message: `${bad} is a default AI font. Use ${dna.typography.heading.family} / ${dna.typography.body.family}.` });
        }
      }
    }

    if (/gradient\(/i.test(line)) {
      const hexes = [...line.matchAll(HEX)].map((m) => hueOf(m[0])).filter((h) => h >= 0);
      const purple = hexes.filter((h) => h >= 235 && h <= 320).length;
      if (purple >= 2 || (purple >= 1 && /(indigo|violet|purple)/i.test(line))) {
        out.push({ file, line: n, rule: "purple-gradient", severity: "error", message: "Indigo/violet/purple gradients are the most recognizable AI tell. Use the palette instead." });
      }
    }

    if (/\brounded-xl\b/.test(line)) {
      out.push({ file, line: n, rule: "default-radius", severity: "warn", message: `rounded-xl is the default AI radius. Use the ${dna.spacing.name} radius tokens.` });
    }
  });
  return out;
}

async function* walk(dir: string): AsyncGenerator<string> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name) && !e.name.startsWith(".")) yield* walk(path.join(dir, e.name));
    } else if (EXTENSIONS.has(path.extname(e.name)) && !e.name.endsWith(".min.js")) {
      yield path.join(dir, e.name);
    }
  }
}

export async function checkPaths(paths: string[], dna: DesignDNA, cwd: string): Promise<{ violations: Violation[]; files: number }> {
  const violations: Violation[] = [];
  let files = 0;
  for (const p of paths) {
    const abs = path.resolve(cwd, p);
    const s = await stat(abs).catch(() => null);
    if (!s) continue;
    const list: string[] = [];
    if (s.isDirectory()) for await (const f of walk(abs)) list.push(f);
    else list.push(abs);
    for (const f of list) {
      const text = await readFile(f, "utf8").catch(() => null);
      if (text === null || text.length > 1_000_000) continue;
      files++;
      violations.push(...checkSource(path.relative(cwd, f), text, dna));
    }
  }
  return { violations, files };
}
