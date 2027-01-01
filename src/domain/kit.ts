import type { IStat, SkillId } from './items'
import { KITS } from './kits'
import type { PassId, Spell } from './spells'
import { ownSkill } from './traits'
import type { CharacterDef } from './types'

/** Uch yo‘l jangidagi bitta mahorat: spell bo‘lsa tugmali, pass bo‘lsa doim ishlaydi. */
export interface KitSkill { name: string; /** engine/skillIcons.ts dagi belgi */ icon: string; spell?: Spell; pass?: PassId; mana: number; cd: number }
/** Qahramonning uch xususiyatidan asosiysi: kuch – jon, chaqqonlik – zirh va zarba tezligi, aql – mana. Asosiysi zarbani ham oshiradi. */
export type Main = 'kuch' | 'chaqqon' | 'aql'
export interface Kit { main: Main; skills: [KitSkill, KitSkill, KitSkill, KitSkill] }
export const MAINS: Record<Main, { name: string; text: string }> = { kuch: { name: 'Kuch', text: 'Ko‘proq jon va jon tiklanishi' }, chaqqon: { name: 'Chaqqonlik', text: 'Zirh va zarba tezligi' }, aql: { name: 'Aql', text: 'Mana, uning tiklanishi va mahorat kuchi' } }
/** Odam o‘zi yaratgan yoki qo‘shinda yuradigan personaj tanlansa, quroli va mahoratiga o‘xshash qahramonning to‘plami beriladi. */
const LIKE: Partial<Record<SkillId, string>> = { spin: 'ronin', volley: 'archer', storm: 'robot', nova: 'lich', quake: 'orc', heal: 'malika', guard: 'knight', meteor: 'mage', shade: 'cat', bomb: 'rabbit', fan: 'pirate', rally: 'bori', slash: 'ronin', rage: 'viking', drain: 'vampir', hook: 'dehqon', stun: 'mitti-shoh', blink: 'rohib', root: 'zombi-ayol', summon: 'dehqon', wave: 'buqa', hide: 'ninja-qiz', rain: 'gaznoqob' }
export const kitOf = (d: CharacterDef): Kit => KITS[d.id] ?? KITS[LIKE[ownSkill(d) ?? 'spin'] ?? (d.weapon === 'bow' ? 'archer' : d.weapon === 'staff' ? 'mage' : 'knight')]
export const isHero = (d: CharacterDef) => d.id in KITS

export const TOP = 25, MAXLV = [4, 4, 4, 3, 10]
/** Keyingi darajaga tajriba (r – hozirgi daraja). */
export const xpNeed = (r: number) => r >= TOP ? 0 : 100 + 100 * Math.min(r, 5) + Math.max(0, r - 7) * 100
/** Mahoratni hozir o‘rgansa bo‘ladimi: oddiylari 1, 3, 5, 7-darajada, kuchlisi 6, 11, 16-da. 4 – xususiyatlar. */
export const canLearn = (h: Hero, i: number) => h.pts > 0 && h.lv[i] < MAXLV[i] && (i === 4 || h.rank >= (i === 3 ? 6 + 5 * h.lv[3] : 1 + 2 * h.lv[i]))
/** Qahramonning jang davomidagi holati: bot ham, o‘yinchi ham. lv: to‘rt mahorat va xususiyat bosqichlari. */
export interface Hero { lv: number[]; cd: number[]; mp: number; mmax: number; xp: number; rank: number; pts: number; st: Partial<Record<IStat, number>>; kills: number; deaths: number; helps: number; hits: number; denies: number; /** Raqib qahramonlarga bergan zarari */ dealt: number; /** Qayta tirilish buyumining qolgan vaqti */ soul: number; /** Oxirgi zarar bergan raqib qahramonlar */ by: Map<number, number>; /** Doimiy mahoratlar hisobi: yig‘ilgan jon, zarbalar, nishon, yonuvchi aql va sovuq qilich yig‘imi, qalqon va ko‘rinmaslik vaqti */ heap: number; blows: number; foe: number; row: number; focus: number; focusN: number; focusV: number; swift: number; idle: number; field: number }
export const newHero = (): Hero => ({ lv: [0, 0, 0, 0, 0], cd: [0, 0, 0, 0], mp: 0, mmax: 0, xp: 0, rank: 1, pts: 1, st: {}, kills: 0, deaths: 0, helps: 0, hits: 0, denies: 0, dealt: 0, soul: 0, by: new Map(), heap: 0, blows: 0, foe: -1, row: 0, focus: 0, focusN: 0, focusV: 0, swift: 0, idle: 0, field: 4 })
/** Uch xususiyat va ularning har darajada o‘sishi. */
export function attrs(d: CharacterDef, h: Hero) { const m = kitOf(d).main, up = h.rank - 1, of = (k: Main) => Math.round((k === m ? 21 : 15) + up * (k === m ? 2.6 : 1.7) + 2 * h.lv[4]); return { kuch: of('kuch'), chaqqon: of('chaqqon'), aql: of('aql'), main: m } }
/** Mahorat kuchi: bosqich, daraja va aql bilan o‘sadi. */
export const skillPower = (d: CharacterDef, h: Hero, i: number) => (16 + 11 * h.lv[i] + attrs(d, h).aql * .45) * (i === 3 ? 1.55 : 1) * (1 + (h.focus > 0 ? h.focusN * h.focusV / 100 : 0))
export const skillCd = (d: CharacterDef, h: Hero, i: number, cdr = 0) => kitOf(d).skills[i].cd * (1 - .05 * Math.max(0, h.lv[i] - 1)) * (1 - Math.min(60, cdr) / 100)
/** Bot va "o‘zi o‘rgansin" tugmasi uchun: avval kuchlisi, keyin eng past bosqichdagisi, oxirida xususiyat. */
export function nextLearn(h: Hero) { if (canLearn(h, 3)) return 3; let b = -1; for (const i of [0, 1, 2]) if (canLearn(h, i) && (b < 0 || h.lv[i] < h.lv[b])) b = i; return b >= 0 ? b : canLearn(h, 4) ? 4 : -1 }

/** Uch yo‘l jangining hamma vaqtlari bitta jadvalda (soniya). "Asl" – DotA 6.83 dagidek, "Tez" – taxminan ikki karra qisqa. */
export interface Tempo { name: string; text: string; gap: number; /** Har nechanchi to‘lqinda qamal aravasi */ cart: number; wild0: number; wild: number; rune: number; boss: [number, number]; soul: number; /** Qahramon tirilishi: daraja × shu */ back: number; buyCd: number; glyph: number; home: number; /** Qo‘shinning daqiqasiga kuchayishi */ grow: number; /** Nechanchi daqiqada yana bitta piyoda qo‘shiladi */ more: number; xp: number; gold: number; /** Do‘kon narxlari: 1 – DotA dagidek */ price: number; /** O‘z-o‘zidan keladigan oltin, soniyasiga */ drip: number; /** Nechanchi daqiqadan binolar eskirib, har daqiqada qancha ko‘proq zarar oladi: jang cho‘zilib ketmaydi */ wear: [number, number]; /** Kuzatuv fonusining umri */ ward: number; /** Bot buyumlari daqiqasiga */ gear: number }
export const TEMPOS: Record<'fast' | 'full', Tempo> = {
  fast: { name: 'Tez', text: 'Taxminan 8–15 daqiqa', gap: 22, cart: 5, wild0: 20, wild: 40, rune: 60, boss: [240, 300], soul: 150, back: 2, buyCd: 210, glyph: 150, home: 35, grow: .1, more: 7, xp: 1.9, gold: 1.35, price: .5, drip: 2.2, wear: [5, .25], ward: 180, gear: .1 },
  full: { name: 'Asl', text: '30 daqiqadan uzoq', gap: 30, cart: 7, wild0: 30, wild: 60, rune: 120, boss: [480, 660], soul: 300, back: 4, buyCd: 420, glyph: 300, home: 60, grow: .045, more: 15, xp: 1, gold: 1, price: 1, drip: 1.6, wear: [25, .08], ward: 360, gear: .05 },
}
/** Daryo belgilari: biri doim oltin, ikkinchisi tasodifiy kuch. */
export const RUNES = {
  gold: { name: 'Oltin belgi', text: '+ oltin va tajriba', color: '#ffd23c', len: 0 }, dbl: { name: 'Ikki karra zarba', text: '45 soniya', color: '#4f9bff', len: 45 }, fast: { name: 'Shamol belgisi', text: '30 soniya eng tez yurish', color: '#ff5a3c', len: 30 }, mend: { name: 'Shifo belgisi', text: '30 soniya jon va mana to‘ladi', color: '#58e07a', len: 30 }, veil: { name: 'Ko‘rinmaslik belgisi', text: '30 soniya raqib ko‘rmaydi', color: '#c07bff', len: 30 },
} as const
export type RuneId = keyof typeof RUNES
