import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Quaternion, Vector3 } from 'three'

/** Suyak bog‘lanishi: [birinchi suyak, ikkinchi suyak, ikkinchisining ulushi] */
export type Bind = [number, number, number]
export interface Ring { y: number; rx: number; rz?: number; x?: number; z?: number; c: string; b?: Bind | ((x: number) => Bind); n?: number }
interface LoftOpt { seg?: number; flat?: boolean; phase?: number; open?: boolean; /** Aylananing har nuqtasida radiusni o‘zgartiradi: notekis tosh, archa shoxi */ wob?: (j: number, y: number) => number }

const cache = new Map<string, Color>()
const col = (c: string) => { let k = cache.get(c); if (!k) { k = new Color(c); cache.set(c, k) } return k }
/** Soyasi o‘zgargan rang qaysi rangdan chiqqani: sirt naqshi asl rangga qarab tanlanadi. */
const from = new Map<string, string>()
/** Rangni boshqasiga yaqinlashtiradi (quyosh tushgan barg sarg‘ishroq). */
export const tint = (c: string, to: string, k: number) => { const r = '#' + new Color(c).lerp(new Color(to), k).getHexString(); if (r !== c) from.set(r, c); return r }
/** Rangni och (k>1) yoki to‘q (k<1) qiladi. */
export const shade = (c: string, k: number) => {
  const o = new Color(c)
  if (k > 1) o.lerp(new Color('#ffffff'), k - 1); else o.multiplyScalar(k * k)
  const r = '#' + o.getHexString(); if (r !== c) from.set(r, c); return r
}

/** Shakllarni bitta geometriyaga yig‘uvchi. Hamma model shu orqali koddan yasaladi. */
export class Geo {
  private p: number[] = []; private nr: number[] = []; private cl: number[] = []; private bn: number[] = []; private uv: number[] = []; private ix: number[] = []
  private m = new Matrix4(); private stack: Matrix4[] = []
  bind: Bind = [0, 0, 0]
  private mt: number[] = []; private skins: Record<string, number> = {}; private now = 0
  /** Hamma narsaga shu sirt (null: rangiga qarab). */
  force: number | null = null
  base = 0
  /** Qaysi rang qanday sirt ekanini belgilaydi. */
  skin(m: Record<string, number>) { Object.assign(this.skins, m); return this }
  private matOf(c: string) { if (this.force !== null) return this.force; for (let k: string | undefined = c, i = 0; k && i < 5; k = from.get(k), i++) if (k in this.skins) return this.skins[k]; return this.base }
  constructor(public seg = 12) {}

  at(x: number, y: number, z: number, fn: () => void, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1) {
    this.stack.push(this.m.clone())
    const sc = typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s)
    this.m.multiply(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YZX')), sc))
    fn()
    this.m = this.stack.pop()!
    return this
  }

  loft(rings: Ring[], o: LoftOpt = {}) {
    const pieces: Ring[][] = [[]]
    rings.forEach((r, i) => {
      pieces.at(-1)!.push(r)
      const nx = rings[i + 1]
      if (nx && nx.c !== r.c) { pieces.at(-1)!.push({ ...nx, c: r.c }); pieces.push([]) }
    })
    const a = rings[0], z = rings.at(-1)!
    if (!o.open) {
      if (a.rx > .012) pieces.unshift([{ ...a, rx: .0005, rz: .0005 }, a])
      if (z.rx > .012) pieces.push([z, { ...z, rx: .0005, rz: .0005 }])
    }
    for (const q of pieces) if (q.length > 1) this.piece(q, o)
    return this
  }

  private piece(R: Ring[], o: LoftOpt) {
    const seg = o.seg ?? this.seg, v = new Vector3(), pts: Vector3[] = [], cols: Color[] = [], binds: Bind[] = []; this.now = this.matOf(R[0].c)
    for (const r of R) for (let j = 0; j < seg; j++) {
      const t = (j / seg) * Math.PI * 2 + (o.phase ?? 0), e = 2 / (r.n ?? 2), c = Math.cos(t), s = Math.sin(t), wb = o.wob?.(j, r.y) ?? 1
      const x = Math.sign(c) * Math.abs(c) ** e * r.rx * wb, z = Math.sign(s) * Math.abs(s) ** e * (r.rz ?? r.rx) * wb
      pts.push(v.set(x + (r.x ?? 0), r.y, z + (r.z ?? 0)).applyMatrix4(this.m).clone())
      cols.push(col(r.c)); binds.push(typeof r.b === 'function' ? r.b(x) : r.b ?? this.bind)
    }
    const nm = pts.map(() => new Vector3()), tris: number[][] = [], e1 = new Vector3(), e2 = new Vector3()
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) {
      const k = (j + 1) % seg, A = i * seg + j, B = A + seg, C = (i + 1) * seg + k, D = i * seg + k
      for (const t of [[A, B, C], [A, C, D]]) {
        const n = e1.subVectors(pts[t[1]], pts[t[0]]).cross(e2.subVectors(pts[t[2]], pts[t[0]])).clone()
        if (n.lengthSq() < 1e-14) continue
        tris.push(t)
        if (o.flat) { n.normalize(); this.face(t, pts, n, cols, binds) } else t.forEach(q => nm[q].add(n))
      }
    }
    if (o.flat) return
    const off = this.p.length / 3
    pts.forEach((p, i) => this.vert(p, nm[i].normalize(), cols[i], binds[i]))
    for (const t of tris) this.ix.push(off + t[0], off + t[1], off + t[2])
  }
  private face(t: number[], p: Vector3[], n: Vector3, c: Color[], b: Bind[]) {
    const off = this.p.length / 3
    t.forEach(i => this.vert(p[i], n, c[t[0]], b[i])); this.ix.push(off, off + 1, off + 2)
  }
  private vert(p: Vector3, n: Vector3, c: Color, b: Bind) {
    this.p.push(p.x, p.y, p.z); this.nr.push(n.x, n.y, n.z); this.cl.push(c.r, c.g, c.b); this.bn.push(...b); this.mt.push(this.now); this.uv.push(0, 0)
  }

  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, c: string, o: LoftOpt & { rows?: number; n?: number; from?: number } = {}) {
    const rows = o.rows ?? Math.max(4, Math.round(this.seg / 2)), a0 = o.from ?? -Math.PI / 2
    return this.loft(Array.from({ length: rows + 1 }, (_, i) => {
      const a = a0 + (Math.PI / 2 - a0) * (i / rows), k = Math.max(.002, Math.cos(a) ** (2 / (o.n ?? 2)))
      const s = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** (2 / (o.n ?? 2))
      return { x, z, y: y + s * ry, rx: k * rx, rz: k * rz, c, n: o.n }
    }), { open: true, ...o })
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: string, taper = 1) {
    const q = Math.SQRT1_2
    return this.loft([{ x, z, y: y - h / 2, rx: w * q, rz: d * q, c }, { x, z, y: y + h / 2, rx: w * q * taper, rz: d * q * taper, c }], { seg: 4, phase: Math.PI / 4, flat: true })
  }
  /** Uchi (0,len,0) tomonga qaragan konus. */
  cone(r: number, len: number, c: string, seg = 6, rz = r) { return this.loft([{ y: 0, rx: r, rz, c }, { y: len * .55, rx: r * .55, rz: rz * .55, c }, { y: len, rx: .002, c }], { seg }) }
  rod(r: number, y0: number, y1: number, c: string, seg = 6) { return this.loft([{ y: y0, rx: r, c }, { y: y1, rx: r, c }], { seg }) }

  /** Bitta uchburchak yoki to‘rtburchak: barg, latta kabi yupqa narsalar uchun. */
  leaf(p: [number, number, number][], n: [number, number, number], c: string) {
    const off = this.p.length / 3, v = new Vector3(...n).transformDirection(this.m), k = col(c); this.now = this.matOf(c)
    for (const q of p) this.vert(new Vector3(...q).applyMatrix4(this.m), v, k, this.bind)
    this.ix.push(off, off + 1, off + 2); if (p.length > 3) this.ix.push(off, off + 2, off + 3)
    return this
  }
  /** Shoxcha rasmi tushiriladigan to‘rtburchak: markazi c, eni u, bo‘yi v yo‘nalishida. n: yorug‘lik uchun yo‘nalish. */
  card(c: [number, number, number], u: [number, number, number], v: [number, number, number], n: [number, number, number], color: string, mat: number, k: [number, number] = [1, 1]) {
    const off = this.p.length / 3, nn = new Vector3(...n).transformDirection(this.m), q = col(color); this.now = mat
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.vert(new Vector3(c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, c[2] + u[2] * a + v[2] * b).applyMatrix4(this.m), nn, q, this.bind); const o = this.cl.length, s = b > 0 ? k[1] : k[0]; for (let i = 1; i < 4; i++) this.cl[o - i] *= s; this.uv[this.uv.length - 2] = (a + 1) / 2; this.uv[this.uv.length - 1] = (b + 1) / 2 }
    this.ix.push(off, off + 1, off + 2, off, off + 2, off + 3); this.leafy = true
    return this
  }
  leafy = false
  get triangles() { return this.ix.length / 3 }
  build(skinned = false) {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nr), 3))
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.cl), 3))
    g.setAttribute('aMat', new BufferAttribute(new Float32Array(this.mt), 1))
    if (this.leafy) g.setAttribute('aUv', new BufferAttribute(new Float32Array(this.uv), 2))
    if (skinned) g.setAttribute('aBone', new BufferAttribute(new Float32Array(this.bn), 3))
    g.setIndex(this.p.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(this.ix), 1) : new BufferAttribute(new Uint16Array(this.ix), 1))
    g.computeBoundingSphere()
    return g
  }
}
