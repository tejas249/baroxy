#!/usr/bin/env node
// Offline preset drafting. Asks a language model for candidate design presets, then keeps only the
// ones that pass Baroxy's objective audit (contrast, outline strength, duplicates). It prints
// ready-to-paste rows for HUMAN REVIEW and never edits the library: a person still looks at each one.
//
//   npm run build -w @baroxy/core
//   node --env-file=packages/web/.env.local scripts/draft-presets.mjs "calm fintech for freelancers" 6
//
// Needs AI_GATEWAY_API_KEY (and optionally AI_GATEWAY_URL / AI_MODEL), the same variables the site uses.
import { DESIGN_PRESETS, auditPreset, draftToPreset, findDuplicatePalettes } from "../packages/core/dist/index.js";

const theme = process.argv[2] || "modern products for creative professionals";
const count = Math.min(12, Math.max(1, Number.parseInt(process.argv[3] ?? "6", 10) || 6));
const key = process.env.AI_GATEWAY_API_KEY;
if (!key) {
  console.error("Set AI_GATEWAY_API_KEY (for example with --env-file=packages/web/.env.local).");
  process.exit(2);
}
const url = process.env.AI_GATEWAY_URL ?? "https://ai-gateway.vercel.sh/v1/chat/completions";
const model = process.env.AI_MODEL ?? "anthropic/claude-haiku-5.5";

const system = `You are a senior brand and UI designer drafting design presets. Return ONLY a JSON array of ${count} objects, no prose.
Each object: {"id": kebab-case, "name": 2-3 words, "inspiredBy": short phrase, "moods": string[] from [bold,calm,playful,premium,minimal,warm,trustworthy,energetic,technical,modern], "industries": string[] of 3-5 lowercase words,
"mode": "light"|"dark", "palette": {"background","surface","text","muted","border"} as #rrggbb, "brand": {"primary","secondary","accent"} as #rrggbb,
"headingFont": a Google Font (never Inter, Roboto, Open Sans or Poppins), "headingWeights": number[], "bodyFont": a Google Font, "bodyWeights": number[],
"spacing": one of sd|sa|bc|rf|tt|ge|cd|an|pw, "motion": one of sn|sm|de|bo|mi|el|cr|we, "personality": short phrase}.
Rules: text must have at least 7:1 contrast against both background and surface; muted text 4.5:1; avoid indigo-to-violet brand pairs and generic tech blue; every preset must look clearly different from the others. Theme: ${theme}`;

const res = await fetch(url, {
  method: "POST",
  headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
  body: JSON.stringify({ model, max_tokens: 6000, temperature: 0.9, messages: [{ role: "system", content: system }, { role: "user", content: "Draft the presets now." }] }),
});
if (!res.ok) {
  console.error(`Model request failed (${res.status}).`);
  process.exit(1);
}
const text = (await res.json()).choices?.[0]?.message?.content ?? "";
const start = text.indexOf("[");
const end = text.lastIndexOf("]");
let drafts;
try {
  drafts = JSON.parse(text.slice(start, end + 1));
} catch {
  console.error("Could not parse the model's answer as JSON.");
  process.exit(1);
}

const existingIds = new Set(DESIGN_PRESETS.map((p) => p.id));
const accepted = [];
for (const d of Array.isArray(drafts) ? drafts : []) {
  try {
    if (existingIds.has(d.id)) throw new Error("id already exists");
    const preset = draftToPreset(d);
    const issues = auditPreset(preset);
    if (issues.length) throw new Error(issues.map((i) => i.message).join(" "));
    if (findDuplicatePalettes([...DESIGN_PRESETS, ...accepted.map((a) => a.preset), preset]).length) throw new Error("duplicate palette");
    accepted.push({ d, preset });
  } catch (err) {
    console.log(`REJECTED ${d?.id ?? "(no id)"}: ${err.message}`);
  }
}

console.log(`\n${accepted.length} of ${Array.isArray(drafts) ? drafts.length : 0} drafts passed the audit. Review each one by eye before adding.\n`);
for (const { d } of accepted) {
  const p = d.palette;
  const row = [d.id, d.name, d.inspiredBy, d.moods, d.industries, d.mode, [p.background, p.surface, p.text, p.muted, p.border], [d.brand.primary, d.brand.secondary, d.brand.accent], [d.headingFont, d.headingWeights], [d.bodyFont, d.bodyWeights], d.spacing, d.motion, d.personality];
  console.log(`  ${JSON.stringify(row)},`);
}
