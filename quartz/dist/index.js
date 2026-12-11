// src/quartz/remark.ts
import fs2 from "node:fs";
import path2 from "node:path";

// node_modules/unist-util-is/lib/index.js
var convert = (
  // Note: overloads in JSDoc can’t yet use different `@template`s.
  /**
   * @type {(
   *   (<Condition extends string>(test: Condition) => (node: unknown, index?: number | null | undefined, parent?: Parent | null | undefined, context?: unknown) => node is Node & {type: Condition}) &
   *   (<Condition extends Props>(test: Condition) => (node: unknown, index?: number | null | undefined, parent?: Parent | null | undefined, context?: unknown) => node is Node & Condition) &
   *   (<Condition extends TestFunction>(test: Condition) => (node: unknown, index?: number | null | undefined, parent?: Parent | null | undefined, context?: unknown) => node is Node & Predicate<Condition, Node>) &
   *   ((test?: null | undefined) => (node?: unknown, index?: number | null | undefined, parent?: Parent | null | undefined, context?: unknown) => node is Node) &
   *   ((test?: Test) => Check)
   * )}
   */
  /**
   * @param {Test} [test]
   * @returns {Check}
   */
  (function(test) {
    if (test === null || test === void 0) {
      return ok;
    }
    if (typeof test === "function") {
      return castFactory(test);
    }
    if (typeof test === "object") {
      return Array.isArray(test) ? anyFactory(test) : (
        // Cast because `ReadonlyArray` goes into the above but `isArray`
        // narrows to `Array`.
        propertiesFactory(
          /** @type {Props} */
          test
        )
      );
    }
    if (typeof test === "string") {
      return typeFactory(test);
    }
    throw new Error("Expected function, string, or object as test");
  })
);
function anyFactory(tests) {
  const checks = [];
  let index = -1;
  while (++index < tests.length) {
    checks[index] = convert(tests[index]);
  }
  return castFactory(any);
  function any(...parameters) {
    let index2 = -1;
    while (++index2 < checks.length) {
      if (checks[index2].apply(this, parameters)) return true;
    }
    return false;
  }
}
function propertiesFactory(check) {
  const checkAsRecord = (
    /** @type {Record<string, unknown>} */
    check
  );
  return castFactory(all);
  function all(node) {
    const nodeAsRecord = (
      /** @type {Record<string, unknown>} */
      /** @type {unknown} */
      node
    );
    let key;
    for (key in check) {
      if (nodeAsRecord[key] !== checkAsRecord[key]) return false;
    }
    return true;
  }
}
function typeFactory(check) {
  return castFactory(type);
  function type(node) {
    return node && node.type === check;
  }
}
function castFactory(testFunction) {
  return check;
  function check(value, index, parent) {
    return Boolean(
      looksLikeANode(value) && testFunction.call(
        this,
        value,
        typeof index === "number" ? index : void 0,
        parent || void 0
      )
    );
  }
}
function ok() {
  return true;
}
function looksLikeANode(value) {
  return value !== null && typeof value === "object" && "type" in value;
}

// node_modules/unist-util-visit-parents/lib/color.node.js
function color(d) {
  return "\x1B[33m" + d + "\x1B[39m";
}

// node_modules/unist-util-visit-parents/lib/index.js
var empty = [];
var CONTINUE = true;
var EXIT = false;
var SKIP = "skip";
function visitParents(tree, testOrEnterOrVisitors, enterOrVisitorsOrReverse, reverse) {
  if (!tree || typeof tree !== "object") {
    throw new Error("Unexpected value `" + tree + "` for `tree`, expected node");
  }
  let preorder = true;
  let check;
  let visitors;
  let enter;
  let exit;
  if (typeof enterOrVisitorsOrReverse === "function" || enterOrVisitorsOrReverse && typeof enterOrVisitorsOrReverse === "object") {
    check = /** @type {Test} */
    testOrEnterOrVisitors;
    visitors = enterOrVisitorsOrReverse;
    if (reverse) preorder = false;
  } else {
    visitors = /** @type {Visitors | Visitor} */
    testOrEnterOrVisitors;
    if (enterOrVisitorsOrReverse) preorder = false;
  }
  if (typeof visitors === "function") {
    enter = visitors;
  } else if (visitors && typeof visitors === "object") {
    if (visitors.enter === null || visitors.enter === void 0) {
    } else if (typeof visitors.enter === "function") {
      enter = visitors.enter;
    } else {
      throw new Error(
        "Unexpected value `" + visitors.enter + "` for `visitors.enter`, expected optional visitor"
      );
    }
    if (typeof visitors.exit === "function") {
      exit = visitors.exit;
    } else {
      throw new Error(
        "Unexpected value `" + visitors.exit + "` for `visitors.exit`, expected visitor (pass a visitor directly if you only want an enter visitor)"
      );
    }
  } else {
    throw new Error(
      "Unexpected value `" + visitors + "` for `enter` or `visitors`, expected visitor or object with visitors"
    );
  }
  const is2 = convert(check);
  const step = preorder ? 1 : -1;
  factory(tree, void 0, [])();
  function factory(node, index, parents) {
    const value = (
      /** @type {Record<string, unknown>} */
      node && typeof node === "object" ? node : {}
    );
    if (typeof value.type === "string") {
      const name = (
        // `hast`
        typeof value.tagName === "string" ? value.tagName : (
          // `xast`
          typeof value.name === "string" ? value.name : void 0
        )
      );
      Object.defineProperty(visit2, "name", {
        value: "node (" + color(node.type + (name ? "<" + name + ">" : "")) + ")"
      });
    }
    return visit2;
    function visit2() {
      const matches = !check || is2(node, index, parents[parents.length - 1] || void 0);
      let result = empty;
      if (enter && matches) {
        result = toResult(enter(node, parents, index));
        if (result[0] === EXIT) {
          return result;
        }
      }
      if ("children" in node && node.children) {
        const nodeAsParent = (
          /** @type {UnistParent} */
          node
        );
        if (nodeAsParent.children && result[0] !== SKIP) {
          let offset = (preorder ? -1 : nodeAsParent.children.length) + step;
          const grandparents = [...parents, nodeAsParent];
          while (offset > -1 && offset < nodeAsParent.children.length) {
            const child = nodeAsParent.children[offset];
            const subresult = factory(child, offset, grandparents)();
            if (subresult[0] === EXIT) {
              return subresult;
            }
            offset = typeof subresult[1] === "number" ? subresult[1] : offset + step;
          }
        }
      }
      if (exit && matches) {
        const exitResult = toResult(exit(node, parents, index));
        if (exitResult[0] === SKIP) {
          throw new Error(
            "Unexpected value `" + exitResult[0] + "` from `exit`, expected `CONTINUE`, `EXIT`, index, or nothing"
          );
        }
        if (exitResult[0] === EXIT || typeof exitResult[1] === "number") {
          return exitResult;
        }
      }
      return result;
    }
  }
}
function toResult(value) {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "number") {
    return [CONTINUE, value];
  }
  return value === null || value === void 0 ? empty : [value];
}

// node_modules/unist-util-visit/lib/index.js
function visit(tree, testOrEnterOrVisitors, enterOrVisitorsOrReverse, maybeReverse) {
  let check;
  let visitors;
  let reverse;
  if (typeof enterOrVisitorsOrReverse === "function" || enterOrVisitorsOrReverse && typeof enterOrVisitorsOrReverse === "object") {
    check = /** @type {Test} */
    testOrEnterOrVisitors;
    visitors = enterOrVisitorsOrReverse;
    reverse = maybeReverse;
  } else {
    visitors = /** @type {Visitor | Visitors} */
    testOrEnterOrVisitors;
    reverse = enterOrVisitorsOrReverse;
  }
  if (typeof visitors === "function") {
    visitParents(tree, check, wrap(visitors), reverse);
  } else {
    visitParents(tree, check, wrapVisitors(visitors), reverse);
  }
}
function wrapVisitors(visitors) {
  if (!visitors || typeof visitors !== "object") return visitors;
  return {
    enter: typeof visitors.enter === "function" ? wrap(visitors.enter) : visitors.enter,
    exit: typeof visitors.exit === "function" ? wrap(visitors.exit) : visitors.exit
  };
}
function wrap(visitor) {
  return overload;
  function overload(node, parents, index) {
    return visitor(node, index, parents[parents.length - 1]);
  }
}

// src/core/block.ts
function readBlock(source) {
  const block = {};
  for (const [i, raw] of source.split("\n").entries()) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(file|caption)\s*:\s*(.*)$/i);
    if (m) block[m[1].toLowerCase()] = m[2].trim();
    else if (i === 0 || !block.file) block.file = line;
  }
  if (block.file) block.file = block.file.replace(/^!?\[\[(.*?)(\|.*)?\]\]$/, "$1").replace(/^["'](.*)["']$/, "$1");
  return block;
}
function schematicTitle(text) {
  return text.match(/\(title_block[\s\S]*?\(title "((?:[^"\\]|\\.)*)"/)?.[1];
}

// src/core/export.ts
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// src/core/kicad-theme.json
var kicad_theme_default = {
  meta: {
    name: "quick-schematic",
    version: 5
  },
  schematic: {
    anchor: "rgb(241, 1, 241)",
    aux_items: "rgb(241, 2, 241)",
    background: "rgb(241, 3, 241)",
    brightened: "rgb(241, 4, 241)",
    bus: "rgb(241, 5, 241)",
    bus_junction: "rgb(241, 6, 241)",
    component_body: "rgb(241, 7, 241)",
    component_outline: "rgb(241, 8, 241)",
    cursor: "rgb(241, 9, 241)",
    dnp_marker: "rgb(241, 10, 241)",
    erc_error: "rgb(241, 11, 241)",
    erc_exclusion: "rgb(241, 12, 241)",
    erc_warning: "rgb(241, 13, 241)",
    excluded_from_sim: "rgb(241, 14, 241)",
    fields: "rgb(241, 15, 241)",
    grid: "rgb(241, 16, 241)",
    grid_axes: "rgb(241, 17, 241)",
    hidden: "rgb(241, 18, 241)",
    hovered: "rgb(241, 19, 241)",
    junction: "rgb(241, 20, 241)",
    label_global: "rgb(241, 21, 241)",
    label_hier: "rgb(241, 22, 241)",
    label_local: "rgb(241, 23, 241)",
    netclass_flag: "rgb(241, 24, 241)",
    no_connect: "rgb(241, 25, 241)",
    note: "rgb(241, 26, 241)",
    note_background: "rgb(241, 27, 241)",
    op_currents: "rgb(241, 28, 241)",
    op_voltages: "rgb(241, 29, 241)",
    page_limits: "rgb(241, 30, 241)",
    pin: "rgb(241, 31, 241)",
    pin_name: "rgb(241, 32, 241)",
    pin_number: "rgb(241, 33, 241)",
    private_note: "rgb(241, 34, 241)",
    reference: "rgb(241, 35, 241)",
    rule_area: "rgb(241, 36, 241)",
    shadow: "rgb(241, 37, 241)",
    sheet: "rgb(241, 38, 241)",
    sheet_background: "rgb(241, 39, 241)",
    sheet_fields: "rgb(241, 40, 241)",
    sheet_filename: "rgb(241, 41, 241)",
    sheet_label: "rgb(241, 42, 241)",
    sheet_name: "rgb(241, 43, 241)",
    value: "rgb(241, 44, 241)",
    worksheet: "rgb(241, 45, 241)",
    hop_over: "rgb(241, 46, 241)",
    ercerror: "rgb(241, 47, 241)",
    wire: "rgb(241, 48, 241)"
  }
};

// src/core/theme.ts
var THEME_NAME = kicad_theme_default.meta.name;
var THEME_JSON = JSON.stringify(kicad_theme_default, null, 2);
var THEME_COLOURS = kicad_theme_default.schematic;
var cacheName = (schematicName) => `.${schematicName}.svg`;
var cacheHeader = (hash) => `<!-- quick-schematic ${hash} -->
`;
var hashInput = (schematicText) => `${schematicText}\0${THEME_JSON}`;
function parseCache(text, hash) {
  return { raw: text.slice(text.indexOf("\n") + 1), fresh: text.startsWith(cacheHeader(hash)) };
}

// src/core/export.ts
var cachePath = (schematic) => path.join(path.dirname(schematic), cacheName(path.basename(schematic)));
function exportHash(schematicText) {
  return createHash("sha256").update(hashInput(schematicText)).digest("hex").slice(0, 16);
}
function readCache(schematic, hash) {
  return readCacheFile(cachePath(schematic), hash);
}
function readCacheFile(cacheFile, hash) {
  try {
    return parseCache(fs.readFileSync(cacheFile, "utf8"), hash);
  } catch {
    return null;
  }
}
var KicadMissing = class extends Error {
};
var found;
var foundFor;
function findKicadCli(given) {
  const wanted = given || process.env.KICAD_CLI || "";
  if (found && foundFor === wanted) return found;
  const tries = [];
  if (wanted) tries.push([wanted, []]);
  tries.push(["kicad-cli", []]);
  if (process.platform === "linux") tries.push(["flatpak", ["run", "--command=kicad-cli", "org.kicad.KiCad"]]);
  if (process.platform === "darwin") tries.push(["/Applications/KiCad/KiCad.app/Contents/MacOS/kicad-cli", []]);
  if (process.platform === "win32") {
    for (const base of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs")]) {
      if (!base) continue;
      const kicad = path.join(base, "KiCad");
      let versions = [];
      try {
        versions = fs.readdirSync(kicad).sort((a, b) => b.localeCompare(a, void 0, { numeric: true }));
      } catch {
      }
      for (const v of versions) tries.push([path.join(kicad, v, "bin", "kicad-cli.exe"), []]);
    }
  }
  for (const [cmd, args] of tries) {
    try {
      const out = execFileSync(cmd, [...args, "version"], { stdio: ["ignore", "pipe", "ignore"], timeout: 3e4, windowsHide: true }).toString();
      const version = out.match(/(\d+)\.(\d+)/);
      if (version) {
        found = { cmd, args, version: `${version[1]}.${version[2]}` };
        foundFor = wanted;
        return found;
      }
    } catch {
    }
  }
  throw new KicadMissing("kicad-cli wasn't found (give its path in KICAD_CLI or the plugin's settings)");
}
var EMPTY_TABLES = {
  "sym-lib-table": "(sym_lib_table\n  (version 7)\n)\n",
  "fp-lib-table": "(fp_lib_table\n  (version 7)\n)\n"
};
var kicadConfigDir = () => path.join(os.homedir(), ".cache", "quick-schematic", "kicad-config");
function setUpKicad(cli) {
  if (cli.args.length === 0 && isFlatpakWrapper(cli.cmd)) {
    installTheme(cli);
    return { cmd: cli.cmd, args: [], env: process.env };
  }
  const dir = kicadConfigDir();
  const versionDir = path.join(dir, cli.version);
  writeIfChanged(path.join(versionDir, "colors", `${THEME_NAME}.json`), THEME_JSON);
  for (const [name, table] of Object.entries(EMPTY_TABLES)) {
    const file = path.join(versionDir, name);
    if (!fs.existsSync(file)) writeIfChanged(file, table);
  }
  const args = cli.args.length > 0 ? [cli.args[0], `--env=KICAD_CONFIG_HOME=${dir}`, ...cli.args.slice(1)] : [];
  return { cmd: cli.cmd, args, env: { ...process.env, KICAD_CONFIG_HOME: dir } };
}
function writeIfChanged(file, text) {
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === text) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}
function installTheme(cli) {
  const home = os.homedir();
  const native = process.platform === "win32" ? path.join(process.env.APPDATA ?? path.join(home, "AppData", "Roaming"), "kicad") : process.platform === "darwin" ? path.join(home, "Library", "Preferences", "kicad") : path.join(process.env.XDG_CONFIG_HOME ?? path.join(home, ".config"), "kicad");
  const flatpakDir = path.join(home, ".var", "app", "org.kicad.KiCad", "config", "kicad");
  const roots = [native, flatpakDir].map((r) => path.join(r, cli.version));
  const existing = roots.filter((r) => fs.existsSync(r));
  const flatpak = cli.args.length > 0 || isFlatpakWrapper(cli.cmd);
  const targets = existing.length > 0 ? existing : [flatpak ? roots[1] : roots[0]];
  for (const root of targets) {
    const file = path.join(root, "colors", `${THEME_NAME}.json`);
    if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === THEME_JSON) continue;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, THEME_JSON);
  }
}
function exportArgs(run, scratch, schematic) {
  return [
    ...run.args,
    "sch",
    "export",
    "svg",
    "--exclude-drawing-sheet",
    "--no-background-color",
    "--theme",
    THEME_NAME,
    "--pages",
    "1",
    "--output",
    scratch,
    schematic
  ];
}
function makeScratch() {
  const dir = path.join(os.homedir(), ".cache");
  fs.mkdirSync(dir, { recursive: true });
  return fs.mkdtempSync(path.join(dir, "quick-schematic-"));
}
function collect(scratch, schematic, hash, cacheFile) {
  const svgs = fs.readdirSync(scratch).filter((f) => f.endsWith(".svg"));
  const name = path.basename(schematic, ".kicad_sch") + ".svg";
  const file = svgs.includes(name) ? name : svgs[0];
  if (!file) throw new Error("KiCad exported no SVG");
  const raw = fs.readFileSync(path.join(scratch, file), "utf8").replace(/<title>[\s\S]*?<\/title>/, "");
  if (cacheFile) writeCache(cacheFile, hash, raw);
  return raw;
}
function writeCache(cacheFile, hash, raw) {
  try {
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    fs.writeFileSync(cacheFile, cacheHeader(hash) + raw);
  } catch {
  }
}
function failure(e) {
  if (e instanceof KicadMissing) return e;
  const detail = e?.stderr?.toString().trim() || e?.message || String(e);
  return new Error(`KiCad couldn't export it: ${detail.split("\n").pop()}`);
}
function stage(scratch, text, fileName) {
  const dir = path.join(scratch, "in");
  fs.mkdirSync(dir);
  const schematic = path.join(dir, path.basename(fileName));
  fs.writeFileSync(schematic, text);
  return schematic;
}
function exportSchematic(schematic, hash, kicadCli, cacheFile = cachePath(schematic)) {
  const run = setUpKicad(findKicadCli(kicadCli));
  const scratch = makeScratch();
  const out = path.join(scratch, "out");
  fs.mkdirSync(out);
  try {
    execFileSync(run.cmd, exportArgs(run, out, schematic), { stdio: ["ignore", "pipe", "pipe"], timeout: 12e4, windowsHide: true, env: run.env });
    return collect(out, schematic, hash, cacheFile);
  } catch (e) {
    throw failure(e);
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}
function exportText(text, fileName, hash, kicadCli, cacheFile = null) {
  const run = setUpKicad(findKicadCli(kicadCli));
  const scratch = makeScratch();
  const out = path.join(scratch, "out");
  fs.mkdirSync(out);
  try {
    const schematic = stage(scratch, text, fileName);
    execFileSync(run.cmd, exportArgs(run, out, schematic), { stdio: ["ignore", "pipe", "pipe"], timeout: 12e4, windowsHide: true, env: run.env });
    return collect(out, schematic, hash, cacheFile);
  } catch (e) {
    throw failure(e);
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}
function isFlatpakWrapper(cmd) {
  if (process.platform !== "linux") return false;
  try {
    const where = cmd.includes(path.sep) ? cmd : execFileSync("which", [cmd]).toString().trim();
    return fs.readFileSync(where, "utf8").slice(0, 4096).includes("org.kicad.KiCad");
  } catch {
    return false;
  }
}

// src/core/remote.ts
var isUrl = (name) => /^https?:\/\/\S+$/i.test(name.trim());
function downloadUrl(url) {
  const u = url.trim();
  const github = u.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/i);
  if (github) return `https://raw.githubusercontent.com/${github[1]}/${github[2]}/${github[3]}`;
  return u.replace(/^(https?:\/\/[^/]*gitlab[^/]*\/.+?)\/-\/blob\//i, "$1/-/raw/");
}
function remoteFileName(url) {
  const pathname = url.trim().replace(/[?#].*$/, "").replace(/^https?:\/\/[^/]*/i, "");
  let name = pathname.split("/").filter(Boolean).pop() ?? "schematic";
  try {
    name = decodeURIComponent(name);
  } catch {
  }
  name = name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_");
  return name.endsWith(".kicad_sch") ? name : `${name || "schematic"}.kicad_sch`;
}
function remoteCacheName(url) {
  return `${remoteFileName(url).replace(/\.kicad_sch$/, "")}-${hashString(url.trim())}.svg`;
}
function checkSchematic(text, url) {
  if (!/^\s*\(kicad_sch[\s)]/.test(text)) {
    throw new Error(`${url} isn't a KiCad schematic (is it a link to a web page instead of the file?)`);
  }
  return text;
}
var MAX_SCHEMATIC_BYTES = 20 * 1024 * 1024;
function hashString(text) {
  let h1 = 3735928559;
  let h2 = 1103547991;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
  h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

// src/core/svg.ts
var ROLES = /* @__PURE__ */ new Map();
for (const [role, rgb] of Object.entries(THEME_COLOURS)) {
  const [r, g, b] = rgb.match(/\d+/g).map(Number);
  const hex = "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase();
  ROLES.set(hex, role.replace(/_/g, "-"));
}
var PX_PER_MM = 9;
var MARGIN = 2.54;
function styleSchematicSvg(raw, title) {
  const untagged = /* @__PURE__ */ new Set();
  let body = raw.replace(/<\?xml[^>]*\?>/, "").replace(/<!DOCTYPE[^>]*>/, "").replace(/<title>[\s\S]*?<\/title>/, "").replace(/<desc>Image generated by[\s\S]*?<\/desc>/, "");
  body = body.slice(body.indexOf("<svg"));
  const inner = body.slice(body.indexOf(">") + 1, body.lastIndexOf("</svg>"));
  const tagged = inner.replace(/<[a-zA-Z][^>]*>/g, (tag) => tagTag(tag, untagged));
  const box = boundingBox(inner);
  const x = box.minX - MARGIN;
  const y = box.minY - MARGIN;
  const w = box.maxX - box.minX + 2 * MARGIN;
  const h = box.maxY - box.minY + 2 * MARGIN;
  const f = (n) => +n.toFixed(3);
  const label = title ? ` role="img" aria-label="${escapeAttr(title)}"` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="quick-schematic-svg"${label} viewBox="${f(x)} ${f(y)} ${f(w)} ${f(h)}" width="${Math.round(w * PX_PER_MM)}" height="${Math.round(h * PX_PER_MM)}">` + tagged.trim() + `</svg>`;
  return { svg, untagged: [...untagged] };
}
function tagTag(tag, untagged) {
  const style = tag.match(/\sstyle="([^"]*)"/);
  if (!style) return tag;
  const classes = [];
  const rest = style[1].replace(/\b(stroke|fill):\s*(#[0-9A-Fa-f]{6})\s*;?/g, (decl, prop, colour) => {
    const hex = colour.toUpperCase();
    const role = ROLES.get(hex) ?? (hex === "#000000" ? "default" : void 0);
    if (!role) {
      untagged.add(hex);
      return decl;
    }
    classes.push(prop === "fill" ? `sch-${role}-fill` : `sch-${role}`);
    return "";
  });
  if (classes.length === 0) return tag;
  let out = tag.replace(style[0], ` style="${rest.replace(/\s+/g, " ").trim()}"`);
  const existing = out.match(/\sclass="([^"]*)"/);
  if (existing) out = out.replace(existing[0], ` class="${existing[1]} ${classes.join(" ")}"`);
  else out = out.replace(/^<([a-zA-Z]+)/, `<$1 class="${classes.join(" ")}"`);
  return out;
}
function boundingBox(svg) {
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const add = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    box.minX = Math.min(box.minX, x);
    box.maxX = Math.max(box.maxX, x);
    box.minY = Math.min(box.minY, y);
    box.maxY = Math.max(box.maxY, y);
  };
  const attr = (tag, name) => parseFloat(tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? "NaN");
  for (const [, d] of svg.matchAll(/\sd="([^"]*)"/g)) addPath(d, add);
  for (const [tag] of svg.matchAll(/<circle[^>]*>/g)) {
    const cx = attr(tag, "cx"), cy = attr(tag, "cy"), r = attr(tag, "r");
    add(cx - r, cy - r);
    add(cx + r, cy + r);
  }
  for (const [tag] of svg.matchAll(/<rect[^>]*>/g)) {
    const x = attr(tag, "x"), y = attr(tag, "y");
    add(x, y);
    add(x + attr(tag, "width"), y + attr(tag, "height"));
  }
  if (!Number.isFinite(box.minX)) return { minX: 0, minY: 0, maxX: 10, maxY: 10 };
  return box;
}
function addPath(d, add) {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  let cmd = "M";
  let nums = [];
  let cx = 0, cy = 0;
  const flush = () => {
    const upper = cmd.toUpperCase();
    const rel = cmd !== upper;
    const step = upper === "A" ? 7 : upper === "H" || upper === "V" ? 1 : upper === "C" ? 6 : upper === "Q" || upper === "S" ? 4 : 2;
    for (let i = 0; i + step <= nums.length; i += step) {
      const chunk = nums.slice(i, i + step);
      if (upper === "H") cx = rel ? cx + chunk[0] : chunk[0];
      else if (upper === "V") cy = rel ? cy + chunk[0] : chunk[0];
      else {
        const px = chunk[step - 2], py = chunk[step - 1];
        cx = rel ? cx + px : px;
        cy = rel ? cy + py : py;
      }
      add(cx, cy);
    }
    nums = [];
  };
  for (const t of tokens) {
    if (/[A-Za-z]/.test(t)) {
      flush();
      cmd = t;
    } else nums.push(parseFloat(t));
  }
  flush();
}
var escapeAttr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// src/quartz/remark.ts
var esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
var defaultCacheDir = () => path2.join(process.cwd(), ".quartz-cache", "quick-schematic");
var vaultIndex = /* @__PURE__ */ new Map();
function findByName(root, name) {
  if (!vaultIndex.has(root)) {
    const found2 = [];
    const walk = (dir) => {
      for (const entry of fs2.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
        const p = path2.join(dir, entry.name);
        if (entry.isDirectory()) walk(p);
        else if (entry.name.endsWith(".kicad_sch")) found2.push(p);
      }
    };
    try {
      walk(root);
    } catch {
    }
    vaultIndex.set(root, found2);
  }
  const base = path2.basename(name);
  return vaultIndex.get(root).find((p) => path2.basename(p) === base);
}
function resolveFile(name, notePath, vaultRoot) {
  const withExt = name.endsWith(".kicad_sch") ? name : `${name}.kicad_sch`;
  const candidates = [path2.resolve(path2.dirname(notePath), withExt), path2.resolve(vaultRoot, withExt)];
  return candidates.find((p) => fs2.existsSync(p)) ?? findByName(vaultRoot, withExt);
}
var downloads = /* @__PURE__ */ new Map();
function download(url) {
  const seen = downloads.get(url);
  if (seen && Date.now() - seen.at < 6e4) return seen.text;
  const text = (async () => {
    const res = await fetch(downloadUrl(url), { signal: AbortSignal.timeout(3e4), redirect: "follow" });
    if (!res.ok) throw new Error(`downloading it failed (${res.status} ${res.statusText})`);
    const length = Number(res.headers.get("content-length") ?? 0);
    if (length > MAX_SCHEMATIC_BYTES) throw new Error(`it's ${Math.round(length / 1e6)} MB, too big to be a schematic`);
    return checkSchematic(await res.text(), url);
  })();
  downloads.set(url, { at: Date.now(), text });
  text.catch(() => downloads.delete(url));
  return text;
}
var errorHtml = (message) => `<div class="quick-schematic"><div class="quick-schematic-error">${esc(message)}</div></div>`;
function drawLocal(name, file) {
  const text = fs2.readFileSync(file, "utf8");
  const hash = exportHash(text);
  const cached = readCache(file, hash);
  if (cached?.fresh) return { raw: cached.raw, text, errors: [] };
  try {
    return { raw: exportSchematic(file, hash), text, errors: [] };
  } catch (e) {
    if (e instanceof KicadMissing && cached) {
      return { raw: cached.raw, text, errors: [`${name} changed since it was last exported, and ${e.message}; showing the old export`] };
    }
    const why = e instanceof KicadMissing ? `${e.message}, and it has never been exported` : e.message;
    return { error: `Schematic: ${name}: ${why}.` };
  }
}
async function drawRemote(url, cacheDir) {
  const cacheFile = path2.join(cacheDir, remoteCacheName(url));
  let text;
  try {
    text = await download(url);
  } catch (e) {
    const cached2 = readCacheFile(cacheFile, "");
    const why = e.message;
    if (cached2) return { raw: cached2.raw, errors: [`${url}: ${why}; showing the last export`] };
    return { error: `Schematic: ${url}: ${why}.` };
  }
  const hash = exportHash(text);
  const cached = readCacheFile(cacheFile, hash);
  if (cached?.fresh) return { raw: cached.raw, text, errors: [] };
  try {
    return { raw: exportText(text, remoteFileName(url), hash, void 0, cacheFile), text, errors: [] };
  } catch (e) {
    if (e instanceof KicadMissing && cached) {
      return { raw: cached.raw, text, errors: [`${url} changed since it was last exported, and ${e.message}; showing the old export`] };
    }
    const why = e instanceof KicadMissing ? `${e.message}, and it has never been exported here` : e.message;
    return { error: `Schematic: ${url}: ${why}.` };
  }
}
async function schematicHtml(source, notePath, vaultRoot, options = {}) {
  const block = readBlock(source);
  if (!block.file) return { html: errorHtml("Schematic: no file named."), errors: ["no file named"] };
  let drawn;
  let fallbackTitle;
  if (isUrl(block.file)) {
    drawn = await drawRemote(block.file.trim(), options.cacheDir ?? defaultCacheDir());
    fallbackTitle = remoteFileName(block.file).replace(/\.kicad_sch$/, "");
  } else {
    const file = resolveFile(block.file, notePath, vaultRoot);
    if (!file) {
      const message = `Schematic: ${block.file} wasn't found.`;
      return { html: errorHtml(message), errors: [message] };
    }
    drawn = drawLocal(block.file, file);
    fallbackTitle = path2.basename(file, ".kicad_sch");
  }
  if ("error" in drawn) return { html: errorHtml(drawn.error), errors: [drawn.error] };
  const title = drawn.text === void 0 ? void 0 : schematicTitle(drawn.text);
  const { svg, untagged } = styleSchematicSvg(drawn.raw, block.caption ?? title ?? fallbackTitle);
  const errors = [...drawn.errors];
  if (untagged.length) errors.push(`${block.file}: colours set in the schematic kept as they are: ${untagged.join(", ")}`);
  const caption = block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : "";
  return { html: `<figure class="quick-schematic">${svg}${caption}</figure>`, errors };
}
function remarkQuickSchematic(options = {}) {
  return async (tree, file) => {
    const notePath = path2.resolve(String(file.data?.filePath ?? file.path ?? "."));
    const relative = String(file.data?.relativePath ?? "");
    const vaultRoot = relative && notePath.endsWith(path2.normalize(relative)) ? notePath.slice(0, notePath.length - path2.normalize(relative).length) : path2.dirname(notePath);
    const nodes = [];
    visit(tree, "code", (node) => {
      if (node.lang === "schematic") nodes.push(node);
    });
    await Promise.all(
      nodes.map(async (node) => {
        const { html, errors } = await schematicHtml(node.value, notePath, vaultRoot, options);
        for (const error of errors) console.warn(`Quick Schematic: ${file.data?.slug ?? file.path}: ${error}`);
        const replaced = node;
        replaced.type = "html";
        replaced.value = html;
        delete replaced.lang;
        delete replaced.meta;
      })
    );
  };
}

// src/quartz/plugin.ts
var SCHEMATIC_COLOURS = {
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
  worksheet: "var(--gray)"
};
var QUICK_SCHEMATIC_CSS = [
  `.quick-schematic { margin: 1.5em 0; text-align: center; }`,
  `.quick-schematic figcaption { margin-top: 0.4em; color: var(--gray); font-size: 0.9em; font-style: italic; }`,
  `.quick-schematic-svg { display: block; max-width: 100%; height: auto; margin: 0 auto; }`,
  `.quick-schematic-error { color: var(--secondary); }`,
  ...Object.entries(SCHEMATIC_COLOURS).flatMap(([entry, colour]) => [
    `.quick-schematic-svg .sch-${entry} { stroke: ${colour}; }`,
    `.quick-schematic-svg .sch-${entry}-fill { fill: ${colour}; }`
  ])
].join("\n");
function QuickSchematic(options = {}) {
  return {
    name: "QuickSchematic",
    markdownPlugins: () => [[remarkQuickSchematic, options]],
    externalResources: () => ({ css: [{ content: QUICK_SCHEMATIC_CSS, inline: true }] })
  };
}
export {
  QUICK_SCHEMATIC_CSS,
  SCHEMATIC_COLOURS,
  QuickSchematic as default,
  remarkQuickSchematic,
  schematicHtml
};
