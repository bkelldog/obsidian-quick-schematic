// Copies the built plugin (everything in build/) into a vault:
//
//   npm run build && npm run install-plugin -- /path/to/vault
//
// Then enable "Quick Schematic" under Settings → Community plugins.
import fs from "node:fs"
import path from "node:path"

const vault = process.argv[2]
if (!vault || !fs.existsSync(path.join(vault, ".obsidian"))) {
  console.error("Usage: npm run install-plugin -- /path/to/vault  (the folder that contains .obsidian)")
  process.exit(1)
}
if (!fs.existsSync("build/main.js")) {
  console.error("build/main.js is missing. Run `npm run build` first.")
  process.exit(1)
}
const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"))
const dest = path.join(vault, ".obsidian", "plugins", manifest.id)
fs.mkdirSync(dest, { recursive: true })
for (const file of fs.readdirSync("build")) fs.copyFileSync(path.join("build", file), path.join(dest, file))
console.log(`Installed ${manifest.name} ${manifest.version} into ${dest}`)
