import en from './lang/en.json'
import ru from './lang/ru.json'
import { share } from './engine/saqla'
/** Dastur tili. Kod o‘zbekcha yozilgan; inglizchasi src/lang/en.json da, ruschasi ru.json da, $t ni tools/til.mjs yig‘ish paytida qo‘yadi. */
export type Lang = 'en' | 'uz' | 'ru'
const KEY = 'oyin-ustaxonasi-til', EN = en as Record<string, string>, RU = ru as Record<string, string>
const read = (): Lang => { if (import.meta.env.MODE === 'test') return 'uz'; try { const l = localStorage.getItem(KEY); return l === 'uz' || l === 'ru' ? l : 'en' } catch { return 'en' } }
export const LANG = read(), DICT = LANG === 'ru' ? RU : EN
export const LANGS: { id: Lang; name: string }[] = [{ id: 'uz', name: 'O‘zbekcha' }, { id: 'ru', name: 'Русский' }, { id: 'en', name: 'English' }]
export const $t = (s: string, ...a: unknown[]) => { const t = LANG === 'uz' ? s : DICT[s] ?? EN[s] ?? s; return a.length ? t.replace(/\{(\d)\}/g, (_, i) => String(a[+i])) : t }
/** Matnlar dastur ochilganda o‘qiladi, shuning uchun til almashganda sahifa qayta ochiladi. */
export function setLang(l: Lang) { if (l === LANG) return; try { localStorage.setItem(KEY, l); share() } catch { return } location.reload() }
const UZ = new Map<string, string>(); for (const [u, e] of [...Object.entries(EN), ...Object.entries(RU), ['Bayroq', 'Flag'], ['Baza', 'Base'], ['Bayroq', 'Флаг'], ['Xarobalar', 'Руины']]) if (!UZ.has(e) || u === 'Bayroq' || u === 'Baza' || u === 'Xarobalar') UZ.set(e, u)
export const toUz = (s: string) => UZ.get(s) ?? s
/** Nomning oxiriga qo‘shilgani: " (eski)", " nusxa", " 2". */
const TAIL = / (\(eski\)|\(old\)|\(старая\)|nusxa|copy|копия|\d+)$/
const word = (s: string): string => { if (!/^[A-ZА-ЯЁ“+ ]|‘/.test(s) || s.length > 200) return s; const u = s in EN ? s : UZ.get(s); if (u !== undefined) return LANG === 'uz' ? u : DICT[u]; const m = s.match(TAIL); return !m ? s : word(s.slice(0, m.index)) + (/\d/.test(m[1]) ? m[0] : $t(/eski|old|старая/.test(m[1]) ? ' (eski)' : ' nusxa')) }
/** Saqlangan ishdagi tayyor nomlarni tanlangan tilga o‘giradi. Odam o‘zi yozgan nomlar lug‘atda yo‘q, ular o‘zgarmaydi. */
export function toLang<T>(d: T): T { if (typeof d === 'string') return word(d) as T; if (Array.isArray(d)) { if (typeof d[0] !== 'number') for (let i = 0; i < d.length; i++) d[i] = toLang(d[i]) } else if (d && typeof d === 'object') for (const k in d) if (k !== 'settings') d[k] = toLang(d[k]); return d }
