import type { AssetDef } from '../domain/types'
import { hash } from '../domain/util'
import { Geo, shade, tint } from './geo'
import { MAT as M } from './surface'

export interface PropModel { body: Geo; head?: Geo; headY: number; height: number }

/** Buyumning qaysi rangi qanday sirt: [asosiy, ikkinchi, bezak]. */
const SKIN: Record<AssetDef['kind'], [number, number, number][]> = {
  tower: [[M.brick, M.cloth, M.metal], [M.brick, M.roof, M.metal], [M.wood, M.cloth, M.metal], [M.plain, M.tile, M.gem]], castle: [[M.brick, M.roof, M.cloth], [M.cloth, M.cloth, M.cloth], [M.plain, M.gem, M.tile]], house: [[M.plain, M.roof, M.wood], [M.plain, M.wood, M.cloth], [M.plain, M.gem, M.tile], [M.wood, M.cloth, M.tile]],
  tree: [[M.leaf, M.leaf, M.wood], [M.leaf, M.leaf, M.wood], [M.leaf, M.leaf, M.wood]], rock: [[M.rock, M.rock, M.leaf], [M.rock, M.rock, M.leaf]], crystal: [[M.gem, M.gem, M.rock], [M.gem, M.gem, M.rock]],
  chest: [[M.wood, M.metal, M.metal], [M.wood, M.metal, M.metal]], lamp: [[M.metal, M.metal, M.glow], [M.wood, M.rock, M.glow]], bush: [[M.leaf, M.leaf, M.gem], [M.leaf, M.leaf, M.plain]],
  fence: [[M.wood, M.wood, M.metal], [M.rock, M.rock, M.metal], [M.wood, M.wood, M.metal], [M.rock, M.rock, M.metal]], box: [[M.wood, M.wood, M.metal], [M.wood, M.wood, M.metal], [M.skin, M.skin, M.wood]], ruin: [[M.rock, M.rock, M.leaf], [M.rock, M.rock, M.leaf]],
}
const FIXED = { '#7a4e30': M.wood, '#4a3324': M.wood, '#8f98a0': M.rock, '#c7d0d8': M.metal, '#38424d': M.metal, '#15131a': M.plain, '#bfe8ff': M.glow, '#ffd98a': M.glow, '#ff8a2e': M.glow, '#ffe066': M.glow, '#f2e6c8': M.plain, '#e8b93c': M.metal, '#18324f': M.plain }
/** Barglar to‘dasi: ichida to‘q yadro, ustida har tomonga qaragan bargli shoxchalar. Yorug‘lik butun toj bo‘yicha silliq tushadi. */
function crown(g: Geo, x: number, y: number, z: number, rx: number, ry: number, rz: number, c: string, hi: boolean, seed: number, k = 1, whole: [number, number, number] = [x, y, z]) {
  g.ball(x, y, z, rx * .7, ry * .7, rz * .7, shade(tint(c, '#12695a', .5), .62), { seg: hi ? 8 : 5, rows: hi ? 5 : 3 })
  const n = Math.max(6, Math.round((hi ? 26 : 13) * k)), s = Math.cbrt(rx * ry * rz) * (hi ? .7 : .82), D = tint(c, '#12695a', .5), tones = [tint(D, '#4fa86a', .22), D, shade(D, .9), D]
  for (let i = 0; i < n; i++) {
    const u = 1 - 1.72 * (i + .5) / n, a = i * 2.39996 + seed, w = Math.sqrt(Math.max(0, 1 - u * u)), nx = Math.cos(a) * w, nz = Math.sin(a) * w, q = .74 + hash(seed * 13 + i) * .2, X = x + nx * rx * q, Y = y + u * ry * q, Z = z + nz * rz * q
    // Shoxcha tekisligi tashqariga qiya qaraydi, o‘z o‘qi atrofida burilgan
    const t = hash(seed + i * 3.7) * 6.283, l = Math.hypot(nx, u * .7 + .35, nz), N = [nx / l, (u * .7 + .35) / l, nz / l], ax = [-Math.sin(a), 0, Math.cos(a)], bx = [N[1] * ax[2] - N[2] * ax[1], N[2] * ax[0] - N[0] * ax[2], N[0] * ax[1] - N[1] * ax[0]], C = Math.cos(t), S = Math.sin(t), e = s * (.85 + hash(seed + i) * .4)
    const U = ax.map((v, q) => (v * C + bx[q] * S) * e) as [number, number, number], V = ax.map((v, q) => (bx[q] * C - v * S) * e) as [number, number, number], d = [(X - whole[0]) * .6 + nx * rx, (Y - whole[1]) * .6 + u * ry + ry * .15, (Z - whole[2]) * .6 + nz * rz] as [number, number, number], lit = .6 + .46 * Math.max(0, Math.min(1, (u + 1) / 2 + (y - whole[1]) * .5))
    g.card([X, Y, Z], U, V, d, tones[Math.floor(hash(seed * 5 + i * 1.9) * 4)], M.leaves, [lit, lit])
  }
}
/** Tabiiy xarsang: har halqasi boshqacha g‘adir-budur. */
function boulder(g: Geo, x: number, z: number, rx: number, h: number, rz: number, c: string, top: string, seed: number, hi: boolean) {
  const R = hi ? [[-.12, .86], [.08, 1.04], [.34, 1], [.6, .84], [.82, .56], [.97, .2]] : [[-.1, .95], [.3, 1.02], [.7, .74], [.95, .26]], S = hi ? 11 : rx < .08 ? 4 : 7, lx = (hash(seed) - .5) * rx * .5, lz = (hash(seed + 1) - .5) * rz * .5
  g.at(x, 0, z, () => g.loft(R.map(([y, k], i) => ({ y: h * y, rx: rx * k, rz: rz * k, x: lx * y + (hash(seed + i * 3) - .5) * rx * .16, z: lz * y + (hash(seed + i * 5) - .5) * rz * .16, c: y > .75 ? tint(top, '#66742c', .72) : y > .5 ? tint(c, '#66742c', .25) : c })), { seg: S, wob: (j, y) => .8 + hash(seed * 7 + j * 3.1 + Math.round(y / h * 9) * 1.3) * .22 + hash(seed + j * 1.7) * .2 }), 0, hash(seed + 9) * 6)
}
/** Ravoq: uchi nayza qilib tugaydigan yassi o‘yiq. */
const arch = (g: Geo, w: number, h: number, c: string, d = .02) => { g.box(0, h * .36, 0, w, h * .72, d, c); g.loft([[.72, 1], [.86, .72], [1, .02]].map(([y, k]) => ({ y: h * y, rx: w / 2 * k * Math.SQRT2, rz: d / 2 * Math.SQRT2, c })), { seg: 4, phase: Math.PI / 4, flat: true }) }
/** Qovurg‘ali gumbaz, uchida oltin qubba. */
function dome(g: Geo, y: number, r: number, c: string, hi: boolean) {
  const S = hi ? 20 : 12; g.loft([[0, .84], [.14, 1], [.42, 1.06], [.72, .92], [1.02, .62], [1.26, .28], [1.42, .02]].map(([k, q]) => ({ y: y + r * k, rx: r * q, c })), { seg: S, wob: j => j % 2 ? .955 : 1.02 })
  g.rod(r * .05, y + r * 1.36, y + r * 1.75, '#e8b93c', 5); g.ball(0, y + r * 1.5, 0, r * .12, r * .12, r * .12, '#e8b93c', { seg: 7, rows: 4 }); g.ball(0, y + r * 1.72, 0, r * .08, r * .08, r * .08, '#e8b93c', { seg: 6, rows: 4 })
}
/** Koshin belbog‘li burj: pastdan yuqoriga torayadi. */
function minaret(g: Geo, h: number, r: number, wall: string, tile: string, cap: string | null, hi: boolean) {
  const q = (t: number) => r * (1 - .3 * t), S = { seg: hi ? 14 : 8 }
  g.loft([{ y: 0, rx: r * 1.3, c: shade(wall, .86) }, { y: h * .07, rx: r * 1.24, c: shade(wall, .86) }, { y: h * .08, rx: r * 1.04, c: wall }, { y: h * .22, rx: q(.22), c: wall }, { y: h * .24, rx: q(.24) * 1.05, c: tile }, { y: h * .4, rx: q(.4) * 1.05, c: tile }, { y: h * .42, rx: q(.42), c: wall }, { y: h * .6, rx: q(.6), c: wall }, { y: h * .62, rx: q(.62) * 1.05, c: tile }, { y: h * .8, rx: q(.8) * 1.05, c: tile }, { y: h * .82, rx: q(.82), c: '#f2e6c8' }, { y: h * .93, rx: r * 1.12, c: '#f2e6c8' }, { y: h * .94, rx: r * 1.18, c: wall }, { y: h, rx: r * 1.18, c: wall }], S)
  for (const y of [.23, .41, .61, .81]) g.loft([{ y: h * y - .008, rx: q(y) * 1.12, c: '#f2e6c8' }, { y: h * y + .008, rx: q(y) * 1.12, c: '#f2e6c8' }], S)
  if (cap) { for (let i = 0; i < 6; i++) g.at(Math.cos(i * 1.047) * r * .72, h, Math.sin(i * 1.047) * r * .72, () => g.rod(r * .11, 0, r * 1.1, '#f2e6c8', 4)); dome(g, h + r * 1.05, r * .86, cap, hi) }
}
/** Buyumni tavsifidan yasaydi. O‘lcham: 1 birlik = 1 katak. */
export function propModel(d: AssetDef, hi: boolean): PropModel {
  const g = new Geo(hi ? 14 : 8), { a, b, c } = d.shape, { main, second, accent } = d.colors, sm = { seg: hi ? 8 : 6 }
  const wood = '#7a4e30', dark = shade(main, .78), sk = SKIN[d.kind][Math.min(d.form, SKIN[d.kind].length - 1)]
  g.skin({ ...FIXED, [accent]: sk[2], [second]: sk[1], [main]: sk[0] })
  switch (d.kind) {
    case 'tower': {
      const h = .55 + a * .8, r = .24 + b * .13
      if (d.form === 0) {
        g.loft([{ y: 0, rx: r * 1.3, c: dark }, { y: .1, rx: r * 1.25, c: dark }, { y: .11, rx: r * 1.02, c: main }, { y: h * .8, rx: r * .86, c: main }, { y: h * .84, rx: r * 1.05, c: second }, { y: h * .9, rx: r * 1.12, c: main }, { y: h, rx: r * 1.12, c: main }])
        for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; g.at(Math.cos(t) * r * 1.02, h + .04, Math.sin(t) * r * 1.02, () => g.box(0, 0, 0, .09, .1, .12, main), 0, -t) }
        for (let k = 0; k < 4; k++) for (const y of k % 2 ? [.45] : [.3, .62]) g.at(0, h * y, 0, () => { g.box(0, 0, r * .93, .065, .13, .05, '#2a2733'); g.box(0, -.08, r * .94, .11, .025, .07, shade(main, 1.12)); g.box(0, .08, r * .94, .11, .025, .07, shade(main, 1.12)) }, 0, k * Math.PI / 2)
        for (const y of [.2, .52]) g.loft([{ y: h * y, rx: r * (1.05 - y * .16), c: dark }, { y: h * y + .025, rx: r * (1.05 - y * .16), c: dark }]); for (let i = 0; i < 7; i++) { const t = i * .9 + .4; g.at(Math.cos(t) * r * 1.27, .05, Math.sin(t) * r * 1.27, () => g.ball(0, 0, 0, .05, .045, .04, dark, { seg: 5, rows: 3, flat: true }), 0, t) }
      } else if (d.form === 1) {
        g.box(0, .06, 0, r * 2.5, .12, r * 2.5, dark); g.box(0, h * .5, 0, r * 2.1, h * .8, r * 2.1, main, .88); g.box(0, h * .92, 0, r * 2.35, h * .16, r * 2.35, second)
        for (const x of [-1, 1]) for (const z of [-1, 1]) { g.box(x * r, h + .05, z * r, .13, .13, .13, main); g.box(x * r * .95, h * .3, z * r * .95, .1, h * .6, .1, dark, .85); g.box(x * r, h + .13, z * r, .155, .03, .155, second) }
        for (let k = 0; k < 4; k++) g.at(0, 0, 0, () => { for (const x of [-.45, 0, .45]) g.box(x * r * 1.6, h * 1.0 + .05, r * 1.1, .1, .1, .07, main); g.box(0, h * .84, r * 1.05, r * 2.05, .035, .05, shade(main, 1.15)); for (const x of [-.62, .62]) g.box(x * r, h * .55, r * .96, .05, .14, .04, '#2a2733') }, 0, k * Math.PI / 2)
        g.box(0, h * .42, r * .98, .12, .2, .05, '#2a2733')
      } else if (d.form === 3) {
        minaret(g, h, r * .98, main, second, null, hi)
        for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; g.at(Math.cos(t) * r * 1.06, h + .035, Math.sin(t) * r * 1.06, () => { g.box(0, 0, 0, .06, .09, .1, main); g.box(0, .055, 0, .075, .025, .115, '#f2e6c8') }, 0, -t) }
        for (let i = 0; i < 4; i++) g.at(0, h * .47, 0, () => g.at(0, 0, r * .86, () => { arch(g, .1, .17, '#f2e6c8', .05); g.at(0, .012, .02, () => arch(g, .066, .125, '#18324f', .03)) }), 0, i * Math.PI / 2)
        g.at(0, 0, r * 1.06, () => { arch(g, .17, .26, '#f2e6c8', .06); g.at(0, 0, .025, () => arch(g, .12, .2, '#4a3324', .03)) })
      } else {
        for (const x of [-1, 1]) for (const z of [-1, 1]) g.at(x * r * .95, 0, z * r * .95, () => g.rod(.042, 0, h * .95, main, 6), -z * .1, 0, x * .1)
        for (const y of [.3, .6]) for (let i = 0; i < 4; i++) g.at(0, h * y, 0, () => g.at(0, 0, r * (.92 - y * .15), () => g.rod(.024, -r, r, dark, 5), 0, 0, Math.PI / 2 + .35 * (i % 2 ? 1 : -1)), 0, i * Math.PI / 2)
        g.box(0, h * .95, 0, r * 2.3, .08, r * 2.3, shade(main, 1.15)); for (let i = 0; i < 4; i++) g.at(0, h * 1.06, 0, () => g.box(0, 0, r * 1.1, r * 2.3, .07, .04, main), 0, i * Math.PI / 2)
        g.box(0, h * .78, r * 1.05, r * 1.0, h * .22, .03, second); for (const x of [-1, 0, 1]) g.at(x * r * .34, h * .67, r * 1.05, () => g.cone(r * .17, .08, second, 4, .012), Math.PI)
        for (const x of [-1, 1]) for (const z of [-1, 1]) { g.box(x * r * 1.02, .025, z * r * 1.02, .15, .05, .15, '#8f98a0'); g.box(x * r * 1.08, h * 1.1, z * r * 1.08, .055, .2, .055, dark); g.at(x * r * 1.08, h * 1.2, z * r * 1.08, () => g.cone(.045, .05, dark, 4)) }
        for (let i = 0; i < 7; i++) g.at(r * 1.02, .06 + i * h * .125, 0, () => g.rod(.012, -.09, .09, shade(main, 1.15), 4), Math.PI / 2); for (const z of [-1, 1]) g.at(r * 1.04, 0, z * .085, () => g.rod(.015, 0, h * .95, main, 5))
      }
      if (c > .45 && d.form !== 3) { const s = r * (d.form === 0 ? .98 : 1.05); g.box(0, h * .62, s, .13, .3 + c * .1, .02, second); g.box(0, h * .62 - .1, s + .008, .06, .06, .02, accent) }
      const k = new Geo(hi ? 10 : 6).skin({ ...FIXED, [main]: sk[0], [second]: M.metal, [accent]: d.tower?.attack === 'ice' ? M.gem : d.tower?.attack === 'bolt' ? M.glow : M.metal }), at = d.tower?.attack ?? 'arrow'
      if (at === 'arrow') {
        k.rod(.045, -.02, .12, wood, 6); k.box(0, .16, .04, .08, .07, .5, wood)
        for (const s of [-1, 1]) k.loft([0, .5, 1].map(t => ({ y: .17, x: s * t * .3, z: .22 - t * t * .16, rx: .022, c: accent })).map((q, i) => ({ ...q, y: .15 + i * .0001 })), { seg: 5 })
        for (const s of [-1, 1]) k.at(s * .02, .17, .24, () => k.box(s * .13, 0, -.03, .28, .05, .05, accent), 0, s * .42)
        k.at(0, .21, -.12, () => k.rod(.012, 0, .48, '#f3f1ea', 4), Math.PI / 2); k.at(0, .21, .36, () => k.cone(.03, .09, '#c7d0d8', 4), Math.PI / 2)
      } else if (at === 'cannon') {
        for (const s of [-1, 1]) k.at(s * .13, .1, 0, () => k.loft([{ y: -.03, rx: .12, c: wood }, { y: .03, rx: .12, c: wood }], { seg: 10 }), 0, 0, Math.PI / 2)
        k.at(0, .16, -.16, () => k.loft([{ y: 0, rx: .1, c: accent }, { y: .06, rx: .12, c: accent }, { y: .34, rx: .09, c: accent }, { y: .35, rx: .115, c: second }, { y: .42, rx: .115, c: '#15131a' }]), 1.35)
      } else {
        k.loft([{ y: -.02, rx: .13, c: dark }, { y: .04, rx: .1, c: dark }], { seg: 8 })
        if (at === 'ice') { k.loft([{ y: .08, rx: .003, c: accent }, { y: .24, rx: .115, c: shade(accent, 1.35) }, { y: .52, rx: .003, c: accent }], { seg: 6, flat: true }); for (let i = 0; i < 3; i++) k.at(Math.cos(i * 2.1) * .19, .2, Math.sin(i * 2.1) * .19, () => k.loft([{ y: -.05, rx: .002, c: accent }, { y: 0, rx: .035, c: accent }, { y: .08, rx: .002, c: accent }], { seg: 4, flat: true })) }
        else { k.rod(.025, 0, .3, '#38424d', 6); for (const y of [.12, .2]) k.loft([{ y: y - .015, rx: .1, c: second }, { y: y + .015, rx: .1, c: second }], { seg: 8 }); k.ball(0, .38, 0, .1, .1, .1, accent, { rows: 5 }) }
      }
      return { body: g, head: k, headY: h + (d.form === 2 ? .02 : .01), height: h + .5 }
    }
    case 'castle': {
      const h = .6 + a * .6, r = .34 + b * .1
      const flag = (x: number, y: number, z: number) => { g.at(x, y, z, () => { g.rod(.012, 0, .3 + c * .15, '#f3f1ea', 4); g.box(.09, .23 + c * .15, 0, .17, .1, .015, accent) }) }
      if (d.form === 0) {
        g.box(0, h * .35, 0, r * 2, h * .7, r * 2, main); g.box(0, h * .72, 0, r * 2.12, .07, r * 2.12, dark)
        for (const x of [-1, 1]) for (const z of [-1, 1]) g.at(x * r, 0, z * r, () => { g.loft([{ y: 0, rx: .15, c: dark }, { y: .08, rx: .13, c: main }, { y: h * .92, rx: .12, c: main }, { y: h * .93, rx: .155, c: dark }, { y: h, rx: .155, c: dark }, { y: h + .001, rx: .16, c: second }, { y: h + .3, rx: .004, c: second }], sm) })
        g.loft([{ y: h * .7, rx: .2, c: main }, { y: h * 1.25, rx: .18, c: main }, { y: h * 1.26, rx: .25, c: second }, { y: h * 1.26 + .4, rx: .004, c: second }], sm)
        g.box(0, .17, r + .005, .24, .34, .05, '#4a3324'); g.box(0, .37, r + .01, .3, .06, .06, dark); flag(0, h * 1.26 + .36, 0)
        for (const s of [-1, 1]) { g.box(s * .14, .18, r + .02, .05, .36, .07, dark); g.box(s * .24, h * .5, r + .012, .1, .26, .015, accent); g.at(s * .24, h * .5 - .13, r + .012, () => g.cone(.05, .07, accent, 4, .008), Math.PI); g.at(s * .19, .3, r + .05, () => { g.rod(.012, -.06, .04, '#38424d', 4); g.ball(0, .07, 0, .028, .045, .028, '#ff8a2e', { seg: 6, rows: 4 }) }) } for (let i = -2; i <= 2; i++) g.box(i * .04, .15, r + .035, .012, .26, .012, '#38424d'); g.box(0, .03, r + .1, .34, .06, .16, '#8f98a0')
        for (let k = 0; k < 4; k++) g.at(0, 0, 0, () => { for (let i = -2; i <= 2; i++) g.box(i * r * .32, h * .79, r * 1.02, r * .19, .08, .06, main); if (k) for (const x of [-.4, .4]) { g.box(x * r, h * .42, r + .005, .07, .14, .03, '#ffd98a'); g.box(x * r, h * .42 - .085, r + .015, .11, .025, .05, dark) } }, 0, k * Math.PI / 2)
        for (const x of [-1, 1]) for (const z of [-1, 1]) { g.at(x * r, h + .28, z * r, () => { g.rod(.008, 0, .14, '#f3f1ea', 4); g.box(.05, .11, 0, .09, .05, .01, accent) }); g.at(x * r, h * .62, z * r, () => g.box(0, 0, .125, .04, .1, .02, '#2a2733'), 0, x > 0 ? Math.PI / 4 * (z > 0 ? 1 : 3) : -Math.PI / 4 * (z > 0 ? 1 : 3)) }
        for (let i = 0; i < 4; i++) g.at(0, h * 1.05, 0, () => g.box(0, 0, .185, .05, .12, .03, '#ffd98a'), 0, i * Math.PI / 2)
      } else if (d.form === 2) {
        // Peshtoq, ikki burj va gumbaz
        const H = h * 1.05, W = r * 1.3, S = '#f2e6c8', D = '#18324f'
        g.box(0, .035, 0, .98, .07, .98, shade(main, .84)); g.box(0, .085, 0, .9, .04, .9, shade(main, 1.1)); for (let i = 0; i < 3; i++) g.box(0, .02 + i * .025, .5 - i * .035, .34, .05, .1, shade(main, .95))
        g.box(0, H * .4, -.1, W * 1.75, H * .62, .56, main); g.box(0, H * .72, -.1, W * 1.8, .04, .6, S)
        for (const s of [-1, 1]) for (const z of [-.24, 0]) { g.at(s * W * .88, .14, z - .02, () => { arch(g, .17, .34, S, .03); g.at(0, .02, .008, () => arch(g, .12, .27, D, .03)) }, 0, s * Math.PI / 2) } for (const x of [-.26, 0, .26]) g.at(x, .14, -.385, () => { arch(g, .17, .34, S, .03); g.at(0, .02, .008, () => arch(g, .12, .27, D, .03)) }, 0, Math.PI)
        g.box(0, H * .55, .2, W * 1.15, H * .98, .17, main); g.box(0, H * .55, .288, W * 1.06, H * .9, .02, accent); g.box(0, H * 1.045, .2, W * 1.22, .04, .21, S)
        for (const s of [-1, 1]) g.box(s * W * .56, H * .53, .296, .03, H * .94, .02, S); g.box(0, H * .97, .296, W * 1.12, .03, .02, S)
        g.at(0, .1, .298, () => { arch(g, W * .72, H * .72, S, .02); g.at(0, 0, .008, () => arch(g, W * .6, H * .65, D, .02)); g.at(0, 0, .016, () => arch(g, W * .26, H * .34, '#4a3324', .02)); for (const s of [-1, 1]) g.at(s * W * .2, .13, .018, () => arch(g, W * .1, H * .2, '#ffd98a', .01)) })
        g.loft([{ y: H * .72, rx: r * .62, z: -.14, c: S }, { y: H * .76, rx: r * .58, z: -.14, c: accent }, { y: H * 1.0, rx: r * .57, z: -.14, c: accent }, { y: H * 1.01, rx: r * .63, z: -.14, c: S }, { y: H * 1.04, rx: r * .63, z: -.14, c: S }], { seg: hi ? 20 : 12 }); g.at(0, 0, -.14, () => dome(g, H * 1.03, r * .62, second, hi))
        for (const s of [-1, 1]) { g.at(s * .4, .1, .26, () => minaret(g, H * 1.12, .088, main, accent, second, hi)); g.at(s * W * .66, 0, -.28, () => dome(g, H * .73, .085, second, hi)) }
        if (c > .3) flag(0, H * 1.06, .2)
      } else {
        g.loft([{ y: 0, rx: r * 1.35, c: main }, { y: h * .5, rx: r * 1.15, c: second }, { y: h * .58, rx: r * 1.2, c: main }, { y: h * 1.25, rx: .03, c: main }], { seg: 8, flat: true }); g.box(0, h * .22, r * 1.17, .24, h * .44, .08, '#4a3324'); flag(0, h * 1.2, 0)
        for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4 + .39; g.at(Math.cos(t) * r * 1.55, 0, Math.sin(t) * r * 1.55, () => g.rod(.018, 0, .1, wood, 4), .2, -t); g.at(Math.cos(t) * r * 1.17, h * .52, Math.sin(t) * r * 1.17, () => g.cone(.075, .11, second, 4, .02), Math.PI, Math.PI / 2 - t) }
      }
      return { body: g, headY: 0, height: h * 1.3 + .6 }
    }
    case 'house': {
      const h = .3 + a * .35, w = .55 + b * .25
      if (d.form === 0) {
        g.box(0, .04, 0, w + .06, .08, w * .85 + .06, '#8f98a0'); g.box(0, h * .5 + .04, 0, w, h, w * .85, main)
        const rh = .2 + c * .3, D = w * .85 / 2 + .08, X = w / 2 + .08
        for (const s of [-1, 1]) g.at(0, h + .04 + rh, 0, () => g.box(s * Math.hypot(X, rh) / 2, 0, 0, Math.hypot(X, rh) + .02, .06, D * 2, second), 0, 0, -s * Math.atan2(rh, X))
        g.loft([{ y: h + .02, rx: w / 2 * 1.41, rz: w * .84 / 2 * 1.41, c: main }, { y: h + rh, rx: .002, rz: w * .84 / 2 * 1.41, c: main }], { seg: 4, phase: Math.PI / 4, flat: true })
        g.box(-w * .18, .2, w * .43, .15, .28, .03, accent); g.box(w * .2, .26, w * .43, .13, .13, .03, '#bfe8ff'); g.box(w * .2, .26, w * .425, .17, .17, .03, '#f3f1ea')
        g.box(w * .25, h + rh * .85, -.1, .11, .26, .11, '#8f98a0'); g.box(w * .25, h + rh * .85 + .14, -.1, .14, .035, .14, shade('#8f98a0', .85))
        const F = w * .425, T = shade(accent, .92)
        for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * w / 2, h * .5 + .04, z * F, .05, h, .05, T); for (const z of [-1, 1]) { g.box(0, h + .025, z * (F + .005), w + .03, .045, .04, T); for (const s of [-1, 1]) g.at(0, h + .04 + rh, z * D, () => g.box(s * Math.hypot(X, rh) / 2, .005, 0, Math.hypot(X, rh) + .03, .075, .035, T), 0, 0, -s * Math.atan2(rh, X)); g.box(0, h + .04 + rh * .45, z * (F + .008), .035, rh * .8, .03, T) }
        g.box(0, h + rh + .075, 0, .07, .05, D * 2 + .03, shade(second, .85))
        g.box(-w * .18, .03, F + .07, .22, .05, .12, '#8f98a0'); g.box(-w * .18, .2, F + .012, .19, .32, .02, T); g.ball(-w * .18 + .045, .19, F + .032, .013, .013, .013, '#c7d0d8', { seg: 5, rows: 3 })
        for (const s of [-1, 1]) g.box(w * .2 + s * .115, .26, F + .012, .06, .16, .02, second); g.box(w * .2, .26, F + .02, .012, .13, .015, '#f3f1ea'); g.box(w * .2, .26, F + .02, .13, .012, .015, '#f3f1ea'); g.box(w * .2, .165, F + .04, .19, .045, .06, T)
        for (let i = 0; i < 5; i++) g.ball(w * .2 + (i - 2) * .036, .2, F + .045, .021, .021, .021, ['#f2728a', '#ffd84a', '#ffffff'][i % 3], { seg: 5, rows: 3 })
        for (const s of [-1, 1]) for (const z of [-.13, .13]) { g.box(s * (w / 2 + .003), .26, z, .02, .13, .11, '#ffd98a'); g.box(s * (w / 2 + .008), .26, z, .02, .13, .012, '#f3f1ea') }
        for (let i = 0; i < 6; i++) g.at(-w / 2 - .06, .035 + Math.floor(i / 3) * .055, -.12 + (i % 3) * .062, () => g.rod(.027, -.075, .075, i % 2 ? wood : shade(wood, 1.2), 6), 0, 0, Math.PI / 2)
      } else if (d.form === 2) {
        // Hovli uy: tekis tom, ayvon, ravoqli eshik va kichik gumbaz
        const S = '#f2e6c8', H = h * 1.15, X = w * .5
        g.box(0, .03, 0, w + .22, .06, w + .1, '#8f98a0'); g.box(-w * .12, H * .5 + .05, -.06, w * .78, H, w * .74, main, .97); g.box(-w * .12, H + .07, -.06, w * .82, .05, w * .78, shade(main, 1.15))
        for (let i = -2; i <= 2; i++) for (const z of [-1, 1]) g.at(-w * .12 + i * w * .16, H * .9, -.06 + z * w * .37, () => g.rod(.016, -.05, .05, wood, 5), Math.PI / 2)
        g.at(-w * .12, 0, -.06, () => { g.loft([{ y: H + .09, rx: w * .24, c: accent }, { y: H + .17, rx: w * .23, c: accent }], { seg: hi ? 16 : 10 }); dome(g, H + .165, w * .23, second, hi) })
        g.at(-w * .12, .05, w * .315, () => { arch(g, .2, H * .82, S, .03); g.at(0, 0, .01, () => arch(g, .14, H * .7, wood, .03)) }); for (const s of [-1, 1]) g.at(-w * .12 + s * w * .26, .15, w * .312, () => { arch(g, .1, H * .5, S, .025); g.at(0, .012, .008, () => arch(g, .068, H * .4, '#ffd98a', .02)) })
        for (const z of [-.8, .15, 1]) { g.at(X + .05, .05, z * w * .32, () => { g.loft([{ y: 0, rx: .03, c: S }, { y: .05, rx: .018, c: wood }, { y: H * .68, rx: .022, c: wood }, { y: H * .72, rx: .04, c: wood }], { seg: 6 }) }) } g.at(w * .42, H * .82, .02, () => g.box(0, 0, 0, w * .42, .035, w * .84, shade(wood, 1.2)), 0, 0, -.1); g.box(w * .42, .08, 0, w * .3, .05, w * .6, '#c23b2a'); g.box(w * .42, .108, 0, w * .24, .012, w * .5, S)
        g.at(-X * 1.02, .05, w * .44, () => { g.loft([{ y: 0, rx: .035, c: accent }, { y: .07, rx: .055, c: accent }, { y: .1, rx: .045, c: accent }], { seg: 8 }); g.ball(0, .15, 0, .06, .06, .06, '#5fa53a', { seg: 7, rows: 4 }) })
      } else if (d.form === 3) {
        // Bozor rastasi
        const S = '#f2e6c8', H = h * 1.25, D = w * .7
        g.box(0, .02, 0, w + .2, .04, D + .3, shade(main, .8)); for (const x of [-1, 1]) for (const z of [-1, 1]) g.at(x * w * .5, .02, z * D * .5, () => g.rod(.024, 0, H * (z < 0 ? 1.12 : .92), main, 6))
        const N = 6; for (let i = 0; i < N; i++) { const x = (i + .5) / N * (w + .16) - (w + .16) / 2, q = i % 2 ? S : second; g.at(x, H * 1.03, 0, () => g.box(0, 0, 0, (w + .16) / N, .025, D + .28, q), .24); g.at(x, H * .86, D * .5 + .135, () => g.cone((w + .16) / N / 2, .09, q, 4, .012), Math.PI) }
        g.box(0, .13, D * .32, w * .94, .2, D * .34, main); g.box(0, .24, D * .32, w, .03, D * .4, shade(main, 1.25)); g.box(0, .13, D * .5, w * .8, .16, .01, accent)
        const F = ['#e4574a', '#f7a02a', '#8cc84b', '#c94a8c']; for (let b = 0; b < 4; b++) { const x = (b - 1.5) * w * .23; g.box(x, .265, D * .32, w * .2, .04, D * .28, wood); for (let i = 0; i < (hi ? 7 : 4); i++) g.ball(x + (hash(b * 9 + i) - .5) * w * .13, .3 + (i > 4 ? .035 : 0), D * .32 + (hash(b * 5 + i + 3) - .5) * D * .18, .034, .034, .034, F[b], { seg: 6, rows: 4 }) }
        g.box(0, H * .52, -D * .5, w * .9, H * .7, .02, accent); g.box(0, H * .52, -D * .5 + .012, w * .5, H * .5, .012, second)
        for (const s of [-1, 1]) g.at(s * w * .62, .04, D * .3, () => { g.loft([{ y: 0, rx: .06, c: S }, { y: .1, rx: .08, c: S }, { y: .15, rx: .05, c: S }], { seg: 7 }); g.ball(0, .15, 0, .055, .03, .055, F[s > 0 ? 1 : 0], { seg: 6, rows: 3 }) })
      } else {
        const H = h * 1.7
        g.loft([{ y: 0, rx: w * .5, c: '#8f98a0' }, { y: .09, rx: w * .47, c: main }, { y: H, rx: w * .32, c: main }, { y: H + .001, rx: w * .4, c: second }, { y: H + .2 + c * .2, rx: .01, c: second }], { seg: hi ? 12 : 8 })
        g.box(0, .17, w * .44, .16, .28, .06, second)
        for (let i = 0; i < 4; i++) g.at(0, H * .95, w * .42, () => { g.box(0, .24, 0, .025, .46, .025, second); g.box(.05, .28, 0, .1, .34, .012, i % 2 ? '#f3f1ea' : accent) }, 0, 0, i * Math.PI / 2 + .4)
      }
      return { body: g, headY: 0, height: h * 2 + .5 }
    }
    case 'tree': {
      const h = .75 + a * .75, r = .24 + b * .2, lean = (c - .2) * .22
      const root = (R: number, n: number) => { for (let i = 0; i < n; i++) g.at(0, .03, 0, () => g.cone(R, R * 3.4, shade(accent, .92), 5), 1.42, i * 6.283 / n + .4) }
      if (d.form === 0) {
        const H = h * 1.25, w0 = r * 1.18, L = hi ? 11 : 7
        g.loft([{ y: 0, rx: .06 + b * .03, c: accent }, { y: H * .12, rx: .042 + b * .02, c: accent }, { y: H * .6, rx: .022, x: lean * .5, c: accent }, { y: H * .97, rx: .004, x: lean, c: accent }], sm); root(.03, 5)
        g.loft([{ y: H * .2, rx: w0 * .3, c: shade(main, .55) }, { y: H * .93, rx: .01, x: lean * .9, c: shade(main, .6) }], { seg: 6, open: true })
        for (let i = 0; i < L; i++) {
          const f = i / (L - 1), y = H * (.17 + f * .74), R = w0 * (1.12 - f * .95), n = Math.max(4, Math.round((hi ? 9 : 6) * (1 - f * .45))), x0 = lean * (.17 + f * .74), drop = .34 - f * .2
          for (let k = 0; k < n; k++) {
            const A = (k + hash(i * 7 + k) * .5) / n * 6.283 + i * .9, l = R * (.82 + hash(i * 11 + k * 3) * .3), cx = Math.cos(A), sz = Math.sin(A), tilt = drop + (hash(i + k * 5) - .5) * .22, mid = l * .5
            g.card([x0 + cx * mid, y - Math.sin(tilt) * mid, sz * mid], [-sz * l * .36, 0, cx * l * .36], [cx * mid * 1.08, -Math.sin(tilt) * mid * 1.08, sz * mid * 1.08], [cx * .8, .75, sz * .8], [main, second, shade(main, .9)][(i + k) % 3], M.needles, [.52, 1.16])
          }
        }
        g.card([lean, H * .95, 0], [r * .16, 0, 0], [0, H * .07, 0], [0, 1, .3], second, M.needles); g.card([lean, H * .95, 0], [0, 0, r * .16], [0, H * .07, 0], [0, 1, .3], second, M.needles)
      } else if (d.form === 1) {
        const H = h * 1.2, W: [number, number, number] = [lean, H * .74, 0]
        g.loft([{ y: 0, rx: .09, c: accent }, { y: H * .08, rx: .066, c: accent }, { y: H * .3, rx: .05, x: lean * .3 + .015, c: accent }, { y: H * .58, rx: .036, x: lean, c: accent }], { ...sm, wob: j => .9 + hash(j + 4) * .2 }); root(.04, 5)
        for (const [q, t, l] of [[.55, .4, .34], [-.6, 2.5, .34], [.5, 4.4, .3], [-.4, 5.4, .26]]) g.at(lean * .45, H * .34, 0, () => g.cone(.026, H * l, accent, 5), Math.abs(q), t, 0)
        const B = [[.08, .98, -.05, .72, .58, .7, 1], [.72, .7, .22, .7, .5, .62, 0], [-.7, .74, .3, .68, .52, .6, 2], [.05, .66, -.72, .7, .5, .6, 2], [-.1, .6, .72, .6, .42, .55, 0], [.5, .92, -.36, .5, .42, .5, 1], [-.5, 1.0, -.3, .5, .4, .5, 1], [.1, .76, .1, .8, .5, .8, 0]]
        B.slice(0, hi ? 8 : 5).forEach(([x, y, z, a1, b1, c1, t], i) => crown(g, lean + r * x * 1.1, H * (y - .06), r * z * 1.1, r * a1, r * b1, r * c1, t === 1 ? second : t === 2 ? shade(main, .94) : main, hi, i + 1, 1, W))
      } else {
        const L = .1 + c * .25, pt = (t: number) => L * t * t
        g.loft(Array.from({ length: 6 }, (_, i) => ({ y: h * i / 5, x: pt(i / 5), rx: .06 - .004 * i, c: i % 2 ? accent : shade(accent, .85) })), sm)
        for (let i = 0; i < 6; i++) g.loft([{ y: h * (i + .5) / 6, x: pt((i + .5) / 6), rx: .066 - .004 * i, c: shade(accent, .7) }, { y: h * (i + .5) / 6 + .018, x: pt((i + .5) / 6), rx: .058 - .004 * i, c: shade(accent, .7) }], { seg: 8 })
        const fronds = hi ? 10 : 7; for (let i = 0; i < fronds; i++) g.at(L, h, 0, () => {
          const k = (.72 + r) * (i % 2 ? 1 : .82), sp = [[0, 0], [.12, .06], [.26, .05], [.4, -.05], [.52, -.2]], c = i % 2 ? main : second
          g.loft(sp.map(([y, z], q) => ({ y: y * k, z: -z, rx: .012 - q * .002, c: shade(accent, 1.1) })), { seg: 4 })
          const n = hi ? 11 : 6; for (let q = 0; q < n; q++) { const t = .08 + q / n * .9, e = t * 4, a0 = Math.min(3, e | 0), f = e - a0, y = (sp[a0][0] + (sp[a0 + 1][0] - sp[a0][0]) * f) * k, z = -(sp[a0][1] + (sp[a0 + 1][1] - sp[a0][1]) * f), l = .17 * Math.sin(.5 + t * 2.4) * (.8 + r), w2 = hi ? .03 : .055; for (const s of [-1, 1]) { g.leaf([[0, y - w2, z], [0, y + w2, z], [s * l, y + .07, z + .07]], [0, 0, -1], q % 2 ? c : shade(c, 1.14)); g.leaf([[0, y + w2, z], [0, y - w2, z], [s * l, y + .07, z + .07]], [0, 0, -1], shade(c, .85)) } }
        }, 0, i / fronds * Math.PI * 2, -Math.PI / 2 + .1)
        for (let i = 0; i < 3; i++) g.ball(L + Math.cos(i * 2.1) * .06, h - .06, Math.sin(i * 2.1) * .06, .04, .04, .04, '#7a4e30', { seg: 6, rows: 4 })
      }
      return { body: g, headY: 0, height: h + .3 }
    }
    case 'rock': {
      const h = .18 + a * .45, r = .2 + b * .2, n = 1 + Math.round(c * 3)
      if (d.form === 0) {
        for (let i = 0; i < n; i++) { const k = i ? .58 - i * .08 : 1, t = i * 2.3 + 1; boulder(g, i ? Math.cos(t) * r * 1.02 : 0, i ? Math.sin(t) * r * 1.02 : 0, r * k, h * k * (i ? .9 : 1.1), r * k * .86, i === 1 ? shade(main, .92) : main, second, i * 13 + 3, hi) }
        for (let i = 0; i < (hi ? 9 : 2); i++) { const t = i * 1.9, k = r * (1.1 + hash(i) * .5), q = .03 + hash(i + 5) * .035; boulder(g, Math.cos(t) * k, Math.sin(t) * k, q, q * 1.1, q * .85, i % 2 ? main : second, second, i * 5 + 40, false) }
      }
      else for (let i = 0; i < n + 1; i++) { const t = i * 2.4, k = i ? .75 - i * .1 : 1; g.at(i ? Math.cos(t) * r * .7 : 0, 0, i ? Math.sin(t) * r * .7 : 0, () => g.loft([{ y: 0, rx: r * .5 * k, c: main }, { y: h * 1.9 * k, rx: r * .42 * k, c: second }, { y: h * 2.05 * k, rx: r * .3 * k, c: second }], { seg: 6, flat: true }), .05 * i, i) }
      return { body: g, headY: 0, height: h * 2 + .2 }
    }
    case 'crystal': {
      const h = .4 + a * .6, r = .07 + b * .09, n = d.form ? 1 : 5
      g.loft([{ y: 0, rx: .3, c: accent }, { y: .07, rx: .22, c: accent }], { seg: 7, flat: true })
      for (let i = 0; i < n; i++) { const k = i ? .7 - i * .08 : 1, t = i * 1.57 + .5; g.at(i ? Math.cos(t) * .1 : 0, .03, i ? Math.sin(t) * .1 : 0, () => g.loft([{ y: 0, rx: r * k * .8, c: main }, { y: h * k * .7, rx: r * k * 1.15, c: second }, { y: h * k, rx: .003, c: second }], { seg: 6, flat: true }), i ? Math.sin(t) * (.25 + c * .5) : 0, 0, i ? -Math.cos(t) * (.25 + c * .5) : 0) }
      return { body: g, headY: 0, height: h + .2 }
    }
    case 'chest': {
      const h = .2 + a * .14, w = .4 + b * .2
      if (d.form === 0) {
        g.box(0, h / 2, 0, w, h, w * .65, main); for (const x of [-.36, .36]) g.box(x * w, h / 2, 0, .05, h + .02, w * .65 + .03, second)
        g.box(0, h - .005, 0, w * .9, .06, w * .55, accent); if (hi) for (let i = 0; i < 9; i++) g.ball((hash(i) - .5) * w * .7, h + .04, (hash(i + 20) - .5) * w * .4, .045, .03, .045, accent, { seg: 6, rows: 4 })
        g.at(0, h, -w * .325, () => { g.at(0, 0, w * .325, () => g.loft([-1, 1].map(s => ({ y: s * w / 2, rx: w * .325, rz: w * .325, c: main })), { seg: 10 }), 0, 0, Math.PI / 2, [.55, 1, 1]); for (const x of [-.36, .36]) g.at(x * w, 0, w * .325, () => g.loft([-1, 1].map(s => ({ y: s * .025, rx: w * .34, rz: w * .34, c: second })), { seg: 10 }), 0, 0, Math.PI / 2, [.58, 1, 1]) }, -.25 - c * 1.1)
        g.box(0, h * .8, w * .335, .08, .1, .03, accent)
      } else for (let i = 0; i < 14; i++) { const t = i * 2.4, q = Math.sqrt(i / 14) * .24 * (w * 2); g.loft([0, .035].map(y => ({ y: y + (1 - i / 14) * h * .9, x: Math.cos(t) * q, z: Math.sin(t) * q, rx: .075, c: i % 3 ? accent : shade(accent, .85) })), { seg: 8 }) }
      return { body: g, headY: 0, height: h + .4 }
    }
    case 'lamp': {
      const h = .55 + a * .5, r = .025 + b * .035, gl = shade(accent, 1 + c * .3)
      if (d.form === 0) { g.loft([{ y: 0, rx: .12, c: main }, { y: .06, rx: .09, c: main }, { y: .07, rx: r, c: main }, { y: h, rx: r, c: main }], sm); g.box(0, h + .09, 0, .15, .18, .15, gl, 1.25); g.box(0, h - .01, 0, .16, .03, .16, second); g.box(0, h + .22, 0, .25, .08, .25, second, .2) }
      else { for (let i = 0; i < 4; i++) g.at(0, .06, 0, () => g.rod(.045 + r * .3, -.24, .24, main, 6), 0, i * .8, Math.PI / 2 + .12); for (let i = 0; i < 6; i++) g.ball(Math.cos(i * 1.05) * .27, .04, Math.sin(i * 1.05) * .27, .07, .055, .07, second, { seg: 6, rows: 4 }); for (let i = 0; i < 5; i++) g.at(Math.cos(i * 1.257) * .07, .05, Math.sin(i * 1.257) * .07, () => g.loft([{ y: 0, rx: .075, c: '#ff6a1f' }, { y: .1, rx: .08, c: '#ff8a2e' }, { y: h * (.38 + hash(i) * .2), rx: .004, x: .03, c: '#ffb02e' }], { seg: 6 }), 0, i * 1.257); g.loft([{ y: .06, rx: .07, c: '#ffe066' }, { y: .18, rx: .085, c: gl }, { y: h * .72, rx: .004, c: gl }], { seg: 7 }) }
      return { body: g, headY: 0, height: h + .3 }
    }
    case 'bush': {
      const h = .3 + a * .35, r = .2 + b * .16, W: [number, number, number] = [0, h * .4, 0]
      crown(g, 0, h * .5, 0, r, h * .5, r, main, hi, 1, 1.2, W); crown(g, r * .75, h * .36, r * .25, r * .68, h * .38, r * .68, second, hi, 2, .8, W); crown(g, -r * .7, h * .38, r * .3, r * .66, h * .4, r * .66, main, hi, 3, .8, W)
      const n = Math.round(5 + c * 8); for (let i = 0; i < n; i++) { const t = i * 2.4, k = .35 + hash(i) * .5; g.ball(Math.cos(t) * r * (1.32 - k * .5), h * (.35 + k * .6), Math.sin(t) * r * (1.32 - k * .5) + r * .12, d.form ? .042 : .034, d.form ? .024 : .034, d.form ? .042 : .034, i % 3 || !d.form ? accent : '#d8cfb4', { seg: 6, rows: 4 }) }
      return { body: g, headY: 0, height: h + .3 }
    }
    case 'fence': {
      const h = .4 + a * .45, t = .07 + b * .14
      if (d.form === 0) { for (let i = -2; i <= 2; i++) { const y = h * (i % 2 ? .94 : 1); g.box(i * .195, y / 2, 0, .165, y, t, i % 2 ? main : shade(main, .9)); g.box(i * .195, y + .045, 0, .165, .09, t, second, .15) } for (const y of [.28, .7]) g.box(0, h * y, t * .6, .98, .07, .04, second) }
      else if (d.form === 1) { for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) g.box((i - 1) * .32 + (r % 2 ? .08 : -.04), h * (r + .5) / 3, 0, .31, h / 3 - .015, .2 + t, r === 2 ? second : (i + r) % 2 ? main : shade(main, .88)) }
      else if (d.form === 3) { for (let r = 0; r < 2; r++) for (let i = 0; i < 2; i++) g.box((i - .5) * .5 + (r ? .06 : -.06) * (i ? 1 : 1) * 0, (h - .13) * (r + .5) / 2, 0, .49, (h - .13) / 2 - .01, .94, (i + r) % 2 ? main : shade(main, .88)); g.box(0, h - .065, 0, 1.05, .13, 1.02, second) }
      else for (let i = 0; i < 9; i++) g.at((i - 4) * .11, 0, (i % 2 ? .07 : -.07), () => g.loft([{ y: 0, rx: .045 + t * .2, c: main }, { y: h * .85, rx: .04, c: main }, { y: h * 1.1, rx: .003, c: second }], sm), (i % 3 - 1) * .13, 0, (i % 2 ? 1 : -1) * .12)
      if (c > .5) g.box(0, h * .62, t * .5 + .07, .16, .16, .03, accent)
      return { body: g, headY: 0, height: h + .3 }
    }
    case 'box': {
      const h = .26 + a * .3, w = .3 + b * .26, n = 1 + Math.round(c * 2)
      for (let i = 0; i < n; i++) g.at([0, w * .8, .02][i], i === 2 ? h : 0, [0, w * .35, 0][i], () => {
        const k = i ? .72 : 1
        if (d.form === 0) { g.box(0, h * k / 2, 0, w * k, h * k, w * k, main); for (const y of [.09, .91]) g.box(0, h * k * y, 0, w * k + .03, h * .13 * k, w * k + .03, second); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * w * k * .47, h * k / 2, z * w * k * .47, .05, h * k, .05, second); g.box(0, h * k * .5, w * k * .5, .09, .09, .03, accent); for (let q = 0; q < 4; q++) g.at(0, h * k * .5, 0, () => { g.at(0, 0, w * k * .5, () => g.box(0, 0, 0, Math.hypot(w, h * .8) * k * .92, .035, .02, second), 0, 0, q % 2 ? .72 : -.72); for (const x of [-1, 1]) for (const y of [-1, 1]) g.ball(x * w * k * .47, y * h * k * .41, w * k * .5 + .018, .012, .012, .01, '#c7d0d8', { seg: 5, rows: 3 }) }, 0, q * Math.PI / 2) }
        else if (d.form === 1) g.loft([{ y: 0, rx: w * .4 * k, c: main }, { y: h * .22 * k, rx: w * .48 * k, c: second }, { y: h * .32 * k, rx: w * .5 * k, c: main }, { y: h * .9 * k, rx: w * .5 * k, c: second }, { y: h * k, rx: w * .48 * k, c: main }, { y: h * 1.22 * k, rx: w * .4 * k, c: shade(main, .8) }])
        else { for (let q = 0; q < 6; q++) g.ball(Math.cos(q * 1.05) * w * .2 * k, h * .45 * k, Math.sin(q * 1.05) * w * .2 * k, w * .34 * k, h * .48 * k, w * .34 * k, q % 2 ? main : second, { seg: 8, rows: 5 }); g.at(0, h * .85 * k, 0, () => g.rod(.03, 0, .13, accent), .2) }
      }, 0, i * .7)
      return { body: g, headY: 0, height: h * (n > 2 ? 1.8 : 1.1) + .3 }
    }
    case 'ruin': {
      const h = .5 + a * .7, r = .09 + b * .07
      g.box(0, .05, 0, .86, .1, .86, dark)
      if (d.form === 0) for (let i = 0; i < 4; i++) { const x = i % 2 ? .28 : -.28, z = i > 1 ? .28 : -.28, k = i ? 1 - c * hash(i * 3 + 1) * .85 : 1; g.at(x, .1, z, () => { g.box(0, .03, 0, r * 2.7, .06, r * 2.7, second); g.loft([{ y: .06, rx: r, c: main }, { y: h * k, rx: r * .88, c: main }], { seg: hi ? 16 : 8, flat: true, wob: j => j % 2 ? .86 : 1 }); g.loft([{ y: .06, rx: r * 1.2, c: second }, { y: .1, rx: r * 1.1, c: second }], sm); if (k <= .75) g.loft([{ y: h * k, rx: r * .86, c: second }, { y: h * k + .07, rx: r * .3, x: .02, c: second }], { seg: 5, flat: true }); if (k > .75) g.box(0, h * k + .03, 0, r * 2.8, .07, r * 2.8, second) }) }
      else { g.box(0, .22, 0, .4, .26, .4, main); g.loft([{ y: .35, rx: .15, c: second }, { y: .35 + h * .5, rx: .19, rz: .13, c: second }, { y: .35 + h * .56, rx: .07, c: second }], sm); g.ball(0, .42 + h * .56 + .06, 0, .12, .14, .12, second, sm); if (c < .6) g.at(.17, .33 + h * .5, 0, () => g.rod(.045, 0, .3, second), .2, 0, -.8) }
      for (let i = 0; i < 5; i++) g.at((hash(i + 15) - .5) * .8, .12, (hash(i + 19) - .5) * .8, () => g.box(0, 0, 0, .1 + hash(i) * .07, .07, .08, i % 2 ? main : second), hash(i) * .4, i * 1.3, .15); for (let i = 0; i < 12; i++) { const t = i * .7, y = .1 + i / 12 * h * .7; g.leaf([[-.28 + Math.cos(t) * r * 1.02, y, -.28 + Math.sin(t) * r * 1.02], [-.28 + Math.cos(t + .5) * r * 1.12, y + .02, -.28 + Math.sin(t + .5) * r * 1.12], [-.28 + Math.cos(t + .25) * r * 1.25, y + .07, -.28 + Math.sin(t + .25) * r * 1.25]], [Math.cos(t), .3, Math.sin(t)], accent) }
      for (let i = 0; i < 4; i++) g.ball((hash(i + 5) - .5) * .7, .1, (hash(i + 9) - .5) * .7, .09, .035, .08, accent, { seg: 6, rows: 4 })
      return { body: g, headY: 0, height: h + .5 }
    }
  }
}
