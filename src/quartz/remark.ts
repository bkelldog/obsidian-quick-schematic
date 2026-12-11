// Draws ```schematic code blocks as SVG when Quartz builds the site. A block
// names a KiCad schematic, in the vault or at a URL, and optionally a caption:
//
//   ```schematic
//   file: rc-low-pass.kicad_sch
//   caption: First-order RC low-pass filter
//   ```
//
// A bare first line is read as the file. A file in the vault is looked for
// next to the note, then from the vault's root, then anywhere in the vault by
// name; its export is cached next to it (see export.ts). A URL is downloaded
// at every build, and its export cached in the Quartz folder (cacheDir), so
// nothing is written to the vault for it (see remote.ts).
//
// KiCad is only needed when a schematic has changed since it was last
// exported. Replaces the block's mdast `code` node with raw HTML, which Quartz
// passes through to the page.
//
// Everything else is in src/core/, shared with the Obsidian plugin.

import fs from "node:fs"
import path from "node:path"
import { visit } from "unist-util-visit"
import { readBlock, schematicTitle } from "../core/block.ts"
import { exportHash, exportSchematic, exportText, KicadMissing, readCache, readCacheFile } from "../core/export.ts"
import { checkSchematic, downloadUrl, isUrl, MAX_SCHEMATIC_BYTES, remoteCacheName, remoteFileName } from "../core/remote.ts"
import { styleSchematicSvg } from "../core/svg.ts"

export interface Options {
  /**
   * Where exports of schematics given by URL are cached. Default:
   * .quartz-cache/quick-schematic in the folder Quartz is run from.
   */
  cacheDir?: string
}

interface CodeNode {
  type: string
  lang?: string | null
  value: string
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

export const defaultCacheDir = () => path.join(process.cwd(), ".quartz-cache", "quick-schematic")

/** Every .kicad_sch under the vault, found once per build. */
const vaultIndex = new Map<string, string[]>()
function findByName(root: string, name: string): string | undefined {
  if (!vaultIndex.has(root)) {
    const found: string[] = []
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith(".") || entry.name === "node_modules") continue
        const p = path.join(dir, entry.name)
        if (entry.isDirectory()) walk(p)
        else if (entry.name.endsWith(".kicad_sch")) found.push(p)
      }
    }
    try {
      walk(root)
    } catch {}
    vaultIndex.set(root, found)
  }
  const base = path.basename(name)
  return vaultIndex.get(root)!.find((p) => path.basename(p) === base)
}

function resolveFile(name: string, notePath: string, vaultRoot: string): string | undefined {
  const withExt = name.endsWith(".kicad_sch") ? name : `${name}.kicad_sch`
  const candidates = [path.resolve(path.dirname(notePath), withExt), path.resolve(vaultRoot, withExt)]
  return candidates.find((p) => fs.existsSync(p)) ?? findByName(vaultRoot, withExt)
}

/**
 * Downloads shared by every block naming the same URL. Kept for a minute, so a
 * build downloads each schematic once but `quartz build --serve` still sees
 * changes on a later rebuild.
 */
const downloads = new Map<string, { at: number; text: Promise<string> }>()
export function download(url: string): Promise<string> {
  const seen = downloads.get(url)
  if (seen && Date.now() - seen.at < 60_000) return seen.text
  const text = (async () => {
    const res = await fetch(downloadUrl(url), { signal: AbortSignal.timeout(30_000), redirect: "follow" })
    if (!res.ok) throw new Error(`downloading it failed (${res.status} ${res.statusText})`)
    const length = Number(res.headers.get("content-length") ?? 0)
    if (length > MAX_SCHEMATIC_BYTES) throw new Error(`it's ${Math.round(length / 1e6)} MB, too big to be a schematic`)
    return checkSchematic(await res.text(), url)
  })()
  downloads.set(url, { at: Date.now(), text })
  text.catch(() => downloads.delete(url))
  return text
}

const errorHtml = (message: string) =>
  `<div class="quick-schematic"><div class="quick-schematic-error">${esc(message)}</div></div>`

type Drawn = { raw: string; text?: string; errors: string[] } | { error: string }

/** A schematic in the vault: its cached export, or a new one from KiCad. */
function drawLocal(name: string, file: string): Drawn {
  const text = fs.readFileSync(file, "utf8")
  const hash = exportHash(text)
  const cached = readCache(file, hash)
  if (cached?.fresh) return { raw: cached.raw, text, errors: [] }
  try {
    return { raw: exportSchematic(file, hash), text, errors: [] }
  } catch (e) {
    // Without KiCad, an export from an older version of the schematic beats nothing.
    if (e instanceof KicadMissing && cached) {
      return { raw: cached.raw, text, errors: [`${name} changed since it was last exported, and ${e.message}; showing the old export`] }
    }
    const why = e instanceof KicadMissing ? `${e.message}, and it has never been exported` : (e as Error).message
    return { error: `Schematic: ${name}: ${why}.` }
  }
}

/** A schematic at a URL: downloaded, then its cached export or a new one from KiCad. */
async function drawRemote(url: string, cacheDir: string): Promise<Drawn> {
  const cacheFile = path.join(cacheDir, remoteCacheName(url))
  let text: string
  try {
    text = await download(url)
  } catch (e) {
    // Offline, or the file has moved: the last export beats nothing.
    const cached = readCacheFile(cacheFile, "")
    const why = (e as Error).message
    if (cached) return { raw: cached.raw, errors: [`${url}: ${why}; showing the last export`] }
    return { error: `Schematic: ${url}: ${why}.` }
  }
  const hash = exportHash(text)
  const cached = readCacheFile(cacheFile, hash)
  if (cached?.fresh) return { raw: cached.raw, text, errors: [] }
  try {
    return { raw: exportText(text, remoteFileName(url), hash, undefined, cacheFile), text, errors: [] }
  } catch (e) {
    if (e instanceof KicadMissing && cached) {
      return { raw: cached.raw, text, errors: [`${url} changed since it was last exported, and ${e.message}; showing the old export`] }
    }
    const why = e instanceof KicadMissing ? `${e.message}, and it has never been exported here` : (e as Error).message
    return { error: `Schematic: ${url}: ${why}.` }
  }
}

export async function schematicHtml(
  source: string,
  notePath: string,
  vaultRoot: string,
  options: Options = {},
): Promise<{ html: string; errors: string[] }> {
  const block = readBlock(source)
  if (!block.file) return { html: errorHtml("Schematic: no file named."), errors: ["no file named"] }

  let drawn: Drawn
  let fallbackTitle: string
  if (isUrl(block.file)) {
    drawn = await drawRemote(block.file.trim(), options.cacheDir ?? defaultCacheDir())
    fallbackTitle = remoteFileName(block.file).replace(/\.kicad_sch$/, "")
  } else {
    const file = resolveFile(block.file, notePath, vaultRoot)
    if (!file) {
      const message = `Schematic: ${block.file} wasn't found.`
      return { html: errorHtml(message), errors: [message] }
    }
    drawn = drawLocal(block.file, file)
    fallbackTitle = path.basename(file, ".kicad_sch")
  }
  if ("error" in drawn) return { html: errorHtml(drawn.error), errors: [drawn.error] }

  const title = drawn.text === undefined ? undefined : schematicTitle(drawn.text)
  const { svg, untagged } = styleSchematicSvg(drawn.raw, block.caption ?? title ?? fallbackTitle)
  const errors = [...drawn.errors]
  if (untagged.length) errors.push(`${block.file}: colours set in the schematic kept as they are: ${untagged.join(", ")}`)
  const caption = block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : ""
  return { html: `<figure class="quick-schematic">${svg}${caption}</figure>`, errors }
}

export function remarkQuickSchematic(options: Options = {}) {
  return async (tree: any, file: any) => {
    const notePath = path.resolve(String(file.data?.filePath ?? file.path ?? "."))
    // filePath is the vault folder joined with relativePath, so strip the latter to get the vault.
    const relative = String(file.data?.relativePath ?? "")
    const vaultRoot = relative && notePath.endsWith(path.normalize(relative))
      ? notePath.slice(0, notePath.length - path.normalize(relative).length)
      : path.dirname(notePath)
    const nodes: CodeNode[] = []
    visit(tree, "code", (node: CodeNode) => {
      if (node.lang === "schematic") nodes.push(node)
    })
    await Promise.all(
      nodes.map(async (node) => {
        const { html, errors } = await schematicHtml(node.value, notePath, vaultRoot, options)
        for (const error of errors) console.warn(`Quick Schematic: ${file.data?.slug ?? file.path}: ${error}`)
        const replaced = node as unknown as { type: string; value: string; lang?: unknown; meta?: unknown }
        replaced.type = "html"
        replaced.value = html
        delete replaced.lang
        delete replaced.meta
      }),
    )
  }
}
