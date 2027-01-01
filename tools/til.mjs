/** Til: kod o‘zbekcha yoziladi, yig‘ish paytida src/lang/en.json dagi har matn $t(…) ga o‘raladi. Lug‘atda yo‘q matn o‘zgarmaydi.
 *  Yetishmaganlarini ko‘rish: node tools/til.mjs */
import { readdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { parse } from '@vue/compiler-sfc'

const SHOWN = new Set(['name', 'text', 'hint', 'unit', 'title', 'label']), WORDS = new Set(['va'])
const ATTRS = new Set(['title', 'aria-label', 'label', 'placeholder', 'alt', 'text', 'name', 'hint', 'sub', 'of', 'unit', 'add-label'])
const q = s => "'" + JSON.stringify(s).slice(1, -1).replaceAll('\\"', '"').replaceAll("'", "\\'") + "'"
const word = s => /^[a-z][\w-]*$/.test(s)
/** Kod bo‘lagidagi o‘raladigan joylar: [boshi, oxiri, yangi matn]. */
function code(src, dict, miss, shown = false) {
  const f = ts.createSourceFile('a.ts', src, 99, true), out = []
  const note = (s, n) => { if (/[‘’]|[A-Za-z]{2,} /.test(s) || (/^[A-Z][a-z]/.test(s) && !dict.has(s))) miss?.(s, n) }
  const put = n => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) return
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const p = n.parent, s = n.text; if ((ts.isPropertyAssignment(p) && p.name === n) || (ts.isElementAccessExpression(p))) return
      if (!dict.has(s)) return note(s, n); const show = shown || WORDS.has(s) || (ts.isPropertyAssignment(p) && SHOWN.has(p.name.getText(f)))
      if (!word(s) || show) out.push([n.getStart(f), n.end, `$t(${q(s)})`]); return
    }
    if (ts.isTemplateExpression(n)) {
      let s = n.head.text; n.templateSpans.forEach((t, i) => { s += `{${i}}` + t.literal.text })
      if (dict.has(s)) { const a = n.templateSpans.map(t => { const e = t.expression, base = e.getStart(f); return apply(src.slice(base, e.end), code(src.slice(base, e.end), dict, miss)) }); out.push([n.getStart(f), n.end, `$t(${q(s)}, ${a.join(', ')})`]); return } note(s, n)
    }
    ts.forEachChild(n, put)
  }
  put(f); return out
}
const apply = (src, L) => { for (const [a, b, t] of L.sort((x, y) => y[0] - x[0])) src = src.slice(0, a) + t + src.slice(b); return src }
export function til(src, id, dict, miss) {
  const head = "import { $t } from '/src/lang.ts'\n"
  if (!id.endsWith('.vue')) { const L = code(src, dict, miss); return L.length ? head + apply(src, L) : null }
  const d = parse(src, { sourceMap: false }).descriptor, L = [], esc = s => s.replaceAll('"', '&quot;')
  const inner = (loc, wrap, attr) => { let s = src.slice(loc.start.offset, loc.end.offset); const k = wrap ? 1 : 0; for (const [a, b, t] of code(wrap ? `(${s})` : s, dict, miss)) L.push([loc.start.offset + a - k, loc.start.offset + b - k, attr ? esc(t) : t]) }
  const walk = n => {
    if (n.type === 2) { const raw = n.loc.source, s = raw.replace(/\s+/g, ' ').trim(); if (dict.has(s)) { const a = raw.length - raw.trimStart().length, b = raw.trimEnd().length; L.push([n.loc.start.offset + a, n.loc.start.offset + b, `{{ $t(${q(s)}) }}`]) } else if (/[A-Za-z]{2}/.test(s)) miss?.(s) }
    else if (n.type === 5) inner(n.content.loc, true, false)
    for (const p of n.props ?? []) {
      if (p.type === 6 && p.value && ATTRS.has(p.name)) { const s = p.value.content; if (dict.has(s)) L.push([p.loc.start.offset, p.loc.end.offset, `:${p.name}="$t(${esc(q(s))})"`]); else if (/[A-Za-z]{2}/.test(s)) miss?.(s) }
      else if (p.type === 7 && p.name === 'for') inner(p.forParseResult.source.loc, true, true)
      else if (p.type === 7 && p.exp && p.name !== 'slot') inner(p.exp.loc, p.name !== 'on', true)
    }
    for (const c of n.children ?? []) walk(c)
  }
  if (d.template) walk(d.template.ast)
  const S = d.scriptSetup; if (S) { const o = S.loc.start.offset; for (const [a, b, t] of code(S.content, dict, miss)) L.push([o + a, o + b, t]) }
  if (!L.length) return null; if (!S) throw new Error(id + ': <script setup> kerak'); L.push([S.loc.start.offset, S.loc.start.offset, '\n' + head.trim()]); return apply(src, L)
}
/** Vite plagini. Testlarda ishlamaydi: ular o‘zbekcha matnlarni tekshiradi. */
export const tilPlugin = () => { let dict; const load = () => (dict = new Set(Object.keys(JSON.parse(readFileSync('src/lang/en.json', 'utf8'))))); return { name: 'til', enforce: 'pre', buildStart: load, /** Ishlab turgan serverda lug‘at o‘zgarsa, hamma fayl qayta o‘raladi */ configureServer(s) { s.watcher.on('change', f => { if (!/[\\/]src[\\/]lang[\\/]\w+\.json$/.test(f)) return; try { load() } catch { return } s.moduleGraph.invalidateAll(); s.ws.send({ type: 'full-reload' }) }) }, transform(src, id) { if (process.env.VITEST || !/^[^?]*\/src\/[^?]*\.(ts|vue)$/.test(id) || id.endsWith('/lang.ts')) return; const t = til(src, id, dict ?? load()); return t === null ? undefined : { code: t, map: null } } } }

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dict = new Set(Object.keys(JSON.parse(readFileSync('src/lang/en.json', 'utf8')))), M = new Map()
  for (const f of readdirSync('src', { recursive: true })) if (/\.(ts|vue)$/.test(f) && f !== 'lang.ts') til(readFileSync('src/' + f, 'utf8'), f, dict, s => { if (!M.has(s)) M.set(s, f) })
  const junk = /gl_|vec[234]|smoothstep|#include|texture|rgb|(^|[ :])(flex|grid|absolute|fixed|text-|bg-|size-|ring-|slot|h-|w-|top-|brightness|outline|order|rounded|px-|hover:|pointer-events|font-|opacity|max-|min-|-translate|translate)|^(Key|Arrow|Digit|Bracket|[a-z]-)|^[a-z]+(-[a-z]+)+/
  for (const [s, f] of M) if (!junk.test(s) && !/^([a-z]-\S+ ?)+$/.test(s)) console.log(`${f}\t${JSON.stringify(s)}`)
}
