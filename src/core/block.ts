// Reads a ```schematic block:
//
//   ```schematic
//   file: rc-low-pass.kicad_sch
//   caption: First-order RC low-pass filter
//   ```
//
// A bare line is read as the file, and may be a wiki-link, [[rc-low-pass]].

export interface Block {
  file?: string
  caption?: string
}

export function readBlock(source: string): Block {
  const block: Block = {}
  for (const [i, raw] of source.split("\n").entries()) {
    const line = raw.trim()
    if (!line) continue
    const m = line.match(/^(file|caption)\s*:\s*(.*)$/i)
    if (m) block[m[1].toLowerCase() as keyof Block] = m[2].trim()
    else if (i === 0 || !block.file) block.file = line
  }
  if (block.file) block.file = block.file.replace(/^!?\[\[(.*?)(\|.*)?\]\]$/, "$1").replace(/^["'](.*)["']$/, "$1")
  return block
}

/** The title in a schematic's title block, if it has one. */
export function schematicTitle(text: string): string | undefined {
  return text.match(/\(title_block[\s\S]*?\(title "((?:[^"\\]|\\.)*)"/)?.[1]
}
