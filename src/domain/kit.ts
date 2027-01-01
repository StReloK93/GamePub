import { SKILLS, type IStat, type SkillId } from './items'
import { ownSkill } from './traits'
import type { CharacterDef } from './types'

/** Uch yo‘l jangidagi bitta mahorat. id bo‘lsa tugmali, st bo‘lsa doim ishlaydigan (har bosqichda qo‘shiladi). */
export interface KitSkill { name: string; id?: SkillId; st?: Partial<Record<IStat, number>>; mana: number; cd: number; /** Kuch karrasi */ pow: number }
/** Qahramonning uch xususiyatidan asosiysi: kuch – jon, chaqqonlik – zirh va zarba tezligi, aql – mana. Asosiysi zarbani ham oshiradi. */
export type Main = 'kuch' | 'chaqqon' | 'aql'
export interface Kit { main: Main; skills: [KitSkill, KitSkill, KitSkill, KitSkill] }
export const MAINS: Record<Main, { name: string; text: string }> = { kuch: { name: 'Kuch', text: 'Ko‘proq jon va jon tiklanishi' }, chaqqon: { name: 'Chaqqonlik', text: 'Zirh va zarba tezligi' }, aql: { name: 'Aql', text: 'Mana, uning tiklanishi va mahorat kuchi' } }
const MANA: Record<SkillId, number> = { spin: 30, volley: 34, storm: 36, nova: 38, quake: 40, heal: 42, guard: 30, meteor: 38, shade: 30, bomb: 32, fan: 28, rally: 30, slash: 26, rage: 26, drain: 38, hook: 34, stun: 34, blink: 24, root: 36, sun: 70, summon: 42, wave: 32, mute: 40, hide: 28, rain: 44 }
type Row = [name: string, what: SkillId | Partial<Record<IStat, number>>]
const row = ([name, w]: Row, ult: boolean): KitSkill => typeof w === 'string' ? { name, id: w, mana: Math.round(MANA[w] * (ult && w !== 'sun' ? 1.7 : 1)), cd: SKILLS[w].cd * (ult ? w === 'sun' ? 1 : 3.2 : 1), pow: ult ? 1.75 : 1 } : { name, st: w, mana: 0, cd: 0, pow: 1 }
const K = (main: Main, a: Row, b: Row, c: Row, d: Row): Kit => ({ main, skills: [row(a, false), row(b, false), row(c, false), row(d, true)] })
/** Har qahramonning to‘rt mahorati: oxirgisi kuchli, 6-darajada ochiladi. */
export const KITS: Record<string, Kit> = {
  knight: K('kuch', ['Qalqon devori', 'guard'], ['Uchar gurzi', 'stun'], ['Po‘lat iroda', { armor: 4, regen: .8 }], ['Qo‘rg‘on zilzilasi', 'quake']),
  archer: K('chaqqon', ['O‘q yomg‘iri', 'volley'], ['Tuzoqli o‘q', 'root'], ['Tiyrak ko‘z', { crit: 6, critx: 15 }], ['Ming o‘q', 'rain']),
  mage: K('aql', ['Olov toshi', 'meteor'], ['Olov to‘lqini', 'wave'], ['Yulduz zarbasi', 'stun'], ['Osmon g‘azabi', 'sun']),
  cat: K('chaqqon', ['Soya sakrashi', 'shade'], ['Soyaga singish', 'hide'], ['To‘qqiz jon', { dodge: 5, speed: 3 }], ['Tirnoq bo‘roni', 'slash']),
  dehqon: K('kuch', ['Chashma suvi', 'heal'], ['Arqon', 'hook'], ['Hashar', 'summon'], ['Yer qo‘zg‘alishi', 'quake']),
  rabbit: K('aql', ['Portlovchi', 'bomb'], ['Hop etib', 'blink'], ['Omadli panja', { dodge: 4, gold: 8 }], ['Mushakbozlik', 'rain']),
  pirate: K('chaqqon', ['Xanjar yelpig‘ichi', 'fan'], ['Langar', 'hook'], ['O‘lja ishtiyoqi', { gold: 10, steal: 3 }], ['Kema to‘pi', 'bomb']),
  malika: K('aql', ['Jangovar na’ra', 'rally'], ['Shamol kesishi', 'slash'], ['Shifokor qo‘l', 'heal'], ['Saroy amri', 'mute']),
  askar: K('kuch', ['Charx zarba', 'spin'], ['Qalqon ostida', 'guard'], ['Saf bo‘l', 'summon'], ['Hujumga', 'rally']),
  ronin: K('chaqqon', ['Shamol kesishi', 'slash'], ['Po‘lat girdob', 'spin'], ['Duel san’ati', { crit: 5, dodge: 3 }], ['Ko‘rinmas tig‘', 'shade']),
  bori: K('kuch', ['G‘azab', 'rage'], ['Tishlab sakrash', 'slash'], ['To‘dani chaqirish', 'summon'], ['Oyga uvillash', 'mute']),
  bear: K('kuch', ['Yer larzasi', 'quake'], ['Ayiq quchog‘i', 'root'], ['Qalin teri', { hp: 45, thorns: 8 }], ['Uyg‘ongan ayiq', 'rage']),
  goblin: K('aql', ['Zang xanjarlar', 'fan'], ['Yasama bomba', 'bomb'], ['Butaga berkinish', 'hide'], ['Porox ombori', 'rain']),
  orc: K('kuch', ['Yer yoruvchi', 'quake'], ['Qon qizishi', 'rage'], ['Zanjir', 'hook'], ['Qonli girdob', 'spin']),
  skeleton: K('kuch', ['Suyak girdobi', 'spin'], ['Jon so‘rish', 'drain'], ['Qabr sovug‘i', { steal: 4, armor: 2 }], ['Suyaklar qo‘shini', 'summon']),
  robot: K('aql', ['Chaqmoq zanjiri', 'storm'], ['Tok urishi', 'stun'], ['Kuch maydoni', 'guard'], ['Raketalar', 'rain']),
  zombie: K('kuch', ['Chirik nafas', 'drain'], ['Qabr qo‘llari', 'root'], ['O‘lmas tana', { regen: 1.8, hp: 25 }], ['Vabo', 'nova']),
  'zombi-ayol': K('aql', ['Sovuq quchoq', 'nova'], ['Tungi alla', 'heal'], ['Sukut', 'mute'], ['Jonlarni yig‘ish', 'drain']),
  alvasti: K('aql', ['Jon tortish', 'drain'], ['Tumanga singish', 'hide'], ['Soch tuzog‘i', 'root'], ['Alvasti qarg‘ishi', 'sun']),
  skelbow: K('chaqqon', ['Suyak o‘qlar', 'volley'], ['Muz halqa', 'nova'], ['Sovuq o‘q', { frost: 9, haste: 5 }], ['O‘liklar bo‘roni', 'storm']),
  maxluq: K('kuch', ['Zahar pufagi', 'bomb'], ['Yer ostidan', 'blink'], ['Zaharli tana', { thorns: 12, hp: 20 }], ['Yer yorilishi', 'quake']),
  dev: K('kuch', ['Dev qadami', 'quake'], ['Xarsang otish', 'stun'], ['Dev yuragi', { hp: 60 }], ['Tog‘ qulashi', 'meteor']),
}
const made = new Map<string, Kit>()
/** Odam o‘zi yaratgan personajga quroliga qarab yig‘iladi. */
export function kitOf(d: CharacterDef): Kit {
  const k = KITS[d.id]; if (k && (!d.skill || d.skill === k.skills[0].id)) return k; const s = ownSkill(d), key = d.weapon + s, was = made.get(key); if (was) return was
  const far = d.weapon === 'bow', wise = d.weapon === 'staff', a = s ?? (far ? 'volley' : wise ? 'storm' : 'spin'), L: SkillId[] = far ? ['root', 'rain'] : wise ? ['stun', 'sun'] : ['stun', 'quake'], q = K(far ? 'chaqqon' : wise ? 'aql' : 'kuch', [SKILLS[a].name, a], [SKILLS[L[0]].name, L[0]], ['Chiniqqan tana', far ? { crit: 6 } : wise ? { mreg: .6 } : { hp: 40 }], [SKILLS[L[1]].name, L[1]]); made.set(key, q); return q
}

export const TOP = 25, MAXLV = [4, 4, 4, 3, 10]
/** Keyingi darajaga tajriba (r – hozirgi daraja). */
export const xpNeed = (r: number) => r >= TOP ? 0 : 100 + 100 * Math.min(r, 5) + Math.max(0, r - 7) * 100
/** Mahoratni hozir o‘rgansa bo‘ladimi: oddiylari 1, 3, 5, 7-darajada, kuchlisi 6, 11, 16-da. 4 – xususiyatlar. */
export const canLearn = (h: Hero, i: number) => h.pts > 0 && h.lv[i] < MAXLV[i] && (i === 4 || h.rank >= (i === 3 ? 6 + 5 * h.lv[3] : 1 + 2 * h.lv[i]))
/** Qahramonning jang davomidagi holati: bot ham, o‘yinchi ham. lv: to‘rt mahorat va xususiyat bosqichlari. */
export interface Hero { lv: number[]; cd: number[]; mp: number; mmax: number; xp: number; rank: number; pts: number; st: Partial<Record<IStat, number>>; kills: number; deaths: number; helps: number; hits: number; denies: number; /** Raqib qahramonlarga bergan zarari */ dealt: number; /** Qayta tirilish buyumining qolgan vaqti */ soul: number; /** Oxirgi zarar bergan raqib qahramonlar */ by: Map<number, number> }
export const newHero = (): Hero => ({ lv: [0, 0, 0, 0, 0], cd: [0, 0, 0, 0], mp: 0, mmax: 0, xp: 0, rank: 1, pts: 1, st: {}, kills: 0, deaths: 0, helps: 0, hits: 0, denies: 0, dealt: 0, soul: 0, by: new Map() })
/** Uch xususiyat va ularning har darajada o‘sishi. */
export function attrs(d: CharacterDef, h: Hero) { const m = kitOf(d).main, up = h.rank - 1, of = (k: Main) => Math.round((k === m ? 21 : 15) + up * (k === m ? 2.6 : 1.7) + 2 * h.lv[4]); return { kuch: of('kuch'), chaqqon: of('chaqqon'), aql: of('aql'), main: m } }
/** Mahorat kuchi: bosqich, daraja va aql bilan o‘sadi. */
export const skillPower = (d: CharacterDef, h: Hero, i: number) => { const s = kitOf(d).skills[i]; return (24 + 13 * h.lv[i] + attrs(d, h).aql * .35) * s.pow }
export const skillCd = (d: CharacterDef, h: Hero, i: number, cdr = 0) => kitOf(d).skills[i].cd * (1 - .05 * Math.max(0, h.lv[i] - 1)) * (1 - Math.min(60, cdr) / 100)
/** Doim ishlaydigan mahoratlardan yig‘ilgan xususiyatlar. */
export function passives(d: CharacterDef, h: Hero) { const o: Partial<Record<IStat, number>> = {}; kitOf(d).skills.forEach((s, i) => { if (s.st && h.lv[i]) for (const [k, v] of Object.entries(s.st) as [IStat, number][]) o[k] = (o[k] ?? 0) + v * h.lv[i] }); return o }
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
