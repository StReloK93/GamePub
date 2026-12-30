import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'
import { newAsset, starterAssets } from '../domain/assets'
import { block, BLOCKS, find, gameFrom, problems, TEMPLATES, type Template } from '../domain/blocks'
import { starterCharacters } from '../domain/characters'
import type { AssetDef, AssetKind, BlockType, CharacterDef, Game } from '../domain/types'
import { clone, muteAll, uid } from '../domain/util'
import type { Quality } from '../engine/stage'

export type View = 'games' | 'characters' | 'assets' | 'map' | 'rules' | 'play'
interface Saved { v: 1; look?: number; characters: CharacterDef[]; assets: AssetDef[]; games: Game[]; current: string; /** O‘yinlarning eng yaxshi natijasi */ records?: Record<string, { stars: number; time: number; kills: number }>; settings: { quality: Quality; fps: boolean; sound: number; music: number; name: string } }
const KEY = 'oyin-ustaxonasi'
const HASH: Record<View, string> = { games: 'oyinlar', characters: 'personajlar', assets: 'buyumlar', map: 'xarita', rules: 'qoidalar', play: 'oynash' }

function fresh(): Saved {
  const assets = starterAssets(), games = ['td', 'hide', 'survival', 'arena', 'team'].map(id => TEMPLATES.find(t => t.id === id)!).map(t => gameFrom(t, assets))
  return { v: 1, look: 3, characters: starterCharacters(), assets, games, current: games[0].id, settings: { quality: 'auto', fps: false, sound: .7, music: .35, name: '' } }
}
const valid = (d: unknown): d is Saved => { const s = d as Saved; return !!s && s.v === 1 && Array.isArray(s.characters) && s.characters.length > 0 && Array.isArray(s.assets) && s.assets.length > 0 && Array.isArray(s.games) && s.games.length > 0 }
/** Eski saqlangan ishlarga yangi sozlama va yangi tayyor narsalarni qo‘shadi, borini o‘zgartirmaydi. */
function upgrade(d: Saved): Saved {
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
  return { ...d, look: 3, settings: { ...f.settings, ...d.settings } }
}
function load(): Saved {
  try { const d = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (valid(d)) return upgrade(d) } catch { /* xotira yopiq bo‘lsa yangidan boshlaymiz */ }
  return fresh()
}

export const useStudio = defineStore('studio', () => {
  const data = reactive(load())
  const fromHash = () => (Object.keys(HASH) as View[]).find(v => HASH[v] === location.hash.slice(1))
  const view = ref<View>(fromHash() === 'play' ? 'games' : fromHash() ?? 'games')
  const toast = ref(''), saveFailed = ref(false), stress = ref(false), online = ref(false), playFrom = ref<View>('games')
  let tt = 0
  const say = (t: string) => { toast.value = t; clearTimeout(tt); tt = window.setTimeout(() => (toast.value = ''), 2600) }

  let st = 0
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); saveFailed.value = false } catch { if (!saveFailed.value) say('Saqlab bo‘lmadi: brauzer xotirasi yopiq yoki to‘lgan'); saveFailed.value = true } }
  watch(data, () => { clearTimeout(st); st = window.setTimeout(save, 400) }, { deep: true })
  addEventListener('pagehide', save)
  addEventListener('hashchange', () => { const v = fromHash(); if (v && v !== view.value) v === 'play' ? play() : (view.value = v) })
  watch(view, v => { if (location.hash.slice(1) !== HASH[v]) location.hash = HASH[v] })

  const game = computed(() => data.games.find(g => g.id === data.current) ?? data.games[0])
  const assetMap = computed(() => new Map(data.assets.map(a => [a.id, a]))), charMap = computed(() => new Map(data.characters.map(c => [c.id, c])))
  const issues = computed(() => problems(game.value, data.characters, data.assets))
  const baseLook = (g: Game) => { const b = find(g, 'base'); return b && (assetMap.value.get(b.p.look as string) ?? data.assets.find(a => a.kind === 'castle')) }

  function go(v: View) { view.value = v }
  function play(test = false) {
    if (!test && issues.value.length) { view.value = 'rules'; say('Avval kamchiliklarni tuzating'); return }
    if (view.value !== 'play') playFrom.value = view.value
    stress.value = test; view.value = 'play'
  }
  /** Natijani saqlaydi, rekord yangilansa true. */
  function record(stars: number, time: number, kills: number) { const all = data.records ??= {}, was = all[game.value.id], up = !was || stars > was.stars || (stars === was.stars && kills > was.kills); if (up) all[game.value.id] = { stars, time, kills }; return up && !!was }
  function newGame(t: Template) {
    let n = 1, name = t.name; while (data.games.some(g => g.name === name)) name = `${t.name} ${++n}`
    const g = gameFrom({ ...t, seed: (Math.random() * 1e6) | 0 }, data.assets, name); data.games.unshift(g); data.current = g.id; view.value = 'map'; say('O‘yin yaratildi')
  }
  function copyGame(g: Game) { const c = { ...clone(g), id: uid(), name: g.name + ' nusxa', updated: Date.now() }; data.games.unshift(c); data.current = c.id }
  function removeGame(id: string) { if (data.games.length < 2) return say('Kamida bitta o‘yin qolishi kerak'); data.games = data.games.filter(g => g.id !== id); if (data.current === id) data.current = data.games[0].id }
  const usesOf = (id: string) => data.games.filter(g => g.map.items.includes(id) || g.blocks.some(b => Object.values(b.p).some(v => v === id || (Array.isArray(v) && v.includes(id))))).map(g => g.name)
  function addCharacter(from?: CharacterDef) { const c = clone(from ?? data.characters[0]); c.id = uid(); c.name = from ? from.name + ' 2' : 'Yangi personaj'; data.characters.unshift(c); return c.id }
  function addAsset(kind: AssetKind, from?: AssetDef) { const a = from ? { ...clone(from), id: uid(), name: from.name + ' 2' } : newAsset(kind); data.assets.unshift(a); return a.id }
  function addBlock(t: BlockType) { game.value.blocks.push(block(t)) }
  function replaceAll(d: unknown) { if (!valid(d)) return false; Object.assign(data, upgrade(clone(d))); return true }
  function reset() { Object.assign(data, fresh()); view.value = 'games' }
  return { data, view, game, assetMap, charMap, issues, toast, stress, online, playFrom, baseLook, say, go, play, record, newGame, copyGame, removeGame, usesOf, addCharacter, addAsset, addBlock, replaceAll, reset }
})
