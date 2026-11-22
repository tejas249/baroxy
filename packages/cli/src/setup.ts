import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const START = "<!-- baroxy:start -->";
const END = "<!-- baroxy:end -->";

export function agentBlock(outDir: string): string {
  return `${START}
## Design (Baroxy Design DNA)

Follow \`${outDir}/STYLE_CONTRACT.md\` for every UI change. It is binding, not a suggestion.
Use the tokens in \`${outDir}/tokens.css\` instead of hard-coded colors, fonts or radii.
Run \`npx @baroxy/cli check\` before finishing; fix every error it reports.
${END}
`;
}

/** Inserts or refreshes the Baroxy block in a markdown instructions file. Idempotent. */
export function upsertBlock(existing: string | null, block: string): string {
  if (existing === null) return block;
  const s = existing.indexOf(START);
  const e = existing.indexOf(END);
  if (s !== -1 && e > s) return existing.slice(0, s) + block.trimEnd() + existing.slice(e + END.length);
  return `${existing.replace(/\s*$/, "")}\n\n${block}`;
}

async function readIfExists(file: string): Promise<string | null> {
  try {
    return await readFile(file, "utf8");
  } catch {
    return null;
  }
}

/**
 * Makes sure the agent instructions reference the contract. Updates CLAUDE.md and AGENTS.md when
 * they exist; if neither does, creates CLAUDE.md. Returns the files written.
 */
export async function wireAgentFiles(cwd: string, outDir: string): Promise<string[]> {
  const block = agentBlock(outDir);
  const targets = ["CLAUDE.md", "AGENTS.md"];
  const existing = await Promise.all(targets.map((t) => readIfExists(path.join(cwd, t))));
  const written: string[] = [];
  for (let i = 0; i < targets.length; i++) {
    if (existing[i] === null && !(i === 0 && existing.every((x) => x === null))) continue;
    await writeFile(path.join(cwd, targets[i]), upsertBlock(existing[i], block), "utf8");
    written.push(targets[i]);
  }
  return written;
}
