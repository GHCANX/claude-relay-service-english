// Merges a todo list ("<id>\t<chinese>") with translation files ("<id>\t<english>") into
// en-map.json, validating every entry.
// Usage: node i18n-en/merge.mjs <todo-file> <translation.tsv>...
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, HAS_CJK } from './lib.mjs'

const [todoFile, ...trFiles] = process.argv.slice(2)
if (!todoFile || !trFiles.length) {
  console.error('usage: node i18n-en/merge.mjs <todo-file> <translation.tsv>...')
  process.exit(1)
}
const parse = (f) =>
  new Map(
    fs
      .readFileSync(f, 'utf8')
      .split('\n')
      .filter((l) => /^\d+\t/.test(l) || /^\d+$/.test(l))
      .map((l) => {
        const i = l.includes('\t') ? l.indexOf('\t') : l.length
        return [Number(l.slice(0, i)), l.slice(i + 1)]
      })
  )

const src = parse(todoFile)
const tr = new Map()
for (const f of trFiles) for (const [k, v] of parse(f)) tr.set(k, v)

const mapFile = path.join(ROOT, 'i18n-en/en-map.json')
const map = fs.existsSync(mapFile) ? JSON.parse(fs.readFileSync(mapFile, 'utf8')) : {}
const errors = []
for (const [id, zh] of src) {
  if (!tr.has(id)) {
    errors.push(`${id}: missing translation for ${zh}`)
    continue
  }
  const en = tr.get(id).trim()
  // Translations are spliced into JS/HTML strings of every quote style: forbid quote chars.
  if (/['"`]/.test(en)) errors.push(`${id}: quote character in translation: ${en}`)
  if (HAS_CJK.test(en)) errors.push(`${id}: CJK left in translation: ${en}`)
  map[zh] = en
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
const sorted = Object.fromEntries(Object.entries(map).sort(([a], [b]) => (a < b ? -1 : 1)))
fs.writeFileSync(mapFile, JSON.stringify(sorted, null, 2) + '\n')
console.log(`en-map.json: ${Object.keys(sorted).length} entries`)
