import { Euler, Matrix4 } from 'three'

/** Bitta skelet, hamma personajga umumiy. Personajning o‘ng qo‘li -x tomonda, yuzi +z ga qaragan. */
export const B = { hips: 0, chest: 1, head: 2, armR: 3, foreR: 4, armL: 5, foreL: 6, legR: 7, shinR: 8, legL: 9, shinL: 10, weapon: 11, cape: 12, footR: 13, footL: 14 } as const
export const BONES = 15, FRAMES = 48
export interface Metrics { hip: number; neck: number; shoulder: number; elbow: number; hand: number; armX: number; legX: number; knee: number; ground: number; /** Qomat: 0 = tik, .3 = bukchaygan */ hunch: number; /** Qo‘llari yonga qancha ochiq */ wide: number; /** Zombi kabi qo‘lini oldinga cho‘zib yuradi */ reach: boolean }
export type AnimId = 'idle' | 'walk' | 'run' | 'attack' | 'shoot' | 'cast' | 'hit' | 'die' | 'jump' | 'dance' | 'cheer' | 'work' | 'sneak'
export const ANIMS: { id: AnimId; name: string; time: number; loop: boolean }[] = [
  { id: 'idle', name: 'Turish', time: 4.2, loop: true }, { id: 'walk', name: 'Yurish', time: 1, loop: true }, { id: 'run', name: 'Yugurish', time: .62, loop: true },
  { id: 'attack', name: 'Zarba', time: .6, loop: false }, { id: 'shoot', name: 'Otish', time: .8, loop: false }, { id: 'cast', name: 'Sehr', time: .9, loop: false },
  { id: 'jump', name: 'Sakrash', time: .9, loop: false }, { id: 'hit', name: 'Zarba yeyish', time: .4, loop: false }, { id: 'die', name: 'Yiqilish', time: 1, loop: false },
  { id: 'dance', name: 'Raqs', time: 1.2, loop: true }, { id: 'cheer', name: 'Quvonish', time: .8, loop: true }, { id: 'work', name: 'Ishlash', time: 1, loop: true }, { id: 'sneak', name: 'Poylash', time: 1.4, loop: true },
]
export const ANIM_ROW = Object.fromEntries(ANIMS.map((a, i) => [a.id, i])) as Record<AnimId, number>

type E3 = [number, number, number]
/** Oyoq kafti qayerda bo‘lishi kerak: z oldinga, y yerdan baland, p uchining egilishi. Son va tizza shundan hisoblab chiqiladi. */
interface Foot { z: number; y: number; p: number }
interface Pose { x: number; fR?: Foot; fL?: Foot; y: number; z: number; tilt: E3; hips: E3; chest: E3; head: E3; aR: E3; aL: E3; eR: E3; eL: E3; lR: E3; lL: E3; kR: number; kL: number; wp: E3; cape: number; pole: boolean }
const { sin, cos, max, abs, PI } = Math
/** Kalit kadrlar orasini silliq to‘ldiradi. */
const key = (t: number, ...k: [number, number][]) => {
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const [a, u] = k[i - 1], [b, v] = k[i], q = (t - a) / (b - a || 1), s = q * q * (3 - 2 * q); return u + (v - u) * s }
  return k.at(-1)![1]
}

const sm = (a: number, b: number, v: number) => { const q = max(0, Math.min(1, (v - a) / (b - a))); return q * q * (3 - 2 * q) }
/** Qadam: S ulushi kaft yerda turadi va gavda ostidan bir tekis orqaga o‘tadi (sirpanmaydi), qolgani havoda. */
function stride(u: number, S: number, A: number, lift: number, off: number, land: number): Foot {
  u -= Math.floor(u)
  if (u < S) { const q = u / S, heel = sm(.62, 1, q); return { z: A - 2 * A * q, y: heel * off * .13, p: -land * (1 - sm(0, .2, q)) + off * heel } }
  const q = (u - S) / (1 - S); return { z: -A * cos(PI * q) - .05 * sin(PI * q) * (1 - q), y: off * .13 * (1 - sm(0, .3, q)) + lift * sin(PI * Math.pow(q, .8)), p: off * (1 - sm(.05, .55, q)) * 1.15 - land * sm(.5, .95, q) }
}
function pose(id: AnimId, t: number): Pose {
  const p = t * PI * 2, s = sin(p), c = cos(p)
  const o: Pose = { x: 0, y: 0, z: 0, tilt: [0, 0, 0], hips: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], aR: [-.1, 0, -.24], aL: [-.05, 0, .26], eR: [-.85, 0, 0], eL: [-.7, 0, 0], lR: [0, 0, -.07], lL: [0, 0, .07], kR: 0, kL: 0, wp: [0, 0, 0], cape: .08, pole: true }
  switch (id) {
    case 'idle': {
      // Og‘irlik bir oyoqqa tushgan, nafas va sekin tebranish
      const b = sin(2 * p - .4), w = sin(p); o.x = -.022 - .012 * w; o.y = -.014 + .004 * b; o.hips = [0, .1 + .02 * w, -.045 - .012 * w]; o.chest = [.03 + .022 * b, -.12 - .02 * w, .05 + .012 * w]
      o.head = [-.05 - .015 * b, .1 + .24 * sin(p + .6) * sm(.1, .9, abs(sin(p * .5))), .015 * w]; o.aR = [-.06 + .025 * b, 0, -.2 - .02 * b]; o.aL = [.02 + .025 * b, 0, .22 + .02 * b]; o.eR = [-.5 - .02 * b, 0, 0]; o.eL = [-.34 - .03 * b, 0, 0]
      o.lR = [0, -.12, -.05]; o.lL = [0, .2, .09]; o.fR = { z: -.02, y: 0, p: 0 }; o.fL = { z: .11, y: 0, p: 0 }; o.wp = [-.35, 0, .1]; o.cape = .09 + .025 * sin(p + 1); break
    }
    case 'walk': {
      // O‘ng tovon t=0 da yerga tegadi
      const a = cos(p - .3), e = sin(p); o.fR = stride(t, .6, .4, .085, .62, .3); o.fL = stride(t + .5, .6, .4, .085, .62, .3)
      o.x = -.028 * e; o.y = -.035 - .02 * cos(2 * p); o.hips = [.03, .11 * c, -.055 * e]; o.chest = [.05 + .012 * cos(2 * p), -.25 * cos(p - .15), .06 * e]; o.head = [-.05 - .015 * cos(2 * p - .5), .13 * c, -.012 * e]
      o.aR = [.06 + .46 * a, 0, -.15]; o.aL = [.06 - .46 * a, 0, .16]; o.eR = [-.42 + .24 * cos(p - .6), 0, 0]; o.eL = [-.42 - .24 * cos(p - .6), 0, 0]; o.wp = [.12 - .8 * (o.aR[0] + o.eR[0]), 0, 0]; o.lR = [0, 0, -.03]; o.lL = [0, 0, .03]; o.cape = .24 + .05 * cos(2 * p - 1); break
    }
    case 'run': {
      const a = cos(p - .2), e = sin(p + .3); o.fR = stride(t, .36, .42, .3, .75, .12); o.fL = stride(t + .5, .36, .42, .3, .75, .12); o.fR.z -= .08; o.fL.z -= .08
      o.x = -.014 * e; o.y = -.03 - .055 * cos(2 * (p - 1.13)); o.hips = [.14, .16 * c, -.05 * e]; o.chest = [.12 + .03 * cos(2 * p - 2), -.42 * cos(p - .12), .06 * e]; o.head = [-.2 - .03 * cos(2 * p - 2.6), .22 * c, 0]
      o.aR = [.12 + .82 * a, 0, -.2]; o.aL = [.12 - .82 * a, 0, .2]; o.eR = [-1.3 + .4 * cos(p - .5), 0, 0]; o.eL = [-1.35 - .4 * cos(p - .5), 0, 0]; o.wp = [.1 - .85 * (o.aR[0] + o.eR[0]), 0, 0]; o.lR = [0, 0, -.02]; o.lL = [0, 0, .02]; o.cape = .72 + .1 * cos(2 * p - 1.4); break
    }
    case 'attack': {
      o.pole = false
      const w = key(t, [0, 0], [.32, 1], [.5, -1], [.65, -1], [1, 0])
      o.aR = [key(t, [0, -.3], [.32, -3], [.5, -.6], [.65, -.45], [1, -.3]), 0, -.2]; o.eR = [key(t, [0, -.5], [.32, -.9], [.5, -.05], [1, -.35]), 0, 0]
      o.z = key(t, [0, 0], [.32, -.07], [.5, .2], [.7, .16], [1, 0]); o.tilt[0] = key(t, [0, 0], [.32, -.12], [.5, .22], [.7, .12], [1, 0]); o.chest = [key(t, [0, 0], [.32, -.26], [.5, .42], [1, 0]), -.75 * w * (w > 0 ? 1 : 1.1), 0]; o.aL = [-.5 * w - .2, 0, .4]; o.eL = [-.8, 0, 0]
      o.lR = [w > 0 ? .25 * w : .5 * w, 0, -.08]; o.lL = [w > 0 ? -.35 * w : -.45 * w, 0, .08]; o.kR = o.kL = .3 * abs(w); o.y = -.05 * abs(w); o.head[1] = .4 * w; o.cape = .3; break
    }
    case 'shoot': {
      o.pole = false
      const d = key(t, [0, 0], [.2, .6], [.6, 1], [.68, 0], [1, 0]), u = key(t, [0, 0], [.18, 1], [.8, 1], [1, 0])
      o.chest[1] = .75 * u; o.head[1] = -.7 * u; o.aR = [-.25 - 1.3 * u, -.55 * u, -.16]; o.eR = [-.35 * (1 - u), 0, 0]; o.aL = [-.25 - 1.25 * u, -.75 * u + .5 * d, .16]; o.eL = [-.3 - 1.1 * d, 0, 0]; o.lR[0] = -.2 * u; o.lL[0] = .25 * u; break
    }
    case 'cast': {
      const u = key(t, [0, 0], [.35, 1], [.75, 1], [1, 0]), f = key(t, [0, 0], [.35, 0], [.5, 1], [.75, 1], [1, 0])
      o.aR = [-.2 - 2.3 * u + .8 * f, 0, -.35]; o.eR = [-.35 - .5 * u + .5 * f, 0, 0]; o.aL = [-.2 - 1.9 * u + .6 * f, 0, .3 + .3 * u]; o.eL = [-.5 * u, 0, 0]; o.chest[0] = -.15 * u + .35 * f; o.head[0] = -.2 * u; o.y = .05 * u - .08 * f; o.kR = o.kL = .25 * f; o.lR[0] = -.2 * f; o.lL[0] = .15 * f; o.wp = [.55 * u, 0, 0]; o.cape = .3 * u; break
    }
    case 'jump': {
      const h = max(0, sin((t - .25) / .5 * PI)) * (t > .25 && t < .75 ? 1 : 0), q = key(t, [0, 0], [.18, 1], [.3, 0], [.72, 0], [.82, 1], [1, 0])
      o.y = .62 * h - .16 * q; o.lR[0] = -.7 * q - .5 * h; o.lL[0] = -.7 * q + .35 * h; o.kR = 1.3 * q + .9 * h; o.kL = 1.3 * q + .5 * h; o.aR = [.6 * q - .4 * h, 0, -.16 - 1.7 * h]; o.aL = [.6 * q - .4 * h, 0, .16 + 1.7 * h]; o.chest[0] = .4 * q - .1 * h; o.cape = .1 + .9 * h; break
    }
    case 'hit': { const k = sin(t * PI); o.hips[0] = -.12 * k; o.chest = [-.35 * k, .3 * k, 0]; o.head[0] = .4 * k; o.aR = [-.5 * k, 0, -.16 - .7 * k]; o.aL = [-.7 * k, 0, .16 + .7 * k]; o.lL[0] = .3 * k; o.kL = .3 * k; break }
    case 'die': {
      const f = key(t, [0, 0], [.18, .08], [.62, 1], [1, 1]), b = t > .62 ? .05 * sin((t - .62) / .38 * PI) : 0
      o.tilt[0] = -PI / 2 * f + b; o.y = .16 * f; o.kR = .9 * key(t, [0, 0], [.25, 1], [.7, .15], [1, .3]); o.kL = .5 * key(t, [0, 0], [.25, 1], [.7, .1], [1, .1]); o.lR[0] = -o.kR * .6; o.aR = [-.4 * f, 0, -.2 - 1.25 * f]; o.aL = [-.2 * f, 0, .2 + 1 * f]; o.eR = o.eL = [-.3, 0, 0]; o.head = [.15 * f, .5 * f, 0]; o.cape = .05; break
    }
    case 'dance': o.y = -.06 * abs(s); o.hips = [0, .35 * s, .1 * s]; o.chest = [0, -.5 * s, -.16 * s]; o.head = [0, .2 * s, .18 * s]; o.aR = [-.9 - .5 * cos(2 * p), 0, -.8 - .4 * s]; o.aL = [-.9 + .5 * cos(2 * p), 0, .8 - .4 * s]; o.eR = [-1.3, 0, 0]; o.eL = [-1.3, 0, 0]; o.kR = .5 * max(0, s) + .1; o.kL = .5 * max(0, -s) + .1; o.lR = [-.45 * max(0, s), 0, -.12]; o.lL = [-.45 * max(0, -s), 0, .12]; o.cape = .3; break
    case 'cheer': { const j = max(0, s); o.y = .2 * j - .06 * (1 - j); o.head[0] = -.2; o.aR = [0, 0, -2.6 - .2 * sin(2 * p)]; o.aL = [0, 0, 2.6 + .2 * sin(2 * p)]; o.eR = [-.3, 0, 0]; o.eL = [-.3, 0, 0]; o.lR[0] = o.lL[0] = -.4 * (1 - j); o.kR = o.kL = .75 * (1 - j); o.wp = [.8, 0, 0]; o.cape = .3 * j + .1; break }
    case 'work': { o.pole = false; const u = key(t, [0, 0], [.45, 1], [.62, 0], [1, 0]); o.aR = [-.75 - 1.7 * u, .25, -.05]; o.aL = [-.75 - 1.5 * u, -.35, .05]; o.eR = [-.25 - .5 * u, 0, 0]; o.eL = [-.35 - .5 * u, 0, 0]; o.chest[0] = .42 - .5 * u; o.lR = [-.15, 0, -.1]; o.lL = [.2, 0, .1]; o.kR = .25; o.y = -.03; o.cape = .3; break }
    case 'sneak': o.y = -.17 + .015 * abs(c); o.hips = [.3, -.1 * s, 0]; o.chest = [.35, .1 * s, 0]; o.head = [-.55, .3 * s, 0]; o.aR = [-.6 - .25 * s, 0, -.25]; o.aL = [-.6 + .25 * s, 0, .25]; o.eR = [-1.2, 0, 0]; o.eL = [-1.2, 0, 0]; o.lR[0] = .45 * s - .75; o.lL[0] = -.45 * s - .75; o.kR = .95 + .4 * max(0, -c); o.kL = .95 + .4 * max(0, c); o.wp = [.7, 0, 0]; o.cape = .25; break
  }
  return o
}

const ANKLE = .07, eu = new Euler(), R = new Matrix4(), T1 = new Matrix4()
const at = (parent: Matrix4, x: number, y: number, z: number, r: E3) => {
  R.makeRotationFromEuler(eu.set(r[0], r[1], r[2], 'YZX')).setPosition(x, y, z)
  return new Matrix4().multiplyMatrices(parent, R).multiply(T1.makeTranslation(-x, -y, -z))
}
/** Bitta kadr uchun hamma suyak matritsasi (dam holatiga nisbatan). */
export function solve(id: AnimId, t: number, m: Metrics, pole: boolean): Matrix4[] {
  const o = pose(id, t), out: Matrix4[] = []
  if (id === 'idle' || id === 'walk' || id === 'run') {
    o.chest[0] += m.hunch; o.head[0] -= m.hunch * .85; o.aR[2] -= m.wide; o.aL[2] += m.wide
    if (m.reach) { o.aR = [-1.45 + o.aR[0] * .15, 0, -.06]; o.aL = [-1.25 + o.aL[0] * .15, 0, .06]; o.eR = o.eL = [-.12, 0, 0]; o.chest[2] += .12; o.head[2] -= .2 }
  }
  const lift = o.y * (o.fR ? m.hip / .8 : m.hip / .5), pitch = [0, 0]
  // Kaft joyidan son va tizza burchagini topadi (ikki bo‘g‘inli oyoq)
  ;[[o.fR, o.lR], [o.fL, o.lL]].forEach(([f, l], i) => {
    if (!f) return
    const F = f as Foot, L = l as E3, kz = Math.min(1.12, m.hip / .8), a = m.hip - m.knee, b = m.knee - ANKLE, dz = F.z * kz - Math.sin(o.hips[1]) * m.legX * (i ? -1 : 1), dy = m.hip + lift - ANKLE - F.y * kz, D = Math.min(a + b - .004, Math.hypot(dz, dy)), k = PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - D * D) / (2 * a * b)))), up = Math.acos(Math.max(-1, Math.min(1, (a * a + D * D - b * b) / (2 * a * D))))
    L[0] = Math.atan2(-dz, dy) - up - o.hips[0]; L[2] -= o.x / m.hip + o.hips[2]; if (i) o.kL = k; else o.kR = k; pitch[i] = F.p - L[0] - k - o.hips[0]
  })
  const root = at(new Matrix4().makeTranslation(o.x, lift, o.z), 0, 0, 0, o.tilt)
  const hips = at(root, 0, m.hip, 0, o.hips), chest = at(hips, 0, m.hip + .08, 0, o.chest)
  out[B.hips] = hips; out[B.chest] = chest; out[B.head] = at(chest, 0, m.neck, 0, o.head)
  out[B.armR] = at(chest, -m.armX, m.shoulder, 0, o.aR); out[B.foreR] = at(out[B.armR], -m.armX, m.elbow, 0, o.eR)
  out[B.armL] = at(chest, m.armX, m.shoulder, 0, o.aL); out[B.foreL] = at(out[B.armL], m.armX, m.elbow, 0, o.eL)
  out[B.legR] = at(hips, -m.legX, m.hip, 0, o.lR); out[B.shinR] = at(out[B.legR], -m.legX, m.knee, 0, [o.kR, 0, 0])
  out[B.legL] = at(hips, m.legX, m.hip, 0, o.lL); out[B.shinL] = at(out[B.legL], m.legX, m.knee, 0, [o.kL, 0, 0])
  out[B.footR] = at(out[B.shinR], -m.legX, ANKLE, 0, [pitch[0], 0, 0]); out[B.footL] = at(out[B.shinL], m.legX, ANKLE, 0, [pitch[1], 0, 0])
  out[B.weapon] = at(out[B.foreR], -m.armX, m.hand, 0, pole && o.pole ? [(id === 'idle' ? 0 : o.wp[0]) - 1.5 - o.aR[0] - o.eR[0] - o.chest[0], 0, 0] : o.wp)
  out[B.cape] = at(chest, 0, m.neck - .1, -.16, [o.cape, 0, 0])
  return out
}
/** Hamma animatsiyani bitta teksturaga yozadi: qator = kadr, har suyakka 3 piksel. */
export function bake(m: Metrics, pole: boolean) {
  const W = BONES * 3, d = new Float32Array(W * FRAMES * ANIMS.length * 4)
  ANIMS.forEach((a, ai) => {
    for (let f = 0; f < FRAMES; f++) solve(a.id, a.loop ? f / FRAMES : f / (FRAMES - 1), m, pole).forEach((M, b) => {
      const e = M.elements
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) d[((ai * FRAMES + f) * W + b * 3 + r) * 4 + k] = e[k * 4 + r]
    })
  })
  return { data: d, width: W, height: FRAMES * ANIMS.length }
}
export const frameRow = (id: AnimId, time: number) => {
  const a = ANIMS[ANIM_ROW[id]], q = time / a.time
  const f = a.loop ? Math.floor((q - Math.floor(q)) * FRAMES) : Math.min(FRAMES - 1, Math.floor(q * FRAMES))
  return ANIM_ROW[id] * FRAMES + Math.max(0, f)
}
