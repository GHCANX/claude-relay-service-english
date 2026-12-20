// Collects every Chinese UI/log string (comments excluded) that has no English translation yet.
//
// Workflow after pulling upstream changes:
//   1. node i18n-en/extract.mjs                      -> i18n-en/todo.txt ("<id>\t<chinese>")
//   2. write translations as "<id>\t<english>" lines (no quote characters) in a .tsv file
//   3. node i18n-en/merge.mjs i18n-en/todo.txt <file>.tsv  -> adds them to en-map.json
//   4. node i18n-en/apply.mjs                        -> rewrites the source files
// Pass --flags to also list lines where a string is compared/matched (i18n-en/flags.txt).
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, listFiles, segments } from './lib.mjs'

const mapFile = path.join(ROOT, 'i18n-en/en-map.json')
const map = fs.existsSync(mapFile) ? JSON.parse(fs.readFileSync(mapFile, 'utf8')) : {}

const counts = new Map()
const flags = []
const COMPARE =
  /(includes|startsWith|endsWith|indexOf|match|test|replace|split)\s*\(|===|!==|case\s/
for (const file of listFiles()) {
  const lines = fs.readFileSync(file, 'utf8').split('\n')
  for (const s of segments(file)) {
    if (!(s.text in map)) counts.set(s.text, (counts.get(s.text) || 0) + 1)
    if (process.argv.includes('--flags') && COMPARE.test(lines[s.line]))
      flags.push(`${path.relative(ROOT, file)}:${s.line + 1}: ${lines[s.line].trim()}`)
  }
}

const todo = [...counts.keys()].sort()
fs.writeFileSync(
  path.join(ROOT, 'i18n-en/todo.txt'),
  todo.map((t, i) => `${i + 1}\t${t}`).join('\n') + '\n'
)
if (flags.length)
  fs.writeFileSync(path.join(ROOT, 'i18n-en/flags.txt'), [...new Set(flags)].join('\n') + '\n')
const chars = todo.reduce((n, t) => n + t.length, 0)
console.log(
  `untranslated unique strings: ${todo.length} (${chars} chars); already mapped: ${Object.keys(map).length}`
)
if (flags.length)
  console.log(`flagged comparison lines: ${new Set(flags).size} -> i18n-en/flags.txt`)
