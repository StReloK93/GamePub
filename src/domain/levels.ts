import type { AssetDef, GameMap, Ground } from './types'
import { emptyMap, field, gatesOf, GRASS, neighbours, PATH, route, WATER, redSide, riverZ } from './map'
import { vnoise } from './relief'
import { hash, pick, rng, type Rng } from './util'

/**
 * Kartalarni chizuvchi. Har reja o‘ylab chizilgan: avval joyning vazifasi va chegarasi, keyin yo‘llar, oxirida bezak.
 * Yopiq joy zich o‘rmon, qoya yoki suv bilan to‘ladi, ochiq joy ochiq turadi: yurib bo‘lmaydigan narsa ko‘zga ham shunday ko‘rinadi.
 */
export type Theme = 'forest' | 'desert' | 'snow' | 'stone'
export const THEMES: { id: Theme; name: string }[] = [{ id: 'forest', name: 'O‘rmon' }, { id: 'desert', name: 'Cho‘l' }, { id: 'snow', name: 'Qorli' }, { id: 'stone', name: 'Tog‘li' }]
export type PlanId = 'ilon' | 'ikki' | 'spiral' | 'maydon' | 'qishloq' | 'shahar' | 'omon' | 'jang' | 'labirint' | 'maze' | 'zindon' | 'uchyol'
export interface PlanInfo { id: PlanId; name: string; text: string; size: [number, number]; /** Reja chizilgan panjara: size undan katta bo‘lsa, joylar uzoqlashadi, yo‘l eni o‘zgarmaydi */ grid?: [number, number]; path?: boolean }
export const PLANS: PlanInfo[] = [
  { id: 'ilon', name: 'Ilon izi', text: 'Bitta uzun yo‘l, burilishlarida minora uchun eng yaxshi joylar', size: [28, 20], path: true },
  { id: 'ikki', name: 'Ikki darvoza', text: 'Dushman ikki tomondan keladi, yo‘llar o‘rtada qo‘shiladi', size: [30, 22], path: true },
  { id: 'spiral', name: 'Qamal', text: 'Yo‘l markazdagi bazani aylanib o‘raladi', size: [27, 26], path: true },
  { id: 'maydon', name: 'Jang maydoni', text: 'O‘rtada maydon, atrofida aylanma yo‘l va to‘rt burchakda to‘rt xil joy', size: [32, 26] },
  { id: 'qishloq', name: 'Qishloq', text: 'O‘rtada qishloq, atrofida o‘tloq, omborxona, hovuz va o‘rmon', size: [34, 26] },
  { id: 'shahar', name: 'Eski shahar', text: 'G‘isht devorli hovlilar, keng ko‘chalar va o‘rtada bozor', size: [32, 25] },
  { id: 'omon', name: 'Yovvoyi yer', text: 'O‘rtada boshpana, atrofida o‘rmon, kon, bog‘, ko‘l va vayrona shaharcha', size: [40, 30] },
  { id: 'jang', name: 'Uch yo‘lak', text: 'Ikki tomon teng: yuqorida tepalik, o‘rtada maydon, pastda chakalakzor', size: [36, 24] },
  { id: 'uchyol', name: 'Uch yo‘l', text: 'Burchaklarda ikki qo‘rg‘on, ikki yon yo‘l 90° buriladi, o‘rtadagisi to‘g‘ri, daryo, orada maxluqli o‘rmon', size: [104, 104], grid: [64, 64] },
  { id: 'maze', name: 'Labirint', text: 'Sariq g‘isht devorli yo‘laklar, boshi berk joy yo‘q: har doim qochishga ikkinchi yo‘l bor', size: [34, 28] },
  { id: 'zindon', name: 'Zindon', text: 'Tosh xonalar va ularni bog‘lagan tor yo‘laklar, mash’alalar, burchaklarda panalar', size: [40, 31] },
  { id: 'labirint', name: 'Xarobalar', text: 'Markaziy maydon, atrofida katta orollar va kirsa bo‘ladigan qadimiy uylar', size: [32, 26] },
]
export interface GenOptions { w: number; h: number; theme: Theme; seed: number; plan?: PlanId; /** plan berilmasa: dushman yo‘li kerakmi */ path?: boolean }

/** Har o‘lkaning baland, past va yirik to‘siqlari, uylari va vayronalari. */
const KIT: Record<Theme, { main: Ground; soil: Ground; tall: string[]; low: string[]; big: string[]; town: string[]; relic: string[] }> = {
  forest: { main: 0, soil: 3, tall: ['oak', 'oak', 'pine'], low: ['berry', 'rock', 'kul-tosh'], big: ['qoya'], town: ['house', 'hovli', 'mexmonxona', 'temirchi'], relic: ['ruin', 'ravoq'] },
  desert: { main: 3, soil: 5, tall: ['palm', 'rock', 'rock', 'kaktus'], low: ['rock'], big: ['rock'], town: ['hovli', 'hovli', 'otov', 'bozor'], relic: ['ruin', 'ravoq', 'vayrona'] },
  snow: { main: 4, soil: 5, tall: ['pine'], low: ['kul-tosh', 'rock', 'kul-tosh'], big: ['qoya'], town: ['house', 'mexmonxona', 'house'], relic: ['ruin', 'ravoq'] },
  stone: { main: 5, soil: 0, tall: ['pine', 'qoya'], low: ['kul-tosh', 'rock'], big: ['qoya'], town: ['house', 'temirchi'], relic: ['ruin', 'ravoq', 'vayrona'] },
}
type P2 = [number, number]

class Draft {
  m: GameMap; /** 1 ochiq, 2 ochiq va bezaksiz qoladi */ open: Uint8Array; r: Rng; kit: (typeof KIT)[Theme]; private ids: Set<string>; must: number[] = []; /** Uch yo‘l qo‘rg‘onining cheti */ brim: number[] = []; rim: string | null = null; trees = .5
  constructor(public w: number, public h: number, theme: Theme, public seed: number, assets: AssetDef[], public W0: number, public H0: number) {
    this.kit = KIT[theme]; this.m = emptyMap(w, h, this.kit.main); this.open = new Uint8Array(w * h); this.r = rng(seed); this.ids = new Set(assets.map(a => a.id))
  }
  get k() { return Math.min(this.w / this.W0, this.h / this.H0) }
  X(x: number) { return Math.max(1, Math.min(this.w - 2, Math.round(x / (this.W0 - 1) * (this.w - 1)))) } Z(z: number) { return Math.max(1, Math.min(this.h - 2, Math.round(z / (this.H0 - 1) * (this.h - 1)))) }
  at(x: number, z: number) { return this.Z(z) * this.w + this.X(x) }
  each(x0: number, z0: number, x1: number, z1: number, fn: (i: number, x: number, z: number) => void) { for (let z = Math.max(1, Math.floor(z0)); z <= Math.min(this.h - 2, Math.ceil(z1)); z++) for (let x = Math.max(1, Math.floor(x0)); x <= Math.min(this.w - 2, Math.ceil(x1)); x++) fn(z * this.w + x, x, z) }
  /** Ochiq maydon. Cheti tabiiy egri. */
  room(cx: number, cz: number, rx: number, rz: number, o: { level?: number; ground?: Ground; box?: boolean; rough?: number; fn?: (i: number, q: number) => void } = {}) {
    const x = this.X(cx), z = this.Z(cz), a = Math.max(1.3, rx * this.k), b = Math.max(1.3, rz * this.k)
    this.each(x - a - 1, z - b - 1, x + a + 1, z + b + 1, (i, X, Z) => { const u = (X - x) / a, v = (Z - z) / b, q = (o.box ? Math.max(Math.abs(u), Math.abs(v)) : Math.hypot(u, v)) + (vnoise(X * .55, Z * .55, this.seed & 255) - .5) * (o.rough ?? (o.box ? 0 : .5)); if (q > 1) return; o.fn ? o.fn(i, q) : (this.open[i] ||= 1, this.m.level[i] = o.level ?? 0, this.m.ground[i] = o.ground ?? (this.m.ground[i] === WATER ? this.kit.main : this.m.ground[i])) })
    if (!o.fn) this.must.push(z * this.w + x)
  }
  /** Hamma joy ochiladi, faqat cheti notekis yopiq qoladi: qirg‘oq chizig‘i tabiiy chiqadi. */
  land(edge = 1.2, wave = 2) { this.each(1, 1, this.w - 2, this.h - 2, (i, x, z) => { const e = Math.min(x, z, this.w - 1 - x, this.h - 1 - z); if (e >= edge + vnoise(x * .28, z * .28, (this.seed + 21) & 255) * wave * Math.min(1, this.k)) this.open[i] ||= 1 }) }
  /** Katta yaxlit to‘siq: o‘rmonda daraxtzor, cho‘l va tog‘da tik qoya. */
  mass(cx: number, cz: number, rx: number, rz: number) { this.room(cx, cz, rx, rz, { rough: .35, fn: i => { if (this.open[i] !== 2) this.open[i] = 0 } }) }
  /** Ko‘zga tashlanadigan alohida buyum: yo‘l tozalanganda olib tashlanmaydi. */
  mark(i: number, id: string) { if (this.m.ground[i] !== PATH && this.m.ground[i] !== WATER && this.open[i]) this.put(i, id, true) }
  lake(cx: number, cz: number, rx: number, rz: number) { this.room(cx, cz, rx, rz, { fn: (i, q) => { if (this.open[i] === 2) return; if (q < .84) { this.m.ground[i] = WATER; this.open[i] = 0; this.m.level[i] = 0; this.m.items[i] = null } else if (this.kit.main === 0) this.m.ground[i] = 3 } }) }
  grass(cx: number, cz: number, rx: number, rz: number) { this.room(cx, cz, rx, rz, { fn: i => { if (this.open[i] === 1 && this.m.ground[i] !== WATER && this.m.ground[i] !== PATH) this.m.ground[i] = GRASS } }) }
  /** Yo‘lak: wide kenglikda ochiladi, o‘rtasida road kenglikda yo‘l yotadi. Biroz egilib boradi. */
  way(pts: P2[], wide = 3, road = 1, bend = 1.6) {
    for (let k = 1; k < pts.length; k++) {
      const [a, b] = [pts[k - 1], pts[k]], x0 = this.X(a[0]), z0 = this.Z(a[1]), x1 = this.X(b[0]), z1 = this.Z(b[1]), L = Math.hypot(x1 - x0, z1 - z0) || 1, n = Math.ceil(L * 2), s = (hash(this.seed + k * 7 + a[0]) - .5) * 2 * bend * Math.min(1, L / 8)
      for (let t = 0; t <= n; t++) { const q = t / n, f = Math.sin(q * Math.PI) * s, x = x0 + (x1 - x0) * q - (z1 - z0) / L * f, z = z0 + (z1 - z0) * q + (x1 - x0) / L * f, W = Math.max(1, wide / 2 * Math.min(1, this.k + .15))
        this.each(x - W - 1, z - W - 1, x + W + 1, z + W + 1, (i, X, Z) => { const d = Math.hypot(X - x, Z - z); if (d <= road / 2 + .05) { this.m.ground[i] = PATH; this.open[i] = 2; this.m.items[i] = null } else if (d <= W && this.m.ground[i] !== WATER) this.open[i] ||= 1 }) }
    }
  }
  /** Minora o‘yinidagi yo‘l: bir katak enli, to‘g‘ri burchakli. */
  road(pts: P2[]) {
    const c = pts.map(p => [this.X(p[0]), this.Z(p[1])]), out: number[] = []
    if (pts[0][0] === 0) c[0][0] = 0; if (pts[0][1] === 0) c[0][1] = 0
    let [x, z] = c[0]; const put = () => { const i = z * this.w + x; if (out.at(-1) !== i) out.push(i) }; put()
    for (const [tx, tz] of c.slice(1)) { while (x !== tx) { x += Math.sign(tx - x); put() } while (z !== tz) { z += Math.sign(tz - z); put() } }
    for (const i of out) { this.m.ground[i] = PATH; this.open[i] = 2; this.m.level[i] = 0; this.m.items[i] = null }
    return out
  }
  has(id: string) { return this.ids.has(id) }
  put(i: number, id: string, force = false) { if (i < 0 || !this.ids.has(id) || (!force && this.open[i] !== 1) || this.m.ground[i] === WATER || this.m.ground[i] === PATH || this.m.items[i]) return false; this.m.items[i] = id; return true }
  /** Markaz atrofida halqa bo‘ylab buyumlar. */
  ring(cx: number, cz: number, R: number, ids: string[], from = 0, arc = Math.PI * 2) { const x = this.X(cx), z = this.Z(cz), k = Math.max(1.6, R * this.k); ids.forEach((id, i) => { const a = from + arc * i / ids.length, X = Math.round(x + Math.cos(a) * k), Z = Math.round(z + Math.sin(a) * k); if (X > 0 && Z > 0 && X < this.w - 1 && Z < this.h - 1) this.put(Z * this.w + X, id) }) }
  /** Ochiq joyga siyrak bezak: ikkitasi yonma-yon tushmaydi, shuning uchun yo‘l to‘silmaydi. */
  sprinkle(cx: number, cz: number, rx: number, rz: number, ids: string[], dens: number, gap = 1) {
    const c: number[] = []; this.room(cx, cz, rx, rz, { fn: i => { c.push(i) } })
    for (const i of c.sort((a, b) => hash(a + this.seed) - hash(b + this.seed)).slice(0, Math.round(c.length * dens))) { const x = i % this.w, z = (i / this.w) | 0; let ok = true; for (let b = -gap; b <= gap; b++) for (let a = -gap; a <= gap; a++) if (this.m.items[(z + b) * this.w + x + a]) ok = false; if (ok) this.put(i, pick(this.r, ids)) }
  }
  reserve(i: number, R: number) { const x = i % this.w, z = (i / this.w) | 0; this.each(x - R, z - R, x + R, z + R, (c, X, Z) => { if (Math.hypot(X - x, Z - z) <= R) { this.open[c] = 2; this.m.items[c] = null; if (this.m.ground[c] === WATER) this.m.ground[c] = this.kit.main } }) }

  finish(): GameMap {
    const { m, w, h, open, kit, r } = this, N = w * h, near8 = (i: number) => { const x = i % w, z = (i / w) | 0, o: number[] = []; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && x + a >= 0 && z + b >= 0 && x + a < w && z + b < h) o.push((z + b) * w + x + a); return o }
    for (const c of [m.base, m.spawn, ...gatesOf(m)]) if (c >= 0) { open[c] = 2; m.items[c] = null; if (m.ground[c] === WATER) m.ground[c] = kit.main }
    // Ochiq yerda qo‘shni kataklar farqi bir pog‘onadan oshmaydi: tepalikka hamma joydan emas, qiyalikdan chiqiladi
    for (let t = 0, ch = true; ch && t < 12; t++) { ch = false; for (let i = 0; i < N; i++) if (open[i]) { if (m.ground[i] === PATH && m.start >= 0 && this.flat) m.level[i] = 0; for (const n of neighbours(m, i)) if (open[n] && m.level[i] > m.level[n] + 1) { m.level[i] = m.level[n] + 1; ch = true } } }
    this.join(); if (this.done) return m
    // Yetib bo‘lmaydigan ochiq cho‘ntaklar berkitiladi
    if (m.spawn >= 0 || m.base >= 0) { const f = field(m, [m.spawn, m.base].filter(c => c >= 0), false, this.shut); for (let i = 0; i < N; i++) if (open[i] && f[i] < 0 && !m.items[i]) open[i] = 0 }
    // Yo‘l yoqasida qolib ketgan mayda to‘siqlar olinadi
    for (let i = 0; i < N; i++) if (open[i] === 1 && m.items[i] && m.ground[i] !== PATH && neighbours(m, i).some(n => m.ground[n] === PATH) && [...kit.tall, ...kit.low, 'box', 'bochka', 'fence', 'berry'].includes(m.items[i]!)) m.items[i] = null
    // Yopiq joygacha masofa, balandlik va to‘siqlar
    const d = new Uint8Array(N).fill(99), q: number[] = []; for (let i = 0; i < N; i++) if (open[i]) { d[i] = 0; q.push(i) }
    for (let k = 0; k < q.length; k++) for (const n of near8(q[k])) if (d[n] === 99) { d[n] = d[q[k]] + 1; q.push(n) }
    for (const i of q) if (d[i] && m.ground[i] !== WATER) {
      const x = i % w, z = (i / w) | 0, front = [i - 1, i - w, i - w - 1].some(c => c >= 0 && open[c]) && x > 0 && z > 0, wood = vnoise(x * .23, z * .23, (this.seed + 3) & 255), lv = Math.max(0, ...near8(i).filter(c => d[c] < d[i]).map(c => m.level[c])), up = vnoise(x * .3 + 7, z * .3, (this.seed + 9) & 255)
      // Kameraga yaqin tomondagi to‘siq past bo‘ladi, aks holda yo‘lni berkitib qo‘yadi
      if (this.mesa && !m.items[i] && Math.max(...near8(i).filter(c => d[c] < d[i]).map(c => m.level[c])) < (d[i] === 1 ? 2 : 4)) { m.level[i] = d[i] === 1 ? lv + 2 : lv; if (d[i] > 1 && r() < .16) this.put(i, pick(r, kit.tall), true); continue }
      m.level[i] = Math.min(3, lv + (front ? 0 : up > .52 && d[i] > 1 ? 1 : 0)); if (m.items[i]) continue
      if (d[i] > 1 && r() > (this.dense ? d[i] > 3 ? .6 : .88 : d[i] > 2 ? .3 : .55)) continue
      const id = (this.dense ? z > 0 && open[i - w] : front) ? pick(r, kit.low) : wood < 1 - this.trees ? pick(r, r() < .3 ? kit.big : kit.low) : pick(r, kit.tall); this.put(i, id, true) || this.put(i, kit.low.find(a => this.ids.has(a)) ?? [...this.ids][0], true)
    }
    return m
  }
  flat = false; /** To‘siq orasida bo‘shliq qolmaydi: daraxtlar yaxlit devor bo‘ladi */ dense = false; /** Yopiq joy tik qoya bo‘lib ko‘tariladi */ get mesa() { return this.kit === KIT.desert || this.kit === KIT.stone }; /** Karta to‘liq chizilgan, chetiga daraxt va tosh qo‘yilmaydi */ done = false
  /** Hali to‘ldirilmagan yopiq kataklar ham to‘siq hisoblanadi */ private get shut() { return Uint8Array.from(this.open, o => o ? 0 : 1) }
  /** Muhim joylar bir-biriga yetib boradigan bo‘lsin: to‘sib qolgan narsa olinadi. */
  private join() {
    const { m, w, h, open } = this, N = w * h, from = m.spawn >= 0 ? m.spawn : m.base; if (from < 0) return
    for (const to of [m.base, ...gatesOf(m), ...this.must]) {
      if (to < 0) continue; const f = field(m, from, false, this.shut); if (f[to] >= 0) continue
      const cost = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), Q = [from]; cost[from] = 0
      while (Q.length) { let b = 0; for (let k = 1; k < Q.length; k++) if (cost[Q[k]] < cost[Q[b]]) b = k; const c = Q.splice(b, 1)[0]; if (c === to) break; for (const n of neighbours(m, c)) { const x = n % w, z = (n / w) | 0, k = cost[c] + (m.ground[n] === WATER ? 14 : m.items[n] ? 5 : open[n] ? 1 : 3) + Math.max(0, Math.abs(m.level[n] - m.level[c]) - 1) * 3 + (x < 1 || z < 1 || x > w - 2 || z > h - 2 ? 9 : 0); if (k < cost[n]) { cost[n] = k; prev[n] = c; Q.push(n) } } }
      for (let c = to; c >= 0; c = prev[c]) { m.items[c] = null; if (!open[c]) open[c] = 1; if (m.ground[c] === WATER) m.ground[c] = PATH; const p = prev[c]; if (p >= 0 && Math.abs(m.level[p] - m.level[c]) > 1) m.level[p] = m.level[c] + Math.sign(m.level[p] - m.level[c]) }
      for (let t = 0, ch = true; ch && t < 9; t++) { ch = false; for (let i = 0; i < N; i++) if (open[i]) for (const n of neighbours(m, i)) if (open[n] && m.level[i] > m.level[n] + 1) { m.level[i] = m.level[n] + 1; ch = true } }
    }
  }
}

/** Yo‘l atrofini minora qurish uchun ochadi: burilish cho‘ntaklari keng, to‘g‘ri joylari tor. */
function verge(d: Draft, road: number[]) {
  const turn = road.map((c, k) => k > 0 && k < road.length - 1 && road[k - 1] - c !== c - road[k + 1])
  road.forEach((c, k) => { const x = c % d.w, z = (c / d.w) | 0, R = turn[k] ? 2.5 : 1.55; d.each(x - R, z - R, x + R, z + R, (i, X, Z) => { if (Math.hypot(X - x, Z - z) <= R && d.m.ground[i] !== WATER) d.open[i] ||= 1 }) })
  d.flat = true; d.m.start = road[0]; d.m.base = road.at(-1)!; d.reserve(d.m.base, 1.5)
}
const near = (d: Draft, c: number) => { const x = c % d.w, z = (c / d.w) | 0; for (let R = 1; R < 7; R++) for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const X = x + a, Z = z + b, i = Z * d.w + X; if (X > 0 && Z > 0 && X < d.w - 1 && Z < d.h - 1 && Math.hypot(a, b) >= 1.9 && d.open[i] && d.m.ground[i] !== PATH && d.m.ground[i] !== WATER) return i } return c }

/** Hovli: g‘isht devor bilan o‘ralgan to‘rtburchak, eshiklari ikki katak keng. */
function yard(d: Draft, x0: number, z0: number, x1: number, z1: number, wall: string, doors: number, floor?: Ground) {
  const { w, m, r } = d, side: number[][] = [[], [], [], []], inn: number[] = []; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = z * w + x, k = z === z0 ? 0 : z === z1 ? 1 : x === x0 ? 2 : x === x1 ? 3 : -1; if (k < 0) { inn.push(i); if (floor !== undefined) m.ground[i] = floor } else { side[k].push(i); m.items[i] = null; d.put(i, wall, true) } }
  const o = [0, 1, 2, 3].sort(() => r() - .5).slice(0, doors); for (const k of o) { const L = side[k], c = Math.max(1, Math.min(L.length - 3, Math.round((L.length - 2) * (.3 + r() * .4)))); for (const i of [L[c], L[c + 1]]) if (i !== undefined) { m.items[i] = null; d.open[i] = 2 } }
  return inn
}
const DRAW: Record<PlanId, (d: Draft) => void> = {
  ilon(d) {
    d.land(); d.mass(24.6, 2.6, 3.4, 1.8); d.mass(4.4, 7, 1.9, 1.3); d.mass(23, 18.4, 3.6, 1.4); d.mass(10.4, 1.4, 2.4, 1)
    // Daryo yo‘lni bir marta kesib o‘tadi: ko‘prik hammaga mo‘ljal bo‘ladi
    for (const [x, z, a, b] of [[17, 0, 1.4, 2.6], [16.6, 4, 1.3, 2.6], [16.8, 8, 1.6, 2.8], [16.4, 12, 1.3, 2.8], [17.2, 16, 1.6, 2.8], [17.6, 19, 1.6, 2.4]]) d.lake(x, z, a, b)
    verge(d, d.road([[0, 4], [8, 4], [8, 10], [3, 10], [3, 16], [13, 16], [13, 5], [20, 5], [20, 14], [25, 14]]))
    d.mark(d.at(8, 13), 'quduq'); d.ring(24.4, 9, 2, ['mill', 'house', 'hovli'], -2.2, 2.6); d.mark(d.at(23, 16.4), 'lamp')
  },
  ikki(d) {
    d.land(); d.mass(18, 8.8, 2, 1.5); d.mass(9.6, 17.2, 3, 2); d.mass(3, 2, 2.6, 1); d.mass(28, 3, 1.6, 2)
    d.lake(3.4, 11, 2, 3.4); d.lake(26, 17.8, 2, 1.8); d.room(10.6, 8.6, 1.8, 1.8, { level: 1 }); d.room(18, 14.8, 1.8, 1.4, { level: 1 })
    const a = d.road([[0, 5], [7, 5], [7, 12], [14, 12], [14, 18], [22, 18], [22, 12], [27, 12]]), b = d.road([[22, 0], [22, 5], [14, 5], [14, 12]]); verge(d, b); verge(d, a); d.m.gates = [b[0]]
    d.mark(d.at(10.6, 8.6), 'ravoq'); d.mark(d.at(18, 14.8), 'ravoq'); d.ring(26, 7.4, 1.8, ['mexmonxona', 'quduq', 'house'], -2.6, 3)
  },
  spiral(d) {
    d.land(); d.mass(20, 13, 1, 4.2); d.mass(12.6, 19, 4.4, .9); d.mass(6.9, 14.4, .8, 2.4); d.lake(13, 6, 4, 1.1)
    verge(d, d.road([[0, 3], [23, 3], [23, 22], [4, 22], [4, 9], [17, 9], [17, 16], [10, 16], [10, 13]]))
    d.mark(d.at(13.6, 11.6), 'temirchi'); d.mark(d.at(14, 13.6), 'lamp'); d.mark(d.at(7, 6), 'ravoq'); d.mark(d.at(20, 6), 'quduq')
  },
  maydon(d) {
    const { m, kit } = d, C: P2 = [15.5, 12.5]; d.land(1.6, 2.2); for (const [x, z] of [[8, 7.4], [23, 7.4], [8, 17.6], [23, 17.6]]) d.mass(x, z, 3.2, 2.2)
    // Markazdan to‘rt darvozaga to‘rtta keng yo‘l, burchaklarda to‘rt xil joy: suv bo‘yi, xarobalar, qarorgoh, tepalik
    for (const p of [[15.5, 2], [29.4, 12.5], [15.5, 23], [1.6, 12.5]] as P2[]) d.way([C, p], 5, 2, 0); d.room(26.6, 20.6, 2.6, 2, { level: 1 }); d.lake(27.6, 4, 2.2, 1.6); d.ring(27, 5, 2.8, [kit.tall[0], kit.tall[0], kit.tall[0]], 1.4, 1.8)
    d.ring(4.4, 4.4, 1.6, ['ruin', 'ravoq', 'vayrona'], .2, 3); d.ring(4.2, 20.8, 1.6, ['otov', 'fire', 'otov'], 3.4, 3)
    // Maydonda faqat to‘rtta ustun: panalanish mumkin, lekin yo‘lni to‘smaydi
    for (const [x, z] of [[11.6, 9.4], [19.4, 9.4], [11.6, 15.6], [19.4, 15.6]]) d.mark(d.at(x, z), 'ruin')
    m.spawn = d.at(...C); m.start = d.at(2.4, 12.5); m.gates = [d.at(28.6, 12.5), d.at(15.5, 2.4), d.at(15.5, 22.6)]; m.base = d.at(26.6, 20.6); d.room(...C, 2.4, 2.4, { rough: 0, ground: PATH }); d.reserve(m.spawn, 2)
  },
  qishloq(d) {
    const { m, kit } = d; d.trees = .8; d.land(1.4, 2.4); for (const [x, z, a, b] of [[9.6, 8.4, 2.6, 2], [24.6, 7.6, 2.6, 1.8], [9.4, 18, 2.4, 2], [24.4, 18.6, 2.2, 1.8]]) d.mass(x, z, a, b)
    d.way([[17, 13], [17, 3]], 4, 1, 0); d.way([[17, 13], [17, 23]], 4, 1, 0); d.way([[17, 13], [31, 13]], 4, 1, 0); d.way([[17, 13], [3, 13]], 4, 1, 0); d.room(17, 13, 2.6, 2.4, { ground: PATH, rough: 0 })
    // Maydon atrofidagi to‘rtta mahalla: uylar juft-juft, orasi keng
    for (const [x, z, id, id2] of [[12.6, 9.6, 0, 1], [21.4, 9.6, 1, 2], [12.6, 16.4, 1, 0], [21.4, 16.4, 0, 1]] as const) { d.mark(d.at(x, z), kit.town[id]); d.mark(d.at(x + (x < 17 ? -1 : 1), z), kit.town[id2] ?? kit.town[0]) }
    d.lake(29, 21.4, 2.4, 1.6); for (const [x, z, a, b] of [[4.6, 4.8, 2.8, 2.2], [4.8, 21, 3, 2.2], [17, 7, 1.6, 1], [28, 17, 1.8, 1.2], [13.4, 21.4, 1.6, 1.4], [20.6, 4, 1.6, 1.4]]) d.grass(x, z, a, b)
    for (const [x, z] of [[28, 10], [30, 10], [28, 8], [30, 8]]) { d.mark(d.at(x, z), 'box'); d.mark(d.at(x, z) + 1, 'bochka') } d.mark(d.at(30, 4.4), 'mill'); d.mark(d.at(17, 13), 'quduq')
    m.spawn = d.at(17, 15); m.start = d.at(17, 4); m.base = d.at(28.6, 14.6); d.reserve(m.start, 1)
  },
  shahar(d) {
    const { m, w, kit, r } = d, wall = d.has('gisht') ? 'gisht' : 'devor'; d.each(1, 1, w - 2, d.h - 2, i => { d.open[i] = 1 })
    // To‘qqizta mavze: ko‘chalar uch katak keng, har hovliga ikki eshik, o‘rtada bozor maydoni
    const xs = [[2, 9], [13, 19], [23, 29.6]], zs = [[2, 6], [10, 14.4], [18, 22.4]]
    xs.forEach(([a0, a1], a) => zs.forEach(([b0, b1], b) => {
      const x0 = d.X(a0), x1 = d.X(a1), z0 = d.Z(b0), z1 = d.Z(b1), cx = (x0 + x1) >> 1, cz = (z0 + z1) >> 1; if (x1 - x0 < 3 || z1 - z0 < 3) return
      if (a === 1 && b === 1) { d.each(x0, z0, x1, z1, i => { m.ground[i] = 5 }); d.mark(cz * w + cx, 'quduq'); for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) d.mark(z * w + x, 'bozor'); return }
      const kind = (a * 3 + b + d.seed) % 4, inn = yard(d, x0, z0, x1, z1, wall, 2, kind === 0 ? GRASS : undefined), free = (i: number) => neighbours(m, i).every(q => d.open[q] !== 2)
      // Hovli burchaklaridagi uy, ichida bog‘, ombor yoki bo‘sh supa
      for (const [x, z, id] of [[x0, z0, kit.town[0]], [x1, z1, kit.town[1]]] as const) { m.items[z * w + x] = null; d.put(z * w + x, id, true) }
      const c = [(z0 + 1) * w + x0 + 1, (z1 - 1) * w + x1 - 1, (z0 + 1) * w + x1 - 1, (z1 - 1) * w + x0 + 1]; c.forEach((i, k) => { if (inn.length > 5 && free(i) && (kind < 2 || k < 2)) d.mark(i, kind === 0 ? kit.tall[0] : kind === 1 ? pick(r, ['box', 'bochka']) : k ? 'lamp' : 'bochka') }); if (kind === 3) m.ground[cz * w + cx] = GRASS
    }))
    m.start = d.at(1, 1); m.base = d.at(30, 23.4); m.spawn = d.at(16, 15.8); d.reserve(m.start, 1); d.reserve(m.spawn, 1)
  },
  omon(d) {
    const { m, kit } = d; d.trees = .75; d.land(1.6, 2.6); for (const [x, z, a, b] of [[14, 9.4, 2.6, 1.8], [26.4, 9.6, 2.8, 1.8], [14.6, 21, 2.8, 1.6], [26, 20.4, 2.6, 1.6]]) d.mass(x, z, a, b)
    d.way([[20, 15], [7, 15], [7, 5], [20, 4.6], [33, 5], [34, 15], [20, 15]], 4, 1, 1); d.way([[7, 15], [8, 24.6], [20, 25.6], [33, 24.6], [34, 15]], 4, 1, 1); d.way([[20, 4.6], [20, 25.6]], 4, 1, 0)
    // Har resursning o‘z joyi bor: o‘rmon, kon, bog‘, vayrona shahar. Yo‘l va qarorgoh ochiq
    d.lake(37, 17.6, 2, 2.6); d.sprinkle(4.6, 9.6, 3.6, 5.4, ['oak', 'oak', 'pine'].map(x => kit.tall.includes(x) ? x : kit.tall[0]), .5); d.sprinkle(12, 4, 3, 2.6, ['oak', 'pine'].map(x => kit.tall.includes(x) ? x : kit.tall[0]), .4); d.sprinkle(33.6, 9.6, 4.4, 2.6, ['rock', 'kul-tosh', 'rock', 'crystal'], .5); d.sprinkle(28, 3.6, 2.4, 2, ['rock', 'kul-tosh'], .4); d.sprinkle(5, 21.6, 2.8, 4, ['berry'], .5); d.sprinkle(14, 26.4, 3, 1.6, ['berry', 'oak'], .4)
    d.room(30, 25, 6, 2.4, { fn: i => { if (d.open[i] && m.ground[i] === kit.main) m.ground[i] = kit.soil } }); for (const [x, z, id] of [[27, 27, 'vayrona'], [30, 27, 'avtobus'], [33, 27.4, 'vayrona'], [30, 22.6, 'mashina'], [36, 25, 'tashlandiq']] as const) d.mark(d.at(x, z), id)
    for (const [x, z, id] of [[17.4, 12.6, 'tashlandiq'], [22.8, 12.6, 'box'], [17.4, 17.6, 'quduq'], [22.8, 17.6, 'ravoq']] as const) d.mark(d.at(x, z), id)
    m.spawn = d.at(20, 15); m.start = d.at(3, 15); m.gates = [d.at(37, 24.6), d.at(36.6, 5)]; m.base = d.at(20, 7); d.reserve(m.spawn, 1.6)
  },
  jang(d) {
    const { m, w, h } = d; d.trees = .7; d.land(1.4, 1.6); d.mass(10.6, 7.8, 2.4, 1.3); d.mass(10.6, 15.2, 2.4, 1.3); d.mass(16.6, 7.8, 1.2, 1); d.mass(16.6, 15.2, 1.2, 1)
    d.way([[4.6, 11.5], [18, 11.5]], 5, 1, 0); d.way([[4.6, 11.5], [6, 4], [18, 4]], 4, 1, 0); d.way([[4.6, 11.5], [6, 19], [18, 19]], 4, 1, 0); d.room(4.2, 11.5, 2.6, 2.6, { ground: PATH, rough: 0 })
    d.grass(13.6, 21.4, 3.4, 1.2); d.grass(13.6, 1.8, 3, 1); d.mark(d.at(1.8, 9), 'otov'); d.mark(d.at(1.8, 14), 'otov'); d.mark(d.at(13.6, 9.4), 'ruin'); d.mark(d.at(13.6, 13.6), 'ruin')
    m.spawn = d.at(4.2, 11.5); d.reserve(m.spawn, 1.6)
    // Ikkinchi yarmi birinchisining aylantirilgani: ikki tomon uchun imkoniyat teng
    const N = w * h, turn = <T>(a: { [i: number]: T }) => { for (let i = 0; i < N; i++) { const x = i % w, z = (i / w) | 0; if (x * 2 >= w || (x * 2 === w - 1 && z * 2 > h - 1)) a[i] = a[N - 1 - i] } }
    turn(m.ground); turn(m.level); turn(m.items); turn(d.open); m.start = N - 1 - m.spawn; m.base = m.start
  },
  uchyol(d) {
    const { m, w, h, kit } = d, N = w * h; d.trees = .94; d.dense = true; m.flat = true
    // Yon yo‘llar burchakda 90° buriladi, o‘rtadagisi qo‘rg‘ondan qo‘rg‘onga to‘g‘ri. Yo‘ldan boshqa joy yaxlit o‘rmon
    d.way([[7, 56], [7, 7], [56, 7]], 6.4, 4.6, 0); d.way([[7, 56], [56, 56], [56, 7]], 6.4, 4.6, 0); d.way([[7, 56], [56, 7]], 6.6, 4.6, 0)
    // Ko‘k tomonning so‘qmoqlari va uyalari, DotA kichik xaritasidagi joylarida: bittasi chapda yolg‘iz, beshtasi o‘ng pastda to‘da
    const camps: [number, number, number][] = [[18.4, 31.4, 3], [30, 44.4, 1], [26.6, 49.6, 0], [38, 46.4, 2], [45.6, 47.8, 1], [43.6, 51.4, 2]]
    // Har birinchi minora yonida o‘rmonga keng kirish bor: chap yo‘lda o‘ngga, o‘rtada ikki yonga, pastda yuqoriga
    for (const p of [[[7, 27.4], [12.4, 29.4]], [[25.4, 37.8], [21.6, 35]], [[25.4, 37.8], [28.6, 41.4]], [[50.4, 56], [47.4, 53]]] as P2[][]) d.way(p, 3.6, 0, 0)
    for (const p of [[[12.4, 29.4], [18.4, 31.4], [21.6, 35]], [[18.4, 31.4], [17.6, 25.4], [14, 19]], [[18.4, 31.4], [23, 29.4], [25.6, 26.4]], [[12.4, 29.4], [12, 36], [7, 39.4]], [[28.6, 41.4], [30, 44.4]], [[30, 44.4], [26.6, 49.6], [25.6, 56]], [[26.6, 49.6], [21.6, 46]], [[30, 44.4], [33.6, 41.4], [38, 46.4]], [[33.6, 41.4], [35, 35]], [[38, 46.4], [45.6, 47.8], [47.6, 44.6]], [[38, 46.4], [36.4, 51.4], [35.4, 56]], [[36.4, 51.4], [43.6, 51.4], [47.4, 53]], [[45.6, 47.8], [43.6, 51.4]], [[45.6, 47.8], [50.4, 49.6], [56, 51.4]]] as P2[][]) d.way(p, 2.3, 0, 1.2)
    // Daryo egri oqadi: sayoz joyidan kechib o‘tiladi, chuqurida ko‘l
    m.bend = true; const wet: number[] = [], rz = (x: number) => riverZ(x / 63) * 63, low = (x: number, z: number, R: number) => d.room(x, z, R, R, { rough: .25, fn: i => { d.open[i] ||= 1; wet.push(i); if (m.ground[i] !== PATH) m.ground[i] = 3 } }); /* Yon yo‘llarga yetmay tugaydi: ikki uchi o‘rmon ichidagi ko‘l */ for (let t = 15; t <= 48; t += .8) low(t, rz(t), 2.5); low(47, 42, 3.4)
    d.lake(14.6, rz(14.6), 2.6, 2.2); for (const x of [25, 38]) d.lake(x, rz(x), 2, 1.6)
    for (const [x, z] of camps) { const c = d.at(x, z); d.room(x, z, 2.1, 2.1, { rough: .3 }); d.reserve(c, 1.6); d.each(c % w - 1, ((c / w) | 0) - 1, c % w + 1, ((c / w) | 0) + 1, i => { if (m.ground[i] === kit.main) m.ground[i] = kit.soil }) }
    d.grass(12.2, 33.6, 1.3, 1.6); d.grass(21.6, 29.8, 1.4, 1.2); d.grass(28, 47, 1.4, 1.2); d.grass(41.4, 46.4, 1.3, 1.3); d.grass(39.6, 51.4, 1.5, 1.1)
    // Qo‘rg‘on: baland maydon, devor bilan o‘ralgan, uchta darvozasi bor
    const [bx, bz] = [d.X(18), d.Z(45)], cut = bx - bz - Math.round(5 * d.k), inn = (x: number, z: number) => x < bx && z > bz && x - z < cut, gate = (x: number, z: number) => Math.abs(x - d.X(7)) <= 2.4 && z < bz + 3 || Math.abs(z - d.Z(56)) <= 2.4 && x > bx - 3 || Math.abs(x + z - d.X(7) - d.Z(56)) <= 3.4 && x - z >= cut - 3 && x > d.X(10)
    for (let i = 0; i < N; i++) m.level[i] = 1; for (const i of wet) m.level[i] = 0
    // Qo‘rg‘on ichida yo‘l yo‘q: yaxlit maysazor, chetini qalin daraxt o‘raydi (qizil tomonda shu kataklar qora devorga aylanadi, pastda)
    d.each(1, bz, bx, h - 2, (i, x, z) => {
      if (!inn(x, z)) { if (x - z < cut + 2 && !d.open[i]) m.level[i] = 1; return }
      m.level[i] = 2; d.open[i] = 2; m.ground[i] = kit.main; const rim = !inn(x + 1, z) || !inn(x, z - 1) || !inn(x + 1, z - 1); if (rim && !gate(x, z)) m.items[i] = d.rim = kit.tall[0]; if (rim) d.brim.push(i)
    })
    const put = (x: number, z: number, id: string) => { const i = d.at(x, z); if (d.open[i] !== 2) return; d.m.items[i] = null; d.mark(i, id) }, pave = (x: number, z: number, R: number) => d.room(x, z, R, R, { rough: .12, fn: i => { if (d.open[i] === 2 && !m.items[i]) m.ground[i] = 5 } }), pond = (x: number, z: number, a: number, b: number) => d.room(x, z, a, b, { rough: .3, fn: (i, q) => { if (d.open[i] !== 2 || m.items[i]) return; if (q < .72) { m.ground[i] = WATER; d.open[i] = 0 } else m.ground[i] = 3 } })
    // Yurak atrofi va buloq yoni tosh bilan yotqizilgan, ikki ko‘l, yo‘laklar orasidagi cho‘ntaklarda bog‘ va uylar
    pave(8.2, 54.6, 2.5); pave(4.6, 58, 1.7); pond(2.9, 50.4, 1.3, 2); pond(13.4, 60.4, 2.2, 1.15)
    for (const [x, z, id] of [
      [10.4, 52.2, 'tosh-chiroq'], [5.8, 53, 'tosh-chiroq'], [10, 57, 'tosh-chiroq'], [3, 56, 'tosh-chiroq'], [6.6, 60, 'tosh-chiroq'], [9.8, 46.6, 'tosh-chiroq'], [4, 46.6, 'tosh-chiroq'], [16.6, 53.2, 'tosh-chiroq'], [16.6, 59, 'tosh-chiroq'], [12, 47.6, 'tosh-chiroq'], [15.4, 51, 'tosh-chiroq'],
      [11.4, 46.4, 'elf-uy'], [2, 54.4, 'elf-uy'], [2, 47, 'elf-uy'], [8.8, 61.2, 'elf-uy'], [17, 61.2, 'elf-uy'], [17, 51.8, 'elf-uy'], [2.4, 61.4, 'ravoq'], [10.9, 49, 'ravoq'], [14.4, 53.2, 'ravoq'],
      [12.4, 49.2, 'oak'], [10.8, 47.8, 'berry'], [13, 46.6, 'oak'], [12, 50.6, 'berry'], [15.8, 52.6, 'oak'], [13.4, 51.8, 'berry'], [3.6, 48, 'oak'], [2, 48.4, 'berry'], [4.4, 49.4, 'berry'], [2, 52.6, 'oak'], [3.8, 52.6, 'berry'], [2, 45.8, 'oak'], [3.4, 53.8, 'oak'], [6.8, 61.4, 'oak'], [10.8, 61.4, 'oak'], [10.6, 59.8, 'berry'], [15.8, 61.4, 'oak'], [15.8, 59.6, 'berry'], [4.8, 61.4, 'berry'], [1.8, 59.4, 'oak'], [11.8, 58.8, 'crystal'], [3.8, 51.4, 'crystal'], [12.4, 53.4, 'crystal']] as const) put(x, z, id)
    // Ko‘llar, uylar va burchaklar yonidagi daraxtzorlar
    for (const [x, z, n] of [[1.5, 49.6, 3], [4.7, 50.6, 4], [1.5, 56.4, 3], [1.7, 61, 5], [7.6, 61.2, 3], [11.5, 61, 5], [16.3, 59.8, 4], [17, 54.2, 3], [13.8, 50.2, 5], [11.6, 47.2, 3], [3.2, 45.8, 3], [9.8, 50.2, 3]] as const) for (const [k, [a, b]] of ([[0, 0], [.64, .1], [.1, .64], [-.6, .3], [.7, .74]] as const).entries()) if (k < n) put(x + a, z + b, k === 2 ? 'berry' : 'oak')
    if (d.k > 1.2) {
      // O‘rmondagi belgilar: har so‘qmoqning esda qoladigan joyi bor
      for (const [x, z, id] of [[15, 31.6, 'kul-tosh'], [19.6, 26.4, 'ravoq'], [12, 35, 'ruin'], [22.8, 32.6, 'ruin'], [22.6, 43, 'ravoq'], [28.4, 48.2, 'ruin'], [36.6, 43, 'ravoq'], [41, 50, 'kul-tosh'], [46.4, 51, 'ruin'], [26.6, 53, 'lamp'], [35, 53.4, 'lamp']] as const) { const i = d.at(x, z); if (d.open[i] && m.ground[i] !== PATH) { m.items[i] = null; d.mark(i, id) } }
    }
    // Yo‘l chetidagi chiroqlar va qadimiy toshlar: uzoqdan ham yo‘l qayerga ketishi ko‘rinadi
    for (const [x, z, id] of [[10, 40.6, 'lamp'], [4, 33, 'lamp'], [10, 25, 'lamp'], [4, 17, 'lamp'], [10.2, 10.4, 'ravoq'], [24, 53, 'lamp'], [31, 59, 'lamp'], [39, 53, 'lamp'], [47, 59, 'lamp'], [53, 53, 'ravoq'], [20.4, 46.6, 'lamp'], [22.4, 37, 'lamp'], [29.4, 38, 'lamp'], [16.4, 28.6, 'ruin'], [33, 47.6, 'ruin'], [22, 47.4, 'ruin']] as const) { const i = d.at(x, z); if (d.open[i] && m.ground[i] !== PATH) { m.items[i] = null; d.mark(i, id) } }
    m.spawn = d.at(4.6, 58); d.reserve(m.spawn, 1.6)
    // Ikkinchi yarmi birinchisining aylantirilgani: ikki tomon uchun imkoniyat teng. Boshliq daryoning o‘ng pastida, ikkalasiga bir xil uzoq
    const turn = <T>(a: { [i: number]: T }) => { for (let i = 0; i < N; i++) { const x = i % w, z = (i / w) | 0, q = redSide(m, x + .5, z + .5); if (q > .001 || (Math.abs(q) <= .001 && x * 2 >= w)) a[i] = a[N - 1 - i] } }
    turn(m.ground); turn(m.level); turn(m.items); turn(d.open); d.brim = d.brim.map(i => N - 1 - i); const C = camps.map(p => d.at(p[0], p[1])); m.start = N - 1 - m.spawn; m.base = m.start; m.camps = [...C, ...C.map(c => N - 1 - c)]; m.sizes = [...camps, ...camps].map(p => p[2]); m.pit = d.at(47.4, 41.4); m.runes = [d.at(20, rz(20)), d.at(43, rz(43))]
    for (const c of [m.pit, ...m.runes]) d.reserve(c, 1.6); d.each(d.X(47.4) - 2, d.Z(41.4) - 2, d.X(47.4) + 2, d.Z(41.4) + 2, i => { if (m.ground[i] !== PATH) m.ground[i] = 5 }); for (const [x, z] of [[45, 39], [50, 39.6]]) d.mark(d.at(x, z), 'ruin')
    m.lanes = [[d.at(7, 31.5), d.at(7.6, 7.6), d.at(31.5, 7)], [[9, 54], [12.5, 50.5], [16, 47], [22.7, 40.3], [31.5, 31.5], [40.3, 22.7], [47, 16], [50.5, 12.5], [54, 9]].map(p => d.at(p[0], p[1])), [d.at(31.5, 56), d.at(55.4, 55.4), d.at(56, 31.5)]]; d.must.push(...m.lanes.flat(), ...m.camps, m.pit, ...m.runes)
  },
  maze(d) {
    const { m, r } = d, g = new Cells(d), { nx, nz, N } = g, rooms: number[][] = [], small = nx < 7 || nz < 6
    // Ikki uyi qarama-qarshi tomonda, o‘rtada maydoncha, yana ikkita kichik hovli
    if (!small) { const zz = Math.floor(r() * (nz - 1)); rooms.push(g.room(0, zz, 2, 2), g.room(nx - 2, nz - 2 - zz, 2, 2), g.room((nx >> 1) - 1, (nz >> 1) - 1, 3, 2)); for (const [x, z] of [[2 + Math.floor(r() * (nx - 5)), 0], [2 + Math.floor(r() * (nx - 5)), nz - 2]]) if (![0, 1].some(b => [0, 1].some(a => g.on.has((z + b) * nx + x + a)))) rooms.push(g.room(x, z, 2, 2)) }
    const seen = new Set([0]), stack = [0]; while (stack.length) { const c = stack.at(-1)!, o = g.side(c).filter(q => !seen.has(q)); if (!o.length) { stack.pop(); continue } const q = pick(r, o); seen.add(q); g.link(c, q); stack.push(q) }
    for (let c = 0; c < N; c++) for (const q of g.side(c)) if (q > c && !g.has(c, q) && r() < .12) g.link(c, q); g.braid(); g.carve(rooms, 5, 'gisht')
    // O‘t bosgan bo‘laklar yashirinish uchun, burchaklarda quti va bochkalar ko‘rish chizig‘ini to‘sadi
    const inn = new Set(rooms.flat()); for (let c = 0; c < N; c++) { if (r() < (inn.has(c) ? .34 : .24)) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) m.ground[g.at(c, i, j)] = GRASS; else if (r() < .12) g.prop(c, ['box', 'bochka', 'box']) }
    const home = (k: number, c: number) => { const q = rooms[k] ?? [c], i = g.at(q[0], 1, 1); for (const a of q) for (let j = 0; j < 2; j++) for (let b = 0; b < 2; b++) { m.items[g.at(a, b, j)] = null; m.ground[g.at(a, b, j)] = 5 } return i }
    m.spawn = home(0, 0); m.start = home(1, N - 1); const mid = rooms[2]; m.base = mid ? g.at(mid[4], 0, 0) : g.at(N >> 1); m.items[m.base] = null; if (mid) for (const c of [mid[0], mid[2], mid[3], mid[5]]) g.prop(c, ['ravoq', 'ruin', 'lamp'])
  },
  zindon(d) {
    const { m, r } = d, g = new Cells(d), { nx, nz, N } = g, rooms: number[][] = [], box: [number, number, number, number][] = []
    const fits = (x: number, z: number, w: number, h: number) => x >= 0 && z >= 0 && x + w <= nx && z + h <= nz && !box.some(b => x < b[0] + b[2] + 1 && b[0] < x + w + 1 && z < b[1] + b[3] + 1 && b[1] < z + h + 1), add = (x: number, z: number, w: number, h: number) => { if (!fits(x, z, w, h)) return false; box.push([x, z, w, h]); rooms.push(g.room(x, z, w, h)); return true }
    // Avval ikki uy (qarama-qarshi burchakda) va o‘rtada katta zal, keyin qolgan joyga xonalar
    if (nx > 6 && nz > 5) { add(0, 0, 3, 2); add(nx - 3, nz - 2, 3, 2); add((nx >> 1) - 1, (nz >> 1) - 1, 4, 3) } else { add(0, 0, 1, 1); add(nx - 1, nz - 1, 1, 1) }
    for (let t = 0; t < 160 && rooms.length < 11; t++) { const w = 2 + Math.floor(r() * 2), h = 2 + (r() < .3 ? 1 : 0); add(Math.floor(r() * (nx - w + 1)), Math.floor(r() * (nz - h + 1)), w, h) }
    const own = new Map<number, number>(); rooms.forEach((q, k) => q.forEach(c => own.set(c, k))); const mid = (k: number) => [box[k][0] + box[k][2] / 2, box[k][1] + box[k][3] / 2], far = (a: number, b: number) => { const p = mid(a), q = mid(b); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) }
    // Yo‘lak: mavjud yo‘ldan yurish arzon, begona xona ichidan o‘tish qimmat
    const tunnel = (a: number, b: number) => {
      const cost = new Array<number>(N).fill(1e9), prev = new Array<number>(N).fill(-1), Q = [...rooms[a]]; for (const c of Q) cost[c] = 0
      while (Q.length) { let k = 0; Q.forEach((c, i) => { if (cost[c] < cost[Q[k]]) k = i }); const c = Q.splice(k, 1)[0]; if (own.get(c) === b) { for (let q = c; prev[q] >= 0 && own.get(q) !== a; q = prev[q]) g.link(q, prev[q]); return } for (const q of g.side(c)) { const o = own.get(q), v = cost[c] + (o !== undefined && o !== a && o !== b ? 6 : g.on.has(q) ? .6 : 1) + hash(q + d.seed) * .6; if (v < cost[q]) { cost[q] = v; prev[q] = c; Q.push(q) } } }
    }
    const inn = [0], out = rooms.map((_, k) => k).slice(1); while (out.length) { let ba = 0, bb = 0, bd = 1e9; for (const a of inn) for (const b of out) if (far(a, b) < bd) { bd = far(a, b); ba = a; bb = b } tunnel(ba, bb); inn.push(bb); out.splice(out.indexOf(bb), 1) }
    // Har xonaga kamida ikkita kirish
    const doors = (k: number) => rooms[k].reduce((n, c) => n + g.ways(c).filter(q => own.get(q) !== k).length, 0)
    rooms.forEach((_, k) => { const L = rooms.map((_, q) => q).filter(q => q !== k).sort((a, b) => far(k, a) - far(k, b)); for (const q of L.slice(1, 5)) { if (doors(k) > 2 || (doors(k) > 1 && r() < .6)) break; tunnel(k, q) } }); g.braid(); g.carve(rooms, d.kit.main)
    rooms.forEach((q, k) => {
      const [, , w, h] = box[k]; if (k < 2) return
      // Xona turi: ombor (qutilar), o‘t bosgan xona, ustunli zal, gulxanli xona
      const kind = k === 2 ? 2 : k % 4; if (k === 2) for (let z = 0; z < h - 1; z++) for (let x = 0; x < w - 1; x++) if ((x + z) % 2 === 0 || w < 4) m.items[g.at(q[z * w + x], 2, 2)] = 'devor'
      for (const c of q) { if (kind === 1 && r() < .6) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) m.ground[g.at(c, i, j)] = GRASS; if (r() < (kind === 0 ? .6 : .25)) g.prop(c, kind === 3 ? ['fire', 'bochka', 'ruin'] : kind === 0 ? ['box', 'bochka', 'box'] : ['bochka', 'ruin', 'box']) }
    })
    for (const c of g.on) if (!own.has(c)) { if (r() < .2) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) m.ground[g.at(c, i, j)] = GRASS; else if (r() < .12) g.prop(c, ['bochka', 'box']) }
    m.spawn = g.at(rooms[0][0], 1, 1); m.start = g.at(rooms[1].at(-1)!, 0, 0); const hall = rooms[2] ?? rooms[1]; m.base = g.at(hall[hall.length >> 1], 0, 1); m.items[m.base] = null; m.gates = [g.at(rooms.at(-1)![0], 1, 0)]; m.items[m.gates[0]] = null; for (const c of [...rooms[0], ...rooms[1]]) g.prop(c, ['lamp', 'fire'])
    for (const c of [m.spawn, m.start]) m.items[c] = null
  },
  labirint(d) {
    const { m, seed } = d, C: P2 = [15.5, 12.5], A0 = hash(seed) * 6.28, wall = d.has('gisht') ? 'gisht' : 'devor'; d.trees = .7; d.land(1.4, 2.4)
    // Markaziy maydon, atrofida oltita katta orol va ular orasidan o‘tgan keng yo‘llar: doim ikki tomonga qochsa bo‘ladi
    const P = (a: number, k = 1): P2 => [C[0] + Math.cos(a) * 9.2 * k, C[1] + Math.sin(a) * 7.2 * k]; for (let i = 0; i < 6; i++) d.mass(...P(A0 + i * Math.PI / 3, .96), 2.3 + hash(seed + i) * .5, 1.7 + hash(seed + i + 9) * .4)
    for (let i = 0; i < 6; i += 2) d.way([C, P(A0 + (i + .5) * Math.PI / 3, 1.5)], 3.6, 1, 0); d.room(...C, 3.2, 2.8, { ground: PATH, rough: .1 })
    // Uch joyda qadimiy uy xarobasi: ichiga kirsa bo‘ladi, ikki eshigi bor
    for (let i = 1; i < 6; i += 2) { const p = P(A0 + (i + .5) * Math.PI / 3, 1.05), x = Math.max(2, Math.min(d.w - 7, d.X(p[0]) - 2)), z = Math.max(2, Math.min(d.h - 6, d.Z(p[1]) - 1)); d.each(x - 1, z - 1, x + 5, z + 4, c => { if (m.ground[c] !== PATH) d.open[c] = 1 }); yard(d, x, z, x + 4, z + 3, wall, 2, 5) }
    m.spawn = d.at(...C); m.start = d.at(3, 3); m.gates = [d.at(28, 22)]; m.base = d.at(28, 3); d.reserve(m.spawn, 1.5); d.reserve(m.start, 1); d.reserve(m.gates[0], 1)
  },
}
/** Devorli kartalar panjarasi: har xona katagi 2×2, orasidagi devor bir katak. link — ochilgan qo‘shni kataklar juftligi. */
class Cells {
  nx: number; nz: number; N: number; on = new Set<number>(); links = new Set<string>(); private ox: number; private oz: number
  constructor(private d: Draft) { this.nx = Math.max(2, Math.floor((d.w - 1) / 3)); this.nz = Math.max(2, Math.floor((d.h - 1) / 3)); this.N = this.nx * this.nz; this.ox = (d.w - 1 - this.nx * 3) >> 1; this.oz = (d.h - 1 - this.nz * 3) >> 1 }
  side(c: number) { const x = c % this.nx; return [x ? c - 1 : -1, x < this.nx - 1 ? c + 1 : -1, c - this.nx, c + this.nx].filter(q => q >= 0 && q < this.N) }
  link(a: number, b: number) { this.on.add(a).add(b); this.links.add(Math.min(a, b) + ',' + Math.max(a, b)) }
  has(a: number, b: number) { return this.links.has(Math.min(a, b) + ',' + Math.max(a, b)) }
  ways(c: number) { return this.side(c).filter(q => this.has(c, q)) }
  /** Katakning xaritadagi joyi; i, j = 0 yoki 1 (2 — devor chizig‘i) */
  at(c: number, i = 0, j = 0) { return (this.oz + 1 + ((c / this.nx) | 0) * 3 + j) * this.d.w + this.ox + 1 + (c % this.nx) * 3 + i }
  /** Boshi berk joy qolmaydi: quvilgan odam doim ikkinchi yo‘l topadi. */
  braid() { for (const c of [...this.on]) if (this.ways(c).length < 2) { const o = this.side(c).filter(q => !this.has(c, q)), k = o.filter(q => this.on.has(q)); if (o.length) this.link(c, pick(this.d.r, k.length ? k : o)) } }
  /** Panjarani xaritaga ko‘chiradi: ochiq kataklar pol, qolgan hamma joy devor. */
  carve(rooms: number[][], floor: Ground, want = 'devor') {
    const { m, open } = this.d, id = this.d.has(want) ? want : this.d.has('devor') ? 'devor' : this.d.has('fence') ? 'fence' : 'rock', inn = new Map<number, number>(); rooms.forEach((r, k) => r.forEach(c => inn.set(c, k)))
    m.items.fill(id); m.level.fill(0); open.fill(0); const dig = (i: number) => { m.items[i] = null; open[i] = 2; m.ground[i] = floor }
    for (const c of this.on) { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) dig(this.at(c, i, j)); for (const [q, a] of [[c + 1, 1], [c + this.nx, 0]]) if (this.has(c, q)) for (let k = 0; k < 2; k++) dig(a ? this.at(c, 2, k) : this.at(c, k, 2))
      const k = inn.get(c), x = c % this.nx; if (k !== undefined && x < this.nx - 1 && [c + 1, c + this.nx, c + this.nx + 1].every(q => inn.get(q) === k)) dig(this.at(c, 2, 2)) }
    // Hech qaysi devorga ulanmagan yakka ustun faqat xalaqit beradi
    const { w } = this.d; for (let c = 0; c < this.N; c++) if (this.on.has(c) && c % this.nx < this.nx - 1 && c + this.nx < this.N) { const i = this.at(c, 2, 2); if (m.items[i] && [i - 1, i + 1, i - w, i + w].every(q => !m.items[q])) dig(i) }
    this.d.done = true
  }
  /** Ikki devor tutashgan burchak: quti qo‘ysa ham yo‘l to‘silmaydi. */
  corner(c: number) { const w = this.ways(c), L = !w.includes(c - 1), R = !w.includes(c + 1), T = !w.includes(c - this.nx), B = !w.includes(c + this.nx), o: number[] = []; if (L && T) o.push(this.at(c, 0, 0)); if (R && T) o.push(this.at(c, 1, 0)); if (L && B) o.push(this.at(c, 0, 1)); if (R && B) o.push(this.at(c, 1, 1)); return o }
  prop(c: number, ids: string[]) { const o = this.corner(c), i = o.length ? pick(this.d.r, o) : -1; if (i >= 0) { const a = ids.filter(q => this.d.has(q)); if (a.length) this.d.m.items[i] = pick(this.d.r, a) } }
  /** To‘g‘ri to‘rtburchak xona: ichidagi hamma katak ulanadi. */
  room(x: number, z: number, w: number, h: number) { const o: number[] = []; for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const c = (z + b) * this.nx + x + a; o.push(c); this.on.add(c); if (a) this.link(c, c - 1); if (b) this.link(c, c - this.nx) } return o }
}
/** Kichik kartada chizilgan reja sig‘maydi: yo‘l oddiy ilon izi bo‘ladi. */
function snake(d: Draft) {
  const { w, h, r } = d; let z = 1 + Math.floor(r() * (h - 2)), x = 0; const cells: number[] = [z * w], turns = Math.max(2, Math.floor(w / 5))
  for (let t = 1; t <= turns; t++) { const tx = Math.round((w - 2) * t / turns); while (x < tx) cells.push(z * w + ++x); if (t < turns) { let nz = z, g = 0; while (Math.abs(nz - z) < Math.min(3, h / 3) && g++ < 30) nz = 1 + Math.floor(r() * (h - 2)); while (z !== nz) { z += Math.sign(nz - z); cells.push(z * w + x) } } }
  for (const c of cells) { d.m.ground[c] = PATH; d.open[c] = 2 } verge(d, cells)
}
function flip(m: GameMap, fx: boolean, fz: boolean): GameMap {
  if (!fx && !fz) return m; const to = (i: number) => { if (i < 0) return i; const x = i % m.w, z = (i / m.w) | 0; return (fz ? m.h - 1 - z : z) * m.w + (fx ? m.w - 1 - x : x) }, turn = <T>(a: T[]) => { const o = a.slice(); a.forEach((v, i) => { o[to(i)] = v }); return o }
  return { ...m, ground: turn(m.ground), level: turn(m.level), items: turn(m.items), start: to(m.start), base: to(m.base), spawn: to(m.spawn), ...(m.gates && { gates: m.gates.map(to) }) }
}
/** Qizil tomonning yeri va daraxtlari boshqa: qaysi yarmida ekaningiz bir qarashda bilinadi. */
function dusk(m: GameMap, theme: Theme) { if (theme !== 'forest') return; m.autumn = true; for (let i = 0; i < m.w * m.h; i++) { const x = i % m.w, z = (i / m.w) | 0; if (redSide(m, x + .5, z + .5) <= .04) continue; if (m.items[i] === 'oak') m.items[i] = 'kuzgi'; else if (m.items[i] === 'berry') m.items[i] = 'kul-tosh' } }
/** Qora qal’a: qizil tomonning qo‘rg‘oni ko‘k tomonnikining aksi, lekin daraxt o‘rnida qora devor, ko‘l o‘rnida tik qoyalar, yeri kul va cho‘g‘. To‘siqlar joyi bir xil, imkoniyat teng. */
function keep(d: Draft) {
  const { m, w, h } = d, N = w * h, ring = new Set(d.brim), has = (id: string) => d.has(id), base = (i: number) => { const q = N - 1 - i, x = q % w, z = (q / w) | 0; return m.level[i] === 2 && x <= d.X(18) && z >= d.Z(45) }
  const TO: Record<string, string> = { 'elf-uy': 'qora-uy', 'tosh-chiroq': 'fire', ravoq: 'qora-xaroba', berry: 'qizil-tosh', 'kul-tosh': 'qizil-tosh', oak: 'qora-qoya', kuzgi: 'qora-qoya', crystal: 'tonka' }
  for (let i = 0; i < N; i++) if (base(i)) { const id = m.items[i]; if (m.ground[i] === WATER) { m.ground[i] = 5; m.items[i] = has('qora-qoya') ? 'qora-qoya' : 'rock'; continue } m.ground[i] = 5; if (!id) continue; const to = ring.has(i) ? (has('qora-devor') ? 'qora-devor' : 'devor') : TO[id]; if (to && has(to)) m.items[i] = to }
  m.evil = true
}
export function generateMap(o: GenOptions, assets: AssetDef[], tries = 0): GameMap {
  const plan = PLANS.find(p => p.id === (o.plan ?? (o.path ? 'ilon' : 'maydon')))!, d = new Draft(o.w, o.h, o.theme, o.seed, assets, ...(plan.grid ?? plan.size))
  const small = !!plan.path && (o.w < plan.size[0] * .72 || o.h < plan.size[1] * .72)
  if (small) snake(d); else DRAW[plan.id](d)
  // Qahramon minora kartasida baza yonida turadi
  if (plan.path) { d.m.spawn = near(d, d.m.base); d.m.items[d.m.spawn] = null; d.open[d.m.spawn] = 2 }
  // Juda kichik kartada reja sig‘may qolsa, yer tekislanadi: yo‘l har qanday holatda ochiq chiqadi
  if (tries > 2) d.m.level.fill(0)
  const m = d.finish(); if (plan.id === 'uchyol') { dusk(m, o.theme); keep(d) } return route(m).ok || tries > 5 ? flip(m, plan.id !== 'jang' && plan.id !== 'uchyol' && hash(o.seed) > .5, false) : generateMap({ ...o, seed: o.seed + 9973 }, assets, tries + 1)
}
