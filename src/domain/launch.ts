import { block, find } from './blocks'
import type { Block, BlockType, BlockValue, CharacterDef, Game } from './types'
import { isHero } from './kit'
import { clone } from './util'

/** O‘yin boshlanishidan oldingi tanlov: qanday o‘ynaladi, qanchalik qiyin, kim bilan. */
export type ModeId = 'towers' | 'hero' | 'both' | 'hide' | 'seek' | 'one'
export interface ModeInfo { id: ModeId; name: string; text: string }
export interface Pick { mode: ModeId; diff: number; hero: string; /** Har jamoada necha qahramon (0 – kartadagidek) */ size?: number; /** Uch yo‘lda o‘yinchi tomoni: 0 – o‘rmon elflari, 1 – qora qal’a */ side?: 0 | 1 }
/** Uch yo‘ldagi ikki klan. */
export const CLANS = [{ name: 'O‘rmon elflari', text: 'Pastki chap qo‘rg‘on' }, { name: 'Qora qal’a', text: 'Yuqori o‘ng qo‘rg‘on' }] as const
const MODE: Record<ModeId, ModeInfo> = {
  towers: { id: 'towers', name: 'Minora quraman', text: 'Oltinga minora qurib himoya qilasiz' }, hero: { id: 'hero', name: 'Qahramon bo‘laman', text: 'Dushmanlarni o‘zingiz to‘xtatasiz' }, both: { id: 'both', name: 'Ikkalasi birga', text: 'Ham qurasiz, ham jang qilasiz, dushman ko‘proq' },
  hide: { id: 'hide', name: 'Yashirinaman', text: 'Vaqt tugaguncha topilmang' }, seek: { id: 'seek', name: 'Qidiraman', text: 'Hammani vaqtida toping' }, one: { id: 'one', name: '', text: '' },
}
export const DIFFS = [
  { name: 'Oson', text: 'O‘rganish uchun', hp: .8, dmg: .7, count: .8, gold: 1.25 }, { name: 'O‘rtacha', text: 'Ozgina bosim', hp: 1, dmg: 1, count: 1, gold: 1 },
  { name: 'Qiyin', text: 'Xatoni kechirmaydi', hp: 1.25, dmg: 1.35, count: 1.1, gold: 1 }, { name: 'Dahshat', text: 'Faqat ustalarga', hp: 1.5, dmg: 1.7, count: 1.25, gold: .9 },
]
const defends = (g: Game) => g.blocks.some(b => b.type === 'waves' && b.p.to === 'base')
const cursed = (g: Game) => find(g, 'seek')?.p.then === 'pass'
/** Shu kartada tanlash mumkin bo‘lgan rejimlar. Bittasi bo‘lsa so‘ralmaydi. */
export const modesOf = (g: Game): ModeInfo[] => defends(g) ? [MODE.towers, MODE.hero, MODE.both] : cursed(g) ? [{ ...MODE.hide, name: '', text: '' }] : find(g, 'seek') ? [MODE.hide, MODE.seek] : [MODE.one]
export function firstMode(g: Game): ModeId { return defends(g) ? find(g, 'towers') || !find(g, 'hero') ? 'towers' : 'hero' : find(g, 'seek') ? !cursed(g) && find(g, 'seek')!.p.role === 'seek' ? 'seek' : 'hide' : 'one' }
/** Qahramon kerakmi va kimlar tanlanadi: to‘lqinlarda kelmaydigan personajlar. */
export const needsHero = (g: Game, m: ModeId) => m !== 'towers' && (m !== 'one' || !!find(g, 'hero'))
export function heroesOf(g: Game): CharacterDef[] {
  const foes = new Set(g.blocks.flatMap(b => b.type === 'waves' ? b.p.chars as string[] : b.type === 'boss' ? [b.p.char as string] : b.type === 'team' ? b.p.red as string[] : b.type === 'lanes' ? ['bfoot', 'rfoot', 'rbow', 'boss', 'wild'].flatMap(k => b.p[k] as string[]) : [])), mine = find(g, 'hero')?.p.char, lanes = !!find(g, 'lanes'), L = g.characters.filter(c => c.id === mine || !foes.has(c.id) || (lanes && isHero(c)))
  return L.sort((a, b) => +(b.id === mine) - +(a.id === mine))
}
/** Jamoaga jamoa o‘ynaladigan blok: 1×1, 3×3, 5×5 shunga yoziladi. */
export const versus = (g: Game) => find(g, 'lanes') ?? find(g, 'team')
/** Karta turi: ro‘yxatda nomi yonida turadi. */
export const kindOf = (g: Game) => find(g, 'lanes') ? 'Uch yo‘l jangi' : find(g, 'team') ? 'Jamoalar jangi' : find(g, 'seek') ? cursed(g) ? 'Quvlashmachoq' : 'Bekinmachoq' : find(g, 'craft') ? 'Omon qolish' : find(g, 'gems') ? 'Xazina yig‘ish' : defends(g) ? 'Qo‘rg‘on himoyasi' : 'Maydon jangi'
/** Tanlovga qarab kartaning vaqtinchalik nusxasini tayyorlaydi. Kartaning o‘zi o‘zgarmaydi. */
export function launch(src: Game, p: Pick): Game {
  const g = clone(src), D = DIFFS[p.diff] ?? DIFFS[1], drop = (...t: BlockType[]) => { g.blocks = g.blocks.filter(b => !t.includes(b.type)) }, need = (t: BlockType, v: Record<string, BlockValue> = {}) => { let b = find(g, t); if (!b) g.blocks.unshift(b = block(t, v)); return b }, scale = (b: Block, k: string, q: number, lo = 1) => { b.p[k] = Math.max(lo, Math.round(Number(b.p[k]) * q)) }
  g.hard = { hp: D.hp, dmg: D.dmg }
  if (defends(src)) {
    const towers = g.assets.filter(a => a.tower).map(a => a.id)
    if (p.mode === 'towers') drop('hero', 'powers', 'shop'); else { need('hero'); need('powers', { every: 7 }); need('shop') }
    if (p.mode === 'hero') drop('towers', 'gold'); else { const b = need('towers', { set: towers }); if (!(b.p.set as string[]).length) b.p.set = towers; need('gold') }
    // Yolg‘iz qahramon hamma joyga ulgurolmaydi: to‘lqin kichikroq, orasi uzoqroq. Ikkalasida esa dushman ko‘proq
    for (const b of g.blocks) if (b.type === 'waves' && b.p.to === 'base') { scale(b, 'size', p.mode === 'hero' ? .6 : p.mode === 'both' ? 1.6 : 1, 2); if (p.mode === 'both') b.p.power = Number(b.p.power) + 5 }
    if (p.mode === 'both') { g.hard.hp *= 1.4; g.hard.dmg *= 1.2; const b = find(g, 'gold')!; scale(b, 'kill', .6) } if (p.mode === 'hero') { g.hard.hp *= [.75, .85, .95, 1][p.diff]; scale(find(g, 'shop')!, 'kill', 1.7); const b = find(g, 'base'); if (b) scale(b, 'hp', [1.75, 1.4, 1.15, 1][p.diff]) }
    if (p.mode === 'towers') g.blocks = g.blocks.filter(b => !(b.type === 'lose' && b.p.when === 'hero') || g.blocks.filter(x => x.type === 'lose').length < 2)
  }
  const seek = find(g, 'seek')
  if (seek && cursed(src)) { seek.p.role = 'hide'; seek.p.fast = Number(seek.p.fast) + [-6, 0, 6, 10][p.diff]; seek.p.fuse = Math.max(8, Math.round(Number(seek.p.fuse) * [1.15, 1, .9, .8][p.diff])) }
  else if (seek) {
    // Mash’allar qiyinlikka qarab sekinroq yonadi (yashirinayotganda) yoki tezroq (quvayotganda)
    const l = find(g, 'lamps'); if (l) l.p.sec = Math.max(2, Math.round(Number(l.p.sec) * [.8, 1, 1.25, 1.5][p.mode === 'seek' ? 3 - p.diff : p.diff]))
    if (seek.p.role !== p.mode) { const t = g.blocks.find(b => b.p.when === 'time'), lamps = !!find(g, 'lamps'), n = Number(t?.p.n ?? 120); g.blocks = g.blocks.filter(b => !['win', 'lose'].includes(b.type)); g.blocks.push(...(p.mode === 'hide' ? [...(lamps ? [block('win', { when: 'lamps' }), block('lose', { when: 'time', n })] : [block('win', { when: 'time', n })]), block('lose', { when: 'caught' })] : [block('win', { when: 'found' }), ...(lamps ? [block('lose', { when: 'lamps' })] : []), block('lose', { when: 'time', n: Math.max(n, Number(seek.p.nh) * 24) })])); seek.p.role = p.mode }
    if (p.mode === 'hide') { seek.p.see = Math.max(2, Number(seek.p.see) + [-1, 0, .8, 1.6][p.diff]); seek.p.fast = Number(seek.p.fast) + [-10, 0, 15, 30][p.diff]; seek.p.ns = Number(seek.p.ns) + [0, 0, 1, 1][p.diff] }
    else for (const b of g.blocks) if (b.type === 'lose' && b.p.when === 'time') scale(b, 'n', [1.35, 1, .85, .7][p.diff])
  }
  for (const b of g.blocks) { if (b.type === 'waves') { scale(b, 'size', D.count); if (p.diff > 1) b.p.more = Number(b.p.more) + p.diff - 1 } if (b.type === 'gold') { scale(b, 'start', D.gold, 0); scale(b, 'wave', D.gold, 0) } }
  // Ko‘p dushman ko‘p oltin bo‘lib, qiyin daraja osonlashib ketmasin
  for (const b of g.blocks) if (b.type === 'waves' && b.p.to === 'hero' && b.p.when !== 'night' && !find(g, 'gems')) b.p.power = Math.max(0, Number(b.p.power) + [-10, 4, 10, 10][p.diff])
  if (find(g, 'lanes')) { g.hard.hp *= [1, 1.2, 1.3, 1.4][p.diff]; g.hard.dmg *= [1, 1.35, 1.5, 1.6][p.diff] }
  if (find(g, 'team')) { g.hard.hp *= 1.35; g.hard.dmg *= 1.3 }
  const sh = find(g, 'shop'), pw = find(g, 'powers'), tm = find(g, 'team'); if (sh) scale(sh, 'kill', [1.25, 1, .8, .65][p.diff]); if (pw) pw.p.every = Number(pw.p.every) + Math.max(0, p.diff - 1) * 2; if (tm) tm.p.plus = [0, 2, 4, 6][p.diff]
  const vs = versus(g); if (vs && p.size) vs.p.size = p.size
  const hero = find(g, 'hero'); if (hero && p.hero && g.characters.some(c => c.id === p.hero)) hero.p.char = p.hero
  return g
}
