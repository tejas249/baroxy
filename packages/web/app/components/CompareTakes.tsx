"use client";

import { Check } from "@phosphor-icons/react";
import { DesignSample } from "./DesignSample";
import type { GenerateResult } from "./DnaPreview";

/** Three takes of the same brief side by side, so choosing is a comparison, not a guess. */
export interface Take {
  result: GenerateResult;
  variant: number;
}

export function CompareTakes({
  takes,
  currentVariant,
  name,
  onPick,
}: {
  takes: Take[];
  currentVariant: number;
  name: string;
  onPick: (take: GenerateResult, variant: number) => void;
}) {
  return (
    <div className="compare-takes" role="list" aria-label="Compare takes">
      {takes.map(({ result: t, variant }, i) => {
        const current = variant === currentVariant;
        return (
          <div className={`take ${current ? "take--current" : ""}`} role="listitem" key={variant}>
            <DesignSample name={t.dna.brief.name || name} colors={t.dna.colors} typography={t.dna.typography} spacing={t.dna.spacing} motion={t.dna.motion} />
            <h4>{t.dna.preset.name}</h4>
            <small>
              {t.dna.typography.heading.family} · {t.dna.colors.mode} · {t.dna.tokens?.surface.style ?? "soft"}
            </small>
            <button type="button" disabled={current} onClick={() => onPick(t, variant)} aria-label={`Use take ${i + 1}: ${t.dna.preset.name}`}>
              {current ? (
                <>
                  <Check size={14} weight="bold" /> Current
                </>
              ) : (
                "Use this take"
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
