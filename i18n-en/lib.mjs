// Shared helpers for the Chinese -> English string replacement tooling.
import fs from 'node:fs'
import path from 'node:path'

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')

// Directories / files whose Chinese text is translated. Comments are left alone.
export const TARGETS = [
  'web/admin-spa/src',
  'web/admin-spa/index.html',
  'src',
  'cli',
  'config',
  'scripts/setup.js',
  'scripts/manage.js',
  'scripts/manage.sh',
  'tests',
  'docker-entrypoint.sh'
]

const EXTS = new Set(['.js', '.mjs', '.cjs', '.vue', '.html', '.sh', '.ts'])

const CJK = '\\u3400-\\u9fff\\uf900-\\ufaff'
const CJK_PUNCT = '\\u3000-\\u303f\\uff00-\\uffef\\u2018\\u2019\\u201c\\u201d\\u2026\\u00b7\\u2014'
const ASCII_INNER = 'A-Za-z0-9 \\t.,:;!?()\\-/%+&#*@_~^'
export const HAS_CJK = new RegExp(`[${CJK}]`)
// A segment: a run of CJK / CJK punctuation / "safe" ASCII that contains at least one CJK char.
// Quotes, braces, angle brackets, backticks, $ and = end a segment, so segments never cross
// string or template-interpolation boundaries.
export const SEGMENT = new RegExp(
  `[${CJK}${CJK_PUNCT}${ASCII_INNER}]*[${CJK}][${CJK}${CJK_PUNCT}${ASCII_INNER}]*`,
  'g'
)

export function listFiles() {
  const out = []
  const walk = (p) => {
    const st = fs.statSync(p)
    if (st.isDirectory()) {
      for (const f of fs.readdirSync(p)) {
        if (f === 'node_modules' || f === 'dist' || f.startsWith('.')) continue
        walk(path.join(p, f))
      }
    } else if (EXTS.has(path.extname(p))) out.push(p)
  }
  for (const t of TARGETS) {
    const p = path.join(ROOT, t)
    if (fs.existsSync(p)) walk(p)
  }
  return out
}

// Returns, per line, the column where a comment begins (or -1), handling //, /* */, <!-- -->
// and (for shell) #. Quote tracking is heuristic but good enough for this codebase.
export function commentMask(text, ext) {
  const lines = text.split('\n')
  const starts = []
  let inBlock = null // '*/' or '-->'
  for (const line of lines) {
    if (inBlock) {
      const end = line.indexOf(inBlock)
      if (end === -1) {
        starts.push({ from: 0, to: line.length })
        continue
      }
      const to = end + inBlock.length
      inBlock = null
      const rest = scanLine(line.slice(to), ext)
      starts.push({
        from: 0,
        to,
        rest: rest && { from: rest.from + to, to: rest.to + to },
        openBlock: rest?.open
      })
      if (rest?.open) inBlock = rest.open
      continue
    }
    const r = scanLine(line, ext)
    starts.push(r ? { from: r.from, to: r.to } : null)
    if (r?.open) inBlock = r.open
  }
  return lines.map((l, i) => {
    const s = starts[i]
    if (!s) return []
    const ranges = [[s.from, s.to]]
    if (s.rest) ranges.push([s.rest.from, s.rest.to])
    return ranges
  })
}

function scanLine(line, ext) {
  let q = null
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) {
      if (c === '\\') i++
      else if (c === q) q = null
      continue
    }
    if (ext !== '.sh' && (c === "'" || c === '"' || c === '`')) {
      // Apostrophes inside plain template text would confuse this; only treat as a quote
      // when it looks like code (preceded by an operator/paren/space-before-code).
      q = c
      continue
    }
    if (ext === '.sh') {
      if (c === "'" || c === '"') {
        q = c
        continue
      }
      if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) return { from: i, to: line.length }
      continue
    }
    if (c === '/' && line[i + 1] === '/' && line[i - 1] !== ':') return { from: i, to: line.length }
    if (c === '/' && line[i + 1] === '*') {
      const end = line.indexOf('*/', i + 2)
      if (end === -1) return { from: i, to: line.length, open: '*/' }
      // inline block comment: mask it, keep scanning would be more precise; mask just this part
      return { from: i, to: end + 2 }
    }
    if (c === '<' && line.startsWith('<!--', i)) {
      const end = line.indexOf('-->', i + 4)
      if (end === -1) return { from: i, to: line.length, open: '-->' }
      return { from: i, to: end + 3 }
    }
  }
  return null
}

export function inRanges(col, ranges) {
  return ranges.some(([a, b]) => col >= a && col < b)
}

// Yield every non-comment segment in a file: { line, col, text }
export function* segments(file) {
  const text = fs.readFileSync(file, 'utf8')
  if (!HAS_CJK.test(text)) return
  const ext = path.extname(file)
  const mask = commentMask(text, ext)
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!HAS_CJK.test(line)) continue
    SEGMENT.lastIndex = 0
    let m
    while ((m = SEGMENT.exec(line))) {
      let raw = m[0]
      let start = m.index
      // Don't swallow the letter of an escape sequence such as \n or \t.
      if (start > 0 && line[start - 1] === '\\' && /[a-z]/.test(raw[0])) {
        raw = raw.slice(1)
        start++
      }
      // Clip the run where a comment starts inside it.
      for (const [a] of mask[i]) {
        if (a > start && a < start + raw.length) raw = raw.slice(0, a - start)
      }
      const lead = raw.length - raw.trimStart().length
      const t = raw.trim()
      const col = start + lead
      if (!HAS_CJK.test(t) || inRanges(col, mask[i])) continue
      yield { line: i, col, text: t }
    }
  }
}
