import type { CharacterDef, CharStats } from './types'
import { CHAR_MODELS } from './models'
import { mute, muteAll, pick, uid, type Rng } from './util'

export const STATS: CharStats = { hp: 40, speed: 2, damage: 10, armor: 0, resist: 0, bounty: 1, siege: false }
/** Eski personajga yangi sozlamalarni qo‘shadi. */
export const fillChar = (c: CharacterDef): CharacterDef => { c.stats = { ...STATS, ...(STARTER[c.id] ?? {}), ...c.stats }; return c }
/** Zirh, sehrdan himoya va bino buzishi: har dushmanga boshqa minora qarshi. */
const STARTER: Record<string, Partial<CharStats>> = { knight: { armor: 30, resist: 10 }, orc: { armor: 35, bounty: 2, siege: true }, skeleton: { armor: 10 }, robot: { armor: 55, bounty: 3, siege: true }, dev: { armor: 30, resist: 25, bounty: 3, siege: true }, alvasti: { resist: 60, bounty: 2 }, skelbow: { bounty: 1.5 }, bear: { armor: 15, siege: true }, zombie: { resist: 15 }, bori: { resist: 10, bounty: 2 }, maxluq: { resist: 30, bounty: 1.5 }, askar: { armor: 15 }, malika: { armor: 15, resist: 20 }, ronin: { armor: 10, resist: 10 }, mage: { resist: 40 } }
type Opt<T extends string> = { id: T; name: string }[]
export const RACES: Opt<CharacterDef['race']> = [
  { id: 'human', name: 'Odam' }, { id: 'elf', name: 'Elf' }, { id: 'orc', name: 'Ork' },
  { id: 'robot', name: 'Robot' }, { id: 'skeleton', name: 'Skelet' }, { id: 'cat', name: 'Mushuk' },
  { id: 'zombie', name: 'Zombi' }, { id: 'rabbit', name: 'Quyon' }, { id: 'bear', name: 'Ayiq' },
]
export const HAIRS: Opt<CharacterDef['hair']> = [
  { id: 'none', name: 'Sochsiz' }, { id: 'short', name: 'Kalta' }, { id: 'spiky', name: 'Tikka' }, { id: 'long', name: 'Uzun' },
  { id: 'tail', name: 'Dum' }, { id: 'mohawk', name: 'Iroqi' }, { id: 'curly', name: 'Jingalak' },
]
export const BEARDS: Opt<CharacterDef['beard']> = [
  { id: 'none', name: 'Soqolsiz' }, { id: 'moustache', name: 'Mo‘ylov' }, { id: 'short', name: 'Kalta soqol' }, { id: 'long', name: 'Uzun soqol' },
]
export const HATS: Opt<CharacterDef['hat']> = [
  { id: 'none', name: 'Yo‘q' }, { id: 'helmet', name: 'Dubulg‘a' }, { id: 'horned', name: 'Shoxli' }, { id: 'hood', name: 'Qalpoq' },
  { id: 'wizard', name: 'Sehrgar' }, { id: 'crown', name: 'Toj' }, { id: 'straw', name: 'Shlyapa' }, { id: 'doppi', name: 'Do‘ppi' }, { id: 'pirate', name: 'Qaroqchi' },
]
export const OUTFITS: Opt<CharacterDef['outfit']> = [
  { id: 'tunic', name: 'Ko‘ylak' }, { id: 'armor', name: 'Sovut' }, { id: 'robe', name: 'Xalat' }, { id: 'jacket', name: 'Kurtka' }, { id: 'bare', name: 'Yalang' }, { id: 'chopon', name: 'Chopon' },
]
export const BACKS: Opt<CharacterDef['back']> = [
  { id: 'none', name: 'Yo‘q' }, { id: 'cape', name: 'Yopinchiq' }, { id: 'backpack', name: 'Ryukzak' }, { id: 'quiver', name: 'O‘qdon' }, { id: 'wings', name: 'Qanot' },
]
export const WEAPONS: Opt<CharacterDef['weapon']> = [
  { id: 'none', name: 'Yo‘q' }, { id: 'sword', name: 'Qilich' }, { id: 'axe', name: 'Bolta' }, { id: 'hammer', name: 'To‘qmoq' },
  { id: 'spear', name: 'Nayza' }, { id: 'bow', name: 'Kamon' }, { id: 'staff', name: 'Hassa' }, { id: 'pickaxe', name: 'Cho‘kich' }, { id: 'dagger', name: 'Xanjar' }, { id: 'club', name: 'Cho‘qmor' },
]
export const OFFHANDS: Opt<CharacterDef['offhand']> = [
  { id: 'none', name: 'Yo‘q' }, { id: 'shield', name: 'Qalqon' }, { id: 'torch', name: 'Mash’ala' },
]

export const SWATCHES = {
  skin: ['#f6cfae', '#e8b088', '#c98a5e', '#8d5a3c', '#5f3b28', '#7fae52', '#5d8f6e', '#8fb7d6', '#cfc2a4', '#b9c3cc'].map(x => mute(x)),
  hair: ['#2b1c17', '#5b3420', '#a2592a', '#e0a541', '#f3e3b0', '#d9dde0', '#c23b2a', '#d1508f', '#3d6fc4', '#3b9a7a'].map(x => mute(x)),
  cloth: ['#d8402f', '#f07f2a', '#f7c331', '#5fae3f', '#1f8f8a', '#2f6fd0', '#6b4bc0', '#c94a8c', '#f3f1ea', '#6d5b4b', '#38424d', '#20242b'].map(x => mute(x)),
  metal: ['#c7d0d8', '#8b97a3', '#e8b93c', '#b8713a', '#4a5661', '#7fd6e8', '#e4574a', '#9ad06a'].map(x => mute(x)),
}

const base = (o: Partial<CharacterDef> & { name: string }): CharacterDef => ({
  id: uid(), race: 'human', hair: 'short', beard: 'none', hat: 'none', outfit: 'tunic', weapon: 'none', offhand: 'none', back: 'none',
  ...o,
  body: { height: 1, width: 1, head: 1, ...o.body },
  colors: { skin: '#f0bd95', hair: '#5b3420', main: '#2f6fd0', second: '#6d4a2c', pants: '#38424d', metal: '#c7d0d8', ...o.colors },
  stats: { ...STATS, ...o.stats },
})
type Loose = { [K in keyof CharacterDef]?: CharacterDef[K] extends object ? Partial<CharacterDef[K]> : CharacterDef[K] }
const c = (o: Loose & { name: string; id: string }) => base(o as never)

/** Qismlardan yasalgan ko‘rinishi: tayyor model olib tashlansa shu qoladi. */
const fillStart = (c: CharacterDef): CharacterDef => ({ ...c, stats: { ...c.stats, ...(STARTER[c.id] ?? {}) } })
export const plainCharacters = (): CharacterDef[] => [
  c({ id: 'knight', name: 'Ritsar', hat: 'helmet', outfit: 'armor', weapon: 'sword', offhand: 'shield', back: 'cape', colors: { main: '#2f6fd0', second: '#f7c331' }, stats: { hp: 160, speed: 2.7, damage: 27 } }),
  c({ id: 'archer', name: 'Kamonchi', race: 'elf', hair: 'long', outfit: 'tunic', weapon: 'bow', back: 'quiver', colors: { hair: '#e0a541', main: '#3f9a4a', pants: '#6d5b4b' }, stats: { hp: 80, speed: 2.9, damage: 14 } }),
  c({ id: 'mage', name: 'Sehrgar', hair: 'long', beard: 'long', hat: 'wizard', outfit: 'robe', weapon: 'staff', colors: { hair: '#d9dde0', main: '#6b4bc0', second: '#f7c331', metal: '#7fd6e8' }, stats: { hp: 70, speed: 2.3, damage: 22 } }),
  c({ id: 'cat', name: 'Botir mushuk', race: 'cat', hair: 'none', outfit: 'jacket', weapon: 'spear', back: 'backpack', body: { height: .95, head: .98 }, colors: { skin: '#f0a24e', main: '#d8402f', second: '#f3f1ea' }, stats: { hp: 120, speed: 3.1, damage: 18 } }),
  c({ id: 'goblin', name: 'Goblin', race: 'orc', hair: 'mohawk', outfit: 'bare', weapon: 'axe', body: { height: .84, width: .95, head: 1.08 }, colors: { skin: '#8dbb4c', hair: '#c23b2a', second: '#6d4a2c', pants: '#6d5b4b' }, stats: { hp: 26, speed: 1.9, damage: 4 } }),
  c({ id: 'orc', name: 'Ork', race: 'orc', hair: 'tail', hat: 'none', outfit: 'armor', weapon: 'hammer', body: { height: 1.12, width: 1.3, head: .95 }, colors: { skin: '#5d8f4e', hair: '#20242b', main: '#7a3b2c', metal: '#8b97a3' }, stats: { hp: 90, speed: 1.2, damage: 16 } }),
  c({ id: 'skeleton', name: 'Skelet', race: 'skeleton', hair: 'none', outfit: 'bare', weapon: 'sword', hat: 'none', colors: { skin: '#efe9d8', main: '#6d5b4b', pants: '#4a4038', metal: '#8b97a3' }, stats: { hp: 34, speed: 1.6, damage: 5 } }),
  c({ id: 'robot', name: 'Robot', race: 'robot', hair: 'none', outfit: 'armor', weapon: 'none', body: { height: 1.05, width: 1.2, head: 1 }, colors: { skin: '#b9c3cc', main: '#f07f2a', second: '#38424d', pants: '#6b7681' }, stats: { hp: 140, speed: 1.1, damage: 20 } }),
  c({ id: 'dehqon', name: 'Dehqon', hair: 'short', beard: 'moustache', hat: 'doppi', outfit: 'chopon', weapon: 'pickaxe', colors: { hair: '#2b1c17', main: '#2f6fd0', second: '#d8402f', pants: '#f3f1ea', metal: '#8b97a3' }, stats: { hp: 130, speed: 2.7, damage: 16 } }),
  c({ id: 'zombie', name: 'Zombi', race: 'zombie', hair: 'none', outfit: 'tunic', colors: { skin: '#8fae7a', main: '#6d5b4b', second: '#4a4038', pants: '#38424d' }, stats: { hp: 45, speed: 1.3, damage: 6 } }),
  c({ id: 'rabbit', name: 'Quyon', race: 'rabbit', hair: 'none', outfit: 'jacket', body: { height: .92, head: .98 }, colors: { skin: '#f3e3c8', main: '#1f8f8a', second: '#f7c331', pants: '#6d5b4b' }, stats: { hp: 60, speed: 3, damage: 8 } }),
  c({ id: 'bear', name: 'Ayiq', race: 'bear', hair: 'none', outfit: 'bare', weapon: 'club', body: { height: 1.1, width: 1.4, head: 1.05 }, colors: { skin: '#8d5a3c', second: '#d8402f', pants: '#38424d' }, stats: { hp: 160, speed: 1.8, damage: 14 } }),
  c({ id: 'pirate', name: 'Qaroqchi', hair: 'long', beard: 'short', hat: 'pirate', outfit: 'jacket', weapon: 'dagger', colors: { hair: '#2b1c17', main: '#7a2d3b', second: '#f3f1ea', pants: '#20242b' }, stats: { hp: 75, speed: 2.2, damage: 10 } }),
  c({ id: 'dev', name: 'Dev', race: 'orc', hair: 'long', beard: 'long', hat: 'horned', outfit: 'bare', weapon: 'club', body: { height: 1.2, width: 1.45, head: 1.05 }, colors: { skin: '#b8483c', hair: '#2b1c2c', main: '#6b2f52', second: '#e8b93c', pants: '#4b2a5c', metal: '#e8b93c' }, stats: { hp: 150, speed: 1.15, damage: 22 } }),
  c({ id: 'alvasti', name: 'Alvasti', race: 'zombie', hair: 'long', outfit: 'robe', weapon: 'staff', body: { height: 1.08, width: .88, head: 1.05 }, colors: { skin: '#a9c3b4', hair: '#e9d27a', main: '#3b2f63', second: '#7fd6c8', pants: '#2a2340', metal: '#b06bff' }, stats: { hp: 48, speed: 1.4, damage: 8 } }),
  c({ id: 'skelbow', name: 'Skelet kamonchi', race: 'skeleton', hair: 'none', hat: 'hood', outfit: 'bare', weapon: 'bow', back: 'quiver', colors: { skin: '#cfc2a4', main: '#8a3450', second: '#5b3b2c', pants: '#4a4038', metal: '#ffb347' }, stats: { hp: 24, speed: 1.5, damage: 5 } }),
  c({ id: 'malika', name: 'Malika', hair: 'long', hat: 'crown', outfit: 'chopon', weapon: 'sword', body: { width: .9 }, colors: { hair: '#2b1c17', main: '#1fa3a8', second: '#f7c331', pants: '#c23b5a', metal: '#dfe8ec' }, stats: { hp: 110, speed: 3, damage: 20 } }),
].map(x => fillStart({ ...x, colors: muteAll(x.colors) }))
const body = { height: 1, width: 1, head: 1 }
/** Har personajga tanlangan tayyor model va unga mos qurol. */
const REAL: Record<string, Partial<CharacterDef>> = {
  knight: { model: 'ritsar', offhand: 'none' }, archer: { model: 'ovchi' }, mage: { model: 'sehrgar' }, cat: { model: 'ninja', name: 'Ninja', weapon: 'sword' }, goblin: { model: 'goblin' }, orc: { model: 'ork' }, skeleton: { model: 'skelet' }, robot: { model: 'robot' }, dehqon: { model: 'dehqon' },
  zombie: { model: 'zombi' }, rabbit: { model: 'omonqolgan', name: 'Omon qolgan' }, bear: { model: 'ayiq', weapon: 'none' }, pirate: { model: 'qaroqchi', weapon: 'none' }, dev: { model: 'dev' }, alvasti: { model: 'alvasti' }, skelbow: { model: 'skelet-yalang' }, malika: { model: 'malika' },
}
const extra = (id: string, name: string, model: string, weapon: CharacterDef['weapon'], hp: number, speed: number, damage: number) => fillStart(base({ id, name, model, weapon, stats: { ...STATS, hp, speed, damage } }))
/** Boshlang‘ich personajlar. Hammasi konstruktorda o‘zgartiriladi. */
export const starterCharacters = (): CharacterDef[] => [...plainCharacters().map(x => REAL[x.id] ? { ...x, ...REAL[x.id], body: { ...body } } : x),
  extra('askar', 'Askar', 'askar', 'dagger', 130, 2.9, 18), extra('ronin', 'Ronin', 'ronin', 'sword', 115, 3, 22), extra('bori', 'Bo‘ri odam', 'bori', 'none', 110, 2.3, 14), extra('maxluq', 'Oqish maxluq', 'maxluq', 'none', 70, 1.8, 10), extra('zombi-ayol', 'Zombi ayol', 'zombi-ayol', 'none', 40, 1.4, 6),
  // Uch yo‘l jangining qahramonlari
  extra('mitti-shoh', 'Mittilar shohi', 'mitti-shoh', 'hammer', 150, 2.5, 24), extra('vampir', 'Vampir malika', 'vampir', 'sword', 120, 2.9, 22), extra('trol', 'G‘or troli', 'trol', 'club', 175, 2.4, 22), extra('buqa', 'Minotavr', 'buqa', 'axe', 160, 2.8, 24), extra('lich', 'Muz lichi', 'lich', 'staff', 80, 2.4, 18), extra('rohib', 'Jangchi rohib', 'rohib', 'none', 100, 3.2, 20), extra('viking', 'Viking', 'viking', 'axe', 145, 2.8, 25), extra('gladiator', 'Gladiator', 'gladiator', 'spear', 135, 2.9, 23), extra('jin-ovchi', 'Jin ovchisi', 'jin-ovchi', 'bow', 90, 2.9, 18), extra('olim-ritsar', 'Ajal ritsari', 'olim-ritsar', 'sword', 150, 2.7, 24), extra('jodugar', 'Jodugar', 'jodugar', 'staff', 75, 2.5, 19), extra('tun-elfi', 'Tun elfi', 'tun-elfi', 'dagger', 95, 3.2, 19), extra('doppili', 'Polvon', 'doppili', 'none', 170, 2.7, 23), extra('gaznoqob', 'Zahar ustasi', 'gaznoqob', 'staff', 95, 2.6, 17), extra('ninja-qiz', 'Soya qizi', 'ninja-qiz', 'dagger', 95, 3.3, 19), extra('yamalgan', 'Yamoq maxluq', 'yamalgan', 'none', 170, 2.4, 22), extra('zirhli-ayol', 'Nur jangchisi', 'zirhli-ayol', 'sword', 145, 2.7, 23)]

export function randomCharacter(r: Rng, keep?: CharacterDef): CharacterDef {
  // Tayyor modeli bo‘lsa boshqa model va qurol tanlanadi, qismlardan yasalgani qismlardan yasalganicha qoladi
  if (keep?.model) { const m = pick(r, CHAR_MODELS.filter(x => x.id !== keep.model)); return { ...keep, model: m.id, weapon: pick(r, WEAPONS).id, offhand: 'none', body: { ...body } } }
  const race = pick(r, RACES).id
  const skin = race === 'orc' ? pick(r, ['#7fae52', '#5d8f4e', '#5d8f6e', '#a3b04a']) : race === 'robot' ? pick(r, SWATCHES.metal)
    : race === 'skeleton' ? pick(r, ['#efe9d8', '#d9dde0', '#cfe3c4']) : race === 'zombie' ? pick(r, ['#8fae7a', '#9db3a0', '#7d9a8c']) : race === 'cat' || race === 'rabbit' || race === 'bear' ? pick(r, ['#f0a24e', '#d9dde0', '#4a4a52', '#a77b55', '#f3e3c8']) : pick(r, SWATCHES.skin.slice(0, 5))
  const bald = race === 'robot' || race === 'skeleton' || race === 'cat' || race === 'rabbit' || race === 'bear'
  const f = (a: number, b: number) => Math.round((a + r() * (b - a)) * 100) / 100
  const main = pick(r, SWATCHES.cloth)
  return {
    id: keep?.id ?? uid(), name: keep?.name ?? 'Yangi personaj', stats: keep ? { ...keep.stats } : { ...STATS, hp: 60 },
    race, hair: bald ? 'none' : pick(r, HAIRS).id, beard: bald || r() < .6 ? 'none' : pick(r, BEARDS).id,
    hat: r() < .45 ? 'none' : pick(r, HATS).id, outfit: pick(r, OUTFITS).id, weapon: pick(r, WEAPONS).id,
    offhand: r() < .6 ? 'none' : pick(r, OFFHANDS).id, back: r() < .4 ? 'none' : pick(r, BACKS).id,
    body: { height: f(.8, 1.2), width: f(.85, 1.3), head: f(.9, 1.2) },
    colors: { skin: SWATCHES.skin.includes(skin) || SWATCHES.metal.includes(skin) ? skin : mute(skin), hair: pick(r, SWATCHES.hair), main, second: pick(r, SWATCHES.cloth.filter(x => x !== main)), pants: pick(r, ['#38424d', '#6d5b4b', '#4a4038', '#2f4a6d', '#5d3b52']), metal: pick(r, SWATCHES.metal) },
  }
}
/** Qurolga mos hujum: masofadan yoki yaqindan. */
export const isRanged = (d: CharacterDef) => d.weapon === 'bow' || d.weapon === 'staff'
