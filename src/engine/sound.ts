import type { Fx } from '../domain/sim'

/** Hamma ovoz va musiqa shu yerda koddan yasaladi, audio fayl yo‘q. */
let ac: AudioContext | null = null, sfx: GainNode, mus: GainNode, noise: AudioBuffer
let sv = .7, mv = .35, timer = 0, beat = 0, nextAt = 0, mood: Mood = 'off'
const last: Record<string, number> = {}
export type Mood = 'off' | 'calm' | 'battle' | 'night' | 'sneak'

function boot() {
  if (ac) { if (ac.state === 'suspended') void ac.resume(); return }
  try { ac = new AudioContext() } catch { return }
  const c = ac.createDynamicsCompressor(); c.connect(ac.destination); sfx = ac.createGain(); mus = ac.createGain(); sfx.connect(c); mus.connect(c); volumes(sv, mv)
  noise = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
}
/** Brauzer ovozni faqat birinchi bosishdan keyin ochadi. */
export function initSound() { for (const e of ['pointerup', 'keydown']) addEventListener(e, boot, { capture: true }); document.addEventListener('visibilitychange', () => { if (ac) void (document.hidden ? ac.suspend() : ac.resume()) }) }
export function volumes(s: number, m: number) { sv = s; mv = m; if (ac) { sfx.gain.value = s * .9; mus.gain.value = m * .5 } }

function tone(f: number, to: number, t: number, type: OscillatorType, v: number, at = 0, out = sfx) {
  const n = ac!.currentTime + at, o = ac!.createOscillator(), g = ac!.createGain(); o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), n + t)
  g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(v, n + .008); g.gain.exponentialRampToValueAtTime(.0001, n + t); o.connect(g).connect(out); o.start(n); o.stop(n + t + .02)
}
function hiss(f: number, t: number, v: number, at = 0, type: BiquadFilterType = 'bandpass', out = sfx) {
  const n = ac!.currentTime + at, s = ac!.createBufferSource(), b = ac!.createBiquadFilter(), g = ac!.createGain(); s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(Math.max(60, f * .35), n + t); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + t); s.connect(b).connect(g).connect(out); s.start(n, Math.random() * .2, t + .02)
}
const PLAY: Record<Exclude<Fx['type'], 'warn'> | 'win' | 'lose' | 'click' | 'no', (v: number) => void> = {
  hit: v => { hiss(1800, .07, .35 * v); tone(190, 90, .08, 'square', .12 * v) }, die: v => { tone(300, 70, .22, 'sawtooth', .13 * v); if (step > 1) tone(392 * step, 588 * step, .12, 'square', .09 * v, .02); hiss(700, .2, .22 * v) }, boom: v => { hiss(500, .42, .8 * v, 0, 'lowpass'); tone(110, 32, .4, 'sine', .7 * v) },
  shoot: v => { hiss(3200, .07, .14 * v); tone(620, 240, .07, 'triangle', .1 * v) }, swing: v => hiss(1500, .13, .2 * v), bolt: v => { tone(1500, 180, .13, 'sawtooth', .1 * v); hiss(4500, .1, .18 * v) },
  coin: v => { tone(990, 990, .08, 'square', .1 * v); tone(1320, 1320, .2, 'square', .1 * v, .07) }, build: v => { tone(160, 110, .1, 'square', .2 * v); hiss(900, .08, .3 * v); tone(420, 640, .14, 'triangle', .16 * v, .09) }, base: v => { tone(140, 60, .4, 'sawtooth', .32 * v); hiss(400, .3, .4 * v, 0, 'lowpass') },
  chop: v => { hiss(1100, .06, .42 * v); tone(230, 120, .07, 'square', .14 * v) }, pick: v => { tone(520, 520, .07, 'triangle', .22 * v); tone(780, 780, .12, 'triangle', .22 * v, .06) }, eat: v => { for (let i = 0; i < 3; i++) hiss(1400 - i * 200, .05, .3 * v, i * .09) },
  found: v => { tone(700, 1100, .1, 'square', .14 * v); tone(1100, 700, .16, 'square', .14 * v, .11) }, wave: v => { tone(196, 196, .28, 'sawtooth', .16 * v); tone(262, 262, .45, 'sawtooth', .16 * v, .24) },
  level: v => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .22, 'triangle', .24 * v, i * .06)), power: v => { tone(392, 1568, .35, 'triangle', .25 * v); hiss(5000, .3, .12 * v, .05, 'highpass') }, boss: v => { tone(73, 69, 1.1, 'sawtooth', .35 * v); tone(110, 104, 1.1, 'sawtooth', .22 * v, .05); hiss(200, .9, .5 * v, 0, 'lowpass') },
  dash: v => hiss(900, .2, .4 * v, 0, 'highpass'), spin: v => { hiss(700, .4, .55 * v); tone(260, 780, .28, 'triangle', .2 * v) }, heart: v => { tone(440, 660, .12, 'sine', .3 * v); tone(660, 880, .18, 'sine', .3 * v, .1) }, xp: v => tone(780 * step, 1170 * step, .09, 'sine', .16 * v),
  win: v => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .32, 'triangle', .3 * v, i * .13)), lose: v => [392, 349, 294, 220].forEach((f, i) => tone(f, f * .97, .38, 'triangle', .28 * v, i * .19)), click: v => tone(520, 700, .05, 'triangle', .14 * v), no: v => tone(200, 150, .14, 'square', .1 * v),
}
/** Kombo oshgani sari ohang ko‘tariladi. */
let step = 1
export const setCombo = (k: number) => { step = 2 ** (Math.min(12, k) / 12) }
export function play(k: keyof typeof PLAY, v = 1) { if (ac && ac.state === 'running' && sv > 0) PLAY[k](v) }
/** Bir xil ovoz ko‘p marta ustma-ust chalinmasin: har turi soniyasiga cheklangan, uzoqdagisi pastroq. */
export function playFx(k: Fx['type'], dist: number) {
  if (k === 'warn' || !ac || sv <= 0) return
  const t = performance.now(); if (t - (last[k] ?? 0) < (k === 'hit' || k === 'shoot' ? 70 : 45)) return
  last[k] = t; play(k, Math.max(.12, 1 - dist / 14))
}

const SCALE = [0, 2, 4, 7, 9], hz = (n: number) => 220 * 2 ** (n / 12)
const MOODS: Record<Exclude<Mood, 'off'>, { bpm: number; root: number[]; key: number; lead: number; drum: boolean; wave: OscillatorType }> = {
  calm: { bpm: 84, root: [0, -3, -7, -5], key: 0, lead: .4, drum: false, wave: 'triangle' }, battle: { bpm: 122, root: [-3, -3, -7, -5], key: -3, lead: .55, drum: true, wave: 'square' },
  night: { bpm: 66, root: [-3, -8, -3, -7], key: -3, lead: .25, drum: false, wave: 'sine' }, sneak: { bpm: 96, root: [-3, -3, -4, -4], key: -3, lead: .3, drum: false, wave: 'triangle' },
}
export function music(m: Mood) { if (m === mood) return; mood = m; beat = 0; nextAt = 0; clearInterval(timer); if (m !== 'off') timer = window.setInterval(tick, 90) }
function tick() {
  if (!ac || ac.state !== 'running' || mood === 'off' || mv <= 0) return
  const M = MOODS[mood], s = 30 / M.bpm; if (nextAt < ac.currentTime) nextAt = ac.currentTime + .05
  while (nextAt < ac.currentTime + .25) {
    const at = nextAt - ac.currentTime, bar = Math.floor(beat / 8), root = M.root[bar % 4], q = beat % 8
    if (q === 0 || (M.drum && q === 4) || (mood === 'sneak' && (q === 3 || q === 6))) tone(hz(root - 12), hz(root - 12), s * (M.drum ? 2 : 4), 'triangle', .5, at, mus)
    if (q === 0 && !M.drum) for (const k of [0, 4, 7]) tone(hz(root + (k === 4 && root === -3 ? 3 : k)), hz(root + (k === 4 && root === -3 ? 3 : k)), s * 7, 'sine', .13, at, mus)
    const h = Math.abs(Math.sin((bar % 8) * 91.7 + q * 47.3 + (bar % 2) * 13)); if (h < M.lead) { const n = SCALE[Math.floor(h * 97) % 5] + 12 + (h * 31 % 1 > .7 ? 12 : 0); tone(hz(n), hz(n), s * 1.6, M.wave, M.wave === 'square' ? .07 : .2, at, mus) }
    if (M.drum) { if (q % 4 === 0) tone(120, 40, .14, 'sine', .7, at, mus); if (q % 4 === 2) hiss(1800, .1, .3, at, 'bandpass', mus); hiss(7000, .03, .1, at, 'highpass', mus) }
    nextAt += s; beat++
  }
}
