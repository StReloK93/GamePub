import { LEVEL_H, MAX_LEVEL, PATH, WATER, redSide } from './map'
import type { GameMap } from './types'

/** Bir katakdagi balandlik nuqtalari. */
export const FINE = 4
const ih = (x: number, z: number, s: number) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
/** Silliq shovqin, 0..1. */
export function vnoise(x: number, z: number, s = 0) {
  const X = Math.floor(x), Z = Math.floor(z), a = x - X, b = z - Z, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b)
  return (ih(X, Z, s) * (1 - u) + ih(X + 1, Z, s) * u) * (1 - v) + (ih(X, Z + 1, s) * (1 - u) + ih(X + 1, Z + 1, s) * u) * v
}
const sm = (a: number, b: number, v: number) => { const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a); return t * t * (3 - 2 * t) }

/**
 * Yer sirti. Xarita kataklardan iborat, lekin ko‘rinadigan yer yaxlit: qo‘shni kataklar bir-biriga silliq qo‘shiladi,
 * chegaralar egri-bugri chiqadi va yer xaritadan tashqarida ham (E katak) davom etadi.
 */
export class Relief {
  w = 0; h = 0; W = 0; H = 0
  /** Kengaytirilgan xarita: yer turi, balandlik darajasi, suv sathi. */
  g = new Uint8Array(0); lv = new Uint8Array(0); wl = new Uint8Array(0)
  private y = new Float32Array(0); private nx = 0; private spawn = -1
  /** at() natijasi: yer turlarining ulushi va suv ulushi. */
  mix = new Float32Array(7); lift = 0
  constructor(public E = 3) {}

  private gold = false; private half: { w: number; h: number; bend?: boolean } = { w: 1, h: 1 }
  /** Kuz rangi ulushi: raqib yarmida 1, chegarada yumshoq o‘tadi. */
  fall(x: number, z: number) { return this.gold ? sm(0, .05, redSide(this.half, x, z) + (vnoise(x * .6, z * .6, 6) - .5) * .05) : 0 }
  private extend(m: GameMap) {
    this.gold = !!m.autumn; this.half = { w: m.w, h: m.h, bend: m.bend }
    const { E, W, H } = this, g = new Uint8Array(W * H), lv = new Uint8Array(W * H), wl = new Uint8Array(W * H), count = new Array(7).fill(0)
    for (const k of m.ground) if (k !== PATH && k !== WATER) count[k]++
    const main = count.indexOf(Math.max(...count))
    // Suv havzasi eng past qirg‘og‘i bilan teng turadi
    const lake = new Int8Array(m.w * m.h).fill(-1)
    for (let i = 0; i < lake.length; i++) if (m.ground[i] === WATER && lake[i] < 0) {
      const q = [i]; let low = m.level[i]; lake[i] = 0
      for (let k = 0; k < q.length; k++) { const x = q[k] % m.w, z = (q[k] / m.w) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Z = z + b; if (X < 0 || Z < 0 || X >= m.w || Z >= m.h) continue; const n = Z * m.w + X; low = Math.min(low, m.level[n]); if (m.ground[n] === WATER && lake[n] < 0) { lake[n] = 0; q.push(n) } } }
      for (const c of q) lake[c] = low
    }
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const X = x - E, Z = z - E, cx = Math.max(0, Math.min(m.w - 1, X)), cz = Math.max(0, Math.min(m.h - 1, Z)), c = cz * m.w + cx, d = Math.max(Math.abs(X - cx), Math.abs(Z - cz)), o = z * W + x
      const k = m.ground[c], n = vnoise(X * .19, Z * .19, 5), wild = vnoise(X * .13 + 9, Z * .13, 8)
      if (!d) { g[o] = k; lv[o] = k === WATER ? lake[c] : m.level[c]; if (k === WATER) wl[o] = lake[c]; continue }
      // Tashqarida: yo‘l va daryo biroz davom etadi, so‘ng tepaliklar boshlanadi
      g[o] = k === WATER ? (d < 5 + n * 9 ? WATER : main) : k === PATH ? (d < 14 && (X === cx || Z === cz) ? PATH : main) : d < 2 + n * 4 ? k : wild > .72 && main !== 4 ? 5 : main
      const hill = E > 4 && d > 5 + n * 5 ? 0 : Math.max(0, Math.min(MAX_LEVEL, Math.floor(n * 2.6 + d * .16 - .75)))
      lv[o] = g[o] === WATER ? lake[c] : g[o] === PATH ? (E > 4 && d > 5 + n * 5 ? 0 : m.level[c]) : d < 2 ? (k === WATER ? Math.max(lake[c], 0) : m.level[c]) : hill
      if (g[o] === WATER) wl[o] = lake[c]
    }
    // Suv bo‘lmagan kataklar yonidagi suvning sathini biladi
    for (let r = 0; r < 2; r++) { const p = wl.slice(), t = g.map((k, i) => k === WATER || p[i] ? 1 : 0); for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const o = z * W + x; if (t[o]) continue; for (const q of [o - 1, o + 1, o - W, o + W]) if (p[q]) { wl[o] = p[q]; break } } }
    return { g, lv, wl }
  }
  /** Shu nuqtadagi aralashma: kvadrat B-splayn, koordinata biroz qiyshaytirilgani uchun chegaralar tabiiy. */
  private blend(px: number, pz: number) {
    const { W, H, g, lv, mix } = this, ox = px - this.E, oz = pz - this.E
    px += (vnoise(ox * 1.15, oz * 1.15, 1) - .5) * .5 + (vnoise(ox * 3.1, oz * 3.1, 2) - .5) * .16; pz += (vnoise(ox * 1.15, oz * 1.15, 3) - .5) * .5 + (vnoise(ox * 3.1, oz * 3.1, 4) - .5) * .16
    const X = Math.floor(px), Z = Math.floor(pz), a = px - X, b = pz - Z
    const u = [.5 * (1 - a) ** 2, .75 - (a - .5) ** 2, .5 * a * a], v = [.5 * (1 - b) ** 2, .75 - (b - .5) ** 2, .5 * b * b]; let l1 = 0, l2 = 0, l3 = 0; mix.fill(0)
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const o = Math.max(0, Math.min(H - 1, Z + j - 1)) * W + Math.max(0, Math.min(W - 1, X + i - 1)), k = u[i] * v[j], l = lv[o]
      mix[g[o]] += k; if (l > 0) l1 += k; if (l > 1) l2 += k; if (l > 2) l3 += k
    }
    this.lift = (sm(.16, .84, l1) + sm(.16, .84, l2) + sm(.16, .84, l3)) * LEVEL_H
    return mix
  }
  /** Xarita nuqtasidagi yer turlari ulushi (mix). */
  soil(x: number, z: number) { return this.blend(x + this.E, z + this.E) }
  private calc(px: number, pz: number) {
    const m = this.blend(px, pz), x = px - this.E, z = pz - this.E, d = Math.max(0, -x, -z, x - this.w, z - this.h)
    // Mayda notekislik; yo‘l va qahramon maydonchasi tekisroq
    let flat = 1 - .7 * m[PATH]; if (this.spawn >= 0) flat *= sm(1.2, 2.4, Math.hypot(x - this.spawn % this.w - .5, z - ((this.spawn / this.w) | 0) - .5)) * .9 + .1
    const bump = (vnoise(x * 1.4, z * 1.4, 6) - .5) * .07 + (vnoise(x * .4, z * .4, 7) - .5) * .12
    // Eng chetida tekislanadi: uzoqdagi tekislik bilan chok ko‘rinmaydi
    const fade = this.E > 4 ? 1 - sm(this.E - 3, this.E, d) : 1
    return (this.lift + bump * flat - .03 * m[PATH] - .44 * sm(.27, .82, m[WATER]) + sm(3, 9, d) * vnoise(x * .3, z * .3, 9) * .5) * fade
  }
  /** Xarita o‘zgarsa qayta hisoblaydi. O‘zgargan kataklarni (kengaytirilgan) qaytaradi; hech narsa o‘zgarmasa null. */
  update(m: GameMap): Uint8Array | null {
    const same = m.w === this.w && m.h === this.h && this.spawn === m.spawn
    if (!same) { this.w = m.w; this.h = m.h; this.spawn = m.spawn; this.W = m.w + this.E * 2; this.H = m.h + this.E * 2; this.nx = this.W * FINE + 1; this.y = new Float32Array(this.nx * (this.H * FINE + 1)) }
    const { W, H } = this, n = this.extend(m), dirty = new Uint8Array(W * H).fill(same ? 0 : 1); let any = !same
    if (same) for (let i = 0; i < dirty.length; i++) if (n.g[i] !== this.g[i] || n.lv[i] !== this.lv[i] || n.wl[i] !== this.wl[i]) { any = true; const x = i % W, z = (i / W) | 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (x + a >= 0 && z + b >= 0 && x + a < W && z + b < H) dirty[(z + b) * W + x + a] = 1 }
    this.g = n.g; this.lv = n.lv; this.wl = n.wl; if (!any) return null
    for (let c = 0; c < dirty.length; c++) if (dirty[c]) {
      const x = c % W, z = (c / W) | 0, ex = x === W - 1 ? FINE : FINE - 1, ez = z === H - 1 ? FINE : FINE - 1
      for (let j = 0; j <= ez; j++) for (let i = 0; i <= ex; i++) this.y[(z * FINE + j) * this.nx + x * FINE + i] = this.calc(x + i / FINE, z + j / FINE)
    }
    return dirty
  }
  /** Yer balandligi (x, z xarita koordinatasida, chetidan tashqarida ham). */
  at(x: number, z: number) {
    const n = this.nx, X = Math.max(0, Math.min(this.W * FINE - .001, (x + this.E) * FINE)), Z = Math.max(0, Math.min(this.H * FINE - .001, (z + this.E) * FINE)), i = X | 0, j = Z | 0, a = X - i, b = Z - j, o = j * n + i, y = this.y
    return (y[o] * (1 - a) + y[o + 1] * a) * (1 - b) + (y[o + n] * (1 - a) + y[o + n + 1] * a) * b
  }
  /** Qiyalik: x va z bo‘yicha. */
  slope(x: number, z: number, e = .2): [number, number] { return [(this.at(x + e, z) - this.at(x - e, z)) / (2 * e), (this.at(x, z + e) - this.at(x, z - e)) / (2 * e)] }
  /** Buyum tagi: qiyalikda osilib qolmasligi uchun eng past burchagi. */
  foot(x: number, z: number, r: number) { return Math.min(this.at(x, z), this.at(x - r, z - r), this.at(x + r, z - r), this.at(x - r, z + r), this.at(x + r, z + r)) }
  /** Suv sathi. */
  sea(x: number, z: number) { const X = Math.max(0, Math.min(this.W - 1, Math.floor(x + this.E))), Z = Math.max(0, Math.min(this.H - 1, Math.floor(z + this.E))); return this.wl[Z * this.W + X] * LEVEL_H - .16 }
  ground(x: number, z: number) { const X = Math.floor(x + this.E), Z = Math.floor(z + this.E); return X < 0 || Z < 0 || X >= this.W || Z >= this.H ? -1 : this.g[Z * this.W + X] }
}
const made = new WeakMap<GameMap, Relief>()
/** O‘yin davomida o‘zgarmaydigan xarita uchun tayyor sirt. */
export function reliefOf(m: GameMap) { let r = made.get(m); if (!r) { r = new Relief(3); r.update(m); made.set(m, r) } return r }
