// Schematics named by URL instead of a file in the vault:
//
//   ```schematic
//   file: https://assets.example.com/circuits/lc-tank.kicad_sch
//   ```
//
// The schematic is downloaded each time it's drawn (by Quartz at build time,
// by Obsidian when the note opens), and KiCad's export of it is cached outside
// the vault, named after the URL: Quartz's in its own cache folder, Obsidian's
// in the plugin's folder. Nothing is written next to the note.
//
// No Node or browser APIs here, so Obsidian on mobile can use it too.

/** Whether a block's file is a URL rather than a file in the vault. */
export const isUrl = (name: string) => /^https?:\/\/\S+$/i.test(name.trim())

/**
 * The address to download: a link to a file's page on GitHub or GitLab is
 * turned into the link to the file itself.
 *
 *   https://github.com/u/r/blob/main/a.kicad_sch → https://raw.githubusercontent.com/u/r/main/a.kicad_sch
 *   https://gitlab.com/u/r/-/blob/main/a.kicad_sch → https://gitlab.com/u/r/-/raw/main/a.kicad_sch
 */
export function downloadUrl(url: string): string {
  const u = url.trim()
  const github = u.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/i)
  if (github) return `https://raw.githubusercontent.com/${github[1]}/${github[2]}/${github[3]}`
  return u.replace(/^(https?:\/\/[^/]*gitlab[^/]*\/.+?)\/-\/blob\//i, "$1/-/raw/")
}

/** The file name in a URL, decoded, with .kicad_sch on the end: KiCad names its export after it. */
export function remoteFileName(url: string): string {
  const pathname = url.trim().replace(/[?#].*$/, "").replace(/^https?:\/\/[^/]*/i, "")
  let name = pathname.split("/").filter(Boolean).pop() ?? "schematic"
  try {
    name = decodeURIComponent(name)
  } catch {}
  name = name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
  return name.endsWith(".kicad_sch") ? name : `${name || "schematic"}.kicad_sch`
}

/** The name of a URL's cached export: its file name, then a hash of the whole URL. */
export function remoteCacheName(url: string): string {
  return `${remoteFileName(url).replace(/\.kicad_sch$/, "")}-${hashString(url.trim())}.svg`
}

/** Checks a download is a KiCad schematic and not, say, an error page. */
export function checkSchematic(text: string, url: string): string {
  if (!/^\s*\(kicad_sch[\s)]/.test(text)) {
    throw new Error(`${url} isn't a KiCad schematic (is it a link to a web page instead of the file?)`)
  }
  return text
}

/** Downloads are refused past this size. */
export const MAX_SCHEMATIC_BYTES = 20 * 1024 * 1024

/** cyrb53, as 14 hex digits: only names cache files, so no need for a cryptographic hash. */
function hashString(text: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0")
}
