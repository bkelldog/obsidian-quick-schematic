// Runs KiCad to export a schematic as SVG, and keeps that export next to the
// schematic as a hidden file (rc-filter.kicad_sch → .rc-filter.kicad_sch.svg)
// so places without KiCad (the GitHub Pages build, Obsidian on a phone) can
// show it. A schematic downloaded from a URL (remote.ts) is exported from its
// text instead, and its export cached wherever the caller says. Needs Node:
// the Quartz build, or Obsidian on desktop.
//
// The cached file is KiCad's export as it came out, under one comment line
// naming the hash of the schematic and theme it was made from (theme.ts).
// Cropping and styling (svg.ts) happen every time it's shown, so changing
// them needs no KiCad.

import { execFile, execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { promisify } from "node:util"
import { cacheHeader, cacheName, hashInput, parseCache, THEME_JSON, THEME_NAME } from "./theme.ts"

export const cachePath = (schematic: string) => path.join(path.dirname(schematic), cacheName(path.basename(schematic)))

/** Changes when the schematic or the theme does. */
export function exportHash(schematicText: string): string {
  return createHash("sha256").update(hashInput(schematicText)).digest("hex").slice(0, 16)
}

/** The cached export, and whether it was made from this version of the schematic. */
export function readCache(schematic: string, hash: string): { raw: string; fresh: boolean } | null {
  return readCacheFile(cachePath(schematic), hash)
}

/** The same, for a cache file kept anywhere. */
export function readCacheFile(cacheFile: string, hash: string): { raw: string; fresh: boolean } | null {
  try {
    return parseCache(fs.readFileSync(cacheFile, "utf8"), hash)
  } catch {
    return null
  }
}

export class KicadMissing extends Error {}

interface KicadCli {
  cmd: string
  args: string[]
  version: string
}

let found: KicadCli | undefined
let foundFor: string | undefined

/**
 * The first kicad-cli that answers `version`: the one given (or KICAD_CLI),
 * then kicad-cli on the PATH, the KiCad flatpak, and the usual install
 * folders on macOS and Windows. Remembered once found.
 */
function findKicadCli(given?: string): KicadCli {
  const wanted = given || process.env.KICAD_CLI || ""
  if (found && foundFor === wanted) return found
  const tries: [string, string[]][] = []
  if (wanted) tries.push([wanted, []])
  tries.push(["kicad-cli", []])
  if (process.platform === "linux") tries.push(["flatpak", ["run", "--command=kicad-cli", "org.kicad.KiCad"]])
  if (process.platform === "darwin") tries.push(["/Applications/KiCad/KiCad.app/Contents/MacOS/kicad-cli", []])
  if (process.platform === "win32") {
    for (const base of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs")]) {
      if (!base) continue
      const kicad = path.join(base, "KiCad")
      let versions: string[] = []
      try {
        versions = fs.readdirSync(kicad).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
      } catch {}
      for (const v of versions) tries.push([path.join(kicad, v, "bin", "kicad-cli.exe"), []])
    }
  }
  for (const [cmd, args] of tries) {
    try {
      const out = execFileSync(cmd, [...args, "version"], { stdio: ["ignore", "pipe", "ignore"], timeout: 30000, windowsHide: true }).toString()
      const version = out.match(/(\d+)\.(\d+)/)
      if (version) {
        found = { cmd, args, version: `${version[1]}.${version[2]}` }
        foundFor = wanted
        return found
      }
    } catch {}
  }
  throw new KicadMissing("kicad-cli wasn't found (give its path in KICAD_CLI or the plugin's settings)")
}

/** KiCad only takes themes by name, from its config folder, so put ours there. */
function installTheme(cli: KicadCli) {
  const home = os.homedir()
  const native =
    process.platform === "win32"
      ? path.join(process.env.APPDATA ?? path.join(home, "AppData", "Roaming"), "kicad")
      : process.platform === "darwin"
        ? path.join(home, "Library", "Preferences", "kicad")
        : path.join(process.env.XDG_CONFIG_HOME ?? path.join(home, ".config"), "kicad")
  const flatpakDir = path.join(home, ".var", "app", "org.kicad.KiCad", "config", "kicad")
  const roots = [native, flatpakDir].map((r) => path.join(r, cli.version))
  const existing = roots.filter((r) => fs.existsSync(r))
  const flatpak = cli.args.length > 0 || isFlatpakWrapper(cli.cmd)
  const targets = existing.length > 0 ? existing : [flatpak ? roots[1] : roots[0]]
  for (const root of targets) {
    const file = path.join(root, "colors", `${THEME_NAME}.json`)
    if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === THEME_JSON) continue
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, THEME_JSON)
  }
}

function exportArgs(cli: KicadCli, scratch: string, schematic: string) {
  return [...cli.args, "sch", "export", "svg", "--exclude-drawing-sheet", "--no-background-color",
    "--theme", THEME_NAME, "--pages", "1", "--output", scratch, schematic]
}

// Under the home folder, not /tmp: the KiCad flatpak has a /tmp of its own.
function makeScratch() {
  const dir = path.join(os.homedir(), ".cache")
  fs.mkdirSync(dir, { recursive: true })
  return fs.mkdtempSync(path.join(dir, "quick-schematic-"))
}

/** Reads what KiCad wrote, and caches it in cacheFile (unless null). */
function collect(scratch: string, schematic: string, hash: string, cacheFile: string | null): string {
  const svgs = fs.readdirSync(scratch).filter((f) => f.endsWith(".svg"))
  const name = path.basename(schematic, ".kicad_sch") + ".svg"
  const file = svgs.includes(name) ? name : svgs[0]
  if (!file) throw new Error("KiCad exported no SVG")
  const raw = fs.readFileSync(path.join(scratch, file), "utf8")
    // KiCad stamps the date; leave it out so re-exports don't churn in git.
    .replace(/<title>[\s\S]*?<\/title>/, "")
  if (cacheFile) writeCache(cacheFile, hash, raw)
  return raw
}

/** Saves an export in the cache format, making its folder if need be. Best effort. */
export function writeCache(cacheFile: string, hash: string, raw: string) {
  try {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true })
    fs.writeFileSync(cacheFile, cacheHeader(hash) + raw)
  } catch {}
}

function failure(e: any): Error {
  if (e instanceof KicadMissing) return e
  const detail = e?.stderr?.toString().trim() || e?.message || String(e)
  return new Error(`KiCad couldn't export it: ${detail.split("\n").pop()}`)
}

/** Puts a downloaded schematic's text in a scratch folder, for KiCad to read. */
function stage(scratch: string, text: string, fileName: string): string {
  const dir = path.join(scratch, "in")
  fs.mkdirSync(dir)
  const schematic = path.join(dir, path.basename(fileName))
  fs.writeFileSync(schematic, text)
  return schematic
}

/**
 * Exports the schematic's first sheet with KiCad, and caches the result: next
 * to the schematic unless cacheFile says elsewhere (null: not at all).
 */
export function exportSchematic(schematic: string, hash: string, kicadCli?: string, cacheFile: string | null = cachePath(schematic)): string {
  const cli = findKicadCli(kicadCli)
  installTheme(cli)
  const scratch = makeScratch()
  const out = path.join(scratch, "out")
  fs.mkdirSync(out)
  try {
    execFileSync(cli.cmd, exportArgs(cli, out, schematic), { stdio: ["ignore", "pipe", "pipe"], timeout: 120000, windowsHide: true })
    return collect(out, schematic, hash, cacheFile)
  } catch (e) {
    throw failure(e)
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true })
  }
}

/** The same, without blocking while KiCad runs (for Obsidian). */
export async function exportSchematicAsync(schematic: string, hash: string, kicadCli?: string, cacheFile: string | null = cachePath(schematic)): Promise<string> {
  const cli = findKicadCli(kicadCli)
  installTheme(cli)
  const scratch = makeScratch()
  const out = path.join(scratch, "out")
  fs.mkdirSync(out)
  try {
    await promisify(execFile)(cli.cmd, exportArgs(cli, out, schematic), { timeout: 120000, windowsHide: true })
    return collect(out, schematic, hash, cacheFile)
  } catch (e) {
    throw failure(e)
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true })
  }
}

/**
 * Exports a schematic given as text (a download), named fileName, and caches
 * the result in cacheFile unless that's null.
 */
export function exportText(text: string, fileName: string, hash: string, kicadCli?: string, cacheFile: string | null = null): string {
  const cli = findKicadCli(kicadCli)
  installTheme(cli)
  const scratch = makeScratch()
  const out = path.join(scratch, "out")
  fs.mkdirSync(out)
  try {
    const schematic = stage(scratch, text, fileName)
    execFileSync(cli.cmd, exportArgs(cli, out, schematic), { stdio: ["ignore", "pipe", "pipe"], timeout: 120000, windowsHide: true })
    return collect(out, schematic, hash, cacheFile)
  } catch (e) {
    throw failure(e)
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true })
  }
}

/** The same, without blocking while KiCad runs (for Obsidian, which caches it itself). */
export async function exportTextAsync(text: string, fileName: string, kicadCli?: string): Promise<string> {
  const cli = findKicadCli(kicadCli)
  installTheme(cli)
  const scratch = makeScratch()
  const out = path.join(scratch, "out")
  fs.mkdirSync(out)
  try {
    const schematic = stage(scratch, text, fileName)
    await promisify(execFile)(cli.cmd, exportArgs(cli, out, schematic), { timeout: 120000, windowsHide: true })
    return collect(out, schematic, "", null)
  } catch (e) {
    throw failure(e)
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true })
  }
}

/** ~/.local/bin/kicad-cli style wrappers around the flatpak. */
function isFlatpakWrapper(cmd: string): boolean {
  if (process.platform !== "linux") return false
  try {
    const where = cmd.includes(path.sep) ? cmd : execFileSync("which", [cmd]).toString().trim()
    return fs.readFileSync(where, "utf8").slice(0, 4096).includes("org.kicad.KiCad")
  } catch {
    return false
  }
}
