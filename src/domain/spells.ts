import type { KitSkill } from './kit'

/** Mahoratlar ma’lumot bilan yoziladi: qayerga, nima qiladi. Bajarilishi spellcast.ts da, matni shu ma’lumotdan o‘zi chiqadi. */
export type Aim = 'foe' | 'ally' | 'spot' | 'line' | 'cone' | 'self' | 'dash' | 'leap' | 'behind' | 'swap' | 'all'
/** Ko‘rinishi: rangi va zarralari shunga bog‘liq */
export type El = 'steel' | 'fire' | 'ice' | 'storm' | 'holy' | 'dark' | 'blood' | 'earth' | 'wind' | 'poison' | 'water' | 'moon'
export const EL: Record<El, string> = { steel: '#dfe6ea', fire: '#ff7a2c', ice: '#8fd8ff', storm: '#ffe66b', holy: '#ffe9a8', dark: '#b87cff', blood: '#ff4b43', earth: '#d3a266', wind: '#c8f2e2', poison: '#9be04a', water: '#59b9ff', moon: '#b9c8ff' }
/** Vaqtinchalik ta’sirlar: foydali va zararli. Soniyasi Unit.buff da. */
export const GOOD = ['guard', 'rally', 'rage', 'hide', 'dbl', 'fast', 'mend', 'pure', 'cloak', 'mirror', 'lust', 'shock', 'shell', 'quick', 'grow', 'undying', 'invert', 'reborn'] as const
export const BAD = ['root', 'blind', 'weak', 'mark', 'fear', 'taunt', 'disarm'] as const
export type Good = (typeof GOOD)[number]
export type Bad = (typeof BAD)[number]
export interface Spell extends Partial<Record<Bad, number>> {
  aim: Aim; /** Yetish masofasi, ta’sir radiusi, chiziqning yarim eni (katak) */ far?: number; r?: number; w?: number; el: El
  /** Zarar karrasi; n marta, har gap soniyada; delay – tushishidan oldingi vaqt */ dmg?: number; n?: number; gap?: number; delay?: number
  /** Nishon umumiy jonining foizi; joni shu foizdan kam bo‘lsa yiqitadi */ pct?: number; kill?: number; /** Nishon yonidagilarga ham tegadi */ splash?: number
  stun?: number; mute?: number; frog?: number; thin?: number; /** [soniya, qolgan tezlik ulushi] */ slow?: [number, number]; /** [soniyasiga karra, soniya] */ burn?: [number, number]
  /** Itarish, o‘ziga tortish va uloqtirish (katak) */ push?: number; pull?: number; toss?: number; /** Zararning shu ulushi jon bo‘lib qaytadi */ steal?: number; mburn?: number
  /** O‘ziga, sheriklarga (team – radiusdagi hammaga) */ self?: Partial<Record<Good, number>>; good?: Partial<Record<Good, number>>; team?: boolean; heal?: number; /** Qalqon karrasi */ shell?: number; clean?: boolean; /** Jonining shu ulushini to‘laydi */ cost?: number
  call?: number; clone?: boolean; bounce?: number; shot?: 'arrow' | 'cannon' | 'ice' | 'magic'; speed?: number
  /** Chiziq orqaga ham qaytadi; birinchisiga tegib to‘xtaydi; maydon: egasi bilan yuradi, oldinga yumalaydi, dushman ortidan boradi, har safar bittasini tanlaydi, tarqoq tushadi; kimdir bosguncha kutadi */
  back?: boolean; first?: boolean; follow?: boolean; roll?: boolean; chase?: boolean; pick?: boolean; scatter?: boolean; trap?: boolean; /** Nishondan nishonga sakrab uradi; yiqitsa qayta tayyor bo‘ladi */ dance?: boolean; reset?: boolean
  /** Tayyorlanish karrasi (buyumdan) */ cdk?: number
}
/** Buyum bergan qo‘shimcha mahorat ustiga qo‘shiladi: sonlar yig‘iladi, juftlikda vaqt yig‘iladi va kuchlisi qoladi. */
export function merge(a: Spell, b: Partial<Spell>): Spell {
  const o = { ...a } as Record<string, unknown>
  for (const [k, v] of Object.entries(b)) { const w = o[k]
    if (k === 'cdk') o[k] = ((w as number) ?? 1) * (v as number); else if (k === 'self' || k === 'good') { const q = { ...(w as object) } as Record<string, number>; for (const [x, y] of Object.entries(v as object)) q[x] = Math.max(q[x] ?? 0, y as number); o[k] = q }
    else if (k === 'slow' && w) o[k] = [(w as number[])[0] + (v as number[])[0], Math.min((w as number[])[1], (v as number[])[1])]; else if (k === 'burn' && w) o[k] = [(w as number[])[0] + (v as number[])[0], Math.max((w as number[])[1], (v as number[])[1])]
    else if (k === 'n') o[k] = ((w as number) ?? 1) + (v as number); else o[k] = typeof v === 'number' ? ((w as number) ?? 0) + v : v }
  return o as unknown as Spell
}

/** Doim ishlaydigan mahoratlar: v – bosqichdagi qiymat (1-dan 4-gacha), matni shu songa qarab. Ta’siri spellcast.ts da. */
const P = (v: [number, number, number, number], text: (x: number) => string) => ({ v, text })
export const PASS = {
  iron: P([4, 7, 10, 13], x => `Siz va yaqin sheriklar zirhi +${x}%`), multi: P([1, 2, 3, 4], x => `O‘qingiz nishon yonidagi yana ${x} ta dushmanga yarim kuch bilan tegadi`), focus: P([6, 9, 12, 15], x => `Har mahoratdan keyin 6 soniya ${x}% tezroq yurasiz va mahorat kuchingiz shuncha oshadi, 3 martagacha yig‘iladi`),
  back: P([25, 40, 55, 70], x => `Dushmanning orqasidan ursangiz, zarba ${x}% kuchliroq`), greed: P([5, 9, 13, 17], x => `Har yengilgan askar uchun +${x} oltin va biroz jon olasiz`), last: P([15, 22, 29, 36], x => `Joningiz 40% dan kam bo‘lsa, ${x}% kam zarar olasiz va tezroq yurasiz`),
  dirty: P([10, 15, 20, 25], x => `Zarbangiz ${x}% ehtimol bilan dushman ko‘ziga qum sochadi: 1,5 soniya ko‘p zarbasi tegmaydi`), grace: P([1, 1.8, 2.6, 3.4], x => `Siz va yaqin sheriklar soniyasiga ${x} jon va mana olib turadi`), counter: P([15, 21, 27, 33], x => `Sizni yaqindan urgan dushmanga ${x}% ehtimol bilan darrov javob zarbasi berasiz`),
  cleave: P([25, 35, 45, 55], x => `Zarbangiz nishon yonidagilarga ham ${x}% tegadi`), field: P([40, 70, 100, 130], x => `Har 12 soniyada ${x} zararni yutadigan qalqon paydo bo‘ladi`), fangs: P([6, 10, 14, 18], x => `Zarbangizning ${x}% i jon bo‘lib qaytadi`), heap: P([6, 9, 12, 15], x => `Yoningizda kim yiqilsa, umumiy joningiz ${x} ga oshib qoladi, 40 martagacha`),
  chill: P([8, 13, 18, 23], x => `Yaqiningizdagi dushmanlar ${x}% sekin yuradi va sekin uradi`), bash: P([10, 14, 18, 22], x => `Zarbangiz ${x}% ehtimol bilan 0,8 soniya gangitadi`), feast: P([5, 8, 11, 14], x => `Kimnidir yiqitsangiz, joningizning ${x}% i darrov qaytadi`), knit: P([.6, 1, 1.4, 1.8], x => `Joningiz qancha kam bo‘lsa, shuncha tez to‘ladi: soniyasiga ${x}% gacha`),
  after: P([16, 26, 36, 46], x => `Har mahoratingizdan keyin yer silkinib, yaqindagilarga ${x} zarar beradi`), tithe: P([12, 20, 28, 36], x => `Yoningizda kim yiqilsa, ${x} mana olasiz`), calm: P([7, 11, 15, 19], x => `Zarbalarning ${x}% idan chap berasiz, har chap berganda jon olasiz`), berserk: P([30, 50, 70, 90], x => `Joningiz kamaygan sari tezroq urasiz: ${x}% gacha`),
  third: P([35, 55, 75, 95], x => `Har uchinchi zarbangiz ${x}% kuchliroq va dushmanni sekinlatadi`), hunt: P([2, 3, 4, 5], x => `Bir nishonga har uchinchi zarbangiz uning umumiy jonidan yana ${x}% oladi`), cold: P([12, 18, 24, 30], x => `Zarbangiz ${x}% sekinlatadi, har zarbada yurishingiz tezlashadi`), echo: P([14, 20, 26, 32], x => `Mahoratingiz ${x}% ehtimol bilan manasiz yana bir marta ishlaydi`),
  stalk: P([30, 45, 60, 75], x => `2 soniya urmay tursangiz ko‘rinmay qolasiz, keyingi zarbangiz ${x}% kuchliroq`), might: P([1.2, 1.8, 2.4, 3], x => `Zarbangizga umumiy joningizning ${x}% i qo‘shiladi`), venom: P([2, 3, 4, 5], x => `Har zarba zahar qatlami qo‘yadi: qatlamiga soniyasiga ${x} zarar, 6 qatlamgacha`), finish: P([20, 32, 44, 56], x => `Joni 40% dan kam dushmanga ${x}% ko‘p zarar berasiz`),
  zap: P([14, 20, 26, 32], x => `Sizni urgan dushmanga ${x}% ehtimol bilan tok uriladi va 0,4 soniya qotadi`), faith: P([6, 10, 14, 18], x => `Siz va yaqin sheriklar sehrdan ${x}% himoyalanadi, jon tiklanishi kuchliroq`),
} as const
export type PassId = keyof typeof PASS

const N = (x: number) => String(Math.round(x * 10) / 10).replace('.', 'o‘nlik belgisi ,'.at(-1)!)
const BUFFS: Record<Good, (t: string) => string> = { guard: t => `${t} s 60% kam zarar`, rally: t => `${t} s kuchli zarba va tez yurish`, rage: t => `${t} s g‘azab: tez urish, jon olish`, hide: t => `${t} s ko‘rinmaslik`, dbl: t => `${t} s ikki karra zarba`, fast: t => `${t} s juda tez yurish`, mend: t => `${t} s jon va mana to‘lishi`, pure: t => `${t} s to‘liq himoya`, cloak: t => `${t} s mahoratdan yarim zarar`, mirror: t => `${t} s zararni qaytarish`, lust: t => `${t} s zarardan jon olish`, shock: t => `${t} s yashin qalqoni`, shell: t => `${t} s zarar yutadigan qalqon`, quick: t => `${t} s 50% tez urish`, grow: t => `${t} s kuchli qiyofa: zarba +35%, zirh +20%`, undying: t => `${t} s o‘lmaslik`, invert: t => `${t} s zarar jonga aylanishi`, reborn: t => `${t} s ichida yiqilsa qayta tirilish` }
const HEX: Record<Bad, (t: string) => string> = { root: t => `${t} s joyiga mixlash`, blind: t => `${t} s ko‘r qilish`, weak: t => `${t} s zarbasini zaiflatish`, mark: t => `${t} s belgi: 25% ko‘p zarar oladi`, fear: t => `${t} s qo‘rqitib qochirish`, taunt: t => `${t} s o‘ziga jalb qilish`, disarm: t => `${t} s qurolsizlantirish` }
/** Mahorat bo‘laklari: qisqa iboralar. plus – buyum qo‘shadigan qismi. */
export function parts(s: Partial<Spell>, plus = false): string[] {
  const o: string[] = [], add = (...x: string[]) => o.push(...x)
  if (s.dmg && plus) add(`zarari +${Math.round(s.dmg * 100)}%`); if (s.n && plus) add(`yana ${s.n} marta`); if (s.far && plus) add(`masofasi +${N(s.far)} katak`); if (s.r && plus) add(`radiusi +${N(s.r)} katak`); if (s.w && plus) add('yo‘li kengroq'); if (s.splash) add(plus ? 'atrofiga kengroq tegish' : 'yonidagilarga ham tegish')
  if (s.dmg && !plus) add(s.n && s.n > 1 ? `${s.n} marta zarar` : 'zarar beradi'); if (s.pct) add(`umumiy jonidan ${s.pct}% zarar`); if (s.kill) add(plus ? `yiqitish chegarasi +${s.kill}%` : `joni ${s.kill}% dan kam bo‘lsa yiqitish`); if (s.bounce) add(`yana ${s.bounce} dushmanga sakrash`); if (s.call) add(s.clone ? `${s.call} ta nusxangiz` : `${s.call} ta yordamchi`)
  if (s.stun) add(`${N(s.stun)} s qotirish`); if (s.frog) add(`${N(s.frog)} s qurbaqaga aylantirish`); for (const k of BAD) if (s[k]) add(HEX[k](N(s[k]!))); if (s.mute) add(`${N(s.mute)} s sukut`); if (s.slow) add(`${N(s.slow[0])} s sekinlatish`); if (s.burn) add(s.el === 'poison' ? `${N(s.burn[1])} s zaharlash` : s.el === 'steel' ? `${N(s.burn[1])} s qon ketishi` : `${N(s.burn[1])} s kuydirish`); if (s.thin) add('zirhini yemirish'); if (s.mburn) add(`${s.mburn} manasini yoqish`)
  if (s.toss) add('havoga otish'); if (s.push) add('itarib yuborish'); if (s.pull) add('o‘zingizga tortish'); if (s.steal) add(`zararning ${Math.round(s.steal * 100)}% i jon bo‘lib qaytadi`); if (s.heal) add('jon berish'); if (s.shell && !s.self?.shell && !s.good?.shell) add('qalqoni kuchliroq'); if (s.clean) add('yomon ta’sirlarni tozalash')
  if (s.good) for (const [k, v] of Object.entries(s.good)) add(BUFFS[k as Good](N(v))); if (s.self) for (const [k, v] of Object.entries(s.self)) add('o‘zingizga ' + BUFFS[k as Good](N(v))); if (s.cost) add(`narxi joningizning ${Math.round(s.cost * 100)}% i`)
  if (s.back) add('qaytishda ham tegadi'); if (s.trap) add('dushman bosganda ishlaydi'); if (s.reset) add('yiqitsa darrov qayta tayyor'); if (s.cdk) add(`${Math.round((1 - s.cdk) * 100)}% tez tayyor bo‘ladi`); if (s.delay && s.delay < 0) add('tezroq portlaydi')
  return o
}
function where(s: Spell) {
  const f = N(s.far ?? 0), r = N(s.r ?? 0); if (s.dance) return `Raqibdan raqibga sakrab urasiz, ${f} katakdan`; if (s.roll) return `Oldinga ${f} katak yumalaydigan charx`; if (s.chase) return `Dushman ortidan yuradigan nur, ${f} katakkacha`; if (s.follow && s.pick) return `${r} katak atrofdagi tasodifiy dushmanlarga`; if (s.follow) return `Siz bilan yuradigan ${r} katakli doira`
  return { foe: `Bitta raqibga, ${f} katakdan`, ally: `Sherikka yoki o‘zingizga, ${f} katakdan`, spot: `Yerdagi doiraga, ${f} katakkacha`, line: `To‘g‘ri chiziq bo‘ylab ${f} katak`, cone: `Oldingizga yelpig‘ich, ${f} katak`, self: s.r ? s.team && !s.dmg ? `Yaqin sheriklarga, ${r} katak` : `Atrofingizga, ${r} katak` : 'O‘zingizga', dash: `Oldinga ${f} katak otilasiz`, leap: `${f} katakkacha sakraysiz`, behind: `Raqib orqasiga o‘tasiz, ${f} katakdan`, swap: `Raqib bilan o‘rin almashasiz, ${f} katakdan`, all: 'Xaritadagi hamma raqib qahramonga' }[s.aim]
}
export const spellText = (s: Spell) => { const L = parts(s); return where(s) + (L.length ? ': ' + L.join(', ') : '') }
/** Mahorat matni: tugmalisi ma’lumotdan, doimiysi bosqichiga qarab. */
export const skillText = (k: KitSkill, lv = 1, s = k.spell) => s ? spellText(s) : PASS[k.pass!].text(PASS[k.pass!].v[Math.max(0, Math.min(3, lv - 1))])
/** Mo‘ljalga olish uchun: yetish masofasi, doira radiusi, joy ko‘rsatiladimi. */
export const aimed = (s: Spell) => ({ R: s.far ?? 0, r: s.aim === 'line' || s.aim === 'cone' || s.aim === 'dash' ? .7 : s.aim === 'spot' || s.aim === 'leap' ? s.r ?? 1 : .9, on: !!s.far })
/** Qahramonning o‘z buyumi raqami (rasmi ham shu: engine/pictures.ts). */
export const ownId = (hero: string, i: number) => `xos-${hero}-${i}`
