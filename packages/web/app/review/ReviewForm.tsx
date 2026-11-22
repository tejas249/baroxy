"use client";

import { useEffect, useState } from "react";
import { track } from "@vercel/analytics";
import { CircleNotch, MagnifyingGlass } from "@phosphor-icons/react";
import { aiStatus, callAi } from "../../lib/aiClient";

interface Finding {
  line: number | null;
  issue: string;
  fix: string;
}

export function ReviewForm() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [audience, setAudience] = useState("");
  const [mood, setMood] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [findings, setFindings] = useState<Finding[] | null>(null);

  useEffect(() => {
    aiStatus().then(setEnabled);
  }, []);

  async function submit() {
    setBusy(true);
    setError(null);
    setFindings(null);
    try {
      const withBrief = name.trim() && industry.trim();
      const res = await callAi<{ findings: Finding[] }>({
        action: "review",
        code,
        ...(withBrief ? { name, industry, audience: audience || "general users", mood } : {}),
      });
      setFindings(res.findings);
      track("ai_review", { findings: res.findings.length });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  if (enabled === false) {
    return (
      <p className="sub">
        The AI review isn&apos;t switched on for this deployment yet. The rule-based check is available now:{" "}
        <code>npx @baroxy/cli check</code>.
      </p>
    );
  }

  return (
    <div className="review">
      <label className="review-label" htmlFor="review-code">
        Paste a component or page (up to 8,000 characters)
      </label>
      <textarea
        id="review-code"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        rows={12}
        spellCheck={false}
        placeholder={'export function Hero() {\n  return <h1>Unlock the power of your data</h1>;\n}'}
        maxLength={8000}
      />
      <details>
        <summary>Check it against my project (optional)</summary>
        <div className="review-brief">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Project name" aria-label="Project name" />
          <input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Industry" aria-label="Industry" />
          <input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Audience" aria-label="Audience" />
          <input value={mood} onChange={(e) => setMood(e.target.value)} placeholder="Mood, comma separated" aria-label="Mood" />
        </div>
      </details>
      <p className="preview-caption">
        Your code is sent to an AI model to be reviewed and is not stored. Don&apos;t paste secrets.
      </p>
      <button type="button" className="cta-button" disabled={busy || code.trim().length < 20 || enabled === null} onClick={submit}>
        {busy ? <CircleNotch size={16} weight="bold" className="spin" /> : <MagnifyingGlass size={16} weight="bold" />}
        {busy ? "Reviewing..." : "Review my code"}
      </button>

      {error && <p className="error" role="alert">{error}</p>}
      {findings && findings.length === 0 && <p className="sub">No design issues found. Nice.</p>}
      {findings && findings.length > 0 && (
        <ol className="findings">
          {findings.map((f, i) => (
            <li key={i}>
              <strong>
                {f.line ? `Line ${f.line}: ` : ""}
                {f.issue}
              </strong>
              <span>{f.fix}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
