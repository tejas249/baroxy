# @baroxy/cli

Generate a [Baroxy](https://baroxy.xyz) Design DNA from your terminal and write it straight into your project.

```bash
npx @baroxy/cli --name Acme --industry fintech --audience "solo founders" --mood trustworthy,modern
```

Run without flags in an interactive terminal and it will prompt you instead. Either way it writes into `./design-dna/` in the current directory:

- `STYLE_CONTRACT.md` — the human/agent-readable rules. Paste a reference to it into your project's `CLAUDE.md` or `AGENTS.md` so every coding-agent session is bound by it.
- `tokens.css` — CSS custom properties.
- `tailwind.tokens.js` — a Tailwind theme extension.
- `design-dna.json` — the raw data.

The same inputs always produce the same output for a given `@baroxy/cli`/`@baroxy/core` version — nothing here is random per run. If you need a brief to keep producing the exact result you built against, pin that version instead of relying on `npx` fetching latest; see [`@baroxy/core`'s CHANGELOG](https://github.com/tejas249/baroxy/blob/main/packages/core/CHANGELOG.md) for the determinism policy. Every run also writes the core version into `design-dna.json` and the top of `STYLE_CONTRACT.md`.

Source: [github.com/tejas249/baroxy](https://github.com/tejas249/baroxy)


## Keep your agent on-brand

Generate once, then guard it:

```bash
npx @baroxy/cli --name Acme --industry fintech --audience founders --mood bold
npx @baroxy/cli check            # exits 1 on off-palette colors, default AI fonts, purple gradients
```

`generate` also adds a short block to `CLAUDE.md` / `AGENTS.md` (creating `CLAUDE.md` if neither exists) so
your agent reads the contract every session. Re-running it refreshes that block instead of duplicating it.
Add `/* baroxy-ignore */` to a line to skip it. Pass `--take 1` for another preset for the same brief.

### In CI

```yaml
- uses: actions/checkout@v4
- uses: tejas249/baroxy@main
  with:
    paths: src
```

### AI review (optional)

```bash
npx @baroxy/cli review src/Hero.tsx --yes-send-code
```

Catches what rules can't, like generic hero copy or a three-card feature grid. It sends the file's text to
baroxy.xyz and an AI model, so it needs `--yes-send-code` and shouldn't be used on files containing secrets.
