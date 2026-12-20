// Replaces Chinese strings in the target files with their English translations from en-map.json.
// Comments are left untouched. Safe to re-run (e.g. after merging upstream changes).
// Usage: node i18n-en/apply.mjs [--dry-run]
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, listFiles, segments, commentMask, inRanges } from './lib.mjs'

// Full-width punctuation -> [ASCII, add space after?, add space before?]
const PUNCT = {
  '，': [',', true],
  '、': [',', true],
  '；': [';', true],
  '：': [':', true],
  '。': ['.', true],
  '！': ['!', true],
  '？': ['?', true],
  '（': ['(', false, true],
  '）': [')', false],
  '「': ['[', false],
  '」': [']', false],
  '“': ['[', false],
  '”': [']', false],
  '\u3000': [' ', false]
}

function fixPunct(line, ranges) {
  if (!/[\u3000-\u303f\uff01-\uff5e\u201c\u201d]/.test(line)) return line
  let out = ''
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    const p = PUNCT[c]
    const fw = !p && c >= '\uff01' && c <= '\uff5e'
    if ((!p && !fw) || inRanges(i, ranges)) {
      out += c
      continue
    }
    if (fw) {
      out += String.fromCharCode(c.charCodeAt(0) - 0xfee0)
      continue
    }
    const [ascii, spaceAfter, spaceBefore] = p
    if (spaceBefore && out && !/[\s([{]$/.test(out)) out += ' '
    out += ascii
    const next = line[i + 1]
    if (spaceAfter && next && !/[\s'"`<)\]}]/.test(next) && !PUNCT[next]) out += ' '
  }
  return out.replace(/\s+$/, '')
}

const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n-en/en-map.json'), 'utf8'))
const dry = process.argv.includes('--dry-run')

let files = 0
let replaced = 0
const missing = new Set()
for (const file of listFiles()) {
  const segs = [...segments(file)]
  const lines = fs.readFileSync(file, 'utf8').split('\n')
  // Replace right-to-left so earlier columns stay valid.
  segs.sort((a, b) => b.line - a.line || b.col - a.col)
  let changed = false
  for (const s of segs) {
    if (!(s.text in map)) {
      missing.add(s.text)
      continue
    }
    let en = map[s.text]
    const line = lines[s.line]
    const before = line[s.col - 1] || ''
    const after = line[s.col + s.text.length] || ''
    if (en) {
      // Chinese needs no spaces between words; English does.
      if (/^[A-Za-z0-9(]/.test(en) && /[A-Za-z0-9})%]/.test(before)) en = ' ' + en
      if (/[A-Za-z0-9.,:;!?)]$/.test(en) && /[A-Za-z0-9{$(]/.test(after)) en = en + ' '
    }
    lines[s.line] = line.slice(0, s.col) + en + line.slice(s.col + s.text.length)
    replaced++
    changed = true
  }
  // Second pass: full-width punctuation left next to code/interpolations -> ASCII.
  const mask = commentMask(lines.join('\n'), path.extname(file))
  for (let i = 0; i < lines.length; i++) {
    const fixed = fixPunct(lines[i], mask[i])
    if (fixed !== lines[i]) {
      lines[i] = fixed
      changed = true
    }
  }
  if (changed) {
    files++
    if (!dry) fs.writeFileSync(file, lines.join('\n'))
  }
}
console.log(`${dry ? '[dry-run] ' : ''}replaced ${replaced} strings in ${files} files`)
if (missing.size) {
  console.log(`${missing.size} strings have no translation yet; run extract.mjs to list them`)
}
