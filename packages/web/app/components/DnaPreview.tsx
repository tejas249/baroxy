"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { DownloadSimple, FileZip, Copy, Check, Moon, Sun, LinkSimple } from "@phosphor-icons/react";
import { track } from "@vercel/analytics";
import { deriveTokens, TONAL_STEPS, toComponentCSS, type DesignDNA } from "@baroxy/core";
import { DesignSample } from "./DesignSample";
import { LayoutShowcase } from "./LayoutShowcase";
import { buildZip, contrastRatio, deriveAlternateColors, exportFiles, toAgentRules, toFigmaTokens, toShadcnTheme } from "../../lib/exports";

export interface GenerateResult {
  dna: DesignDNA;
  markdown: string;
  css: string;
  tailwind: string;
}

export function download(filename: string, content: string | Uint8Array, type = "text/plain") {
  const blob = new Blob([content as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function BlockTitle({ n, children }: { n: string; children: ReactNode }) {
  return (
    <h3 className="block-title">
      <span>{n}</span>
      {children}
    </h3>
  );
}

export function DnaPreview({ result, children, onShareClick }: { result: GenerateResult; children?: ReactNode; onShareClick?: () => void }) {
  const { dna } = result;
  const { colors } = dna;
  const roles: { label: string; value: string }[] = [
    { label: "Background", value: colors.background },
    { label: "Surface", value: colors.surface },
    { label: "Text", value: colors.text },
    { label: "Muted", value: colors.muted },
    { label: "Border", value: colors.border },
    { label: "Primary", value: colors.primary },
    { label: "Secondary", value: colors.secondary },
    { label: "Accent", value: colors.accent },
    { label: "Success", value: colors.success },
    { label: "Warning", value: colors.warning },
    { label: "Danger", value: colors.danger },
  ];
  const [altCanvas, setAltCanvas] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const [barVisible, setBarVisible] = useState(false);
  // The quick-action bar floats while any part of the result is on screen, then gets out of the way.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setBarVisible(entry.isIntersecting), { rootMargin: "-120px 0px -80px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const sampleColors = altCanvas ? deriveAlternateColors(colors) : colors;
  const showcaseDna: DesignDNA = altCanvas && dna.tokens
    ? { ...dna, colors: sampleColors, tokens: deriveTokens(sampleColors, dna.tokens.surface.style, dna.spacing, dna.typography) }
    : dna;
  async function copyRules() {
    try {
      await navigator.clipboard.writeText(toAgentRules(dna));
      setCopiedRules(true);
      track("copy_rules", { from: "bar" });
      setTimeout(() => setCopiedRules(false), 2000);
    } catch {
      setCopiedRules(false);
    }
  }
  const otherMode = colors.mode === "light" ? "dark" : "light";
  const fontLinks = Array.from(new Set([dna.typography.heading.googleFontUrl, dna.typography.body.googleFontUrl]));

  return (
    <section className="preview" ref={sectionRef}>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      {fontLinks.map((href) => (
        <link rel="stylesheet" href={href} key={href} />
      ))}

      <div className="preview-head">
        <p className="preview-eyebrow">
          Preset / {dna.preset.name} <span className="version-tag">@baroxy/core@{dna.coreVersion}</span>
        </p>
        <h2>{dna.brief.name}</h2>
        <p className="preview-why">{dna.rationale}</p>
      </div>

      <div className="canvas-toggle" role="group" aria-label="Preview canvas">
        <button type="button" aria-pressed={!altCanvas} onClick={() => setAltCanvas(false)}>
          {colors.mode === "light" ? <Sun size={14} weight="bold" /> : <Moon size={14} weight="bold" />} {colors.mode} (designed)
        </button>
        <button type="button" aria-pressed={altCanvas} onClick={() => setAltCanvas(true)}>
          {otherMode === "light" ? <Sun size={14} weight="bold" /> : <Moon size={14} weight="bold" />} {otherMode} (derived)
        </button>
      </div>
      <DesignSample
        size="full"
        name={dna.brief.name}
        colors={sampleColors}
        typography={dna.typography}
        spacing={dna.spacing}
        motion={dna.motion}
      />
      <p className="preview-caption">
        Live sample rendered with your tokens: {dna.typography.heading.family}, {dna.colors.mode} canvas, {dna.spacing.name.toLowerCase()} radius, {dna.motion.name.toLowerCase()} motion. Hover the buttons.
      </p>

      <div className={`action-bar ${barVisible ? "action-bar--on" : ""}`} role="toolbar" aria-label="Quick actions">
        <button type="button" className="action-bar-main" onClick={() => { download("design-dna.zip", buildZip(exportFiles(result)), "application/zip"); track("download", { file: "zip", from: "bar" }); }}>
          <FileZip size={16} weight="bold" /> Download all
        </button>
        <button type="button" onClick={copyRules}>
          {copiedRules ? <Check size={16} weight="bold" /> : <Copy size={16} weight="duotone" />} {copiedRules ? "Copied" : "Copy rules"}
        </button>
        {onShareClick && (
          <button type="button" onClick={onShareClick}>
            <LinkSimple size={16} weight="duotone" /> Share
          </button>
        )}
      </div>

      <div className="three-steps">
        <h3>Use it in 3 steps</h3>
        <ol>
          <li>
            <strong>Download</strong> everything as one zip and unzip it into your project as <code>design-dna/</code>.
          </li>
          <li>
            <strong>Import</strong> the tokens in your global stylesheet:
            <code>@import &quot;./design-dna/tokens.css&quot;;</code>
          </li>
          <li>
            <strong>Tell your agent</strong> to follow it: paste <code>AGENT_RULES.md</code> into <code>CLAUDE.md</code>, then run{" "}
            <code>npx @baroxy/cli check</code>.
          </li>
        </ol>
      </div>

      {dna.tokens && (
        <details className="block block--fold" open>
          <summary><BlockTitle n="01">Real layouts</BlockTitle></summary>
          <p className="preview-caption">Your tokens on the screens people actually build. Toggle the canvas above to see the {otherMode} counterpart.</p>
          <LayoutShowcase dna={showcaseDna} />
        </details>
      )}

      <details className="block block--fold" open>
        <summary><BlockTitle n="02">Typography · {dna.typography.name}</BlockTitle></summary>
        <p
          style={{
            fontFamily: `"${dna.typography.heading.family}", sans-serif`,
            fontSize: "2.4rem",
            lineHeight: 1.1,
            fontWeight: dna.typography.heading.weights[dna.typography.heading.weights.length - 1],
            margin: "0 0 10px",
            overflowWrap: "anywhere",
          }}
        >
          {dna.brief.name || "Your heading, in this font"}
        </p>
        <p style={{ fontFamily: `"${dna.typography.body.family}", sans-serif`, margin: 0 }}>
          Body set in {dna.typography.body.family}. {dna.typography.personality}.
        </p>
      </details>

      <details className="block block--fold" open>
        <summary><BlockTitle n="03">Colour · {colors.mode} canvas</BlockTitle></summary>
        <div className="swatches">
          {roles.map((r) => (
            <div key={r.label} className="swatch">
              <div className="swatch-color" style={{ background: r.value }} />
              <span>{r.label}</span>
              <code>{r.value}</code>
            </div>
          ))}
        </div>
        <ul className="contrast-list" aria-label="Contrast checks">
          {[
            { label: "Text on background", fg: colors.text, bg: colors.background, min: 4.5 },
            { label: "Muted text on background", fg: colors.muted, bg: colors.background, min: 4.5 },
            { label: "Button text on primary", fg: colors.onPrimary, bg: colors.primary, min: 4.5 },
            { label: "Primary on background", fg: colors.primary, bg: colors.background, min: 3 },
          ].map((c) => {
            const ratio = contrastRatio(c.fg, c.bg);
            const pass = ratio >= c.min;
            return (
              <li key={c.label} className={pass ? "ok" : "warn"}>
                <span>{c.label}</span>
                <strong>{ratio.toFixed(1)}:1</strong>
                <em>{pass ? "Passes AA" : `Below AA (${c.min}:1)`}</em>
              </li>
            );
          })}
        </ul>
        <div className="neutral-row">
          {colors.neutral.map((c, i) => (
            <div key={i} className="neutral-chip" style={{ background: c }} title={c} />
          ))}
        </div>
      </details>

      <details className="block block--fold">
        <summary><BlockTitle n="04">Spacing &amp; radius · {dna.spacing.name}</BlockTitle></summary>
        <div className="scale-row">
          {dna.spacing.scale.map((v, i) => (
            <div key={i} className="scale-box" style={{ width: `${v * 16}px`, borderRadius: dna.spacing.radius.sm }} />
          ))}
        </div>
      </details>

      <details className="block block--fold">
        <summary><BlockTitle n="05">Motion · {dna.motion.name}</BlockTitle></summary>
        <MotionDemo easing={dna.motion.easing} duration={dna.motion.durations.base} accent={dna.colors.accent} />
      </details>

      <details className="block block--fold">
        <summary><BlockTitle n="06">Signature details (mandatory)</BlockTitle></summary>
        <ul>
          {dna.signatureDetails.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </details>

      <details className="block block--fold">
        <summary><BlockTitle n="07">Forbidden</BlockTitle></summary>
        <ul>
          {dna.forbidden.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </details>

      {dna.tokens && (
        <>
          <details className="block block--fold">
            <summary><BlockTitle n="08">Tonal scales</BlockTitle></summary>
            <p className="preview-caption">Eleven even steps per brand colour, generated in OKLCH. Your exact brand colour is kept at its natural step.</p>
            {(["primary", "secondary", "accent"] as const).map((k) => (
              <div className="scale-strip" key={k}>
                <span>{k}</span>
                <div>
                  {TONAL_STEPS.map((step) => (
                    <i key={step} style={{ background: dna.tokens.scales[k][step] }} title={`${k}-${step} ${dna.tokens.scales[k][step]}`} />
                  ))}
                </div>
              </div>
            ))}
          </details>

          <details className="block block--fold">
            <summary><BlockTitle n="09">Surface &amp; depth · {dna.tokens.surface.style}</BlockTitle></summary>
            <p className="preview-caption">{dna.tokens.surface.description}</p>
            <div className="elev-row" style={{ background: dna.tokens.gradients.mesh, backgroundColor: colors.background }}>
              {(["sm", "md", "lg", "xl"] as const).map((k) => (
                <div
                  key={k}
                  className="elev-card"
                  style={{
                    background: colors.surface,
                    color: colors.text,
                    borderRadius: dna.spacing.radius.md,
                    border: `${dna.tokens.surface.borderWidth} solid ${dna.tokens.surface.style === "brutal" ? colors.text : colors.border}`,
                    boxShadow: dna.tokens.elevation[k],
                  }}
                >
                  shadow-{k}
                </div>
              ))}
            </div>
            <div className="grad-row">
              <div style={{ background: dna.tokens.gradients.brand, color: colors.onPrimary, borderRadius: dna.spacing.radius.md }}>brand gradient</div>
              <div style={{ background: dna.tokens.gradients.glow, backgroundColor: colors.surface, color: colors.text, borderRadius: dna.spacing.radius.md, border: `1px solid ${colors.border}` }}>glow</div>
            </div>
          </details>

        </>
      )}

      <div className="downloads">
        <button
          className="downloads-all"
          onClick={() => {
            download("design-dna.zip", buildZip(exportFiles(result)), "application/zip");
            track("download", { file: "zip" });
          }}
        >
          <FileZip size={16} weight="bold" /> Download everything (.zip)
        </button>
        <button onClick={() => download("STYLE_CONTRACT.md", result.markdown)}>
          <DownloadSimple size={16} weight="bold" /> STYLE_CONTRACT.md
        </button>
        <button onClick={() => download("tokens.css", result.css)}>
          <DownloadSimple size={16} weight="bold" /> tokens.css
        </button>
        <button onClick={() => download("components.css", toComponentCSS(dna), "text/css")}>
          <DownloadSimple size={16} weight="bold" /> components.css
        </button>
        <button onClick={() => download("tailwind.tokens.js", result.tailwind)}>
          <DownloadSimple size={16} weight="bold" /> tailwind.tokens.js
        </button>
        <button onClick={() => download("shadcn-theme.css", toShadcnTheme(dna))}>
          <DownloadSimple size={16} weight="bold" /> shadcn-theme.css
        </button>
        <button onClick={() => download("figma-tokens.json", toFigmaTokens(dna), "application/json")}>
          <DownloadSimple size={16} weight="bold" /> figma-tokens.json
        </button>
        <button onClick={() => download("design-dna.json", JSON.stringify(dna, null, 2), "application/json")}>
          <DownloadSimple size={16} weight="bold" /> design-dna.json
        </button>
      </div>

      <details className="block block--fold">
        <summary><BlockTitle n="10">Paste into your agent</BlockTitle></summary>
        <p className="preview-caption">
          Add this to <code>CLAUDE.md</code>, <code>AGENTS.md</code> or <code>.cursorrules</code> (also in the zip as{" "}
          <code>AGENT_RULES.md</code>) so every session follows your Design DNA.
        </p>
        <pre className="rules-block">{toAgentRules(dna)}</pre>
        <button
          type="button"
          className="rules-copy"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(toAgentRules(dna));
              setCopiedRules(true);
              track("copy_rules");
              setTimeout(() => setCopiedRules(false), 2000);
            } catch {
              setCopiedRules(false);
            }
          }}
        >
          {copiedRules ? <Check size={14} weight="bold" /> : <Copy size={14} weight="duotone" />}
          {copiedRules ? "Copied!" : "Copy rules"}
        </button>
        <p className="preview-caption">
          Badge for your README: <code>[![Designed with Baroxy](https://img.shields.io/badge/design-Baroxy-black)](https://baroxy.xyz)</code>
        </p>
      </details>

      {children}
    </section>
  );
}

function MotionDemo({ easing, duration, accent }: { easing: string; duration: string; accent: string }) {
  const [moved, setMoved] = useState(false);
  return (
    <button
      className="motion-demo"
      onClick={() => setMoved((m) => !m)}
      style={{
        transform: moved ? "translateX(140px)" : "translateX(0)",
        transition: `transform ${duration} ${easing}`,
        background: accent,
      }}
    >
      click me
    </button>
  );
}
