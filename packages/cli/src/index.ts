#!/usr/bin/env node
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { parseArgs } from "node:util";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  generateDesignDNA,
  toStyleContractMarkdown,
  toCSSVariables,
  toTailwindTokens,
  toComponentCSS,
  type DesignBrief,
  type DesignDNA,
} from "@baroxy/core";
import { wireAgentFiles } from "./setup.js";
import { checkPaths } from "./check.js";

const HELP = `baroxy: lock your project's design identity for AI coding agents

Usage
  npx @baroxy/cli [generate] [options]   Generate a Design DNA and write it to ./design-dna
  npx @baroxy/cli check [paths...]       Fail if code drifts from the Design DNA
  npx @baroxy/cli review <file> --yes-send-code
                                         AI review of one file (sends its text to baroxy.xyz)

Generate options
  --name <text>  --industry <text>  --audience <text>  --mood "a, b"  --references "A, B"
  --take <n>     Pick another take for the same brief (default 0)
  --out <dir>    Output directory (default design-dna)
  --no-agent     Do not add the contract to CLAUDE.md / AGENTS.md

Check options
  --dna <file>   Path to design-dna.json (default design-dna/design-dna.json)
  --warn-only    Report problems but exit 0
`;

function splitList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

async function promptForMissing(flags: Partial<Record<"name" | "industry" | "audience" | "mood" | "references", string>>) {
  const rl = createInterface({ input: stdin, output: stdout });
  const ask = async (question: string, fallback = "") => {
    const answer = (await rl.question(`${question} `)).trim();
    return answer || fallback;
  };

  console.log("\nBaroxy: generate a Design DNA for your project\n");

  const name = flags.name ?? (await ask("Project name:"));
  const industry = flags.industry ?? (await ask("Industry / category:"));
  const audience = flags.audience ?? (await ask("Target audience:", "general users"));
  const mood = flags.mood ?? (await ask("Mood (comma-separated, e.g. energetic, bold):", "modern"));
  const references = flags.references ?? (await ask("Reference brands/sites (comma-separated, optional):"));

  rl.close();
  return { name, industry, audience, mood, references };
}

async function runGenerate(argv: string[]) {
  const { values } = parseArgs({
    args: argv,
    options: {
      name: { type: "string" },
      industry: { type: "string" },
      audience: { type: "string" },
      mood: { type: "string" },
      references: { type: "string" },
      take: { type: "string" },
      out: { type: "string" },
      "no-agent": { type: "boolean" },
    },
    strict: false,
  });

  const hasAllRequired = values.name && values.industry && values.audience;
  // Only prompt when required fields are missing AND we're attached to a real terminal; piped
  // stdin is unreliable for sequential readline questions, so scripted runs use the defaults.
  const resolved =
    !hasAllRequired && stdin.isTTY
      ? await promptForMissing(values as Record<string, string>)
      : {
          name: (values.name as string) ?? "Untitled Project",
          industry: (values.industry as string) ?? "general",
          audience: (values.audience as string) ?? "general users",
          mood: (values.mood as string) ?? "modern",
          references: (values.references as string) ?? "",
        };

  const take = Number.parseInt((values.take as string) ?? "0", 10);
  const brief: DesignBrief = {
    name: resolved.name,
    industry: resolved.industry,
    audience: resolved.audience,
    mood: splitList(resolved.mood),
    references: splitList(resolved.references),
    ...(Number.isInteger(take) && take > 0 ? { variant: Math.min(take, 99) } : {}),
  };

  const dna = generateDesignDNA(brief);
  const outName = (values.out as string) || "design-dna";
  const outDir = path.join(process.cwd(), outName);
  await mkdir(outDir, { recursive: true });

  await writeFile(path.join(outDir, "STYLE_CONTRACT.md"), toStyleContractMarkdown(dna), "utf8");
  await writeFile(path.join(outDir, "tokens.css"), toCSSVariables(dna), "utf8");
  await writeFile(path.join(outDir, "tailwind.tokens.js"), toTailwindTokens(dna), "utf8");
  await writeFile(path.join(outDir, "components.css"), toComponentCSS(dna), "utf8");
  await writeFile(path.join(outDir, "design-dna.json"), JSON.stringify(dna, null, 2), "utf8");

  const rel = path.relative(process.cwd(), outDir) || ".";
  console.log(`\nDesign DNA "${dna.preset.name}" generated in ${rel}/`);
  console.log(`  - STYLE_CONTRACT.md   binding rules for your agent`);
  console.log(`  - tokens.css          CSS variables (import this in your global stylesheet)`);
  console.log(`  - tailwind.tokens.js  merge into theme.extend in tailwind.config.js`);
  console.log(`  - components.css      buttons, inputs, cards and badges built on the tokens`);
  console.log(`  - design-dna.json     raw data, seed ${dna.seed}`);

  if (!values["no-agent"]) {
    const written = await wireAgentFiles(process.cwd(), rel);
    console.log(`\nAdded the contract to ${written.join(" and ")} so your agent follows it every session.`);
  }
  console.log(`\nNext: import ${rel}/tokens.css, then run \`npx @baroxy/cli check\` to catch drift.\n`);
}

async function runCheck(argv: string[]) {
  const { values, positionals } = parseArgs({
    args: argv,
    options: { dna: { type: "string" }, "warn-only": { type: "boolean" } },
    allowPositionals: true,
    strict: false,
  });
  const dnaPath = path.resolve(process.cwd(), (values.dna as string) || "design-dna/design-dna.json");
  let dna: DesignDNA;
  try {
    dna = JSON.parse(await readFile(dnaPath, "utf8")) as DesignDNA;
  } catch {
    console.error(`Could not read ${path.relative(process.cwd(), dnaPath)}. Run \`npx @baroxy/cli\` first to generate a Design DNA.`);
    process.exit(2);
  }

  const targets = positionals.length ? positionals : ["."];
  const { violations, files } = await checkPaths(targets, dna, process.cwd());
  const errors = violations.filter((v) => v.severity === "error");
  const warns = violations.length - errors.length;

  for (const v of violations.slice(0, 200)) {
    console.log(`${v.file}:${v.line}  ${v.severity}  ${v.rule}  ${v.message}`);
  }
  if (violations.length > 200) console.log(`...and ${violations.length - 200} more`);
  console.log(`\nChecked ${files} files against "${dna.preset.name}": ${errors.length} error(s), ${warns} warning(s).`);
  if (errors.length && !values["warn-only"]) process.exit(1);
}

async function runReview(argv: string[]) {
  const { values, positionals } = parseArgs({
    args: argv,
    options: { "yes-send-code": { type: "boolean" }, dna: { type: "string" }, url: { type: "string" } },
    allowPositionals: true,
    strict: false,
  });
  const file = positionals[0];
  if (!file) {
    console.error("Usage: baroxy review <file> --yes-send-code");
    process.exit(2);
  }
  if (!values["yes-send-code"]) {
    console.error("This sends the file's text to baroxy.xyz and an AI model for review. Re-run with --yes-send-code to confirm. Do not use it on files containing secrets.");
    process.exit(2);
  }
  const code = await readFile(path.resolve(process.cwd(), file), "utf8").catch(() => null);
  if (code === null) {
    console.error(`Could not read ${file}`);
    process.exit(2);
  }
  // Include the project's brief when a Design DNA exists, so the review checks against it.
  let brief: Record<string, unknown> = {};
  try {
    const dna = JSON.parse(await readFile(path.resolve(process.cwd(), (values.dna as string) || "design-dna/design-dna.json"), "utf8")) as DesignDNA;
    brief = { ...dna.brief };
  } catch {
    /* no DNA yet: general review */
  }
  const base = ((values.url as string) || "https://baroxy.xyz").replace(/\/+$/, "");
  const res = await fetch(`${base}/api/ai`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "review", code: code.slice(0, 8000), ...brief }),
  });
  const data = (await res.json().catch(() => null)) as { findings?: { line: number | null; issue: string; fix: string }[]; error?: string } | null;
  if (!res.ok || !data?.findings) {
    console.error(data?.error ?? `Review failed (${res.status})`);
    process.exit(1);
  }
  if (code.length > 8000) console.log("Note: only the first 8,000 characters were reviewed.");
  if (data.findings.length === 0) return console.log("No design issues found.");
  for (const f of data.findings) console.log(`${file}${f.line ? `:${f.line}` : ""}  ${f.issue}\n    -> ${f.fix}`);
  process.exit(1);
}

async function main() {
  const [first, ...rest] = process.argv.slice(2);
  if (first === "-h" || first === "--help" || first === "help") return console.log(HELP);
  if (first === "check") return runCheck(rest);
  if (first === "review") return runReview(rest);
  if (first === "generate" || first === "init") return runGenerate(rest);
  return runGenerate(first === undefined ? [] : [first, ...rest]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
