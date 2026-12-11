# Quick Schematic

An Obsidian plugin that shows a KiCad schematic in a note, as SVG coloured by
your theme. The same code also draws `schematic` blocks on a
[Quartz](https://quartz.jzhao.xyz/) site when it's built, so notes look the
same in Obsidian and on the web.

````markdown
```schematic
file: rc-low-pass.kicad_sch
caption: First-order RC low-pass filter
```
````

- `file:` is found like a link: next to the note first, then by name anywhere in
  the vault. A bare line, `rc-low-pass` or `[[rc-low-pass]]`, works too.
- `caption:` is optional.
- Only the first sheet is drawn, cropped to the drawing.

**NOTE: All code here is AI generated and vibe coded by Opus 5.5. There may be errors.**

## How it works

KiCad (`kicad-cli`) exports the schematic as SVG with a colour theme that gives
each kind of element a made-up colour. The plugin swaps those colours for CSS
classes (`sch-wire`, `sch-pin`, `sch-reference`, …), which are coloured from
the theme: Obsidian's in `styles.css`, Quartz's in the Quartz plugin. To
restyle, override those classes in a CSS snippet.

The export is cached next to the schematic as a hidden file,
`.rc-low-pass.kicad_sch.svg`, which is also what a Quartz build reads. Commit
these along with the schematics.

- **Desktop:** a missing or out-of-date export is redone with KiCad, and saving
  the schematic in KiCad redraws the note. `kicad-cli` is looked for on the
  PATH and in KiCad's usual install folders; set its path in the plugin's
  settings if it isn't found.
- **Mobile, and sites built without KiCad:** show the cached export, with a
  note if the schematic has changed since.

## Install in Obsidian

### With BRAT (recommended)

[BRAT](https://github.com/TfTHacker/obsidian42-brat) installs plugins from
GitHub releases and keeps them up to date. Install BRAT from Obsidian's
community plugins, then run **BRAT: Add a beta plugin for testing** and enter
`bkelldog/obsidian-quick-schematic`.

### From a release, by hand

Download `main.js`, `manifest.json` and `styles.css` from the
[latest release](../../releases/latest), put them in
`<vault>/.obsidian/plugins/quick-schematic/`, then enable **Quick Schematic**
under Settings → Community plugins.

### From source

```bash
npm install
npm run build
npm run install-plugin -- /path/to/your/vault
```

## Install on a Quartz site

The `quartz/` folder is a Quartz 5 plugin, already built, so Quartz installs
it straight from this repository. Add it to the `plugins:` list in
`quartz.config.yaml`, first among the transformers:

```yaml
plugins:
  - source:
      repo: github:bkelldog/obsidian-quick-schematic
      subdir: quartz
      ref: "0.2.0"        # a release tag, so the site changes only when you move it
      name: quick-schematic
    enabled: true
```

It draws every `schematic` block when the site is built, from the cached
exports (or with KiCad, if the build machine has it), and adds styles that
colour schematics from Quartz's theme.

## Development

```bash
npm test
npm run typecheck
npm run dev       # rebuilds on every change
```

`npm run build` builds both plugins: the Obsidian one into `build/`, and the
Quartz one into `quartz/dist/`. Commit `quartz/dist/` with your source
changes, since that's what Quartz installs.

Every push and pull request runs the typecheck, the tests and the build on
GitHub Actions (`.github/workflows/ci.yml`), and fails if the committed
`quartz/dist/` doesn't match the source.

`src/core/` is everything that reads blocks, runs KiCad and styles the SVG;
`src/main.ts` is the Obsidian plugin and `src/quartz/` the Quartz one.

## Releasing

```bash
npm version 0.2.0    # or: npm version patch / minor
git push --follow-tags
```

`npm version` sets the version in `package.json`, `manifest.json`,
`quartz/package.json` and `versions.json`, commits, and tags the commit
`0.2.0` (no leading `v`, as Obsidian expects). Pushing the tag runs
`.github/workflows/release.yml`, which checks the versions match, runs the
tests, builds, and publishes a GitHub release with `main.js`, `manifest.json`
and `styles.css` attached. BRAT picks up the release; a Quartz site picks it
up when its `ref:` is moved to the new tag.

## License

[MIT](LICENSE)
