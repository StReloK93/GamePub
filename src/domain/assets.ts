import type { AssetDef, AssetKind, Attack, Look, StateId, TowerLevel, TowerStats } from './types'
import { ASSET_MODELS } from './models'
import { muteAll, pick, uid, type Rng } from './util'

interface KindInfo { name: string; forms: string[]; a: string; b: string; c: string; colors: [string, string, string] }
export const KINDS: Record<AssetKind, KindInfo> = {
  tower: { name: 'Minora', forms: ['Dumaloq', 'Kvadrat', 'Yog‘och', 'Koshinli'], a: 'Balandligi', b: 'Kengligi', c: 'Bezagi', colors: ['Devor', 'Tom', 'Qurol'] },
  castle: { name: 'Qal’a', forms: ['Qasr', 'Chodir', 'Registon'], a: 'Balandligi', b: 'Kengligi', c: 'Bayrog‘i', colors: ['Devor', 'Tom', 'Bayroq'] },
  house: { name: 'Uy', forms: ['Uycha', 'Tegirmon', 'Hovli', 'Bozor'], a: 'Balandligi', b: 'Kengligi', c: 'Tomi', colors: ['Devor', 'Tom', 'Eshik'] },
  tree: { name: 'Daraxt', forms: ['Archa', 'Bargli', 'Palma'], a: 'Balandligi', b: 'Qalinligi', c: 'Egilishi', colors: ['Barg', 'Och barg', 'Tana'] },
  rock: { name: 'Tosh', forms: ['Tosh', 'Ustun'], a: 'Balandligi', b: 'Kengligi', c: 'Bo‘laklari', colors: ['Tosh', 'Usti', 'Mox'] },
  crystal: { name: 'Kristall', forms: ['To‘da', 'Yakka'], a: 'Balandligi', b: 'Qalinligi', c: 'Tarqoqligi', colors: ['Kristall', 'Uchi', 'Asos'] },
  chest: { name: 'Xazina', forms: ['Sandiq', 'Tangalar'], a: 'Balandligi', b: 'Kengligi', c: 'Ochiqligi', colors: ['Yog‘och', 'Temir', 'Oltin'] },
  lamp: { name: 'Chiroq', forms: ['Fonar', 'Gulxan'], a: 'Balandligi', b: 'Qalinligi', c: 'Yorug‘i', colors: ['Ustun', 'Quti', 'Nur'] },
  bush: { name: 'Buta', forms: ['Mevali', 'Gulli'], a: 'Balandligi', b: 'Kengligi', c: 'Mevasi', colors: ['Barg', 'Och barg', 'Meva'] },
  fence: { name: 'Devor', forms: ['Taxta', 'Tosh', 'Shox', 'Yaxlit'], a: 'Balandligi', b: 'Qalinligi', c: 'Bezagi', colors: ['Devor', 'Tepasi', 'Bezak'] },
  box: { name: 'Quti', forms: ['Quti', 'Bochka', 'Qovoq'], a: 'Balandligi', b: 'Kengligi', c: 'Soni', colors: ['Asosi', 'Chizig‘i', 'Bezak'] },
  ruin: { name: 'Xaroba', forms: ['Ustunlar', 'Haykal'], a: 'Balandligi', b: 'Kengligi', c: 'Siniqligi', colors: ['Tosh', 'Usti', 'Mox'] },
}
export const ATTACKS: { id: Attack; name: string; hint: string }[] = [
  { id: 'arrow', name: 'O‘q', hint: 'Tez otadi, bitta dushmanga' },
  { id: 'cannon', name: 'To‘p', hint: 'Sekin, lekin atrofdagilarga ham tegadi' },
  { id: 'ice', name: 'Muz', hint: 'Dushmanni sekinlashtiradi' },
  { id: 'bolt', name: 'Chaqmoq', hint: 'Uchta dushmanga birdan sakraydi' },
]
/** Zarba turi: o‘q va to‘p — jismoniy (zirh to‘sadi), muz va chaqmoq — sehrli (sehrdan himoya to‘sadi). */
export const isMagic = (a: Attack) => a === 'ice' || a === 'bolt'
export const STATES: { id: StateId; name: string; hint: string }[] = [{ id: 'l2', name: '2-daraja', hint: 'Bir marta kuchaytirilganda' }, { id: 'l3', name: '3-daraja', hint: 'Eng yuqori darajada' }, { id: 'hurt', name: 'Shikastlangan', hint: 'Joni yarmidan kam qolganda' }, { id: 'dead', name: 'Buzilgan', hint: 'Joni tugaganda' }]
const LOOK: Record<StateId, Look> = { l2: { size: 1.12, tone: 1, smoke: false }, l3: { size: 1.25, tone: 1, smoke: false }, hurt: { size: 1, tone: .72, smoke: true }, dead: { size: .9, tone: .5, smoke: true } }
export const defaultLook = (s: StateId, d: AssetDef): Look => ({ ...LOOK[s], ...(s === 'dead' && d.model ? { model: d.kind === 'castle' ? 'qasr-xaroba' : 'ustunlar' } : {}) })
export const lookOf = (d: AssetDef, s: StateId): Look => d.states?.[s] ?? defaultLook(s, d)
/** Shu holatdagi buyum ta’rifi: boshqa model tanlangan bo‘lsa o‘sha chiziladi. */
const looks = new WeakMap<AssetDef, Map<string, AssetDef>>()
export function dressed(d: AssetDef, model?: string): AssetDef { if (!model || model === d.model) return d; let m = looks.get(d); if (!m) looks.set(d, m = new Map()); let q = m.get(model); if (!q) m.set(model, q = { ...d, id: d.id + '~' + model, model, states: undefined }); return q }
/** Keyingi darajalar: zarbasi up % ga, uzoqligi va tezligi ozroq oshadi. */
export const grow = (t: Omit<TowerLevel, never>, up = 60): TowerLevel[] => [1, 2].map(k => ({ damage: Math.round(t.damage * (1 + up / 100) ** k), range: Math.round(t.range * (1 + .1 * k) * 10) / 10, rate: Math.round(t.rate * (1 + .1 * k) * 100) / 100, price: Math.round(t.price * .8 * k / 5) * 5 }))
export const TOWER_EXTRA = { splash: 1.15, slow: 50, chain: 3 }
/** Eski yoki chala ta’rifni to‘ldiradi. */
export function fillAsset(a: AssetDef, up = 60): AssetDef {
  if (a.tower) { const t = a.tower as TowerStats; a.tower = { ...TOWER_EXTRA, ...t, next: t.next ?? grow(t, up) } }
  if (a.kind === 'tower' || a.kind === 'fence') { a.hp ??= a.kind === 'fence' ? 80 : 120; a.armor ??= 0 }
  return a
}
const S = (a: number, b: number, c: number) => ({ a, b, c })
/** Shakl va ranglardan yasalgan ko‘rinishi: tayyor model olib tashlansa shu qoladi. */
export const plainAssets = (): AssetDef[] => [
  { id: 't-arrow', name: 'Kamon minorasi', kind: 'tower', form: 2, shape: S(.5, .4, .5), colors: { main: '#a9744a', second: '#d8402f', accent: '#e8b93c' }, hp: 110, armor: 0, tower: { attack: 'arrow', damage: 9, range: 3.4, rate: 1.6, price: 50 } },
  { id: 't-cannon', name: 'To‘p minorasi', kind: 'tower', form: 1, shape: S(.35, .7, .5), colors: { main: '#a7aeb5', second: '#f07f2a', accent: '#38424d' }, hp: 200, armor: 25, tower: { attack: 'cannon', damage: 20, range: 3, rate: .6, price: 90 } },
  { id: 't-ice', name: 'Muz minorasi', kind: 'tower', form: 3, shape: S(.6, .35, .6), colors: { main: '#e6d5b0', second: '#1fa3a8', accent: '#7fd6e8' }, hp: 130, armor: 10, tower: { attack: 'ice', damage: 6, range: 3, rate: 1.1, price: 70 } },
  { id: 't-bolt', name: 'Chaqmoq minorasi', kind: 'tower', form: 3, shape: S(.9, .3, .8), colors: { main: '#d9c3a0', second: '#2b4bb0', accent: '#ffe066' }, hp: 150, armor: 10, tower: { attack: 'bolt', damage: 13, range: 3.4, rate: .8, price: 130 } },
  { id: 'registon', name: 'Registon', kind: 'castle', form: 2, shape: S(.6, .6, .2), colors: { main: '#e6d0a2', second: '#1fb0ae', accent: '#2450a8' } },
  { id: 'hovli', name: 'Hovli uy', kind: 'house', form: 2, shape: S(.5, .7, .5), colors: { main: '#ead7ae', second: '#1fb0ae', accent: '#2450a8' } },
  { id: 'bozor', name: 'Bozor rastasi', kind: 'house', form: 3, shape: S(.5, .7, .5), colors: { main: '#a9744a', second: '#d8402f', accent: '#2450a8' } },
  { id: 'castle', name: 'Qal’a', kind: 'castle', form: 0, shape: S(.5, .5, .6), colors: { main: '#d8cdb8', second: '#2f6fd0', accent: '#f7c331' } },
  { id: 'camp', name: 'Chodir', kind: 'castle', form: 1, shape: S(.5, .5, .6), colors: { main: '#f3ead4', second: '#d8402f', accent: '#f7c331' } },
  { id: 'house', name: 'Uycha', kind: 'house', form: 0, shape: S(.4, .6, .5), colors: { main: '#f0dfc0', second: '#c8553a', accent: '#6d4a2c' } },
  { id: 'mill', name: 'Tegirmon', kind: 'house', form: 1, shape: S(.7, .5, .5), colors: { main: '#f3f1ea', second: '#8a5a3a', accent: '#d8402f' } },
  { id: 'pine', name: 'Archa', kind: 'tree', form: 0, shape: S(.6, .5, .2), colors: { main: '#2f7d4a', second: '#57a857', accent: '#7a4e30' } },
  { id: 'oak', name: 'Bargli daraxt', kind: 'tree', form: 1, shape: S(.5, .6, .3), colors: { main: '#5fa53a', second: '#8cc84b', accent: '#7a4e30' } },
  { id: 'palm', name: 'Palma', kind: 'tree', form: 2, shape: S(.7, .5, .6), colors: { main: '#3f9a4a', second: '#7fc255', accent: '#b08555' } },
  { id: 'rock', name: 'Tosh', kind: 'rock', form: 0, shape: S(.4, .6, .5), colors: { main: '#8f98a0', second: '#b4bcc2', accent: '#7fae52' } },
  { id: 'crystal', name: 'Kristall', kind: 'crystal', form: 0, shape: S(.5, .5, .5), colors: { main: '#c94a8c', second: '#ffb3da', accent: '#6f6a78' } },
  { id: 'chest', name: 'Sandiq', kind: 'chest', form: 0, shape: S(.5, .5, .7), colors: { main: '#a2592a', second: '#6b7681', accent: '#f7c331' } },
  { id: 'lamp', name: 'Fonar', kind: 'lamp', form: 0, shape: S(.6, .4, .7), colors: { main: '#38424d', second: '#38424d', accent: '#ffd76a' } },
  { id: 'berry', name: 'Mevali buta', kind: 'bush', form: 0, shape: S(.5, .6, .7), colors: { main: '#3f8f3f', second: '#6fb84a', accent: '#e4374a' } },
  { id: 'fence', name: 'Taxta devor', kind: 'fence', form: 0, shape: S(.5, .5, .5), colors: { main: '#a9744a', second: '#7a4e30', accent: '#f7c331' } },
  { id: 'gisht', name: 'Sariq g‘isht devor', kind: 'fence', form: 3, shape: S(.95, .5, .5), colors: { main: '#d9961f', second: '#efb544', accent: '#ffb347' } },
  { id: 'devor', name: 'Yaxlit devor', kind: 'fence', form: 3, shape: S(.5, .5, .5), colors: { main: '#8d8a94', second: '#b9b6bd', accent: '#ffb347' } },
  { id: 'box', name: 'Quti', kind: 'box', form: 0, shape: S(.5, .5, .6), colors: { main: '#b98350', second: '#7a4e30', accent: '#e8b93c' } },
  { id: 'pumpkin', name: 'Qovoq', kind: 'box', form: 2, shape: S(.4, .6, .5), colors: { main: '#f07f2a', second: '#c8551a', accent: '#3f8f3f' } },
  { id: 'ruin', name: 'Xaroba', kind: 'ruin', form: 0, shape: S(.6, .5, .5), colors: { main: '#c9c3b4', second: '#e2ddd0', accent: '#7fae52' } },
  { id: 'fire', name: 'Gulxan', kind: 'lamp', form: 1, shape: S(.4, .5, .7), colors: { main: '#7a4e30', second: '#8f98a0', accent: '#ffd76a' } },
].map(x => fillAsset({ ...x, colors: muteAll(x.colors) } as AssetDef))
/** Har buyumga tanlangan tayyor model. Archa, bargli daraxt va buta o‘zimizniki: ular tiniqroq va yengilroq. */
const REAL: Record<string, string> = { 't-arrow': 'kuzatuv', 't-cannon': 'tosh-minora', 't-ice': 'elf-minora', 't-bolt': 'sehr-minora', registon: 'masjid', hovli: 'paxsa-uy', bozor: 'rasta', castle: 'qasr', camp: 'chodir', house: 'uy', mill: 'tegirmon', palm: 'palma', rock: 'xarsang', crystal: 'kristall-tosh', chest: 'sandiq', lamp: 'fonar', fence: 'panjara', box: 'quti', pumpkin: 'qovoq', ruin: 'ustunlar', fire: 'gulxan' }
/** 3-darajada boshqa ko‘rinishga kiradigan minoralar */
const RISE: Record<string, string> = { 't-arrow': 'minora', 't-bolt': 'qora-minora' }
const extra = (id: string, name: string, kind: AssetKind, model: string): AssetDef => ({ ...plainAssets().find(x => x.kind === kind)!, id, name, model, shape: S(.5, .5, .5) })
/** Uch yo‘lning ikki qo‘rg‘oni: o‘rmon elflari va qora qal’a. Minoralarining kuchi bir xil, faqat ko‘rinishi boshqa. */
const DARK = '#6f5f72', ASH = '#8a7278'
const realm = (): AssetDef[] => { const P = plainAssets(), tower = (id: string, of: string, name: string, model: string, tone?: string): AssetDef => ({ ...P.find(x => x.id === of)!, id, name, model, tone, shape: S(.5, .5, .5) }), tint = (a: AssetDef, tone: string) => ({ ...a, tone })
  return [tower('e-kamon', 't-arrow', 'Elf kamon minorasi', 'elf-minora'), tower('e-sehr', 't-bolt', 'Elf sehr minorasi', 'sehr-minora'), tower('e-toj', 't-cannon', 'Elf qo‘riqchi minorasi', 'minora', '#dcf2d6'),
    tower('q-kamon-m', 't-arrow', 'Qora soqchi minorasi', 'dumaloq-minora', DARK), tower('q-sehr-m', 't-bolt', 'Qora sehr minorasi', 'qora-minora'), tower('q-toj-m', 't-cannon', 'Qora qal’a minorasi', 'tosh-minora', DARK),
    extra('elf-uy', 'Elf uyi', 'house', 'yogoch-uy'), extra('tosh-chiroq', 'Tosh chiroq', 'lamp', 'tosh-chiroq'), tint(extra('qora-uy', 'Qora uy', 'house', 'tosh-uy'), ASH), tint(extra('qora-xaroba', 'Qora xaroba', 'ruin', 'qasr-xaroba'), DARK), tint(extra('qora-qoya', 'Qora qoya', 'rock', 'qoya'), '#57495c'), extra('qizil-tosh', 'Qizil tosh', 'rock', 'qizil-tosh'), extra('tonka', 'To‘nka', 'tree', 'tonka'),
    tint(extra('qora-kazarma', 'Qora kazarma', 'house', 'kazarma'), ASH), tint(extra('qora-qasr', 'Qora qasr', 'castle', 'qasr'), DARK), { ...P.find(x => x.id === 'devor')!, id: 'qora-devor', name: 'Qora devor', shape: S(1, .5, .5), colors: { main: '#3d3442', second: '#473c4c', accent: '#ff6a2a' } }] }
export const starterAssets = (): AssetDef[] => [...plainAssets().map(x => REAL[x.id] ? { ...x, model: REAL[x.id], shape: S(.5, .5, .5), ...(RISE[x.id] && { states: { l3: { ...LOOK.l3, size: 1.15, model: RISE[x.id] } } }) } : x),
  { ...plainAssets().find(x => x.id === 'oak')!, id: 'kuzgi', name: 'Kuzgi daraxt', colors: { main: '#a5562f', second: '#cf8a45', accent: '#5f4534' } }, extra('ballista', 'Qamal aravasi', 'box', 'ballista'), extra('kazarma', 'Kazarma', 'house', 'kazarma'), extra('yurak', 'Kristall', 'castle', 'sehrli-kristall'),
  extra('kul-tosh', 'Kulrang tosh', 'rock', 'kul-tosh'), extra('otov', 'O‘tov', 'house', 'otov'), extra('mexmonxona', 'Mehmonxona', 'house', 'mexmonxona'), extra('temirchi', 'Temirchi', 'house', 'temirchi'), extra('quduq', 'Quduq', 'house', 'quduq'), extra('tashlandiq', 'Tashlandiq uy', 'house', 'tashlandiq-uy'), extra('qoya', 'Qoya', 'rock', 'qoya'), extra('kaktus', 'Kaktus', 'tree', 'kaktus'), extra('bochka', 'Bochka', 'box', 'bochka'), extra('qumqop', 'Qum qoplar', 'fence', 'qum-qop'), extra('ravoq', 'Ravoq', 'ruin', 'ravoq'), extra('vayrona', 'Vayrona bino', 'ruin', 'vayrona-bino'), extra('mashina', 'Eski mashina', 'ruin', 'zang-mashina'), extra('avtobus', 'Eski avtobus', 'ruin', 'avtobus'), ...realm()]
export const newAsset = (kind: AssetKind): AssetDef => {
  const s = starterAssets().find(x => x.kind === kind)!
  return { ...s, id: uid(), name: KINDS[kind].name }
}
export function randomAsset(r: Rng, d: AssetDef): AssetDef {
  if (d.model) { const o = ASSET_MODELS[d.kind].filter(x => x.id !== d.model), z = () => Math.round((.3 + r() * .5) * 100) / 100; return { ...d, model: o.length ? pick(r, o).id : d.model, shape: S(z(), z(), .5) } }
  const v = () => Math.round(r() * 100) / 100
  const stone = ['#d8cdb8', '#a7aeb5', '#cfe2ee', '#7c6f9c', '#c79b72', '#8c6f63'], roof = ['#d8402f', '#2f6fd0', '#1f8f8a', '#f07f2a', '#6b4bc0', '#5d3b52', '#5fae3f']
  const acc = ['#f7c331', '#7fd6e8', '#ff8a5c', '#9ad06a', '#ffb3da', '#38424d']
  const leaf = [['#2f7d4a', '#57a857'], ['#5fa53a', '#8cc84b'], ['#c8662a', '#f0a03c'], ['#c94a8c', '#f3a3c8'], ['#1f7f78', '#58b8a0'], ['#8fb7c6', '#eef6f8']]
  const col = d.kind === 'tree' || d.kind === 'bush' ? (l => ({ main: l[0], second: l[1], accent: pick(r, ['#7a4e30', '#b08555', '#5b4a44', '#e6ded2']) }))(pick(r, leaf))
    : d.kind === 'rock' ? { main: pick(r, ['#8f98a0', '#b08a66', '#6f6a78', '#c9b28a']), second: pick(r, ['#b4bcc2', '#d9c29a', '#dfe8ec']), accent: pick(r, ['#7fae52', '#3f9a4a', '#d9c29a']) }
      : d.kind === 'crystal' ? { main: pick(r, ['#c94a8c', '#2f6fd0', '#1f8f8a', '#6b4bc0', '#5fae3f']), second: pick(r, ['#ffb3da', '#bfe8ff', '#d9ffd0', '#fff2b8']), accent: '#6f6a78' }
        : { main: pick(r, stone), second: pick(r, roof), accent: pick(r, acc) }
  return { ...d, form: Math.floor(r() * KINDS[d.kind].forms.length), shape: S(v(), v(), v()), colors: muteAll(col) }
}
