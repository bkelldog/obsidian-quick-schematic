// The Quartz plugin: draws ```schematic blocks (remark.ts) and adds the styles
// that colour them from the site's theme. Built into quartz/dist/ by
// esbuild.config.mjs; a site installs it from quartz.config.yaml:
//
//   - source:
//       repo: github:bkelldog/obsidian-quick-schematic
//       subdir: quartz
//       ref: "0.3.0"
//       name: quick-schematic
//     enabled: true
//     options:
//       cacheDir: .quartz-cache/quick-schematic   # optional: where exports of schematics given by URL are kept

import { remarkQuickSchematic, type Options } from "./remark.ts"

// KiCad theme entry → site colour, for both stroke and fill. Every drawn
// element carries a class named after its entry: sch-<entry> for its stroke,
// sch-<entry>-fill for its fill. Any entry can come as a fill (KiCad fills a
// symbol's shapes "with the outline colour", for instance a battery's plates),
// so each one styles both; an unstyled one would stay black and vanish in dark
// mode.
export const SCHEMATIC_COLOURS: Record<string, string> = {
  // Anything KiCad drew in plain black
  default: "var(--dark)",
  // Connections
  wire: "var(--darkgray)",
  bus: "var(--darkgray)",
  junction: "var(--darkgray)",
  "bus-junction": "var(--darkgray)",
  "hop-over": "var(--darkgray)",
  "no-connect": "var(--gray)",
  // Symbols
  "component-outline": "var(--dark)",
  "component-body": "var(--lightgray)",
  pin: "var(--dark)",
  "pin-name": "var(--gray)",
  "pin-number": "var(--gray)",
  // Text beside symbols
  reference: "var(--tertiary)",
  value: "var(--darkgray)",
  fields: "var(--darkgray)",
  hidden: "var(--gray)",
  // Net labels and notes
  "label-local": "var(--secondary)",
  "label-global": "var(--secondary)",
  "label-hier": "var(--secondary)",
  "netclass-flag": "var(--secondary)",
  note: "var(--gray)",
  "private-note": "var(--gray)",
  "note-background": "var(--highlight)",
  "rule-area": "var(--gray)",
  // Hierarchical sheets
  sheet: "var(--darkgray)",
  "sheet-label": "var(--darkgray)",
  "sheet-name": "var(--darkgray)",
  "sheet-filename": "var(--darkgray)",
  "sheet-fields": "var(--darkgray)",
  "sheet-background": "var(--light)",
  // Markers
  "dnp-marker": "var(--secondary)",
  "excluded-from-sim": "var(--gray)",
  "erc-error": "var(--secondary)",
  "erc-warning": "var(--tertiary)",
  "aux-items": "var(--darkgray)",
  worksheet: "var(--gray)",
}

export const QUICK_SCHEMATIC_CSS = [
  `.quick-schematic { margin: 1.5em 0; text-align: center; }`,
  `.quick-schematic figcaption { margin-top: 0.4em; color: var(--gray); font-size: 0.9em; font-style: italic; }`,
  `.quick-schematic-svg { display: block; max-width: 100%; height: auto; margin: 0 auto; }`,
  `.quick-schematic-error { color: var(--secondary); }`,
  ...Object.entries(SCHEMATIC_COLOURS).flatMap(([entry, colour]) => [
    `.quick-schematic-svg .sch-${entry} { stroke: ${colour}; }`,
    `.quick-schematic-svg .sch-${entry}-fill { fill: ${colour}; }`,
  ]),
].join("\n")

export default function QuickSchematic(options: Options = {}) {
  return {
    name: "QuickSchematic",
    markdownPlugins: () => [[remarkQuickSchematic, options] as const],
    externalResources: () => ({ css: [{ content: QUICK_SCHEMATIC_CSS, inline: true }] }),
  }
}

export { remarkQuickSchematic, schematicHtml, type Options } from "./remark.ts"
