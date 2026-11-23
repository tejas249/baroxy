"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { toCSSVariables, type DesignDNA } from "@baroxy/core";

type Layout = "landing" | "dashboard" | "pricing" | "form";
const LAYOUTS: { id: Layout; label: string }[] = [
  { id: "landing", label: "Landing" },
  { id: "dashboard", label: "Dashboard" },
  { id: "pricing", label: "Pricing" },
  { id: "form", label: "Sign in" },
];

/** Reads the real exported CSS variables back into a style object, so the preview uses exactly what users download. */
function varsFrom(dna: DesignDNA): CSSProperties {
  const css = toCSSVariables(dna);
  const out: Record<string, string> = {};
  for (const m of css.matchAll(/--([\w-]+):\s*([^;]+);/g)) out[`--${m[1]}`] = m[2].trim();
  return out as CSSProperties;
}

export function LayoutShowcase({ dna }: { dna: DesignDNA }) {
  const [layout, setLayout] = useState<Layout>("landing");
  const style = useMemo(() => varsFrom(dna), [dna]);
  const name = dna.brief.name || "Your product";
  const audience = (dna.brief.audience || "everyone").trim();
  const tone = dna.brief.mood[0] || "considered";
  // Copy is built from the user's own brief, so previews differ per project and never read as boilerplate.
  const headline = `${name}, made for ${audience.charAt(0).toLowerCase()}${audience.slice(1)}.`;
  const subhead = `A ${tone} ${(dna.brief.industry || "product").toLowerCase()} experience, styled with ${dna.preset.name}.`;

  return (
    <div className="ls-wrap">
      <div className="ls-tabs" role="tablist" aria-label="Preview layout">
        {LAYOUTS.map((l) => (
          <button key={l.id} role="tab" type="button" aria-selected={layout === l.id} onClick={() => setLayout(l.id)}>
            {l.label}
          </button>
        ))}
      </div>

      <div className={`ls ls--${dna.tokens.surface.style}`} style={style}>
        {layout === "landing" && (
          <div className="ls-landing">
            <nav className="ls-nav">
              <strong>{name}</strong>
              <span>Product</span>
              <span>Pricing</span>
              <span>Docs</span>
              <button type="button" className="ls-btn ls-btn--primary ls-btn--sm">Get started</button>
            </nav>
            <header className="ls-hero">
              <span className="ls-badge">New · {dna.preset.name}</span>
              <h4>{headline}</h4>
              <p>{subhead}</p>
              <div className="ls-row">
                <button type="button" className="ls-btn ls-btn--primary">Start free</button>
                <button type="button" className="ls-btn ls-btn--secondary">See how it works</button>
              </div>
            </header>
            <div className="ls-bento">
              <div className="ls-card ls-bento-a">
                <span className="ls-badge">Overview</span>
                <h5>One source of truth</h5>
                <p>Tokens flow from design to code without drift.</p>
                <div className="ls-bars" aria-hidden="true">
                  {[40, 64, 52, 78, 90, 70, 96].map((h, i) => (
                    <i key={i} style={{ height: `${h}%` }} />
                  ))}
                </div>
              </div>
              <div className="ls-card ls-bento-b">
                <h5>98%</h5>
                <p>of components on-brand</p>
              </div>
              <div className="ls-card ls-bento-c ls-card--brand">
                <h5>Ship faster</h5>
                <p>Agents follow the contract.</p>
              </div>
            </div>
          </div>
        )}

        {layout === "dashboard" && (
          <div className="ls-dash">
            <aside>
              <strong>{name}</strong>
              {["Overview", "Customers", "Revenue", "Settings"].map((x, i) => (
                <span key={x} className={i === 0 ? "is-active" : ""}>{x}</span>
              ))}
            </aside>
            <section>
              <div className="ls-stats">
                {[["Revenue", "$48.2k", "+12%"], ["Active users", "3,481", "+4%"], ["Churn", "1.8%", "-0.3%"]].map(([k, v, d]) => (
                  <div className="ls-card" key={k}>
                    <small>{k}</small>
                    <h5>{v}</h5>
                    <span className="ls-badge">{d}</span>
                  </div>
                ))}
              </div>
              <div className="ls-card ls-table">
                {[["Acme Co.", "Paid", "$1,200"], ["Northwind", "Pending", "$640"], ["Globex", "Paid", "$2,950"]].map(([a, b, c]) => (
                  <div key={a}>
                    <span>{a}</span>
                    <span className={b === "Paid" ? "ls-pill ls-pill--ok" : "ls-pill ls-pill--warn"}>{b}</span>
                    <span>{c}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {layout === "pricing" && (
          <div className="ls-pricing">
            {[["Starter", "$0", "For trying it out"], ["Pro", "$24", "For growing teams"], ["Scale", "$99", "For everyone else"]].map(([t, p, d], i) => (
              <div key={t} className={`ls-card ls-plan ${i === 1 ? "ls-plan--featured" : ""}`}>
                {i === 1 && <span className="ls-badge">Most popular</span>}
                <h5>{t}</h5>
                <div className="ls-price">{p}<small>/mo</small></div>
                <p>{d}</p>
                <button type="button" className={`ls-btn ${i === 1 ? "ls-btn--primary" : "ls-btn--secondary"}`}>Choose {t}</button>
              </div>
            ))}
          </div>
        )}

        {layout === "form" && (
          <div className="ls-form-wrap">
            <div className="ls-card ls-form">
              <h5>Welcome back</h5>
              <p>Sign in to {name}.</p>
              <label>Email<input className="ls-input" placeholder="you@company.com" readOnly /></label>
              <label>Password<input className="ls-input" placeholder="••••••••" type="password" readOnly /></label>
              <label className="ls-check"><input type="checkbox" defaultChecked readOnly /> Keep me signed in</label>
              <button type="button" className="ls-btn ls-btn--primary ls-btn--block">Sign in</button>
              <a href="#forgot" onClick={(e) => e.preventDefault()}>Forgot your password?</a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
