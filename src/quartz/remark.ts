// Draws ```schematic code blocks as SVG when Quartz builds the site. A block
// names a KiCad schematic in the vault, and optionally a caption:
//
//   ```schematic
//   file: rc-low-pass.kicad_sch
//   caption: First-order RC low-pass filter
//   ```
//
// A bare first line is read as the file. The file is looked for next to the
// note, then from the vault's root, then anywhere in the vault by name.
//
// KiCad is only needed when a schematic has changed since it was last
// exported; see export.ts. Replaces the block's mdast `code` node with raw
// HTML, which Quartz passes through to the page.
//
// Everything else is in src/core/, shared with the Obsidian plugin.

import fs from "node:fs"
import path from "node:path"
import { visit } from "unist-util-visit"
import { readBlock, schematicTitle } from "../core/block.ts"
import { exportHash, exportSchematic, KicadMissing, readCache } from "../core/export.ts"
import { styleSchematicSvg } from "../core/svg.ts"

interface CodeNode {
  type: string
  lang?: string | null
  value: string
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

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

const errorHtml = (message: string) =>
  `<div class="quick-schematic"><div class="quick-schematic-error">${esc(message)}</div></div>`

export function schematicHtml(source: string, notePath: string, vaultRoot: string): { html: string; errors: string[] } {
  const block = readBlock(source)
  if (!block.file) return { html: errorHtml("Schematic: no file named."), errors: ["no file named"] }
  const file = resolveFile(block.file, notePath, vaultRoot)
  if (!file) {
    const message = `Schematic: ${block.file} wasn't found.`
    return { html: errorHtml(message), errors: [message] }
  }

  const text = fs.readFileSync(file, "utf8")
  const hash = exportHash(text)
  const cached = readCache(file, hash)
  const errors: string[] = []
  let raw = cached?.fresh ? cached.raw : null
  if (raw === null) {
    try {
      raw = exportSchematic(file, hash)
    } catch (e) {
      // Without KiCad, an export from an older version of the schematic beats nothing.
      if (e instanceof KicadMissing && cached) {
        raw = cached.raw
        errors.push(`${block.file} changed since it was last exported, and ${e.message}; showing the old export`)
      } else {
        const why = e instanceof KicadMissing ? `${e.message}, and it has never been exported` : (e as Error).message
        const message = `Schematic: ${block.file}: ${why}.`
        return { html: errorHtml(message), errors: [message] }
      }
    }
  }

  const title = schematicTitle(text)
  const { svg, untagged } = styleSchematicSvg(raw, block.caption ?? title ?? path.basename(file, ".kicad_sch"))
  if (untagged.length) errors.push(`${block.file}: colours set in the schematic kept as they are: ${untagged.join(", ")}`)
  const caption = block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : ""
  return { html: `<figure class="quick-schematic">${svg}${caption}</figure>`, errors }
}

export function remarkQuickSchematic() {
  return (tree: any, file: any) => {
    const notePath = path.resolve(String(file.data?.filePath ?? file.path ?? "."))
    // filePath is the vault folder joined with relativePath, so strip the latter to get the vault.
    const relative = String(file.data?.relativePath ?? "")
    const vaultRoot = relative && notePath.endsWith(path.normalize(relative))
      ? notePath.slice(0, notePath.length - path.normalize(relative).length)
      : path.dirname(notePath)
    visit(tree, "code", (node: CodeNode) => {
      if (node.lang !== "schematic") return
      const { html, errors } = schematicHtml(node.value, notePath, vaultRoot)
      for (const error of errors) console.warn(`Quick Schematic: ${file.data?.slug ?? file.path}: ${error}`)
      const replaced = node as unknown as { type: string; value: string; lang?: unknown; meta?: unknown }
      replaced.type = "html"
      replaced.value = html
      delete replaced.lang
      delete replaced.meta
    })
  }
}
