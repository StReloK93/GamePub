import { charModel } from '../domain/models'
import type { CharacterDef } from '../domain/types'
import { B, type Metrics } from './anims'
import { Geo, shade, tint, type Bind, type Ring } from './geo'
import { MAT as M } from './surface'

/** Bosh kattaligi: bo‘y taxminan olti bosh, katta odam nisbati. */
const HS = .6
/** Gavda qismlari keng o‘lchamda yozilgan, shu bilan odam kengligiga keltiriladi. */
const TX = .8, TZ = .8, MAIL = '#767b82', LAME = '#686c73', LEATHER = '#4a3527'
const HUNCH: Partial<Record<CharacterDef['race'], number>> = { orc: .2, zombie: .16, skeleton: .12, bear: .1 }
export const metrics = (d: CharacterDef): Metrics => {
  const r = charModel(d); if (r) { const h = d.body.height, w = d.body.width * h, m = r.m; return { ...m, hip: m.hip * h, neck: m.neck * h, shoulder: m.shoulder * h, elbow: m.elbow * h, hand: m.hand * h, knee: m.knee * h, armX: m.armX * w, legX: m.legX * w } }
  const H = d.body.height, W = d.body.width, hip = .8 * H, neck = hip + .57 * (.35 + .65 * H), shoulder = neck - .085
  return { hip, neck, shoulder, elbow: shoulder - .29 * H, hand: shoulder - .56 * H, armX: .2 * W + .038, legX: .098 * W, knee: hip * .52, ground: 0, hunch: HUNCH[d.race] ?? 0, wide: Math.max(0, W - .95) * .3, reach: d.race === 'zombie' && d.weapon === 'none' }
}
export const isPole = (d: CharacterDef) => d.weapon === 'spear' || d.weapon === 'staff'
export const characterHeight = (d: CharacterDef) => { const r = charModel(d), n = metrics(d).neck; return r ? n + (r.h - r.m.neck) * d.body.height * d.body.head : n + .6 * HS * d.body.head }

const EYE: Partial<Record<CharacterDef['race'], string>> = { elf: '#2f8f5b', cat: '#c9a21d', rabbit: '#a2435c', bear: '#5b3a22' }
const DARK = '#1c1a24', WHITE = '#ffffff'

/** Personajni tavsifidan yasaydi. hi=false: o‘yindagi to‘da uchun yengil shakl. */
export function characterGeometry(d: CharacterDef, hi: boolean) {
  const g = new Geo(hi ? 16 : 8), m = metrics(d), C = d.colors, W = d.body.width, H = d.body.height
  const robot = d.race === 'robot', bony = d.race === 'skeleton', thin = bony ? .62 : 1, sq = robot ? 5 : 2.5
  const fur = d.race === 'cat' || d.race === 'rabbit' || d.race === 'bear'
  g.skin({ [C.main]: M.cloth, [C.second]: M.cloth, [C.pants]: M.cloth, [C.hair]: M.hair, [C.metal]: M.metal, [C.skin]: robot ? M.metal : bony || fur ? M.plain : M.skin, '#7a4e30': M.wood, '#b08555': M.wood, '#38424d': M.metal, '#ff9a2e': M.glow, '#ffe066': M.glow, '#f7c331': M.metal, '#f3f1ea': M.cloth, '#e8c878': M.cloth, [MAIL]: M.mail, [LAME]: M.roof, [LEATHER]: M.leather })
  const small = { seg: hi ? 10 : 6 }, boots = bony && d.outfit === 'bare' ? C.skin : LEATHER
  const chopon = d.outfit === 'chopon', armor = d.outfit === 'armor', bare = d.outfit === 'bare', robe = d.outfit === 'robe', joint = shade(C.pants, .75)

  // Oyoqlar
  for (const [s, u, l, ft] of [[-1, B.legR, B.shinR, B.footR], [1, B.legL, B.shinL, B.footL]] as const) {
    const x = s * m.legX, r = .066 * (.5 + W * .5) * thin, p = bony && bare ? C.skin : C.pants, sh = armor ? C.metal : boots, k = m.knee, h = m.hip
    const mix = (w: number): Bind => [u, l, w]
    g.loft([{ y: .06, rx: r * .82, c: sh, b: [l, ft, .7] as Bind }, { y: k * .32, rx: r * .86, c: sh, b: mix(1) }, { y: k * .66, rx: r * 1.18, z: -.012, c: sh, b: mix(1) }, { y: k * .84, rx: r * 1.04, c: sh, b: mix(1) }, { y: k * .88, rx: r * .98, c: p, b: mix(1) },
      { y: k, rx: r * (robot ? .8 : 1), c: robot ? joint : p, b: mix(.5) }, { y: k * 1.35, rx: r * 1.3, z: .008, c: p, b: mix(0) }, { y: h + .02, rx: r * 1.36, c: p, b: mix(0) }].map(q => ({ ...q, x, n: sq })), small)
    g.bind = [ft, ft, 0]
    if (!(bony && bare)) {
      const bw = .06 * (.6 + W * .4); if (hi) g.ball(x, .014, .045, bw * 1.07, .016, .137, shade(sh, .5), { ...small, rows: 3, n: 3 }); g.bind = [l, l, 0]
      if (!armor && hi) { g.loft([{ y: k * .74, rx: r * 1.26, x, c: shade(sh, .8), b: mix(1) }, { y: k * .86, rx: r * 1.24, x, c: shade(sh, .8), b: mix(1) }, { y: k * .87, rx: r * 1.08, x, c: shade(sh, .8), b: mix(1) }], small); if (hi) { g.bind = [l, l, 0]; for (const q of [.3, .52]) g.loft([{ y: k * q, rx: r * 1.12, x, c: shade(sh, .7), b: mix(1) }, { y: k * (q + .05), rx: r * 1.14, x, c: shade(sh, .7), b: mix(1) }], { ...small, open: true }) } }
      if (armor) { g.bind = [l, l, 0]; g.ball(x, k * 1.0, r * .55, r * .95, r * 1.15, r * .78, C.metal, { ...small, rows: 4 }); g.bind = [u, u, 0]; if (hi) g.loft([{ y: k * 1.16, rx: r * 1.3, x, z: .01, c: C.metal }, { y: k * 1.5, rx: r * 1.5, x, z: .012, c: C.metal }], small) }
    }
    g.bind = [ft, ft, 0]
    g.ball(x, .048, .042, .058 * (.6 + W * .4) * (bony ? .8 : 1), .05, .13, sh, { ...small, rows: 4, n: robot ? 4 : 2.6 })
  }

  // Gavda
  const main = bare ? C.skin : armor ? C.metal : C.main, hip = m.hip, nk = m.neck, w = (bony ? .8 : 1) * W, hB: Bind = [B.hips, B.chest, 0], mid: Bind = [B.hips, B.chest, .5], cB: Bind = [B.chest, B.chest, 0]
  const belt = bare ? C.pants : C.second, T = nk - hip
  g.at(0, 0, 0, () => {
  if (bony && bare) {
    g.loft([{ y: hip - .06, rx: .15 * w, rz: .1, c: C.pants, b: hB }, { y: hip + .06, rx: .17 * w, rz: .11, c: C.pants, b: hB }, { y: hip + .07, rx: .06, c: C.skin, b: mid }, { y: hip + T * .32, rx: .06, c: C.skin, b: cB }], small)
    g.bind = cB
    for (let i = 0; i < 4; i++) g.loft([0, 1, 2, 3].map(j => ({ y: hip + T * (.36 + i * .14) + j * .02, rx: (.17 + .025 * i) * w * [.86, 1, 1, .86][j], rz: (.12 + .01 * i) * [.86, 1, 1, .86][j], c: C.skin })), small)
    g.loft([{ y: hip + T * .35, rx: .13 * w, rz: .085, c: shade(C.skin, .55) }, { y: nk - .06, rx: .2 * w, rz: .1, c: shade(C.skin, .55) }], small)
    g.at(0, nk - .07, 0, () => g.rod(.035, -.25 * w, .25 * w, C.skin, 6), 0, 0, Math.PI / 2)
  } else {
    const rs: Ring[] = [
      { y: hip - .05, rx: .205 * w, rz: .155, c: bare ? C.pants : armor ? C.pants : main, b: hB }, { y: hip + .025, rx: .222 * w, rz: .165, c: belt, b: hB }, { y: hip + .095, rx: .208 * w, rz: .158, c: main, b: mid },
      { y: hip + T * .4, rx: .215 * w, rz: .16, c: main, b: cB }, { y: hip + T * .68, rx: .275 * w, rz: .2, c: main, b: cB }, { y: hip + T * .84, rx: .285 * w, rz: .165, c: main, b: cB }, { y: hip + T * .93, rx: .19 * w, rz: .125, c: main, b: cB }, { y: nk + .005, rx: .1, rz: .095, c: main, b: cB },
    ]
    g.loft(rs.map(q => ({ ...q, n: robot ? 5 : 2.7 })))
    g.bind = cB
    g.loft([{ y: nk - .06, rx: .1, c: robot ? joint : C.skin }, { y: nk + .1, rx: .08, c: robot ? joint : C.skin }], small)
  }
  g.bind = cB
  const fz = .198
  if (!robot && !bony && !bare && d.back !== 'none' && d.back !== 'cape') for (const s of d.back === 'quiver' ? [1] : [-1, 1]) g.at(0, hip + T * .56, 0, () => g.loft([{ y: -.02, rx: .288 * w, rz: .212, c: shade(C.second, .7) }, { y: .02, rx: .288 * w, rz: .212, c: shade(C.second, .7) }], { open: true }), 0, 0, s * .85)
  if (robot) { g.ball(0, hip + T * .62, fz * .9, .075, .075, .03, shade(C.metal, .7), small); g.ball(0, hip + T * .62, fz, .048, .048, .025, C.second, small); for (const s of [-1, 1]) for (const y of [.42, .8]) g.ball(s * .16 * w, hip + T * y, fz * .84, .016, .016, .012, C.metal, { seg: 5, rows: 3 }) }
  if (hi && d.outfit === 'jacket') for (const y of [.3, .48, .66]) for (const s of [-1, 1]) g.ball(s * .1 * w, hip + T * y, fz * .92, .014, .014, .01, C.metal, { seg: 6, rows: 3 })
  if (hi && armor) for (const s of [-1, 1]) for (const y of [.42, .56, .8]) g.ball(s * .19 * w, hip + T * y, fz * .74, .014, .014, .012, C.second, { seg: 5, rows: 3 })
  if (hi && d.outfit === 'tunic') { g.box(0, hip + T * .74, fz * .93, .014, T * .26, .012, shade(C.main, .5)); for (const y of [.66, .76]) for (const s of [-1, 1]) g.at(0, hip + T * y, fz * .96, () => g.box(0, 0, 0, .075, .01, .012, C.second), 0, 0, s * .6) }
  if (robe) { for (const s of [-1, 1]) g.at(s * .045 * w, hip + T * .52, fz * .9, () => g.box(0, 0, 0, .03, T * .8, .018, C.second), .02, 0, s * .03); g.loft([{ y: nk - .06, rx: .165 * w, rz: .145, c: C.second }, { y: nk + .03, rx: .125 * w, rz: .125, c: C.second }], { open: true }) }
  if (armor) {
    // Ko‘krak plastinasi, qorin halqalari, bo‘yin himoyasi
    g.ball(0, hip + T * .66, .075, .235 * w, .13, .15, C.metal, { rows: 6, n: 2.5 }); if (hi) g.box(0, hip + T * .66, .222, .016, .2, .016, shade(C.metal, 1.15))
    for (let i = 0; i < 3; i++) g.loft([{ y: hip + T * (.16 + i * .11), rx: (.232 - i * .002) * w, rz: .176, c: i % 2 ? C.metal : shade(C.metal, .86) }, { y: hip + T * (.25 + i * .11), rx: (.218 + i * .006) * w, rz: .166, c: i % 2 ? C.metal : shade(C.metal, .86) }], { open: true })
    g.loft([{ y: hip + T * .9, rx: .2 * w, rz: .145, c: MAIL }, { y: nk + .035, rx: .118, rz: .112, c: MAIL }], { open: true })
    if (hi) for (const x of [-1, 1]) g.at(x * .17 * w, hip + T * .8, .14, () => g.box(0, 0, 0, .04, T * .22, .02, LEATHER), -.35)
  }
  if (d.outfit === 'jacket') {
    g.loft([{ y: hip + .11, rx: .07 * w, rz: .03, z: .148, c: C.second }, { y: hip + T * .68, rx: .085 * w, rz: .03, z: .168, c: C.second }, { y: hip + T * .92, rx: .06 * w, rz: .03, z: .115, c: C.second }], small)
    g.loft([{ y: nk - .075, rx: .175 * w, rz: .15, c: shade(C.main, 1.15) }, { y: nk + .0, rx: .16 * w, rz: .15, c: shade(C.main, 1.15) }], {})
  }
  if (bare && !bony) g.at(0, hip + T * .56, 0, () => g.loft([{ y: -.035, rx: .29 * w, rz: .21, c: C.second }, { y: .035, rx: .29 * w, rz: .21, c: C.second }], { open: true }), 0, 0, .62)
  if (d.outfit === 'tunic') g.loft([{ y: nk - .06, rx: .13 * w, rz: .125, c: C.second }, { y: nk - .015, rx: .115 * w, rz: .115, c: C.second }], {})
  // Etak
  const skirt = (len: number, r0: number, r1: number, c: string, trim: string) => {
    const leg = (k: number) => (x: number): Bind => [B.hips, x < 0 ? B.legR : B.legL, k * Math.min(1, Math.abs(x) / .09)]
    g.loft([{ y: hip - len, rx: r1 * w, rz: r1 * .86, c: trim, b: leg(.62) }, { y: hip - len + .055, rx: r1 * w * .985, rz: r1 * .85, c, b: leg(.6) }, { y: hip - len * .5, rx: Math.max(.262, (r0 + r1) / 2) * w, rz: (r0 + r1) / 2 * .84, c, b: leg(.35) }, { y: hip - Math.min(len * .3, .05), rx: .25 * w, rz: r0 * .84, c, b: leg(.15) }, { y: hip + .03, rx: r0 * w, rz: r0 * .76, c, b: hB }], { open: true })
  }
  if (d.outfit === 'tunic') skirt(.3 * H, .218, .27, C.main, shade(C.main, .75))
  if (robe) skirt(hip - .09, .22, .33, C.main, C.second)
  if (bare) skirt(.26 * H, bony ? .27 : .215, bony ? .31 : .25, bony ? C.pants : C.pants, C.pants)
  if (armor) { skirt(.34 * H, .222, .27, C.main, shade(C.main, .7)); skirt(.17 * H, .236, .29, LAME, shade(C.metal, .8)) }
  if (chopon) {
    skirt(.5 * H, .226, .32, C.main, C.second); g.bind = cB; const hem = shade(C.main, .72)
    // Yo‘l-yo‘l naqsh, ochiq yoqa va belbog‘
    for (const s of [-1, 1]) for (const [x, z] of [[.08, .198], [.18, .155]]) g.at(s * x * w, hip + T * .5, z, () => g.box(0, 0, 0, .035 * w, T * .74, .022, hem), .02, s * x * 3)
    g.loft([{ y: hip + .1, rx: .035 * w, rz: .03, z: .16, c: '#f3f1ea' }, { y: hip + T * .68, rx: .05 * w, rz: .03, z: .186, c: '#f3f1ea' }, { y: hip + T * .9, rx: .055 * w, rz: .03, z: .128, c: '#f3f1ea' }], small)
    g.bind = hB; g.at(.09, hip - .06, .19, () => g.box(0, 0, 0, .07, .17, .025, C.second), .1, 0, .2)
  }
  g.bind = [B.hips, B.hips, 0]
  // Kamar: to‘qa, xaltacha va halqalar
  if (!(bony && bare)) {
    g.box(0, hip + .06, .168, .095, .075, .025, C.metal); if (hi) g.box(0, hip + .06, .178, .05, .034, .02, shade(C.second, .55))
    g.at(.2 * w, hip + .015, .085, () => { g.ball(0, 0, 0, .055, .062, .042, shade(C.second, .72), { ...small, rows: 4, n: 3.4 }); if (!hi) return; g.box(0, .028, .01, .1, .04, .075, shade(C.second, .9)); g.ball(0, .012, .05, .012, .012, .008, C.metal, { seg: 5, rows: 3 }) }, 0, 1.05)
    if (hi) for (const x of [-.12, .11]) g.box(x * w, hip + .06, .152, .022, .09, .03, shade(C.second, .6))
  }

  if (bare && !bony && !fur) for (const x of [-1, 1]) { g.bind = cB; g.ball(x * .115 * w, hip + T * .7, .085, .125 * w, .08, .105, C.skin, { ...small, rows: 4 }); if (hi) for (const y of [.26, .38, .5]) g.ball(x * .05 * w, hip + T * y, .135, .05 * w, .035, .035, C.skin, { seg: 8, rows: 4 }) }
  }, 0, 0, 0, [TX, 1, TZ])
  // Qo‘llar
  for (const [s, u, l] of [[-1, B.armR, B.foreR], [1, B.armL, B.foreL]] as const) {
    const x = s * m.armX, r = .049 * (.5 + W * .5) * thin, sl = bare ? C.skin : armor ? MAIL : C.main, fo = armor ? C.metal : robe || chopon || d.outfit === 'jacket' ? C.main : C.skin
    const cuff = armor ? C.metal : bare ? C.second : robe || chopon ? C.second : d.outfit === 'jacket' ? shade(C.main, 1.15) : C.skin, mix = (q: number): Bind => [u, l, q], wide = robe ? 1.5 : chopon ? 1.25 : 1
    g.loft([{ y: m.hand + .045, rx: r * .82 * wide, c: cuff, b: mix(1) }, { y: m.hand + .085, rx: r * .95 * wide, c: fo, b: mix(1) }, { y: m.elbow - .08, rx: r * 1.24, c: fo, b: mix(1) }, { y: m.elbow - .03, rx: r * 1.12, c: fo, b: mix(.8) }, { y: m.elbow + .01, rx: r * (robot ? .75 : 1), c: robot ? joint : sl, b: mix(.5) },
      { y: m.elbow + .1, rx: r * 1.3, c: sl, b: mix(0) }, { y: m.shoulder - .03, rx: r * 1.42, c: sl, b: mix(0) }, { y: m.shoulder + .035, rx: r * 1.25, c: sl, b: mix(0) }, { y: m.shoulder + .06, rx: r * .6, c: sl, b: mix(0) }].map(q => ({ ...q, x, n: sq })), small)
    g.bind = [l, l, 0]
    g.ball(x, m.hand - .005, .01, .036 * (.5 + W * .5) * (bony ? .8 : 1), .058, .046, armor ? shade(C.metal, .75) : robot ? joint : C.skin, { ...small, rows: 4 })
    if (hi && !robot) g.ball(x - s * .024, m.hand + .012, .042, .016, .03, .02, armor ? shade(C.metal, .75) : C.skin, { seg: 6, rows: 3 })
    if (hi && !bare && !robot) g.loft([{ x, y: m.hand + .05, rx: r * 1.46 * wide, c: shade(cuff, .8) }, { x, y: m.hand + .085, rx: r * 1.46 * wide, c: shade(cuff, .8) }], { ...small, open: true }); if (d.outfit === 'tunic') g.loft([{ x, y: m.hand + .07, rx: r * 1.44, c: shade(C.second, .8) }, { x, y: m.hand + .17, rx: r * 1.36, c: shade(C.second, .8) }], small)
    g.bind = [u, u, 0]; if (d.outfit === 'tunic' || bare && !bony) g.loft([{ x, y: m.elbow + .055, rx: r * 1.2, c: bare ? C.second : shade(C.main, .8) }, { x, y: m.elbow + .09, rx: r * 1.24, c: bare ? C.second : shade(C.main, .8) }], { ...small, open: true })
    if (armor) { g.ball(x + s * .008, m.shoulder + .01, 0, .084 * (.5 + W * .5), .072, .092, C.metal, { ...small, rows: 5 }); for (const q of hi ? [0, 1] : [0]) g.loft([{ x: x + s * .012, y: m.shoulder - .095 - q * .04, rx: .084 - q * .008, rz: .09 - q * .008, c: shade(C.metal, .9 - q * .1) }, { x: x + s * .012, y: m.shoulder - .035 - q * .04, rx: .09 - q * .006, rz: .098 - q * .006, c: shade(C.metal, .9 - q * .1) }], { ...small, open: true }) }
    if (armor && hi) { g.bind = [l, l, 0]; g.ball(x, m.elbow, -.015, r * 1.25, .05, r * 1.35, C.metal, { ...small, rows: 4 }) }
  }

  g.at(0, 0, 0, () => back(g, d, m, hi), 0, 0, 0, [TX, 1, TZ])
  g.bind = [B.head, B.head, 0]
  g.at(0, m.neck + .31 * HS * d.body.head, .012, () => head(g, d, hi), 0, 0, 0, [HS * d.body.head * (fur || robot ? .9 : .86), HS * d.body.head, HS * d.body.head * .94])
  g.bind = [B.weapon, B.weapon, 0]
  // Qurol +z ga qarab turadi: ichki y = uzunligi, ichki z = zarba tomoni
  g.at(-m.armX, m.hand, .02, () => weapon(g, d, hi), Math.PI / 2, 0, 0, isPole(d) ? [1.1, 1.18, 1.1] : d.weapon === 'bow' ? [1.1, 1.3, 1.2] : d.weapon === 'dagger' ? 1 : [1.05, 1.28, 1.05])
  g.bind = [B.foreL, B.foreL, 0]
  if (d.offhand === 'shield') g.at(m.armX + .09, m.hand + .1, .03, () => {
    const s = { seg: hi ? 18 : 10 }
    g.loft([{ y: -.02, rx: .23, c: shade(C.metal, .85) }, { y: .02, rx: .235, c: C.metal }, { y: .035, rx: .2, c: C.main }, { y: .06, rx: .1, c: C.main }, { y: .062, rx: .075, c: C.second }, { y: .095, rx: .03, c: C.second }], s)
  }, 0, 0, -Math.PI / 2, 1.2)
  if (d.offhand === 'torch') g.at(m.armX, m.hand, .02, () => { g.rod(.026, -.12, .26, '#7a4e30'); g.loft([{ y: .24, rx: .045, c: '#38424d' }, { y: .3, rx: .06, c: '#38424d' }], { seg: 6 }); g.ball(0, .37, 0, .07, .11, .07, '#ff9a2e', { seg: 6, rows: 4 }); g.ball(0, .36, .02, .045, .08, .06, '#ffe066', { seg: 6, rows: 4 }) }, .9)
  return g
}

function back(g: Geo, d: CharacterDef, m: Metrics, hi: boolean) {
  const C = d.colors, W = d.body.width, small = { seg: hi ? 10 : 6 }, y = m.neck
  if (d.back === 'cape') {
    const b = (k: number): Bind => [B.chest, B.cape, k], L = m.neck - m.knee * .7
    g.loft([{ y: y - L, rx: .3 * W, z: -.25, c: C.second, b: b(1) }, { y: y - L + .05, rx: .3 * W, z: -.248, c: C.main, b: b(1) }, { y: y - L * .5, rx: .26 * W, z: -.235, c: C.main, b: b(1) }, { y: y - .12, rx: .22 * W, z: -.19, c: C.main, b: b(.5) }, { y: y - .02, rx: .15 * W, z: -.1, c: C.main, b: b(0) }].map(r => ({ ...r, rz: .022, n: 3 })), { seg: hi ? 12 : 8 })
  }
  g.bind = [B.chest, B.chest, 0]
  if (d.back === 'backpack') {
    g.ball(0, y - .27, -.26, .19 * W, .2, .12, C.second, { ...small, n: 3.4 }); g.ball(0, y - .33, -.36, .12 * W, .09, .05, shade(C.second, .75), { ...small, n: 3.4, rows: 4 })
    g.at(0, y - .04, -.25, () => g.loft([{ y: -.2 * W, rx: .065, c: C.main }, { y: .2 * W, rx: .065, c: C.main }], small), 0, 0, Math.PI / 2)
  }
  if (d.back === 'quiver') g.at(.05, y - .25, -.23, () => {
    g.loft([{ y: -.22, rx: .06, c: C.second }, { y: .2, rx: .08, c: shade(C.second, 1.2) }, { y: .24, rx: .08, c: shade(C.second, 1.2) }], small)
    for (const [x, z] of [[-.03, .02], [.035, .01], [0, -.035]]) { g.at(x, .2, z, () => { g.rod(.009, 0, .16, '#b08555', 4); g.box(0, .17, 0, .05, .08, .012, C.main) }) }
  }, 0, 0, -.45)
  if (d.back === 'wings') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.at(s * .07, y - .2 - i * .06, -.18, () => g.loft([{ y: 0, rx: .035, rz: .02, c: '#f3f1ea' }, { y: .22 - i * .03, rx: .085, rz: .022, c: '#f3f1ea' }, { y: .5 - i * .1, rx: .01, rz: .01, c: '#cfe2ee' }], { seg: 6 }), -.35, 0, -s * (.75 + i * .42))
  if (d.race === 'rabbit' || d.race === 'bear') { g.bind = [B.hips, B.hips, 0]; g.ball(0, m.hip + .04, -.2, .075, .075, .075, d.race === 'rabbit' ? '#ffffff' : C.skin, small) }
  if (d.race === 'cat') { const b: Bind = [B.hips, B.hips, 0]; g.loft([[.0, -.13, .045], [.02, -.24, .05], [.12, -.34, .052], [.26, -.37, .05], [.38, -.32, .045], [.44, -.28, .02]].map(([h, z, r], i) => ({ y: m.hip + h, z, rx: r, c: i > 3 ? shade(C.skin, 1.45) : C.skin, b })), small) }
}

function head(g: Geo, d: CharacterDef, hi: boolean) {
  const C = d.colors, S = { seg: hi ? 20 : 10 }, sm = { seg: hi ? 10 : 6, rows: hi ? 6 : 4 }, H = C.hair, sk = C.skin, race = d.race
  const covered = d.hat !== 'none' && d.hat !== 'crown'
  if (race === 'robot') {
    g.ball(0, 0, 0, .27, .24, .245, sk, { ...S, n: 6, rows: 8 }); g.ball(0, .015, .2, .215, .115, .065, DARK, { ...sm, n: 5 })
    for (const s of [-1, 1]) { g.ball(s * .09, .02, .255, .045, .05, .02, C.metal === sk ? '#7fd6e8' : C.metal, sm); g.at(s * .27, 0, 0, () => g.loft([{ y: 0, rx: .085, c: C.main }, { y: .05, rx: .065, c: C.main }], sm), 0, 0, -s * Math.PI / 2) }
    if (!covered) { g.rod(.014, .2, .4, C.second); g.ball(0, .42, 0, .045, .045, .045, C.main, sm) }
    g.box(0, -.15, .235, .16, .025, .03, C.second)
  } else {
    const orc = race === 'orc', furry = race === 'cat' || race === 'rabbit' || race === 'bear', zom = race === 'zombie', bony = race === 'skeleton'
    // Bosh shakli
    g.loft((furry ? [[-.27, .06, .07], [-.25, .15, .14], [-.19, .215, .205], [-.09, .268, .25], [.02, .286, .268], [.13, .27, .262], [.21, .205, .215], [.262, .11, .12], [.28, .01, .01]] : [[-.285, .05, .06], [-.265, orc ? .15 : .105, .115], [-.2, orc ? .225 : bony ? .13 : .175, .185], [-.1, orc ? .25 : bony ? .185 : .22, .225], [.02, .245, .24], [.13, .25, .255], [.21, .2, .215], [.262, .11, .12], [.28, .01, .01]]).map(([y, rx, rz]) => ({ y, rx, rz, c: sk, n: 2.25, z: y < -.18 ? .045 : y < -.05 ? .02 : 0 })), S)
    for (const s of [-1, 1]) {
      if (bony) { g.ball(s * .1, 0, .222, .075, .08, .045, DARK, sm); g.ball(s * .1, 0, .262, .022, .026, .012, d.colors.metal === '#8b97a3' ? '#ff6a4d' : d.colors.metal, sm) }
      else {
        // Chuqur ko‘z kosasi, kichik ko‘z, qovog‘i va jiddiy qosh
        const E = furry ? .115 : .092, z = furry ? .245 : .212, iris = zom ? '#e8e2b0' : orc ? '#d98a1e' : EYE[race] ?? '#4a3524'
        g.ball(s * E, .004, z - .01, .062, .046, .026, shade(sk, .62), sm)
        g.ball(s * E, .002, z + .006, .034, .02, .018, zom ? '#cfcab0' : hi ? '#d8d0c0' : DARK, sm)
        if (hi) { g.ball(s * E, .002, z + .02, .014, .017, .008, iris, sm); g.ball(s * E, .002, z + .026, .006, .008, .004, '#0d0c12', { seg: 5, rows: 3 }) }
        if (hi) g.at(s * E, .03, z + .012, () => g.box(0, 0, 0, .085, .018, .03, shade(sk, .8)), -.25, 0, s * .2)
        g.at(s * (E + .004), .062, z + .008, () => g.box(0, 0, 0, .105, .024, .032, furry || zom || orc ? shade(sk, .6) : shade(H, .8)), -.2, 0, s * (orc ? .3 : .2))
        if (hi && !furry) { g.ball(s * .105, -.065, .13, .066, .055, .076, sk, sm) }
      }
      if (race === 'human' || zom) g.ball(s * .248, -.02, -.01, .024, .056, .038, sk, sm)
      if (race === 'elf' || orc) g.at(s * .23, -.02, -.01, () => g.cone(.05, orc ? .15 : .2, sk, hi ? 8 : 5, .025), 0, s * .35, -s * (orc ? 1.35 : 1))
      if (race === 'cat') g.at(s * .17, .17, -.01, () => { g.cone(.1, .22, sk, hi ? 10 : 5, .055); g.at(0, .01, .03, () => g.cone(.06, .15, '#f3a3a8', 5, .035)) }, 0, 0, -s * .32)
      if (orc) g.at(s * .085, -.17, .215, () => g.cone(.016, .07, '#cfc3a0', 5), .15, 0, -s * .12)
      if (race === 'rabbit') g.at(s * .1, .22, -.03, () => { g.loft([{ y: 0, rx: .05, rz: .03, c: sk }, { y: .22, rx: .075, rz: .035, c: sk }, { y: .42, rx: .055, rz: .03, c: sk }, { y: .5, rx: .012, c: sk }], sm); g.at(0, .03, .022, () => g.loft([{ y: 0, rx: .025, rz: .015, c: '#f3a3a8' }, { y: .2, rx: .045, rz: .018, c: '#f3a3a8' }, { y: .4, rx: .015, rz: .01, c: '#f3a3a8' }], sm)) }, s > 0 ? -.05 : -.2, 0, -s * (s > 0 ? .34 : .12))
      if (race === 'bear') { g.ball(s * .2, .23, -.02, .085, .085, .05, sk, sm); g.ball(s * .2, .23, .015, .05, .05, .03, shade(sk, 1.35), sm) }
      if (race === 'rabbit') g.ball(s * .04, -.1, .245, .055, .048, .05, shade(sk, 1.2), sm)
      if (race === 'cat') { g.ball(s * .045, -.09, .245, .055, .042, .035, shade(sk, 1.6), sm); if (hi) for (const k of [-.02, .015]) g.at(s * .12, -.085 + k, .235, () => g.rod(.004, 0, .15, WHITE, 3), 0, s * -.4, -s * (1.55 + k * 6)) }
    }
    if (race === 'bear') { g.ball(0, -.085, .235, .115, .085, .09, shade(sk, 1.4), sm); g.ball(0, -.045, .315, .042, .03, .022, DARK, sm) }
    else if (zom) { g.ball(0, -.05, .262, .03, .028, .03, shade(sk, .85), sm); g.box(0, -.15, .23, .15, .045, .025, '#3a1f24'); for (const x of [-.045, .02]) g.box(x, -.137, .245, .025, .02, .012, '#f4f0dc'); g.at(-.13, .15, .21, () => g.box(0, 0, 0, .13, .018, .02, '#7a2d3b'), -.6, -.5, .5) }
    else if (furry) g.ball(0, -.06, .278, .024, .017, .015, '#d1607a', sm)
    else if (bony) { g.ball(0, -.085, .248, .022, .032, .02, DARK, sm); g.box(0, -.175, .2, .17, .05, .04, shade(sk, .9)); for (let i = -2; i <= 2; i++) g.box(i * .032, -.175, .222, .007, .05, .01, DARK) }
    else {
      // Burun, lab va iyak
      const nw = orc ? 1.5 : 1; g.loft([{ y: -.09, rx: .036 * nw, rz: .03, z: .232, c: sk }, { y: -.07, rx: .038 * nw, rz: .04, z: .242, c: sk }, { y: -.02, rx: .024 * nw, rz: .03, z: .23, c: sk }, { y: .045, rx: .02, rz: .022, z: .218, c: sk }], sm)
      if (d.beard === 'none' || d.beard === 'moustache') { g.box(0, -.142, .208, orc ? .13 : .095, .012, .024, shade(sk, .5)); if (hi) { g.ball(0, -.158, .204, .045, .014, .018, tint(sk, '#8a3b34', .3), sm); g.ball(0, -.128, .206, .045, .01, .016, tint(sk, '#8a3b34', .22), sm) } }
      g.ball(0, -.235, .15, orc ? .08 : .055, .042, .05, sk, sm)
    }
    if (d.beard !== 'none' && !furry && !bony) {
      if (d.beard !== 'short') for (const s of [-1, 1]) g.at(s * .01, -.095, .262, () => g.cone(.032, .13, H, 6, .025), .1, 0, -s * 1.85)
      if (d.beard !== 'moustache') g.loft((d.beard === 'long' ? [[-.62, .01, .01], [-.5, .07, .045], [-.34, .135, .085], [-.2, .215, .13], [-.08, .262, .14], [0, .272, .07]] : [[-.32, .06, .05], [-.27, .15, .1], [-.17, .235, .14], [-.07, .272, .12], [.0, .28, .06]]).map(([y, rx, rz]) => ({ y, rx, rz, z: y < -.3 ? .15 : .115, c: H })), sm)
      if (d.beard !== 'moustache') g.box(0, -.135, .262, .075, .016, .012, shade(H, .5))
    }
  }

  // Soch
  const cap = (y0: number, k = .9) => g.ball(0, .05, -.03, .305 * k, .285 * k, .283 * k, H, { ...S, rows: hi ? 8 : 5, from: Math.asin(Math.max(-1, y0 / .285)) })
  if (d.hair !== 'none') {
    if (!covered) {
      if (d.hair === 'mohawk') for (let i = 0; i < 6; i++) { const a = -.5 + i * .42; g.at(0, Math.cos(a) * .24, -Math.sin(a) * .24, () => g.cone(.05, .2 - Math.abs(i - 2) * .02, H, 6, .1), -a) }
      else cap(d.hair === 'short' || d.hair === 'spiky' ? -.05 : -.16)
      if (hi && d.hair !== 'mohawk' && d.hair !== 'curly') for (let i = 0; i < 14; i++) { const a = -2.5 + i * 5 / 13, q = i * 7 % 5 / 5; if (Math.abs(a) < 1.25) continue; g.at(Math.sin(a) * .25, .03 - q * .03, -.045 + Math.cos(a) * .24, () => g.cone(.055, .15 + q * .06, i % 2 ? H : shade(H, 1.14), 5, .03), 0, a + Math.PI / 2, -2.75 + (Math.abs(a) < 1 ? .15 : 0)) }
      if (d.hair === 'short') g.at(.05, .2, .14, () => g.ball(0, 0, 0, .17, .07, .1, H, sm), .55, .25, -.2)
      if (d.hair === 'spiky') for (const [x, z, a, b] of [[0, .16, .75, 0], [-.13, .11, .55, .5], [.13, .11, .55, -.5], [0, 0, .1, 0], [-.16, -.03, 0, .75], [.16, -.03, 0, -.75], [-.08, -.15, -.65, .3], [.08, -.15, -.65, -.3], [0, -.24, -1.2, 0]]) g.at(x, .22 - (x * x + z * z) * 1.4, z - .02, () => g.cone(.095, .22, H, hi ? 7 : 5), a, 0, b)
      if (d.hair === 'curly') for (const [x, y, z] of [[0, .28, .08], [-.15, .24, .1], [.15, .24, .1], [-.24, .12, .04], [.24, .12, .04], [-.17, .26, -.08], [.17, .26, -.08], [0, .3, -.1], [-.25, .06, -.12], [.25, .06, -.12], [-.13, .1, -.26], [.13, .1, -.26], [0, .22, -.24], [-.2, -.06, -.17], [.2, -.06, -.17], [0, -.05, -.26]]) g.ball(x, y, z, .105, .1, .105, H, sm)
      if (d.hair === 'long' || d.hair === 'tail') g.at(-.06, .19, .14, () => g.ball(0, 0, 0, .19, .06, .1, H, sm), .6, -.2, .22)
    } else if (d.hair !== 'mohawk') g.loft([[-.14, .255], [0, .268], [.08, .268]].map(([y, r]) => ({ y, rx: r, rz: r * .92, z: -.045, c: H })), { ...S, open: true })
    if (d.hair === 'long') g.loft([[-.48, .16, .04], [-.4, .225, .075], [-.2, .285, .13], [0, .3, .17], [.1, .27, .15]].map(([y, rx, rz]) => ({ y, rx, rz, z: -.15, c: H })), S)
    if (d.hair === 'tail') { g.ball(0, .12, -.32, .07, .07, .07, C.second, sm); g.loft([[-.36, .01, -.42], [-.2, .07, -.45], [-.02, .095, -.42], [.1, .07, -.36], [.15, .03, -.3]].map(([y, rx, z]) => ({ y, rx, z, c: H })), sm) }
  }

  // Bosh kiyim
  const M = C.metal
  if (d.hat === 'helmet' || d.hat === 'horned') {
    // Sharqona dubulg‘a: cho‘qqili gumbaz, burun himoyasi, zirh to‘r yoqa
    const spike = d.hat === 'helmet'
    g.loft([[.05, .292], [.13, .288], [.21, .235], [.285, .15], [.34, spike ? .07 : .06], [.4, spike ? .026 : .01], ...(spike ? [[.5, .012], [.57, .002]] : [])].map(([y, q]) => ({ y, rx: q, c: M })), S)
    g.loft([{ y: .045, rx: .302, c: shade(M, .7) }, { y: .1, rx: .3, c: shade(M, .7) }], { ...S, open: true })
    g.box(0, -.02, .275, .034, .17, .02, shade(M, .8)); if (hi) for (let i = 0; i < 12; i++) { const a = i * .5236; g.ball(Math.sin(a) * .302, .073, Math.cos(a) * .302, .01, .01, .01, C.second, { seg: 5, rows: 3 }) }
    g.loft([{ y: -.4, rx: .34, rz: .27, z: -.09, c: MAIL }, { y: -.22, rx: .285, rz: .25, z: -.085, c: MAIL }, { y: .06, rx: .285, rz: .26, z: -.03, c: MAIL }], { ...S, open: true })
    if (spike) { if (hi) g.at(0, .5, -.01, () => g.loft([{ y: -.2, rx: .028, z: -.13, c: C.main }, { y: -.08, rx: .04, z: -.09, c: C.main }, { y: .02, rx: .012, z: 0, c: C.main }], sm)) }
    else for (const s of [-1, 1]) g.loft([[.12, .28, .062], [.16, .38, .055], [.25, .45, .042], [.36, .46, .024], [.43, .44, .004]].map(([y, x, r]) => ({ y, x: s * x, rx: r, c: y > .3 ? '#fff8e2' : '#d9c9a5' })), sm)
  }
  if (d.hat === 'hood') { g.ball(0, .03, -.13, .32, .335, .3, C.main, { ...S, rows: hi ? 8 : 5, from: -1.0 }); g.at(0, .24, -.24, () => g.cone(.15, .22, C.main, hi ? 10 : 6), -1.35); g.at(0, .02, .03, () => g.loft([{ y: 0, rx: .3, rz: .32, c: shade(C.main, .75) }, { y: .05, rx: .275, rz: .3, c: shade(C.main, .75) }], { ...S, open: true }), 1.25) }
  if (d.hat === 'wizard') g.at(0, .05, -.02, () => { g.loft([{ y: .1, rx: .43, c: C.main }, { y: .125, rx: .43, c: C.main }, { y: .14, rx: .33, c: C.second }, { y: .2, rx: .315, c: C.main }, { y: .42, rx: .2, z: -.02, c: C.main }, { y: .62, rx: .1, z: -.08, c: C.main }, { y: .72, rx: .04, z: -.17, c: C.main }, { y: .74, rx: .008, z: -.22, c: C.main }], S); g.box(0, .17, .325, .08, .075, .02, C.metal) }, -.16)
  if (d.hat === 'crown') { g.loft([{ y: .17, rx: .262, rz: .25, c: '#f7c331' }, { y: .26, rx: .275, rz: .262, c: '#f7c331' }], { ...S, open: true }); g.loft([{ y: .26, rx: .245, rz: .232, c: '#d79a1c' }, { y: .17, rx: .24, rz: .23, c: '#d79a1c' }], { ...S, open: true }); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + Math.PI / 2; g.at(Math.cos(a) * .262, .25, Math.sin(a) * .25, () => { g.cone(.055, .12, '#f7c331', 4, .03); g.ball(0, .125, 0, .022, .022, .022, i % 2 ? '#e4574a' : '#7fd6e8', { seg: 5, rows: 4 }) }, 0, Math.PI / 2 - a) } }
  if (d.hat === 'doppi') {
    // To‘rt qirrali do‘ppi, oq qalampir gullari bilan
    const k = '#1d1b26'; g.loft([{ y: .12, rx: .3, rz: .285, c: k }, { y: .2, rx: .298, rz: .283, c: WHITE }, { y: .215, rx: .296, rz: .281, c: k }, { y: .3, rx: .262, rz: .25, c: k }, { y: .355, rx: .03, rz: .03, c: k }].map(r => ({ ...r, n: 3.6 })), S)
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.at(Math.sin(a) * .288, .235, Math.cos(a) * .273, () => { g.ball(0, .015, 0, .055, .028, .02, WHITE, sm); g.at(.045, .035, 0, () => g.cone(.02, .05, WHITE, 5), 0, 0, -1) }, 0, a); g.at(Math.sin(a) * .15, .325, Math.cos(a) * .15, () => g.ball(0, 0, 0, .06, .012, .025, WHITE, sm), 0, a + .5) }
  }
  if (d.hat === 'pirate') {
    const k = '#20242b'; g.ball(0, .12, -.01, .31, .2, .29, k, { ...S, rows: 5, from: 0 })
    g.loft([{ y: .1, rx: .47, rz: .3, c: k }, { y: .16, rx: .5, rz: .32, c: C.metal }, { y: .175, rx: .49, rz: .31, c: k }], S); g.at(0, .21, .27, () => g.loft([{ y: -.06, rx: .36, rz: .025, c: k }, { y: .08, rx: .3, rz: .025, c: k }, { y: .17, rx: .1, rz: .02, c: k }], sm), -.2)
    g.ball(0, .26, .285, .05, .048, .025, WHITE, sm); for (const s of [-1, 1]) g.ball(s * .018, .262, .308, .012, .014, .008, DARK, { seg: 5, rows: 4 })
  }
  if (d.hat === 'straw') { const k = '#e8c878'; g.loft([{ y: .13, rx: .5, rz: .48, c: k }, { y: .16, rx: .48, rz: .46, c: k }, { y: .165, rx: .315, c: C.main }, { y: .225, rx: .3, c: k }, { y: .34, rx: .255, c: k }, { y: .375, rx: .18, c: k }], S) }
}

function weapon(g: Geo, d: CharacterDef, hi: boolean) {
  const C = d.colors, M = C.metal, wood = '#7a4e30', s = { seg: hi ? 8 : 5 }
  switch (d.weapon) {
    case 'sword':
      g.rod(.025, -.09, .08, wood); g.ball(0, -.11, 0, .035, .035, .035, C.second, { seg: 6, rows: 4 }); g.box(0, .09, 0, .05, .04, .22, C.second)
      g.loft([{ y: .1, rx: .018, rz: .05, c: M }, { y: .6, rx: .016, rz: .045, c: M }, { y: .72, rx: .002, rz: .002, c: M }], { seg: 4, flat: true }); g.box(0, .32, 0, .042, .4, .014, shade(M, .8)); g.ball(0, .09, 0, .034, .034, .034, C.main, { seg: 6, rows: 4 }); for (const z of [-1, 1]) g.ball(0, .1, z * .115, .03, .03, .03, C.second, { seg: 6, rows: 4 }); for (let i = 0; i < 4; i++) g.rod(.029, -.075 + i * .036, -.058 + i * .036, shade(C.second, .6), 6); break
    case 'axe':
      g.rod(.025, -.16, .5, wood); g.loft([{ y: .24, rx: .012, rz: .03, z: .16, c: shade(M, 1.3) }, { y: .27, rx: .02, rz: .07, z: .115, c: M }, { y: .36, rx: .03, rz: .09, z: .045, c: M }, { y: .45, rx: .02, rz: .07, z: .115, c: M }, { y: .5, rx: .012, rz: .03, z: .16, c: M }], { seg: 8 }); break
    case 'dagger':
      g.rod(.025, -.07, .06, wood); g.box(0, .07, 0, .045, .035, .14, C.second); g.loft([{ y: .08, rx: .016, rz: .045, c: M }, { y: .28, rx: .014, rz: .04, c: M }, { y: .38, rx: .002, rz: .002, c: M }], { seg: 4, flat: true }); break
    case 'club':
      g.loft([{ y: -.15, rx: .03, c: wood }, { y: .2, rx: .045, c: wood }, { y: .5, rx: .1, c: wood }, { y: .6, rx: .06, c: wood }], s); for (let i = 0; i < 6; i++) g.at(Math.cos(i * 1.05) * .07, .36 + i % 2 * .12, Math.sin(i * 1.05) * .07, () => g.cone(.022, .07, M, 4), 0, -i * 1.05, -1.4); break
    case 'hammer':
      g.rod(.03, -.18, .5, wood); g.at(0, .5, 0, () => { g.loft([{ y: -.18, rx: .11, c: shade(M, .85) }, { y: -.12, rx: .12, c: M }, { y: .12, rx: .12, c: shade(M, .85) }, { y: .18, rx: .11, c: shade(M, .85) }].map(r => ({ ...r, n: 4 })), s) }, Math.PI / 2); break
    case 'pickaxe':
      g.rod(.026, -.18, .5, wood); g.loft([{ y: .33, z: .3, rx: .004, c: M }, { y: .4, z: .2, rx: .025, c: M }, { y: .46, z: .1, rx: .035, c: M }, { y: .49, z: 0, rx: .04, c: M }], { seg: 5 })
      g.loft([{ y: .33, z: -.3, rx: .004, c: M }, { y: .4, z: -.2, rx: .025, c: M }, { y: .46, z: -.1, rx: .035, c: M }, { y: .49, z: 0, rx: .04, c: M }], { seg: 5 }); break
    case 'spear':
      g.rod(.022, -.55, .72, wood); g.loft([{ y: .7, rx: .02, rz: .03, c: C.second }, { y: .74, rx: .025, rz: .065, c: M }, { y: .98, rx: .002, c: M }], { seg: 4, flat: true }); break
    case 'staff':
      g.rod(.026, -.58, .6, wood); g.loft([{ y: .55, rx: .03, c: C.second }, { y: .63, rx: .06, c: C.second }], s)
      g.ball(0, .73, 0, .09, .11, .09, M, { seg: 6, rows: 4, flat: true }); break
    case 'bow': {
      const n = hi ? 9 : 7
      g.loft(Array.from({ length: n }, (_, i) => { const y = -.44 + .88 * i / (n - 1), k = Math.abs(y) / .44; return { y, z: -.2 * k * k, rx: .026 - .014 * k, c: k < .2 ? C.second : wood } }), { seg: 5 })
      g.at(0, 0, -.195, () => g.rod(.005, -.43, .43, '#f3f1ea', 3)); break
    }
  }
}
