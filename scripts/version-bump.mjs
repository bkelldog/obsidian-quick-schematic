// Run by `npm version` (the "version" script): copies the new version from
// package.json into manifest.json and quartz/package.json, and records it in
// versions.json with the minimum Obsidian version it needs, then stages them
// for npm's commit.
//
//   npm version 0.2.0 && git push --follow-tags
import { execFileSync } from "node:child_process"
import fs from "node:fs"

const version = process.env.npm_package_version
if (!version) {
  console.error("Run this through `npm version`, which sets npm_package_version.")
  process.exit(1)
}

const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"))
manifest.version = version
fs.writeFileSync("manifest.json", JSON.stringify(manifest, null, 2) + "\n")

const versions = JSON.parse(fs.readFileSync("versions.json", "utf8"))
versions[version] = manifest.minAppVersion
fs.writeFileSync("versions.json", JSON.stringify(versions, null, 2) + "\n")

// The Quartz plugin's package, which a site's quartz.config.yaml pins by tag.
const quartz = JSON.parse(fs.readFileSync("quartz/package.json", "utf8"))
quartz.version = version
fs.writeFileSync("quartz/package.json", JSON.stringify(quartz, null, 2) + "\n")

execFileSync("git", ["add", "manifest.json", "versions.json", "quartz/package.json"], { stdio: "inherit" })
console.log(`manifest.json, versions.json and quartz/package.json set to ${version} (Obsidian ${manifest.minAppVersion}+)`)
