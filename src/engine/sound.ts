import inline from 'virtual:sounds'
import type { Fx } from '../domain/sim'

/** Hamma ovoz haqiqiy yozuvlardan (public/sounds, manbalari README da). Har biri birinchi kerak bo‘lganda yoki oldindan yuklanadi. */
type Sfx = Exclude<Fx['type'], 'warn'> | 'win' | 'lose' | 'click' | 'no' | 'step'
export type Mood = 'off' | 'menu' | 'calm' | 'battle' | 'night' | 'sneak' | 'tale'
/** files: tasodifan biri olinadi; v: balandligi; gap: shu tur necha ms da bir marta chalinadi; vary: tezligi qancha o‘ynaydi (takror zeriktirmasin). */
const BANK: Record<Sfx, { files: string[]; v: number; gap?: number; vary?: number; rate?: number }> = {
  zone: { files: ['shoot2'], v: .34, gap: 120, vary: .2, rate: .55 }, cone: { files: ['swing2'], v: .5, rate: .7 }, cast: { files: ['power'], v: .32, gap: 160, vary: .08, rate: .72 }, hit: { files: ['hit1', 'hit2', 'hit3'], v: .34, gap: 80, vary: .16 }, die: { files: ['die1', 'die2', 'die3'], v: .3, gap: 130, vary: .18 }, boom: { files: ['boom'], v: .7, gap: 110, vary: .14 }, shoot: { files: ['shoot1', 'shoot2', 'shoot3'], v: .3, gap: 80, vary: .14 }, swing: { files: ['swing1', 'swing2', 'swing3'], v: .32, gap: 80, vary: .12 },
  bolt: { files: ['bolt'], v: .24, gap: 180, vary: .14, rate: 1.25 }, coin: { files: ['coin'], v: .34, gap: 140, vary: .08 }, build: { files: ['build'], v: .6, vary: .06 }, base: { files: ['base'], v: .8, gap: 260, vary: .06 }, ruin: { files: ['ruin'], v: .85, gap: 200, vary: .06 }, chop: { files: ['chop1', 'chop2'], v: .55, gap: 90, vary: .1 }, pick: { files: ['pick'], v: .45, gap: 90, vary: .1 }, eat: { files: ['eat'], v: .5 },
  found: { files: ['found'], v: .6 }, wave: { files: ['wave'], v: .55, gap: 1500 }, level: { files: ['level'], v: .5, gap: 400 }, power: { files: ['power'], v: .4 }, boss: { files: ['boss'], v: .8, gap: 2000, rate: .88 }, dash: { files: ['dash'], v: .4, vary: .06 }, spin: { files: ['spin'], v: .55 }, heart: { files: ['heart'], v: .4, gap: 200 }, xp: { files: ['xp'], v: .1, gap: 90 },
  gold: { files: ['coin'], v: .3, gap: 90, vary: .08, rate: 1.15 }, loot: { files: ['power'], v: .45 }, buy: { files: ['coin'], v: .5, rate: .85 }, miss: { files: ['dash'], v: .16, gap: 150, vary: .1, rate: 1.4 }, nova: { files: ['shoot1'], v: .6, rate: .6 }, quake: { files: ['boom'], v: .9, rate: .8 }, heal: { files: ['heart'], v: .5 }, burn: { files: ['hit1'], v: .06, gap: 260, vary: .2, rate: .7 }, quest: { files: ['level'], v: .5, rate: 1.15 }, lamp: { files: ['level'], v: .5, rate: .9 }, curse: { files: ['ruin'], v: .5, gap: 300, rate: 1.3 },
  win: { files: ['win'], v: .75 }, lose: { files: ['lose'], v: .65 }, click: { files: ['click'], v: .3, gap: 40 }, no: { files: ['no'], v: .35, gap: 120 }, step: { files: ['step1', 'step2', 'step3'], v: .16, gap: 170, vary: .12 },
}
/** Musiqa va tabiat fon ovozi. Jangda tabiat pasayadi. */
const TRACK: Record<Exclude<Mood, 'off'>, { mus: string; amb: string; v: number; a: number }> = { menu: { mus: 'mus-bosh', amb: 'kunduz', v: .8, a: .35 }, calm: { mus: 'mus-tinch', amb: 'kunduz', v: .6, a: .8 }, battle: { mus: 'mus-jang', amb: 'kunduz', v: .7, a: .25 }, night: { mus: 'mus-tun', amb: 'tun', v: .7, a: .8 }, sneak: { mus: 'mus-tun', amb: 'kunduz', v: .7, a: .8 }, tale: { mus: 'mus-ertak', amb: 'kunduz', v: .62, a: .45 } }

let ac: AudioContext | null = null, sfx: GainNode, mus: GainNode, amb: GainNode, sv = .7, mv = .35, mood: Mood = 'off', live = 0
const last: Record<string, number> = {}, short = new Map<string, AudioBuffer>()

function boot() {
  if (ac) { if (ac.state === 'suspended') void ac.resume(); return }
  try { ac = new AudioContext() } catch { return }
  const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.connect(ac.destination); sfx = ac.createGain(); mus = ac.createGain(); amb = ac.createGain(); for (const g of [sfx, mus, amb]) g.connect(c); volumes(sv, mv)
  for (const b of Object.values(BANK)) for (const f of b.files) void read(f).then(x => { if (x) short.set(f, x) })
  const m = mood; mood = 'off'; music(m)
}
async function read(id: string): Promise<AudioBuffer | null> {
  try { const own = inline[id], raw = own ? Uint8Array.from(atob(own), c => c.charCodeAt(0)).buffer : await fetch(`${import.meta.env.BASE_URL}sounds/${id}.mp3`).then(r => { if (!r.ok) throw new Error(id); return r.arrayBuffer() }); return await ac!.decodeAudioData(raw) } catch { return null }
}
/** Brauzer ovozni faqat birinchi bosishdan keyin ochadi. */
export function initSound() { for (const e of ['pointerup', 'keydown']) addEventListener(e, boot, { capture: true }); document.addEventListener('visibilitychange', () => { if (ac) void (document.hidden ? ac.suspend() : ac.resume()) }) }
export function volumes(s: number, m: number) { sv = s; mv = m; if (ac) { sfx.gain.value = s * 1.1; mus.gain.value = m * .9; amb.gain.value = m * .6 } }

/** Kombo oshgani sari zarba ovozi biroz keskinlashadi. */
let step = 1
export const setCombo = (k: number) => { step = 1 + Math.min(12, k) * .012 }
export function play(k: Sfx, v = 1) {
  if (!ac || ac.state !== 'running' || sv <= 0) return
  const b = BANK[k], t = performance.now(); if (b.gap && t - (last[k] ?? -1e9) < b.gap) return
  // Bir vaqtda ko‘p ovoz quloqni ham, telefonni ham charchatadi
  if (live > 14 && b.gap && b.gap < 200) return
  const buf = short.get(b.files[Math.floor(Math.random() * b.files.length)]); if (!buf) return; last[k] = t
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.playbackRate.value = (b.rate ?? 1) * (1 + (Math.random() - .5) * (b.vary ?? 0)) * (k === 'hit' || k === 'xp' ? step : 1); g.gain.value = b.v * v; s.connect(g).connect(sfx); live++; s.onended = () => { live--; g.disconnect() }; s.start()
}
/** Uzoqdagi ovoz pastroq. */
export function playFx(k: Fx['type'], dist: number) { if (k !== 'warn') play(k, Math.max(.1, 1 - dist / 16)) }

/** Uzun yozuv uchi boshiga silliq ulanadi: oxirgi 2.5 soniyada keyingi aylanishi asta kiradi. Bir vaqtda faqat kerakli yozuv ochiq turadi. */
class Loop {
  private id = ''; private g: GainNode | null = null; private srcs: AudioBufferSourceNode[] = []; private timer = 0
  constructor(private out: () => GainNode) {}
  set(id: string, v: number) {
    if (id === this.id) { if (this.g) this.g.gain.setTargetAtTime(v, ac!.currentTime, .8); return }
    this.stop(); this.id = id; if (!id) return
    void read(id).then(b => { if (!b || this.id !== id || !ac) return; const g = this.g = ac.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(v, ac.currentTime, .9); g.connect(this.out()); this.turn(b, g, ac.currentTime + .05) })
  }
  private turn(b: AudioBuffer, g: GainNode, at: number) {
    const s = ac!.createBufferSource(), e = ac!.createGain(), F = 2.5; s.buffer = b; e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(1, at + F); e.gain.setValueAtTime(1, at + b.duration - F); e.gain.linearRampToValueAtTime(0, at + b.duration); s.connect(e).connect(g); s.start(at); this.srcs.push(s); s.onended = () => { e.disconnect(); this.srcs = this.srcs.filter(x => x !== s) }
    const next = at + b.duration - F, wait = () => { if (this.g !== g || !ac) return; const left = next - ac.currentTime; if (left < 1.5) this.turn(b, g, Math.max(next, ac.currentTime + .02)); else this.timer = window.setTimeout(wait, Math.max(300, (left - 1) * 1000)) }
    this.timer = window.setTimeout(wait, 400)
  }
  stop() { clearTimeout(this.timer); const g = this.g, old = this.srcs; this.id = ''; this.g = null; this.srcs = []; if (g && ac) { g.gain.setTargetAtTime(0, ac.currentTime, .5); for (const s of old) s.stop(ac.currentTime + 2.5); setTimeout(() => g.disconnect(), 2700) } }
}
const song = new Loop(() => mus), nature = new Loop(() => amb)
export function music(m: Mood) { if (m === mood) return; mood = m; if (!ac) return; const t = m === 'off' ? null : TRACK[m]; song.set(t?.mus ?? '', t?.v ?? 0); nature.set(t?.amb ?? '', t?.a ?? 0) }
