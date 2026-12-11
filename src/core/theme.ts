// The KiCad colour theme the export uses, and the format of the cached export
// kept next to each schematic. No Node or browser APIs, so both the Quartz
// build and the Obsidian plugin (including on mobile) can use it.

import theme from "./kicad-theme.json" with { type: "json" }

export const THEME_NAME = theme.meta.name
export const THEME_JSON = JSON.stringify(theme, null, 2)
export const THEME_COLOURS: Record<string, string> = theme.schematic

/** rc-filter.kicad_sch → .rc-filter.kicad_sch.svg, in the same folder. */
export const cacheName = (schematicName: string) => `.${schematicName}.svg`

/** The first line of a cached export. */
export const cacheHeader = (hash: string) => `<!-- quick-schematic ${hash} -->\n`

/** What hashes to the export's hash: the schematic, then the theme. Take sha256, keep 16 hex digits. */
export const hashInput = (schematicText: string) => `${schematicText}\0${THEME_JSON}`

/** A cached export's SVG, and whether it was made from the schematic with this hash. */
export function parseCache(text: string, hash: string): { raw: string; fresh: boolean } {
  return { raw: text.slice(text.indexOf("\n") + 1), fresh: text.startsWith(cacheHeader(hash)) }
}
