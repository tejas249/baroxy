import { NextResponse } from "next/server";
import { generateDesignDNA, toStyleContractMarkdown, toCSSVariables, toTailwindTokens } from "@baroxy/core";
import { checkRateLimit, clientKey } from "../../../lib/rateLimit";
import { readJsonObject } from "../../../lib/http";
import { parseBrief } from "../../../lib/brief";
import { validateBrief } from "../../../lib/moderation";
import {
  AiError,
  PROMPTS,
  aiEnabled,
  callModel,
  cleanList,
  cleanString,
  dnaSummary,
  extractJson,
  safeCopyLine,
} from "../../../lib/llm";

// Every call costs money, so limits are much tighter than /api/generate: a per-client burst limit
// plus a best-effort daily ceiling per instance. A durable global cap belongs in the platform
// (AI Gateway budgets) -- these just stop a casual loop.
const LIMIT = 8;
const WINDOW_MS = 60_000;
// Free provider tiers allow roughly 1,000 requests/day, so stay below that unless raised via env.
const DAILY_CAP = Number.parseInt(process.env.AI_DAILY_CAP ?? "", 10) || 400;
let day = new Date().toDateString();
let used = 0;

function underDailyCap(): boolean {
  const today = new Date().toDateString();
  if (today !== day) {
    day = today;
    used = 0;
  }
  return used++ < DAILY_CAP;
}

export function GET() {
  return NextResponse.json({ enabled: aiEnabled() });
}

function fail(error: string, status: number, headers?: Record<string, string>) {
  return NextResponse.json({ error }, { status, headers });
}

export async function POST(request: Request) {
  if (!aiEnabled()) return fail("AI features are not enabled on this deployment.", 503);

  const rate = checkRateLimit(`ai:${clientKey(request)}`, LIMIT, WINDOW_MS);
  if (!rate.allowed) {
    return fail("Too many AI requests. Please wait a moment.", 429, { "Retry-After": String(rate.retryAfter) });
  }
  if (!underDailyCap()) return fail("AI features have hit today's limit. Please try again tomorrow.", 503);

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  try {
    switch (body.action) {
      case "parse": {
        const text = cleanString(body.text, 400);
        if (text.length < 8) return fail("Describe your project in a sentence or two.", 400);
        const json = extractJson(await callModel(PROMPTS.parse, `<project>${text}</project>`, 400));
        if (!json) throw new AiError("Could not understand the AI answer. Try rephrasing.");
        const brief = parseBrief({
          name: cleanString(json.name, 80),
          industry: cleanString(json.industry, 100),
          audience: cleanString(json.audience, 100),
          mood: cleanList(json.mood, 5, 30),
          references: cleanList(json.references, 3, 40),
        });
        const problem = validateBrief(brief);
        if (problem) return fail(problem, 422);
        return NextResponse.json({ brief });
      }

      case "refine": {
        const brief = parseBrief(body);
        const instruction = cleanString(body.instruction, 200);
        if (instruction.length < 3) return fail('Say what to change, e.g. "warmer" or "less corporate".', 400);
        const json = extractJson(
          await callModel(
            PROMPTS.refine,
            `<current mood="${brief.mood.join(", ")}" references="${(brief.references ?? []).join(", ")}"/>\n<instruction>${instruction}</instruction>`,
            300
          )
        );
        if (!json) throw new AiError("Could not understand the AI answer. Try rephrasing.");
        const next = parseBrief({
          ...brief,
          mood: cleanList(json.mood, 5, 30),
          references: cleanList(json.references, 3, 40),
          variant: json.reroll === true ? (brief.variant ?? 0) + 1 : brief.variant,
        });
        const problem = validateBrief(next);
        if (problem) return fail(problem, 422);
        const dna = generateDesignDNA(next);
        return NextResponse.json({
          brief: next,
          dna,
          markdown: toStyleContractMarkdown(dna),
          css: toCSSVariables(dna),
          tailwind: toTailwindTokens(dna),
        });
      }

      case "copy":
      case "explain": {
        const brief = parseBrief(body);
        const problem = validateBrief(brief);
        if (problem) return fail(problem, 400);
        // The design is regenerated server-side from the brief; a client-supplied DNA is never trusted.
        const summary = dnaSummary(generateDesignDNA(brief));
        if (body.action === "explain") {
          const json = extractJson(await callModel(PROMPTS.explain, `<design>\n${summary}\n</design>`, 250));
          const explanation = cleanString(json?.explanation, 500);
          if (!explanation) throw new AiError("Could not understand the AI answer.");
          return NextResponse.json({ explanation });
        }
        const json = extractJson(await callModel(PROMPTS.copy, `<design>\n${summary}\n</design>`, 400));
        if (!json) throw new AiError("Could not understand the AI answer.");
        const copy = {
          headline: safeCopyLine(json.headline, 90),
          subhead: safeCopyLine(json.subhead, 180),
          cta: safeCopyLine(json.cta, 30),
          empty_state: safeCopyLine(json.empty_state, 140),
          error_message: safeCopyLine(json.error_message, 140),
        };
        if (!Object.values(copy).some(Boolean)) throw new AiError("The AI answer was unusable. Please try again.");
        return NextResponse.json({ copy });
      }

      case "review": {
        const code = typeof body.code === "string" ? body.code : "";
        if (code.trim().length < 20) return fail("Paste a component or page to review.", 400);
        if (code.length > 8000) return fail("Please paste up to 8,000 characters at a time.", 413);
        const hasBrief = typeof body.name === "string" && body.name.trim();
        let contract = "No design contract supplied; review against general AI-tell patterns only.";
        if (hasBrief) {
          const brief = parseBrief(body);
          const problem = validateBrief(brief);
          if (problem) return fail(problem, 400);
          contract = dnaSummary(generateDesignDNA(brief));
        }
        const numbered = code
          .split(/\r?\n/)
          .map((l, i) => `${i + 1}: ${l}`)
          .join("\n");
        const json = extractJson(
          await callModel(PROMPTS.review, `<contract>\n${contract}\n</contract>\n<code>\n${numbered}\n</code>`, 900)
        );
        if (!json || !Array.isArray(json.findings)) throw new AiError("Could not understand the AI answer.");
        const findings = (json.findings as unknown[])
          .slice(0, 8)
          .map((f) => {
            const o = (f && typeof f === "object" ? f : {}) as Record<string, unknown>;
            const line = typeof o.line === "number" && Number.isInteger(o.line) && o.line > 0 ? o.line : null;
            return { line, issue: cleanString(o.issue, 160), fix: cleanString(o.fix, 180) };
          })
          .filter((f) => f.issue);
        return NextResponse.json({ findings });
      }

      default:
        return fail("Unknown action.", 400);
    }
  } catch (err) {
    if (err instanceof AiError) return fail(err.message, err.status);
    console.error("ai: unexpected failure", err instanceof Error ? err.message : String(err));
    return fail("Something went wrong. Please try again.", 500);
  }
}
