import en from './lang/en.json'
/** Dastur tili. Kod o‘zbekcha yozilgan; inglizchasi src/lang/en.json da, $t ni tools/til.mjs yig‘ish paytida qo‘yadi. */
export type Lang = 'en' | 'uz'
const KEY = 'oyin-ustaxonasi-til', EN = en as Record<string, string>
const read = (): Lang => { if (import.meta.env.MODE === 'test') return 'uz'; try { return localStorage.getItem(KEY) === 'uz' ? 'uz' : 'en' } catch { return 'en' } }
export const LANG = read()
export const $t = (s: string, ...a: unknown[]) => { const t = LANG === 'uz' ? s : EN[s] ?? s; return a.length ? t.replace(/\{(\d)\}/g, (_, i) => String(a[+i])) : t }
/** Matnlar dastur ochilganda o‘qiladi, shuning uchun til almashganda sahifa qayta ochiladi. */
export function setLang(l: Lang) { if (l === LANG) return; try { localStorage.setItem(KEY, l) } catch { return } location.reload() }
const UZ = new Map<string, string>(); for (const [u, e] of [...Object.entries(EN), ['Bayroq', 'Flag'], ['Baza', 'Base']]) if (!UZ.has(e) || u === 'Bayroq' || u === 'Baza') UZ.set(e, u)
export const toUz = (s: string) => UZ.get(s) ?? s
/** Nomning oxiriga qo‘shilgani: " (eski)", " nusxa", " 2". */
const TAIL = / (\(eski\)|\(old\)|nusxa|copy|\d+)$/
const word = (s: string): string => { if (!/^[A-Z“+ ]|‘/.test(s) || s.length > 200) return s; const t = LANG === 'uz' ? UZ.get(s) : EN[s]; if (t !== undefined) return t; const m = s.match(TAIL); return !m ? s : word(s.slice(0, m.index)) + (/\d/.test(m[1]) ? m[0] : /eski|old/.test(m[1]) ? LANG === 'uz' ? ' (eski)' : ' (old)' : LANG === 'uz' ? ' nusxa' : ' copy') }
/** Saqlangan ishdagi tayyor nomlarni tanlangan tilga o‘giradi. Odam o‘zi yozgan nomlar lug‘atda yo‘q, ular o‘zgarmaydi. */
export function toLang<T>(d: T): T { if (typeof d === 'string') return word(d) as T; if (Array.isArray(d)) { if (typeof d[0] !== 'number') for (let i = 0; i < d.length; i++) d[i] = toLang(d[i]) } else if (d && typeof d === 'object') for (const k in d) if (k !== 'settings') d[k] = toLang(d[k]); return d }
