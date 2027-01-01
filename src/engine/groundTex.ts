import * as THREE from 'three'
import { hash } from '../domain/util'
import { noise, stones } from './surface'

/** Yer yuzasi rasmlari: koddan chiziladi, chetlari ulanadi. Alfa = do‘nglik (tosh va maysa uchi yuqori). */
export const SOIL = { grass: 0, dirt: 1, sand: 2, snow: 3, rock: 4, tall: 5, stones: 6 }
type RGB = [number, number, number]
const clampB = (v: number) => v < 0 ? 0 : v > 255 ? 255 : v

function layer(S: number, base: (x: number, y: number, i: number) => RGB, draw?: (c: CanvasRenderingContext2D, wrap: (x: number, y: number, r: number, f: () => void) => void) => void) {
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true })!, im = x.createImageData(S, S)
  for (let i = 0; i < S * S; i++) { const [r, g, b] = base(i % S, (i / S) | 0, i); im.data[i * 4] = clampB(r); im.data[i * 4 + 1] = clampB(g); im.data[i * 4 + 2] = clampB(b); im.data[i * 4 + 3] = 255 }
  x.putImageData(im, 0, 0)
  // Chetdan chiqqan bo‘lagi narigi tomondan davom etadi
  draw?.(x, (X, Y, r, f) => { for (const a of [0, X < r ? S : X > S - r ? -S : 0]) for (const b of [0, Y < r ? S : Y > S - r ? -S : 0]) { if ((a || b) && !(a === 0 || X < r || X > S - r)) continue; x.save(); x.translate(X + a, Y + b); f(); x.restore(); if (!b && !(Y < r || Y > S - r)) break } })
  return x.getImageData(0, 0, S, S).data
}
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

function paint(S: number) {
  const n1 = noise(S, 6, 21), n2 = noise(S, 18, 22), n3 = noise(S, 60, 23), n4 = noise(S, S >> 2, 24), st = stones(S, 7, 25), cob = stones(S, 11, 27), k = S / 512, out: Uint8ClampedArray[] = []
  const blades = (x: CanvasRenderingContext2D, wrap: (x: number, y: number, r: number, f: () => void) => void, n: number, len: number, tones: RGB[], seed: number) => {
    x.lineCap = 'round'
    for (let i = 0; i < n; i++) { const X = hash(i * 1.3 + seed) * S, Y = hash(i * 2.7 + seed) * S, t = i / n, a = hash(i * 3.9 + seed) * 6.283, l = len * k * (.5 + hash(i * 5.1 + seed)), cl = n1[(Y | 0) * S + (X | 0)], q = tones[Math.min(tones.length - 1, Math.floor(hash(i * 7.7 + seed) * tones.length * (.55 + cl * .6)))], b = .45 + t * .55 + (hash(i * 9.1) - .5) * .16
      wrap(X, Y, len * k * 1.6, () => { x.rotate(a); x.strokeStyle = `rgb(${q.map(v => Math.round(v * b)).join()})`; x.lineWidth = Math.max(.8, (1.5 + hash(i) * 1.6) * k); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * .5, l * .16 * (hash(i + 4) - .5), l, l * .5 * (hash(i + 8) - .5)); x.stroke() }) }
  }
  const pebbles = (x: CanvasRenderingContext2D, wrap: (x: number, y: number, r: number, f: () => void) => void, n: number, size: number, tone: RGB, seed: number) => { for (let i = 0; i < n; i++) { const r = size * k * (.25 + hash(i * 3.3 + seed) ** 3 * 1.2), a = hash(i + seed) * 3.1, v = .72 + hash(i * 5.7 + seed) * .5, c = (q: number) => `rgb(${tone.map(t => Math.round(t * v * q)).join()})`, e = .62 + hash(i * 8 + seed) * .3
    wrap(hash(i * 1.9 + seed) * S, hash(i * 4.3 + seed) * S, r * 2, () => { x.fillStyle = 'rgba(28,20,12,.5)'; x.beginPath(); x.ellipse(r * .22, r * .3, r * 1.08, r * e * 1.1, a, 0, 7); x.fill(); x.fillStyle = c(.8); x.beginPath(); x.ellipse(0, 0, r, r * e, a, 0, 7); x.fill(); x.fillStyle = c(1.02); x.beginPath(); x.ellipse(-r * .12, -r * .14, r * .72, r * e * .68, a, 0, 7); x.fill() }) } }
  out.push(layer(S, (_x, _y, i) => mix([46, 54, 22], [66, 64, 28], n2[i]).map(v => v * (.8 + n4[i] * .3)) as RGB, (x, w) => blades(x, w, S === 512 ? 11000 : 4200, 24, [[92, 116, 42], [106, 126, 46], [84, 108, 42], [128, 136, 54], [156, 146, 70]], 1)))
  out.push(layer(S, (_x, _y, i) => { const c = mix([98, 78, 50], [146, 120, 80], n1[i] * .55 + n2[i] * .45), on = Math.max(0, Math.min(1, (n2[i] * .6 + n1[i] * .4 - .4) * 7)), e = Math.min(1, cob.edge[i] * 7), q = (.82 + n3[i] * .2 + n4[i] * .16) * (1 - on * (.5 - e * .5)) * (1 + on * e * (cob.id[i] * .5 - .12)); return [c[0] * q, c[1] * q, c[2] * q] }, (x, w) => { pebbles(x, w, 420, 6, [140, 120, 90], 3); pebbles(x, w, 90, 17, [146, 134, 112], 9); blades(x, w, S === 512 ? 160 : 90, 14, [[120, 108, 70], [92, 90, 52]], 7) }))
  out.push(layer(S, (x, y, i) => { const w = Math.sin((y / S * 14 + n1[i] * 1.5 + x / S * 2) * 6.283) * .5 + .5, c = mix([158, 130, 90], [188, 160, 116], w * .4 + n2[i] * .5), q = .92 + n4[i] * .16; return [c[0] * q, c[1] * q, c[2] * q] }, (x, w) => pebbles(x, w, 90, 5, [150, 128, 96], 5)))
  out.push(layer(S, (_x, _y, i) => { const c = mix([158, 172, 188], [206, 214, 222], n1[i] * .5 + n2[i] * .5), q = .95 + n4[i] * .08 + (n3[i] > .84 ? .06 : 0); return [c[0] * q, c[1] * q, c[2] * q] }))
  out.push(layer(S, (x, y, i0) => { const wx = Math.round((n2[i0] - .5) * S * .13 + (n3[i0] - .5) * S * .035), wy = Math.round((n1[i0] - .5) * S * .22 + (n4[i0] - .5) * S * .02), i = i0, j = ((y + wy + S) % S) * S + (x + wx + S) % S, deep = Math.max(0, n1[i] * 1.5 - .4) * .5, e = 1 - (1 - Math.min(1, st.edge[j] * 9)) * deep, c = mix([84, 80, 76], [128, 122, 112], n2[i] * .5 + st.id[j] * .14 + n1[i] * .4), q = (.4 + e * .6) * (.84 + n3[i] * .18 + n4[i] * .16); return [c[0] * q, c[1] * q, c[2] * q] }, (x, w) => pebbles(x, w, 130, 6, [120, 114, 104], 11)))
  out.push(layer(S, (_x, _y, i) => mix([34, 38, 20], [48, 46, 28], n2[i]), (x, w) => blades(x, w, S === 512 ? 5200 : 2200, 44, [[74, 96, 36], [88, 106, 40], [122, 122, 50], [150, 136, 68]], 2)))
  // Daryo tubi va qirg‘oq: silliq toshlar
  out.push(layer(S, (_x, _y, i) => mix([58, 52, 38], [82, 72, 50], n2[i]).map(v => v * (.8 + n4[i] * .3)) as RGB, (x, w) => { pebbles(x, w, 900, 13, [128, 114, 88], 14); pebbles(x, w, 170, 30, [136, 130, 112], 15) }))
  const d = new Uint8Array(S * S * 4 * out.length)
  out.forEach((p, l) => { const o = l * S * S * 4; let lo = 255, hi = 0; for (let i = 0; i < S * S; i += 7) { const v = p[i * 4] * .4 + p[i * 4 + 1] * .6; lo = Math.min(lo, v); hi = Math.max(hi, v) } for (let i = 0; i < S * S; i++) { const j = o + i * 4; d[j] = p[i * 4]; d[j + 1] = p[i * 4 + 1]; d[j + 2] = p[i * 4 + 2]; d[j + 3] = clampB((p[i * 4] * .4 + p[i * 4 + 1] * .6 - lo) / (hi - lo) * 255) } })
  return { d, n: out.length }
}
const made = new Map<number, THREE.DataArrayTexture>()
export function groundTexture(hi: boolean) {
  const S = hi ? 512 : 256; let t = made.get(S)
  if (!t) { const { d, n } = paint(S); t = new THREE.DataArrayTexture(d, S, S, n); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = hi ? 8 : 2; t.needsUpdate = true; made.set(S, t) }
  return t
}

/** Maysa, gul, qamish rasmlari: 4×2 katakli bitta varaq. Har biri bir nechta poyali to‘da, shuning uchun kam uchburchak bilan qalin ko‘rinadi. */
export const CARD = { tuft: 0, tuft2: 1, tall: 2, reed: 3, fern: 4, white: 5, violet: 6, dry: 7 }
let cards: THREE.DataTexture | null = null
export function cardTexture() {
  if (cards) return cards
  const Q = 128, W = Q * 4, H = Q * 2, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true })!
  const stalk = (bx: number, top: number, bend: number, w: number, a: string, b: string) => { const g = x.createLinearGradient(0, 0, 0, -top); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.beginPath(); x.moveTo(bx - w, 0); x.quadraticCurveTo(bx - w * .5 + bend * .3, -top * .55, bx + bend, -top); x.quadraticCurveTo(bx + w * .9 + bend * .3, -top * .5, bx + w, 0); x.fill() }
  const cell = (i: number, f: () => void) => { x.save(); x.beginPath(); x.rect((i % 4) * Q + 1, ((i / 4) | 0) * Q + 1, Q - 2, Q - 2); x.clip(); x.translate((i % 4) * Q + Q / 2, ((i / 4) | 0) * Q + Q); f(); x.restore() }
  const bunch = (n: number, hMin: number, hMax: number, w: number, dark: RGB, tones: RGB[], s: number) => { for (let i = 0; i < n; i++) { const u = (hash(i * 3.1 + s) - .5) * 2, t = hash(i * 5.3 + s), v = .7 + hash(i * 7.9 + s) * .4, c0 = tones[Math.floor(hash(i * 11 + s) * tones.length)]; stalk(u * 30, (hMin + (hMax - hMin) * t) * (1 - Math.abs(u) * .35), u * 26 + (hash(i + s) - .5) * 26, w * (.7 + t * .6), `rgb(${dark.join()})`, `rgb(${c0.map(q => Math.round(q * v)).join()})`) } }
  const G: RGB[] = [[112, 134, 46], [130, 144, 52], [98, 122, 44], [160, 150, 74]], D: RGB = [44, 54, 22]
  cell(0, () => bunch(26, 38, 92, 3.4, D, G, 1)); cell(1, () => bunch(20, 30, 74, 3.8, D, G, 2)); cell(2, () => bunch(30, 70, 124, 3.2, [44, 52, 28], [[104, 126, 44], [126, 138, 52], [164, 148, 78], [88, 112, 42]], 3))
  cell(3, () => { bunch(14, 70, 122, 2.8, [48, 56, 32], [[104, 116, 62], [90, 106, 56], [130, 126, 76]], 4); for (let i = 0; i < 4; i++) { const X = -26 + i * 17, T = 84 + hash(i) * 24; stalk(X, T, 2, 1.4, '#3f4a2a', '#6d7344'); x.fillStyle = '#4b3423'; x.beginPath(); x.ellipse(X + 2, -T - 4, 3.4, 11, 0, 0, 7); x.fill() } })
  cell(4, () => { for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 2.3, L = 62 + hash(i) * 34; for (let q = 0; q < 14; q++) { const t = q / 14, X = Math.sin(a) * L * t, Y = -Math.cos(a) * L * t * (1.15 - t * .3) - 4, l = 15 * Math.sin(.4 + t * 2.5); for (const s of [-1, 1]) { x.save(); x.translate(X, Y); x.rotate(a + s * 1.15); x.fillStyle = `rgb(${[58 + t * 52, 82 + t * 44, 38 + t * 18].map(Math.round).join()})`; x.beginPath(); x.ellipse(0, -l * .5, 2.9, l * .55, 0, 0, 7); x.fill(); x.restore() } } } })
  const flower = (s: number, col: string, mid: string) => { bunch(9, 22, 52, 2.6, D, G, s); for (let i = 0; i < 7; i++) { const X = (hash(i + s) - .5) * 84, T = 52 + hash(i * 3 + s) * 52, r = 5 + hash(i * 7 + s) * 3; stalk(X * .7, T, X * .3, 1.2, '#445030', '#6f7d44'); for (let q = 0; q < 5; q++) { const a = q * 1.257 + i; x.fillStyle = col; x.beginPath(); x.ellipse(X + Math.cos(a) * r * .8, -T + Math.sin(a) * r * .55, r * .72, r * .5, a, 0, 7); x.fill() } x.fillStyle = mid; x.beginPath(); x.arc(X, -T, r * .34, 0, 7); x.fill() } }
  cell(5, () => flower(5, '#e2dcc8', '#c09a34')); cell(6, () => flower(6, '#8a62a8', '#d6ae4e'))
  cell(7, () => bunch(24, 40, 100, 2.6, [84, 72, 44], [[176, 152, 88], [156, 134, 74], [192, 168, 104]], 7))
  const p = x.getImageData(0, 0, W, H).data, d = new Uint8Array(W * H * 4)
  // Shaffof joyning rangi ham yashil: chetlarida qora hoshiya chiqmaydi. Satrlar teskari: pastki qator v=0
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { const i = (y * W + X) * 4, o = ((H - 1 - y) * W + X) * 4, a = p[i + 3], dry = X >= Q * 3 && y >= Q; if (a > 40) { d[o] = p[i]; d[o + 1] = p[i + 1]; d[o + 2] = p[i + 2] } else { d[o] = dry ? 132 : 86; d[o + 1] = dry ? 116 : 98; d[o + 2] = dry ? 70 : 48 } d[o + 3] = a }
  cards = new THREE.DataTexture(d, W, H); cards.colorSpace = THREE.SRGBColorSpace; cards.magFilter = THREE.LinearFilter; cards.minFilter = THREE.LinearMipmapLinearFilter; cards.generateMipmaps = true; cards.anisotropy = 2; cards.needsUpdate = true; return cards
}
