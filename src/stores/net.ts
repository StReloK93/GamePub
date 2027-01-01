import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { Cmd, Fx, Seat, Sim } from '../domain/sim'
import type { AssetDef, CharacterDef, Game } from '../domain/types'
import { find } from '../domain/blocks'
import { launch } from '../domain/launch'
import { useStudio } from './studio'

export interface Peer { id: number; name: string; char: string; side: 0 | 1 }
export interface StartMsg { k: 'start'; game: Game; chars: CharacterDef[]; assets: AssetDef[]; seats: Seat[]; me: number; seed: number }
type Down = StartMsg | { k: 'lobby'; title: string; sided: string; chars: CharacterDef[]; peers: Peer[] } | { k: 'snap'; d: ReturnType<Sim['snapshot']>; fx: Fx[] } | { k: 'end' }
type Up = { k: 'pick'; char: string; side: 0 | 1 } | { k: 'in'; x: number; z: number } | { k: 'cmd'; c: Cmd }
const ERR: Record<string, string> = { none: 'Bunday xona yo‘q. Kodni tekshiring', full: 'Xona to‘lgan', started: 'O‘yin boshlanib bo‘lgan, tugashini kuting' }
/** Havola orqali ochilgan bitta faylli nusxada server yo‘q. */
export const canOnline = !['artifact', 'pages'].includes(import.meta.env.MODE)

export const useNet = defineStore('net', () => {
  const s = useStudio(), role = ref<'' | 'host' | 'guest'>(''), code = ref(''), lan = ref<string[]>([]), peers = ref<Peer[]>([]), error = ref(''), busy = ref(false)
  const title = ref(''), sided = ref(''), chars = shallowRef<CharacterDef[]>([]), me = ref(0), start = shallowRef<StartMsg | null>(null)
  let ws: WebSocket | null = null
  // O‘yin sahifasi shularni to‘ldiradi
  const on: { snap?: (d: ReturnType<Sim['snapshot']>, fx: Fx[]) => void; input?: (seat: number, x: number, z: number) => void; cmd?: (seat: number, c: Cmd) => void; left?: (seat: number) => void } = {}
  let seatOf = new Map<number, number>()
  const raw = (m: unknown) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)) }
  const toAll = (d: Down) => raw({ t: 'to', d }), up = (d: Up) => raw({ t: 'up', d })
  const mine = computed(() => peers.value.find(p => p.id === me.value))

  function open(first: () => void) {
    leave(); error.value = ''; busy.value = true
    const w = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/online`)
    w.onopen = first
    w.onerror = () => { if (ws === w) error.value = 'Serverga ulanib bo‘lmadi. Kompyuterda dastur ochiqligini tekshiring' }
    w.onclose = () => { if (ws !== w) return; const was = role.value; reset(); if (was) { s.say(was === 'guest' ? 'Xona yopildi' : 'Server bilan aloqa uzildi'); if (s.view === 'play') s.view = 'games' } }
    w.onmessage = e => { if (ws === w) take(JSON.parse(e.data as string)) }
  }
  function reset() { ws = null; role.value = ''; code.value = ''; peers.value = []; start.value = null; busy.value = false; seatOf = new Map() }
  function leave() { const w = ws; reset(); w?.close() }
  function host() { open(() => raw({ t: 'host' })) }
  function join(c: string) { open(() => raw({ t: 'join', code: c, name: s.data.settings.name || 'Mehmon' })); code.value = c }

  const sidesOf = (g: Game) => g.blocks.some(b => b.type === 'team') ? 'Ko‘k jamoa|Qizil jamoa' : (b => b ? b.p.role === 'seek' ? 'Qidiraman|Yashirinaman' : 'Yashirinaman|Qidiraman' : '')(g.blocks.find(x => x.type === 'seek'))
  /** Xona egasi tanlagan rejim va qiyinlik. Do‘stlar bilan har kimning qahramoni bo‘ladi. */
  const ready = () => launch(s.game, { ...s.choice, mode: s.choice.mode === 'towers' ? 'both' : s.choice.mode })
  function lobby() { if (role.value !== 'host') return; title.value = s.game.name; sided.value = sidesOf(ready()); chars.value = find(s.game, 'lanes') ? [] : s.game.characters; toAll({ k: 'lobby', title: title.value, sided: sided.value, chars: chars.value, peers: peers.value }) }
  function choose(char: string, side: 0 | 1) { const p = mine.value; if (!p) return; Object.assign(p, { char, side }); if (role.value === 'host') lobby(); else up({ k: 'pick', char, side }) }
  function begin() {
    const g = ready(), seats = peers.value.map(p => ({ name: p.name, char: p.char, side: p.side })), base = { k: 'start' as const, game: { ...g, assets: [], characters: [] } as Game, chars: g.characters, assets: g.assets, seats, seed: (Math.random() * 1e6) | 0 }
    seatOf = new Map(peers.value.map((p, i) => [p.id, i])); raw({ t: 'open', v: false })
    peers.value.forEach((p, i) => { if (p.id) raw({ t: 'to', id: p.id, d: { ...base, me: i } }) })
    start.value = { ...base, me: 0 }; s.online = false; s.stress = false; s.view = 'play'
  }
  function finish() { if (role.value === 'host') { toAll({ k: 'end' }); raw({ t: 'open', v: true }) } start.value = null; s.view = 'games'; s.online = true }

  function take(m: { t: string; [k: string]: unknown }) {
    busy.value = false
    if (m.t === 'room') { role.value = 'host'; code.value = m.code as string; lan.value = m.lan as string[]; me.value = 0; peers.value = [{ id: 0, name: s.data.settings.name || 'Xona egasi', char: '', side: 0 }]; lobby() }
    else if (m.t === 'joined') { role.value = 'guest'; me.value = m.id as number }
    else if (m.t === 'error') { const e = ERR[m.e as string] ?? 'Ulanib bo‘lmadi'; leave(); error.value = e }
    else if (m.t === 'closed') { ws?.close() }
    else if (m.t === 'peer') { peers.value.push({ id: m.id as number, name: (m.name as string) || 'Mehmon', char: '', side: 0 }); lobby() }
    else if (m.t === 'left') { const p = peers.value.find(x => x.id === m.id); peers.value = peers.value.filter(x => x.id !== m.id); if (p) s.say(`${p.name} chiqib ketdi`); const seat = seatOf.get(m.id as number); if (seat !== undefined) on.left?.(seat); lobby() }
    else if (m.t === 'from') {
      const d = m.d as Up, id = m.id as number, seat = seatOf.get(id), num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0)
      if (d?.k === 'pick') { const p = peers.value.find(x => x.id === id); if (p) { p.char = String(d.char); p.side = d.side === 1 ? 1 : 0; lobby() } }
      else if (seat === undefined) return
      else if (d?.k === 'in') on.input?.(seat, num(d.x), num(d.z)); else if (d?.k === 'cmd' && d.c && typeof d.c === 'object') on.cmd?.(seat, d.c)
    } else if (m.t === 'msg') {
      const d = m.d as Down
      if (d.k === 'lobby') { title.value = d.title; sided.value = d.sided; chars.value = d.chars; const keep = mine.value; peers.value = d.peers; if (keep && mine.value) Object.assign(mine.value, { char: keep.char, side: keep.side }) }
      else if (d.k === 'start') { start.value = d; s.online = false; s.stress = false; s.view = 'play' } else if (d.k === 'snap') on.snap?.(d.d, d.fx)
      else if (d.k === 'end' && start.value) { start.value = null; s.view = 'games'; s.online = true }
    }
  }
  return { role, code, lan, peers, error, busy, title, sided, chars, me, mine, start, on, host, join, leave, lobby, choose, begin, finish, toAll, up }
})
