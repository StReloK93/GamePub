import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'
import { fillAsset, newAsset, plainAssets, starterAssets } from '../domain/assets'
import { block, BLOCKS, find, gameFrom, problems, TEMPLATES, type Template, LIGHT, SHADE } from '../domain/blocks'
import { fillChar, plainCharacters, starterCharacters } from '../domain/characters'
import { firstMode, launch, modesOf, versus, type ModeId, type Pick } from '../domain/launch'
import { TUNES, tuneChar } from '../domain/traits'
import { starterItems, type ItemDef } from '../domain/items'
import { SHOPS } from '../domain/shops'
import { mapSum } from '../domain/map'
import { toLang, toUz } from '../lang'
import { share } from '../engine/saqla'
import type { AssetDef, AssetKind, Block, BlockType, CharacterDef, Game } from '../domain/types'
import { clone, muteAll, uid } from '../domain/util'
import type { Quality } from '../engine/stage'

/** 8-ko‘rinishdagi tayyor xaritalar izi: shularga teng bo‘lsa, odam xaritani o‘zgartirmagan */
const OLD_MAPS = new Set('1bqs2ms ondg7m afo6au 1liibwt 2egwv6 1t88ylg 1hrh4pb 1ejwakr c0c1gl 9cy7q7 euc4h7 1hohr35 1br2ss9'.split(' '))
/** 12-ko‘rinishdagi uch yo‘l buyumlari: shunga teng bo‘lsa, odam o‘zgartirmagan */
const OLD_LANE: Record<string, string> = { 'y-tigh': '["Yo‘lbars tishi",90,{"dmg":14}]', 'y-kosa': '["Botir yoquti",90,{"hp":60}]', 'y-tayoq': '["Sehr kitobi",100,{"cdr":6,"mana":45}]', 'y-tarona': '["Devorteshar",100,{"siege":15}]', 'y-bolta': '["O‘rmon boltasi",80,{"horde":20}]', 'y-etik': '["Yo‘lchi etigi",70,{"speed":9}]', 'y-sovut': '["Temir ko‘krak",80,{"armor":8}]', 'y-tumor': '["Sehrdan tumor",80,{"resist":12}]', 'y-uzuk': '["Shifo uzugi",70,{"regen":1.4,"mreg":0.5}]', 'y-ovchi': '["Yirtqich tirnog‘i",80,{"horde":45,"steal":7,"dmg":10}]', 'y-qamal': '["Qamal to‘qmog‘i",90,{"siege":40,"dmg":18}]', 'y-kitob': '["Muz hassasi",90,{"cdr":14,"hp":90,"mana":110,"mreg":0.6}]', 'y-uchar': '["Uchar etik",60,{"speed":22,"cdr":8}]', 'y-devor': '["Tirik qalqon",80,{"armor":14,"resist":20,"regen":3}]', 'y-yurak': '["Yo‘l yuragi",90,{"hp":150,"regen":4,"mreg":1}]', 'y-ajal': '["Qirol qotili",190,{"dmg":60,"crit":28,"critx":70,"steal":12}]', 'y-gurzi': '["Qo‘rg‘on kushandasi",190,{"siege":90,"dmg":35,"armor":14}]', 'y-toj': '["Sehrgar toji",180,{"cdr":32,"hp":180,"mana":260,"mreg":2,"speed":12}]', 'y-olmas': '["O‘lmas zirh",190,{"hp":320,"armor":24,"resist":30,"regen":9}]' }

export type View = 'games' | 'characters' | 'assets' | 'map' | 'items' | 'rules' | 'play'
export interface Best { stars: number; time: number; kills: number; diff?: number }
/** Saqlangan ish bosqichi va uch yo‘l kartasining oldingi (o‘zgartirilmagan) nusxalari */
const LANES_LOOK = 20, LANES_MAPS = new Set(['1quld6c', 'h101bk'])
interface Saved { v: 1; look?: number; characters: CharacterDef[]; assets: AssetDef[]; items: ItemDef[]; games: Game[]; current: string; /** O‘yinlarning eng yaxshi natijasi */ records?: Record<string, Best>; /** Har kartada oxirgi tanlangan rejim, qiyinlik va qahramon */ picks?: Record<string, Pick>; settings: { quality: Quality; /** Kompyuterda sichqoncha o‘yin ichida ushlab turiladi */ lock?: boolean; fps: boolean; sound: number; music: number; name: string; /** O‘yin tezligi va boshqaruv maslahati necha marta ko‘rsatilgani */ speed?: number; /** Kichik xarita ko‘rinsinmi */ mini?: boolean; /** Qahramon jostik (klaviatura) bilanmi yoki bosilgan joyga yuradimi */ control?: 'stick' | 'tap'; tips?: number; /** Jiddiy anime, jamoa halqasi, jon chiziqlari: berilmagan bo‘lsa yoqilgan */ anime?: boolean; rings?: boolean; bars?: boolean } }
/** Ochiq o‘yindagi o‘rin: qahramon, dushman, minora va hokazo. */
export interface Role { block: Block; k: string; many: boolean; name: string }
const ROLE: Record<string, string> = { 'hero.char': 'Qahramon', 'boss.char': 'Boshliq', 'waves.chars': 'Dushman', 'team.blue': 'Ko‘k jamoa', 'team.red': 'Qizil jamoa', 'seek.hiders': 'Yashirinuvchi', 'seek.seeker': 'Qidiruvchi', 'towers.set': 'Quriladigan minora', 'base.look': 'Baza', 'gems.look': 'Xazina' }
const KEY = 'oyin-ustaxonasi'
const HASH: Record<View, string> = { games: 'oyinlar', characters: 'personajlar', assets: 'buyumlar', map: 'xarita', items: 'jihozlar', rules: 'qoidalar', play: 'oynash' }

function fresh(): Saved {
  const lib = { assets: starterAssets(), characters: starterCharacters(), items: starterItems() }, games = TEMPLATES.map(t => gameFrom(t, lib))
  return { v: 1, look: LANES_LOOK, ...lib, games, current: games[0].id, settings: { quality: 'auto', fps: false, sound: .7, music: .35, name: '' } }
}
const valid = (d: unknown): d is Saved => { const s = d as Saved; return !!s && s.v === 1 && Array.isArray(s.characters) && s.characters.length > 0 && Array.isArray(s.assets) && s.assets.length > 0 && Array.isArray(s.games) && s.games.length > 0 }
/** Eski saqlangan ishlarga yangi sozlama va yangi tayyor narsalarni qo‘shadi, borini o‘zgartirmaydi. */
function upgrade(d: Saved): Saved {
  toLang(d)
  const f = fresh(), old = (d.settings as { sound?: number } | undefined)?.sound === undefined
  for (const g of d.games) { g.blocks = g.blocks.filter(b => BLOCKS[b.type]); for (const b of g.blocks) b.p = { ...BLOCKS[b.type].def(), ...b.p } }
  if (old) { d.characters.push(...f.characters.filter(c => !d.characters.some(x => x.id === c.id))); d.assets.push(...f.assets.filter(a => !d.assets.some(x => x.id === a.id))); for (const g of f.games) if (!d.games.some(x => x.name === g.name)) d.games.push(g) }
  // 2-ko‘rinish: yangi uslubdagi binolar va o‘yinlar qo‘shiladi, eskilari o‘z holicha qoladi
  if (!d.look) {
    d.assets.push(...f.assets.filter(a => !d.assets.some(x => x.id === a.id))); d.characters.push(...f.characters.filter(c => !d.characters.some(x => x.id === c.id)))
    for (const [id, was] of [['t-ice', '#cfe2ee'], ['t-bolt', '#7c6f9c']]) { const i = d.assets.findIndex(a => a.id === id && a.form === 0 && a.colors.main === was); if (i >= 0) d.assets[i] = f.assets.find(a => a.id === id)! }
    if (!old) for (const g of f.games) for (const o of d.games) if (o.name === g.name) o.name += ' (eski)'
    d.games = [...f.games.filter(g => !d.games.some(o => o.name === g.name)), ...d.games]; d.current = d.games[0].id
  }
  // 3-ko‘rinish: tayyor personaj va buyumlarning o‘zgartirilmagan yorqin ranglari bosiq ranglarga almashadi
  if ((d.look ?? 0) < 3) for (const [mine, base] of [[d.characters, f.characters], [d.assets, f.assets]] as { id: string; colors: Record<string, string> }[][][]) for (const x of mine) { const b = base.find(y => y.id === x.id); if (b && JSON.stringify(muteAll(x.colors)) === JSON.stringify(b.colors)) x.colors = { ...b.colors } }
  // 4-ko‘rinish: o‘zgartirilmagan tayyor narsalar realistik modellarga almashadi, odam o‘zi tuzatganlari qoladi
  if ((d.look ?? 0) < 4) for (const [mine, plain, now] of [[d.characters, plainCharacters(), f.characters], [d.assets, plainAssets(), f.assets]] as { id: string; name: string }[][][]) {
    const same = (a: object, b: object) => { const k = (o: object) => JSON.stringify(Object.entries(o).sort(([x], [y]) => x < y ? -1 : 1).map(([n, v]) => [n, v && typeof v === 'object' ? Object.entries(v).sort() : v])); return k(a) === k(b) }
    mine.forEach((x, i) => { const p = plain.find(y => y.id === x.id), n = now.find(y => y.id === x.id); if (p && n && same(x, p)) mine[i] = n }); mine.push(...now.filter(n => !mine.some(x => x.id === n.id)))
  }
  // 5-ko‘rinish: binolar va personajlar har kartaning o‘ziga ko‘chadi, yangi katta kartalar qo‘shiladi, eskilari alohida turadi
  d.assets.forEach(a => fillAsset(a)); d.characters.forEach(fillChar)
  if ((d.look ?? 0) < 5) {
    for (const g of d.games) { const up = Number(find(g, 'towers')?.p.up ?? 60); g.assets ??= clone(d.assets).map(a => a.tower ? fillAsset({ ...a, tower: { ...a.tower, next: undefined as never } }, up) : a); g.characters ??= clone(d.characters); g.old = true }
    for (const g of f.games) for (const o of d.games) if (o.name === g.name) o.name += ' (eski)'
    d.games = [...f.games, ...d.games]; d.current = f.games[0].id
  }
  // 6-ko‘rinish: qahramonli kartalarga do‘kon va buyumlar qo‘shiladi, xaritasi va boshqa sozlamalari o‘zgarmaydi
  d.items ??= starterItems(); for (const g of d.games) g.items ??= clone(d.items)
  if ((d.look ?? 0) < 6) for (const g of d.games) if (!g.old && !find(g, 'shop') && find(g, 'hero') && !find(g, 'seek')) { const t = f.games.find(x => x.name === g.name), b = t && find(t, 'shop'); g.blocks.splice(1, 0, block('shop', b ? clone(b.p) : {})) }
  // 7-ko‘rinish: yaxlit devor hamma kartaga, labirint va zindon kartalari ro‘yxatga qo‘shiladi
  if ((d.look ?? 0) < 7) {
    const w = f.assets.find(a => a.id === 'devor')!; for (const l of [d.assets, ...d.games.map(g => g.assets)]) if (!l.some(a => a.id === w.id)) l.push(clone(w))
    const add = f.games.filter(g => g.map.items.includes('devor') && !d.games.some(o => o.name === g.name)), at = d.games.findIndex(g => g.old); d.games.splice(at < 0 ? d.games.length : at, 0, ...add)
  }
  // 8-ko‘rinish: La’nat kartasi qo‘shiladi, qoidalari o‘zgartirilmagan Labirintga mash’allar va qutqarish kiradi
  if ((d.look ?? 0) < 8) {
    const add = f.games.filter(g => find(g, 'seek')?.p.then === 'pass' && !d.games.some(o => o.name === g.name)), at = d.games.findIndex(g => g.old); d.games.splice(at < 0 ? d.games.length : at, 0, ...add)
    const now = f.games.find(g => find(g, 'lamps')); for (const g of d.games) { const q = find(g, 'seek'); if (now && !g.old && g.name === now.name && g.blocks.length === 3 && q?.p.then === 'out' && q.p.nh === 7 && q.p.wait === 10) g.blocks = clone(now.blocks) }
  }
  // 9-ko‘rinish: tayyor kartalar yangi chizilgan rejaga o‘tadi, odam o‘zi tuzatgan xarita nusxa bo‘lib qoladi. Yashirinish o‘yinlariga qorong‘ulik kiradi
  if ((d.look ?? 0) < 9) {
    const br = f.assets.find(a => a.id === 'gisht')!; for (const l of [d.assets, ...d.games.map(g => g.assets)]) if (!l.some(a => a.id === br.id)) l.push(clone(br))
    const kept: Game[] = []; for (const g of d.games) { const t = g.old ? undefined : f.games.find(x => x.name === g.name); if (!t) continue; if ((d.look ?? 0) >= 5 && !OLD_MAPS.has(mapSum(g.map))) kept.push({ ...clone(g), id: uid(), name: g.name + ' (eski)', old: true }); g.map = clone(t.map); const k = find(t, 'dark'); if (k && !find(g, 'dark')) g.blocks.splice(2, 0, block('dark', clone(k.p))) }
    d.games.push(...kept)
  }
  // 10-ko‘rinish: uch yo‘l jangi ro‘yxat boshiga qo‘shiladi
  if ((d.look ?? 0) < 10) d.games.unshift(...f.games.filter(g => find(g, 'lanes') && !d.games.some(o => o.name === g.name)))
  // 11-ko‘rinish: har kartaga o‘z do‘koni va jonzotlari, uch yo‘l kartasi kattaroq. Odam o‘zgartirgani tegilmaydi
  if ((d.look ?? 0) < 11) {
    const was = JSON.stringify(starterItems()), base = starterCharacters().map(fillChar), kept: Game[] = []
    for (const g of d.games) {
      const i = g.old ? -1 : TEMPLATES.findIndex(t => t.name === g.name), t = TEMPLATES[i], now = f.games[i]; if (!t) continue
      if (JSON.stringify(g.items) === was) g.items = clone(now.items)
      g.characters = g.characters.map(c => { const b = base.find(x => x.id === c.id); return b && b.name === c.name && JSON.stringify(b.stats) === JSON.stringify(fillChar(c).stats) ? tuneChar(c, TUNES[t.id]?.[c.id]) : c })
      if (t.id === 'lanes') { if (mapSum(g.map) !== '1ts9mx7') kept.push({ ...clone(g), id: uid(), name: g.name + ' (eski)', old: true }); g.map = clone(now.map) }
    }
    d.games.push(...kept)
  }
  // 12-ko‘rinish: uch yo‘l jangi DotA ga yaqinlashdi. O‘zgartirilgan xarita nusxa bo‘lib qoladi, buyum va qoidalarning faqat tegilmagani yangilanadi
  if ((d.look ?? 0) < 12) {
    for (const l of [d.assets, ...d.games.map(g => g.assets)]) for (const id of ['kuzgi', 'ballista', 'kazarma']) if (!l.some(a => a.id === id)) l.push(clone(f.assets.find(a => a.id === id)!))
    const t = TEMPLATES.findIndex(x => x.id === 'lanes'), now = f.games[t], kept: Game[] = [], WAS: Record<string, string> = { cdr8: '{"cdr":8}', regen2: '{"regen":2}', toj: '{"cdr":18,"hp":90,"frost":20}', shifo: '{"hp":150,"regen":5}', taj: '{"cdr":40,"hp":200,"frost":40,"speed":10}' }, old = new Set(Object.values(WAS))
    for (const g of d.games) {
      if (g.old || g.name !== now.name) continue; const sum = mapSum(g.map); if (sum !== 'w76lx6' && sum !== mapSum(now.map)) kept.push({ ...clone(g), id: uid(), name: g.name + ' (eski)', old: true }); g.map = clone(now.map)
      for (const i of g.items) { const n = now.items.find(x => x.id === i.id); if (n && old.has(JSON.stringify(i.stats))) i.stats = { ...n.stats } }
      const q = find(g, 'lanes'), n = find(now, 'lanes')!; if (q && q.p.size === 3 && (q.p.blue as string[]).length === 4) q.p = clone(n.p); g.blocks = g.blocks.filter(b => b.type !== 'powers'); const sh = find(g, 'shop'); if (sh?.p.start === 180) sh.p.start = 150
    }
    d.games.push(...kept)
  }
  // 13-ko‘rinish: uch yo‘l do‘koni DotA narxlari va guruhlarida. Buyumni odam o‘zgartirgan yoki o‘zi qo‘shgan bo‘lsa, narxi yangi miqyosga o‘tib "Boshqa" guruhida qoladi
  if ((d.look ?? 0) < 13) {
    const now = f.games[TEMPLATES.findIndex(x => x.id === 'lanes')], kept: Game[] = []
    // Xarita ham yangi: yo‘llar chetini o‘rmon to‘sadi. Odam tuzatgani nusxa bo‘lib qoladi
    if (d.look === 12) for (const g of d.games) if (!g.old && g.name === now.name) { if (mapSum(g.map) !== '77wp8x') kept.push({ ...clone(g), id: uid(), name: g.name + ' (eski)', old: true }); g.map = clone(now.map) }
    d.games.push(...kept)
    for (const g of d.games) {
      if (g.name.replace(' (eski)', '') !== now.name || g.items.some(i => i.group)) continue; const own = g.items.filter(i => OLD_LANE[i.id] !== JSON.stringify([toUz(i.name), i.price, i.stats])).map(i => ({ ...i, id: 'oz-' + i.id, price: i.price * 6 })), old = new Set(own.map(i => i.id))
      for (const i of own) i.from = i.from.map(x => old.has('oz-' + x) ? 'oz-' + x : x); g.items = [...clone(now.items), ...own]; const ids = new Set(g.items.map(i => i.id)); for (const i of own) i.from = i.from.filter(x => ids.has(x))
      const sh = find(g, 'shop'); if (sh) sh.p.start = [150, 180].includes(Number(sh.p.start)) ? 625 : Math.min(2000, Number(sh.p.start) * 4)
    }
  }
  // 14-ko‘rinish: uch yo‘l xaritasi DotA miqyosida kattalashdi. Odam tuzatgani nusxa bo‘lib qoladi
  if (d.look === 13) {
    const now = f.games[TEMPLATES.findIndex(x => x.id === 'lanes')], kept: Game[] = []
    for (const g of d.games) if (!g.old && g.name === now.name) { if (mapSum(g.map) !== '1qvbj3b') kept.push({ ...clone(g), id: uid(), name: g.name + ' (eski)', old: true }); g.map = clone(now.map) }
    d.games.push(...kept)
  }
  for (const g of d.games) { g.assets.forEach(a => fillAsset(a)); g.characters.forEach(fillChar) }
  // Egri daryo, qo‘rg‘on ichidagi kristall va minoralar. Odam o‘zgartirgan karta nusxasi saqlanadi
  if ((d.look ?? 0) < 15) {
    const now = f.games[TEMPLATES.findIndex(x => x.id === 'lanes')], gem = f.assets.find(a => a.id === 'yurak')!, kept: Game[] = []; if (!d.assets.some(a => a.id === gem.id)) d.assets.push(clone(gem))
    for (const g of d.games) { const b = find(g, 'lanes'); if (!b) continue; if (!g.assets.some(a => a.id === gem.id)) g.assets.push(clone(gem)); if (!g.old && g.name === now.name) { if (d.look === 14 && mapSum(g.map) !== '1a165oe') kept.push({ ...clone(g), id: uid(), name: g.name + ' (eski)', old: true }); g.map = clone(now.map); if (b.p.core === 'castle') b.p.core = gem.id } }
    d.games.push(...kept)
  }
  // Jang 1 daqiqa tayyorgarlikdan keyin boshlanadi
  if ((d.look ?? 0) < 16) for (const g of d.games) { const b = find(g, 'lanes'); if (b?.p.first === 8) b.p.first = 60 }
  // Yig‘ma buyumlarga o‘z xususiyati qo‘shildi. Odam o‘zi tanlagan tugmali ta’sir saqlanadi
  if ((d.look ?? 0) < 17) for (const g of d.games) if (find(g, 'lanes')) for (const i of g.items ?? []) { const n = SHOPS.yol.items.find(q => q.id === i.id); if (n && !i.act && !i.prop) { if (n.act) i.act = n.act; if (n.prop) i.prop = n.prop } }
  // Yangi qahramonlar va buyumlar: odamning o‘zi qo‘shgan va o‘zgartirganlari joyida qoladi
  if ((d.look ?? 0) < 19) {
    const more = (L: CharacterDef[]) => { for (const c of f.characters) if (!L.some(x => x.id === c.id)) L.push(clone(c)) }; more(d.characters)
    for (const g of d.games) { const b = find(g, 'lanes'); if (!b) continue; more(g.characters); for (const i of SHOPS.yol.items) { const q = g.items.find(x => x.id === i.id); if (!q) g.items.push(clone(i)); else if (q.group === 'ogir' && i.group === 'hiyla') q.group = 'hiyla' } const was = (k: string, L: string[]) => JSON.stringify(b.p[k]) === JSON.stringify(L); if (was('blue', ['knight', 'archer', 'malika', 'ronin', 'dehqon'])) b.p.blue = [...LIGHT]; if (was('red', ['orc', 'mage', 'pirate', 'robot', 'bori'])) b.p.red = [...SHADE] }
  }
  // O‘rmon elflari va qora qal’a: yangi minora va binolar. Odam minora kuchini o‘zgartirgan bo‘lsa, yangisiga o‘sha kuch o‘tadi
  if ((d.look ?? 0) < 20) {
    const FROM: Record<string, string> = { 'e-kamon': 't-arrow', 'e-sehr': 't-bolt', 'e-toj': 't-cannon', 'q-kamon-m': 't-arrow', 'q-sehr-m': 't-bolt', 'q-toj-m': 't-cannon' }
    const more = (L: AssetDef[]) => { for (const a of f.assets) if (!L.some(x => x.id === a.id)) { const n = clone(a), was = L.find(x => x.id === FROM[a.id])?.tower; if (was && n.tower) n.tower = clone(was); L.push(n) } }; more(d.assets)
    for (const g of d.games) { const b = find(g, 'lanes'); if (!b) continue; more(g.assets); const n = find(f.games[TEMPLATES.findIndex(x => x.id === 'lanes')], 'lanes')!; if (JSON.stringify(b.p.forts) === JSON.stringify(['t-arrow', 't-bolt', 't-cannon'])) b.p.forts = clone(n.p.forts); b.p.rforts ??= clone(b.p.forts === n.p.forts || (b.p.forts as string[])[0] === 'e-kamon' ? n.p.rforts : b.p.forts); b.p.rcore ??= b.p.core === 'yurak' ? n.p.rcore : b.p.core }
  }
  // Uch yo‘l kartasi yangilandi. Odam o‘zgartirgan karta “(eski)” nomi bilan saqlanadi
  if ((d.look ?? 0) < LANES_LOOK) {
    const now = f.games[TEMPLATES.findIndex(x => x.id === 'lanes')], kept: Game[] = []; for (const g of d.games) if (find(g, 'lanes') && !g.old && g.name === now.name) { const k = mapSum(g.map); if ((d.look ?? 0) >= 15 && !LANES_MAPS.has(k)) kept.push({ ...clone(g), id: uid(), name: g.name + ' (eski)', old: true }); g.map = clone(now.map) }
    d.games.push(...kept)
  }
  return { ...d, look: LANES_LOOK, settings: { ...f.settings, ...d.settings } }
}
function load(): Saved {
  try { const d = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (valid(d)) return upgrade(d) } catch { /* xotira yopiq bo‘lsa yangidan boshlaymiz */ }
  return fresh()
}

export const useStudio = defineStore('studio', () => {
  const data = reactive(load())
  const fromHash = () => (Object.keys(HASH) as View[]).find(v => HASH[v] === location.hash.slice(1))
  const view = ref<View>(fromHash() === 'play' ? 'games' : fromHash() ?? 'games')
  const toast = ref(''), toastDo = ref<{ text: string; run: () => void } | null>(null), pick = reactive({ char: '', charTab: 'body', asset: '', assetTab: 'shape', mapItem: '' }), saveFailed = ref(false), stress = ref(false), online = ref(false), playFrom = ref<View>('games')
  let tt = 0
  const hush = () => { toast.value = ''; toastDo.value = null }
  /** Qisqa xabar. act berilsa yonida tugma chiqadi, masalan “Qaytarish”. */
  const say = (t: string, act?: { text: string; run: () => void }) => { toast.value = t; toastDo.value = act ?? null; clearTimeout(tt); tt = window.setTimeout(hush, act ? 6000 : 2600) }

  let st = 0
  const save = (last = false) => { try { localStorage.setItem(KEY, JSON.stringify(data)); saveFailed.value = false; share(last) } catch { if (!saveFailed.value) say('Saqlab bo‘lmadi: brauzer xotirasi yopiq yoki to‘lgan'); saveFailed.value = true } }
  watch(data, () => { clearTimeout(st); st = window.setTimeout(() => save(), 400) }, { deep: true })
  addEventListener('pagehide', () => save(true))
  addEventListener('hashchange', () => { const v = fromHash(); if (v && v !== view.value) v === 'play' ? (view.value = 'games') : (view.value = v) })
  watch(view, v => { if (location.hash.slice(1) !== HASH[v]) location.hash = HASH[v] })

  const game = computed(() => data.games.find(g => g.id === data.current) ?? data.games[0])
  /** Ochiq kartaning o‘z binolari va personajlari. */
  const assetMap = computed(() => new Map(game.value.assets.map(a => [a.id, a]))), charMap = computed(() => new Map(game.value.characters.map(c => [c.id, c])))
  const issues = computed(() => problems(game.value))
  const control = computed(() => data.settings.control ?? (matchMedia('(pointer: coarse)').matches ? 'stick' : 'tap'))
  const baseLook = (g: Game) => { const b = find(g, 'base'); return b && (g.assets.find(a => a.id === b.p.look) ?? g.assets.find(a => a.kind === 'castle')) }

  function go(v: View) { view.value = v }
  /** Redaktor alohida joy: bosh sahifa faqat o‘ynash uchun. */
  const EDIT: View[] = ['map', 'assets', 'characters', 'items', 'rules'], lastEdit = ref<View>('map'), editing = computed(() => EDIT.includes(view.value))
  watch(view, v => { if (EDIT.includes(v)) lastEdit.value = v }, { immediate: true })
  const edit = (id?: string) => { if (id) data.current = id; view.value = lastEdit.value }
  /** O‘yindan oldingi tanlov: rejim, qiyinlik, qahramon. */
  const setup = ref(false), run = ref<Game | null>(null)
  const choice = computed((): Pick => { const g = game.value, p = data.picks?.[g.id], m = modesOf(g); return { mode: p && m.some(x => x.id === p.mode) ? p.mode : firstMode(g), diff: p?.diff ?? 1, hero: p && charMap.value.has(p.hero) ? p.hero : '', size: p?.size || Number(versus(g)?.p.size ?? 0), side: p?.side ?? 0 } })
  const choose = (p: Partial<Pick>) => { data.picks ??= {}; data.picks[game.value.id] = { ...choice.value, ...p } }
  function ask() { if (issues.value.length) { view.value = 'rules'; say('Avval kamchiliklarni tuzating'); return } setup.value = true }
  function play(test = false) {
    if (!test && issues.value.length) { view.value = 'rules'; say('Avval kamchiliklarni tuzating'); return }
    if (view.value !== 'play') playFrom.value = view.value
    setup.value = false; run.value = test ? null : launch(game.value, choice.value)
    stress.value = test; view.value = 'play'
  }
  /** Natijani saqlaydi, rekord yangilansa true. */
  function record(stars: number, time: number, kills: number) { data.records ??= {}; const all = data.records, { mode, diff } = choice.value, key = recKey(game.value.id, mode, diff), was = all[key], up = !was || stars > was.stars || (stars === was.stars && kills > was.kills); if (up && stars) all[key] = { stars, time, kills, diff }; return up && !!was }
  const recKey = (id: string, m: ModeId, d: number) => `${id}/${m}/${d}`, best = (id: string, m: ModeId, d: number) => data.records?.[recKey(id, m, d)]
  function newGame(t: Template) {
    let n = 1, name = t.name; while (data.games.some(g => g.name === name)) name = `${t.name} ${++n}`
    const g = gameFrom({ ...t, seed: (Math.random() * 1e6) | 0 }, data, name); data.games.unshift(g); data.current = g.id; view.value = 'map'; say('Karta yaratildi')
  }
  function copyGame(g: Game) { const c = { ...clone(g), id: uid(), name: g.name + ' nusxa', updated: Date.now() }; data.games.unshift(c); data.current = c.id }
  function removeGame(id: string) { if (data.games.length < 2) return say('Kamida bitta karta qolishi kerak'); data.games = data.games.filter(g => g.id !== id); if (data.current === id) data.current = data.games[0].id }
  const usesOf = (id: string) => { const g = game.value, o: string[] = g.map.items.includes(id) ? ['xaritada'] : []; for (const b of g.blocks) if (Object.values(b.p).some(v => v === id || (Array.isArray(v) && v.includes(id)))) o.push(`“${BLOCKS[b.type].name}” qoidasida`); return o }
  /** Shu binoning yoki personajning sozlamasini boshqa hamma kartaga va yangi kartalar uchun to‘plamga ko‘chiradi. */
  function toAll(kind: 'assets' | 'characters' | 'items', id: string) {
    const x = (game.value[kind] as { id: string }[]).find(a => a.id === id)!, lists = [data[kind], ...data.games.filter(g => g !== game.value).map(g => g[kind])] as { id: string }[][], was = lists.map(l => clone(l.find(a => a.id === id) ?? null))
    for (const l of lists) { const i = l.findIndex(a => a.id === id); if (i < 0) l.unshift(clone(x)); else l[i] = clone(x) }
    say('Hamma kartaga ko‘chirildi', { text: 'Qaytarish', run: () => lists.forEach((l, k) => { const i = l.findIndex(a => a.id === id); if (was[k]) l[i] = was[k]!; else l.splice(i, 1) }) })
  }
  /** Ochiq o‘yinda shu turdagi narsa turishi mumkin bo‘lgan hamma o‘rinlar. */
  function rolesFor(kind: 'char' | AssetKind): Role[] {
    const out: Role[] = []
    for (const b of game.value.blocks) for (const q of BLOCKS[b.type].say(b.p)) if (typeof q !== 'string' && (kind === 'char' ? q.kind === 'char' || q.kind === 'chars' : q.kind === 'towers' ? kind === 'tower' : q.kind === 'asset' && q.of === kind)) out.push({ block: b, k: q.k, many: q.kind === 'chars' || q.kind === 'towers', name: ROLE[`${b.type}.${q.k}`] ?? BLOCKS[b.type].name })
    for (const r of out) { const same = out.filter(x => x.name === r.name); if (same.length > 1) same.forEach((x, i) => (x.name += ` ${i + 1}`)) }
    return out
  }
  const hasRole = (r: Role, id: string) => { const v = r.block.p[r.k]; return Array.isArray(v) ? v.includes(id) : v === id }
  function setRole(r: Role, id: string) {
    const v = r.block.p[r.k]; if (!Array.isArray(v)) { if (v === id) return say('Bu o‘rinda bitta tanlov bo‘lishi kerak. Boshqasini ochib, o‘shani belgilang'); r.block.p[r.k] = id }
    else if (!v.includes(id)) r.block.p[r.k] = [...v, id]; else if (v.length < 2) return say('Bu o‘rinda kamida bittasi qolishi kerak'); else r.block.p[r.k] = v.filter(x => x !== id)
  }
  /** Ochiq o‘yinda (qoidada yoki xaritada) bormi. */
  const inGame = computed(() => new Set([...game.value.map.items.filter((x): x is string => !!x), ...game.value.blocks.flatMap(b => Object.values(b.p).flat().map(String))]))
  function placeOnMap(id: string) { pick.mapItem = id; view.value = 'map' }
  function addCharacter(from?: CharacterDef) { const c = clone(from ?? game.value.characters[0]); c.id = uid(); c.name = from ? from.name + ' 2' : 'Yangi personaj'; game.value.characters.unshift(c); return c.id }
  function addAsset(kind: AssetKind, from?: AssetDef) { const a = from ? { ...clone(from), id: uid(), name: from.name + ' 2' } : newAsset(kind); game.value.assets.unshift(a); return a.id }
  function addBlock(t: BlockType) { game.value.blocks.push(block(t)) }
  function replaceAll(d: unknown) { if (!valid(d)) return false; Object.assign(data, upgrade(clone(d))); return true }
  function reset() { Object.assign(data, fresh()); view.value = 'games' }
  return { control, toAll, edit, editing, setup, run, choice, choose, ask, best, pick, hush, toastDo, rolesFor, hasRole, setRole, inGame, placeOnMap, data, view, game, assetMap, charMap, issues, toast, stress, online, playFrom, baseLook, say, go, play, record, newGame, copyGame, removeGame, usesOf, addCharacter, addAsset, addBlock, replaceAll, reset }
})
