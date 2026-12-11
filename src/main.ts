// Quick Schematic: draws ```schematic code blocks as the KiCad schematic they
// name, as SVG coloured by this plugin's styles.css.
//
//   ```schematic
//   file: rc-low-pass.kicad_sch
//   caption: First-order RC low-pass filter
//   ```
//
// KiCad's export is cached next to the schematic as a hidden file
// (.rc-low-pass.kicad_sch.svg), the same file the Knowledge Base's Quartz
// build reads. On desktop a stale or missing export is redone with kicad-cli;
// on mobile the cached one is shown. Saving the schematic in KiCad redraws
// every block that shows it.
//
// file: can also be a URL (core/remote.ts). The schematic is downloaded when
// the note is drawn, and its export cached in this plugin's folder
// (.obsidian/plugins/quick-schematic/cache/), so nothing is added to the vault.

import { FileSystemAdapter, MarkdownRenderChild, Platform, Plugin, PluginSettingTab, Setting, TAbstractFile, TFile, normalizePath, requestUrl } from "obsidian"
import { readBlock, schematicTitle } from "./core/block.ts"
import { styleSchematicSvg } from "./core/svg.ts"
import { checkSchematic, downloadUrl, isUrl, MAX_SCHEMATIC_BYTES, remoteCacheName, remoteFileName } from "./core/remote.ts"
import { cacheHeader, cacheName, hashInput, parseCache } from "./core/theme.ts"

interface Settings {
  /** Path to kicad-cli, when it isn't found on its own. */
  kicadCli: string
}

const DEFAULTS: Settings = { kicadCli: "" }

export default class QuickSchematicPlugin extends Plugin {
  settings: Settings = { ...DEFAULTS }
  /** Exports under way, by schematic path and hash, so blocks showing the same one share it. */
  exporting = new Map<string, Promise<string>>()

  async onload() {
    this.settings = { ...DEFAULTS, ...(await this.loadData()) }
    if (Platform.isDesktopApp) this.addSettingTab(new SettingsTab(this))
    this.registerMarkdownCodeBlockProcessor("schematic", (source, el, ctx) => {
      ctx.addChild(new SchematicBlock(this, el, source, ctx.sourcePath))
    })
  }

  /** Runs KiCad (desktop only); loaded on first use so mobile never touches Node. */
  exportSchematic(file: TFile, hash: string): Promise<string> {
    const key = `${file.path}\0${hash}`
    let job = this.exporting.get(key)
    if (!job) {
      job = (async () => {
        const { exportSchematicAsync } = await import("./core/export.ts")
        const adapter = this.app.vault.adapter as FileSystemAdapter
        return exportSchematicAsync(adapter.getFullPath(file.path), hash, this.settings.kicadCli || undefined)
      })().finally(() => this.exporting.delete(key))
      this.exporting.set(key, job)
    }
    return job
  }

  /** Downloads shared by every block naming the same URL, for half a minute. */
  downloads = new Map<string, { at: number; text: Promise<string> }>()

  download(url: string): Promise<string> {
    const seen = this.downloads.get(url)
    if (seen && Date.now() - seen.at < 30_000) return seen.text
    const text = (async () => {
      const res = await requestUrl({ url: downloadUrl(url), throw: false })
      if (res.status >= 400) throw new Error(`downloading it failed (${res.status})`)
      const body = res.text
      if (body.length > MAX_SCHEMATIC_BYTES) throw new Error("it's too big to be a schematic")
      return checkSchematic(body, url)
    })()
    this.downloads.set(url, { at: Date.now(), text })
    text.catch(() => this.downloads.delete(url))
    return text
  }

  /** Where exports of schematics given by URL are kept: this plugin's folder, outside the notes. */
  remoteCachePath(url: string): string {
    const dir = this.manifest.dir ?? `${this.app.vault.configDir}/plugins/${this.manifest.id}`
    return normalizePath(`${dir}/cache/${remoteCacheName(url)}`)
  }

  async readRemoteCache(url: string, hash: string): Promise<{ raw: string; fresh: boolean } | null> {
    const file = this.remoteCachePath(url)
    const adapter = this.app.vault.adapter
    try {
      return (await adapter.exists(file)) ? parseCache(await adapter.read(file), hash) : null
    } catch {
      return null
    }
  }

  /** Runs KiCad on a downloaded schematic (desktop only), and caches the export. */
  exportRemote(url: string, text: string, hash: string): Promise<string> {
    const key = `${url}\0${hash}`
    let job = this.exporting.get(key)
    if (!job) {
      job = (async () => {
        const { exportTextAsync } = await import("./core/export.ts")
        const raw = await exportTextAsync(text, remoteFileName(url), this.settings.kicadCli || undefined)
        const file = this.remoteCachePath(url)
        const adapter = this.app.vault.adapter
        try {
          const dir = file.slice(0, file.lastIndexOf("/"))
          if (!(await adapter.exists(dir))) await adapter.mkdir(dir)
          await adapter.write(file, cacheHeader(hash) + raw)
        } catch {}
        return raw
      })().finally(() => this.exporting.delete(key))
      this.exporting.set(key, job)
    }
    return job
  }
}

class SchematicBlock extends MarkdownRenderChild {
  /** The schematic last shown, to know which changes to redraw for. */
  private shown: string | null = null
  private drawing = 0

  private plugin: QuickSchematicPlugin
  private source: string
  private sourcePath: string

  constructor(plugin: QuickSchematicPlugin, el: HTMLElement, source: string, sourcePath: string) {
    super(el)
    this.plugin = plugin
    this.source = source
    this.sourcePath = sourcePath
  }

  onload() {
    void this.draw()
    const vault = this.plugin.app.vault
    const changed = (file: TAbstractFile, oldPath?: string) => {
      if (!file.path.endsWith(".kicad_sch") && !oldPath?.endsWith(".kicad_sch")) return
      // The schematic shown changed, or this block is still looking for one.
      if (this.shown === null || file.path === this.shown || oldPath === this.shown) void this.draw()
    }
    this.registerEvent(vault.on("modify", changed))
    this.registerEvent(vault.on("create", changed))
    this.registerEvent(vault.on("delete", changed))
    this.registerEvent(vault.on("rename", changed))
  }

  private async draw() {
    const run = ++this.drawing
    const current = () => run === this.drawing
    const app = this.plugin.app
    const block = readBlock(this.source)
    if (!block.file) return this.error("Schematic: no file named.")
    if (isUrl(block.file)) return this.drawRemote(block.file.trim(), block.caption, current)

    const file = this.resolve(block.file)
    this.shown = file?.path ?? null
    if (!file) return this.error(`Schematic: ${block.file} wasn't found.`)

    const adapter = app.vault.adapter
    const text = await adapter.read(file.path)
    const hash = await sha256(hashInput(text))
    const cachePath = normalizePath(`${file.parent?.path ?? ""}/${cacheName(file.name)}`)
    const cached = (await adapter.exists(cachePath)) ? parseCache(await adapter.read(cachePath), hash) : null
    if (!current()) return

    const title = block.caption ?? schematicTitle(text) ?? file.basename
    if (cached?.fresh) return this.show(cached.raw, title, block.caption)

    if (!Platform.isDesktopApp) {
      if (cached) return this.show(cached.raw, title, block.caption, "Changed since it was last exported; open it on a computer with KiCad to update.")
      return this.error(`Schematic: ${block.file} hasn't been exported yet; open this note on a computer with KiCad.`)
    }

    if (cached) this.show(cached.raw, title, block.caption, "Updating from KiCad…")
    else this.status("Exporting from KiCad…")
    try {
      const raw = await this.plugin.exportSchematic(file, hash)
      if (current()) this.show(raw, title, block.caption)
    } catch (e) {
      if (!current()) return
      const message = (e as Error).message
      if (cached) this.show(cached.raw, title, block.caption, `Showing an older export. ${message}.`)
      else this.error(`Schematic: ${block.file}: ${message}.`)
    }
  }

  /** A schematic given by URL: the last export at once, then the current one once downloaded. */
  private async drawRemote(url: string, caption: string | undefined, current: () => boolean) {
    const plugin = this.plugin
    // Not a vault file, so no vault change concerns this block.
    this.shown = url
    const fallback = remoteFileName(url).replace(/\.kicad_sch$/, "")

    const last = await plugin.readRemoteCache(url, "")
    if (!current()) return
    if (last) this.show(last.raw, caption ?? fallback, caption)
    else this.status("Downloading the schematic…")

    let text: string
    try {
      text = await plugin.download(url)
    } catch (e) {
      if (!current()) return
      const message = (e as Error).message
      if (last) return this.show(last.raw, caption ?? fallback, caption, `Couldn't download it (${message}); showing the last export.`)
      return this.error(`Schematic: ${url}: ${message}.`)
    }
    const hash = await sha256(hashInput(text))
    const cached = await plugin.readRemoteCache(url, hash)
    if (!current()) return

    const title = caption ?? schematicTitle(text) ?? fallback
    if (cached?.fresh) return this.show(cached.raw, title, caption)

    if (!Platform.isDesktopApp) {
      if (cached) return this.show(cached.raw, title, caption, "Changed since it was last exported; open it on a computer with KiCad to update.")
      return this.error(`Schematic: ${url} hasn't been exported on this device yet; open this note on a computer with KiCad.`)
    }

    if (cached) this.show(cached.raw, title, caption, "Updating from KiCad…")
    else this.status("Exporting from KiCad…")
    try {
      const raw = await plugin.exportRemote(url, text, hash)
      if (current()) this.show(raw, title, caption)
    } catch (e) {
      if (!current()) return
      const message = (e as Error).message
      if (cached) this.show(cached.raw, title, caption, `Showing an older export. ${message}.`)
      else this.error(`Schematic: ${url}: ${message}.`)
    }
  }

  /** Like a link: next to the note first, then by name anywhere in the vault. */
  private resolve(name: string): TFile | null {
    const cache = this.plugin.app.metadataCache
    for (const link of name.endsWith(".kicad_sch") ? [name] : [`${name}.kicad_sch`, name]) {
      const file = cache.getFirstLinkpathDest(link, this.sourcePath)
      if (file && file.extension === "kicad_sch") return file
    }
    return null
  }

  private show(raw: string, title: string, caption?: string, note?: string) {
    const { svg, untagged } = styleSchematicSvg(raw, title)
    const el = this.containerEl
    el.empty()
    const figure = el.createEl("figure", { cls: "quick-schematic" })
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml")
    const root = doc.documentElement
    if (root.nodeName !== "svg") return this.error("Schematic: the cached export isn't a readable SVG.")
    sanitize(root)
    figure.appendChild(document.importNode(root, true))
    if (caption) figure.createEl("figcaption", { text: caption })
    if (note) el.createDiv({ cls: "quick-schematic-note", text: note })
    if (untagged.length) console.debug(`Quick Schematic: colours set in the schematic kept as they are: ${untagged.join(", ")}`)
  }

  private status(text: string) {
    this.containerEl.empty()
    this.containerEl.createDiv({ cls: "quick-schematic-note", text })
  }

  private error(text: string) {
    this.containerEl.empty()
    this.containerEl.createDiv({ cls: "quick-schematic-error", text })
  }
}

/** The cache file is just a file in the vault, so keep only drawing from it. */
function sanitize(root: Element) {
  for (const el of Array.from(root.querySelectorAll("script, foreignObject, iframe, a"))) el.remove()
  for (const el of [root, ...Array.from(root.querySelectorAll("*"))]) {
    for (const attr of Array.from(el.attributes)) {
      if (/^on/i.test(attr.name) || /href$/i.test(attr.name)) el.removeAttribute(attr.name)
    }
  }
}

/** First 16 hex digits of SHA-256, as export.ts's exportHash gives. */
async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("")
}

class SettingsTab extends PluginSettingTab {
  private plugin: QuickSchematicPlugin

  constructor(plugin: QuickSchematicPlugin) {
    super(plugin.app, plugin)
    this.plugin = plugin
  }

  display() {
    const { containerEl } = this
    containerEl.empty()
    new Setting(containerEl)
      .setName("kicad-cli path")
      .setDesc(
        "Leave empty to look for it on the PATH and in KiCad's usual install folders " +
          "(on Windows, C:\\Program Files\\KiCad\\<version>\\bin\\kicad-cli.exe).",
      )
      .addText((text) =>
        text
          .setPlaceholder("kicad-cli")
          .setValue(this.plugin.settings.kicadCli)
          .onChange(async (value) => {
            this.plugin.settings.kicadCli = value.trim()
            await this.plugin.saveData(this.plugin.settings)
          }),
      )
  }
}
