import * as THREE from 'three'
import type { CharacterDef } from '../domain/types'
import { bake, BONES, frameRow, type AnimId } from './anims'
import { detail, dress, dressModel, modelMaterial, softMaterial, styleKey } from './surface'
import { hullMaterial, LINE, ST } from './style'
import { B, type Metrics } from './anims'
import { charModel, OFFHAND_MODEL, WEAPON_MODEL } from '../domain/models'
import { characterGeometry, isPole, metrics } from './character'
import { model, modelGeo, type Model } from './models'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler()

/** Har kadrda qaytadan to‘ldiriladigan nusxalar: bir turdagi hamma narsa bitta chizish buyrug‘ida. */
export class Batch {
  mesh: THREE.InstancedMesh
  declare protected depthMat?: THREE.Material
  /** Soya uchun alohida material (barglar shakli bilan tushsin). */
  shadeWith(m: THREE.Material) { this.depthMat = m; this.mesh.customDepthMaterial = m; return this }
  n = 0
  /** Kontur qalinligi 0..1: olomon ko‘payganda ingichkalashib yo‘qoladi */ line = 1; private hull?: { mat: THREE.ShaderMaterial; geos: THREE.BufferGeometry[]; ms: THREE.InstancedMesh[] }
  /** Anime uslubida qora kontur (har to‘daga bitta qo‘shimcha chizish, protsessorga yuk yo‘q). */
  rim(geos = [this.geo], bones?: THREE.Texture, color?: string) { if (ST.anime) this.hull = { mat: hullMaterial(bones, color), geos, ms: [] }; return this }
  private trace() {
    const h = this.hull; if (!h) return; const on = this.n > 0 && LINE.on && this.line > .05; h.mat.uniforms.uK.value = this.line
    if (on && h.ms[0]?.instanceMatrix !== this.mesh.instanceMatrix) { for (const m of h.ms) this.parent.remove(m); h.ms = h.geos.map(g => { const m = new THREE.InstancedMesh(g, h.mat, 0); m.instanceMatrix = this.mesh.instanceMatrix; m.frustumCulled = false; this.parent.add(m); return m }) }
    for (const m of h.ms) { m.count = this.n; m.visible = on }
  }
  constructor(protected parent: THREE.Object3D, public geo: THREE.BufferGeometry, protected mat: THREE.Material, protected cap = 32, protected cast = true, protected colored = false) { this.mesh = this.make() }
  protected make() {
    const m = new THREE.InstancedMesh(this.geo, this.mat, this.cap)
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = this.cast; m.receiveShadow = this.cast; m.count = 0; if (this.depthMat) m.customDepthMaterial = this.depthMat
    if (this.colored) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3)
    this.parent.add(m); return m
  }
  protected grow() { const o = this.mesh; this.cap *= 2; this.mesh = this.make(); this.mesh.instanceMatrix.array.set(o.instanceMatrix.array); if (o.instanceColor) { this.mesh.instanceColor ??= new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3).fill(1), 3); this.mesh.instanceColor.array.set(o.instanceColor.array) } this.mesh.renderOrder = o.renderOrder; this.parent.remove(o); o.dispose() }
  begin() { this.n = 0 }
  put(x: number, y: number, z: number, rot = 0, sx = 1, sy = sx, sz = sx, tilt = 0) {
    if (this.n >= this.cap) this.grow()
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(tilt, rot, 0, 'YXZ')), S.set(sx, sy, sz)); this.mesh.setMatrixAt(this.n, M); return this.n++
  }
  /** Qiya yerga yopishib yotadigan yassi belgi: gx, gz — yerning qiyaligi. */
  lay(x: number, y: number, z: number, g: [number, number], rot: number, sx: number, sz = sx) {
    if (this.n >= this.cap) this.grow()
    const c = Math.cos(rot), s = Math.sin(rot), ax = c * sx, az = -s * sx, bx = s * sz, bz = c * sz
    M.set(ax, 0, bx, x, ax * g[0] + az * g[1], 1, bx * g[0] + bz * g[1], y, az, 0, bz, z, 0, 0, 0, 1); this.mesh.setMatrixAt(this.n, M); return this.n++
  }
  matrix(m: THREE.Matrix4) { if (this.n >= this.cap) this.grow(); this.mesh.setMatrixAt(this.n, m); return this.n++ }
  color(i: number, c: THREE.Color) { this.mesh.setColorAt(i, c) }
  end() {
    this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.trace()
    if (!this.n) return
    const a = this.mesh.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 16); a.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
  /** Qo‘zg‘almas narsalar uchun: hammasi eslab qolinadi, har safar faqat ekrandagilari chiziladi. */
  private all: Float32Array | null = null; private tints: Float32Array | null = null
  keep() { this.all = this.n > 5 ? (this.mesh.instanceMatrix.array as Float32Array).slice(0, this.n * 16) : null; this.tints = this.all && this.mesh.instanceColor ? (this.mesh.instanceColor.array as Float32Array).slice(0, this.n * 3) : null }
  cull(sees: (x: number, y: number, z: number) => boolean) {
    const A = this.all, T = this.tints; if (!A) return; const M = this.mesh.instanceMatrix.array as Float32Array, C = this.mesh.instanceColor?.array as Float32Array | undefined; this.n = 0
    for (let i = 0; i < A.length; i += 16) if (sees(A[i + 12], A[i + 13], A[i + 14])) { M.set(A.subarray(i, i + 16), this.n * 16); if (T && C) C.set(T.subarray(i / 16 * 3, i / 16 * 3 + 3), this.n * 3); this.n++ }
    this.end()
  }
  dispose() { if (this.hull) { for (const m of this.hull.ms) this.parent.remove(m); this.hull.mat.dispose(); this.hull = undefined } this.parent.remove(this.mesh); this.mesh.dispose(); this.geo.dispose(); this.mat.dispose() }
}

const SKIN_HEAD = `attribute vec3 aBone; attribute vec4 aFx; uniform highp sampler2D uBones; varying float vFlash;
mat3x4 boneAt(float b,int f){int x=int(b+.5)*3;return mat3x4(texelFetch(uBones,ivec2(x,f),0),texelFetch(uBones,ivec2(x+1,f),0),texelFetch(uBones,ivec2(x+2,f),0));}
mat3x4 boneM;\n`
const BONE = `int fr=int(aFx.x+.5);boneM=boneAt(aBone.x,fr);if(aBone.z>.001)boneM=boneM*(1.-aBone.z)+boneAt(aBone.y,fr)*aBone.z;
if(aFx.w>.01){ int f2=int(aFx.z+.5); mat3x4 b2=boneAt(aBone.x,f2); if(aBone.z>.001) b2=b2*(1.-aBone.z)+boneAt(aBone.y,f2)*aBone.z; boneM=boneM*(1.-aFx.w)+b2*aFx.w; }\n`
/** Jangdagi ajralish: wash – askarlar kiyimi jamoaning bosiq rangiga yaqinlashadi va ochroq bo‘ladi; line – qahramon konturining rangi. */
export interface CrowdLook { wash?: string; line?: string }
function skin(m: THREE.Material, tex: THREE.Texture, lit: boolean, real = false, wash = '') {
  const hi = detail() && !ST.anime, key = styleKey(); m.onBeforeCompile = s => {
    s.uniforms.uBones = { value: tex }
    s.vertexShader = SKIN_HEAD + s.vertexShader
    if (lit) {
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', BONE + 'vFlash=aFx.y;vec3 objectNormal=vec4(normal,0.)*boneM;').replace('#include <begin_vertex>', 'vec3 transformed=vec4(position,1.)*boneM;')
      if (real) dressModel(s, { rim: .34, role: 'unit' }); else dress(s, { rep: 1.3, ground: .8, pat: .6, rim: .3, sat: .46, hi, role: 'unit' })
      if (wash) { s.uniforms.uWash = { value: new THREE.Color(wash) }; s.fragmentShader = 'uniform vec3 uWash;\n' + s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>').replace(/(diffuseColor\.rgb\*=mix\(vec3\(\.62[^;]*;)/, '$1 { float wl=sqrt(dot(diffuseColor.rgb,vec3(.3,.59,.11))); diffuseColor.rgb=mix(diffuseColor.rgb*1.25,uWash*(.3+1.15*wl),.62); }') }
      s.fragmentShader = 'varying float vFlash;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(1.),vFlash);\n#include <opaque_fragment>')
    } else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', BONE + 'vFlash=0.;vec3 transformed=vec4(position,1.)*boneM;')
  }
  m.customProgramCacheKey = () => 'skin' + lit + key + real + !!wash
  return m
}

/** Tayyor personajning tanasi: bo‘yi, eni va boshi surgichlarga moslanadi. */
function bodyGeo(m: Model, d: CharacterDef) {
  const g = modelGeo(m, d.body.width * d.body.height, d.body.height), k = d.body.head - 1
  if (k) { const p = g.getAttribute('position').array as Float32Array, a = p === m.pos ? p.slice() : p, n = charModel(d)!.m.neck * d.body.height; for (let i = 0; i < a.length; i += 3) { const b = m.bone!, w = (b[i] === B.head ? 1 - b[i + 2] : 0) + (b[i + 1] === B.head && b[i + 2] > 0 ? b[i + 2] : 0); if (w) { const q = 1 + k * w; a[i] *= q; a[i + 2] *= q; a[i + 1] = n + (a[i + 1] - n) * q } } g.setAttribute('position', new THREE.BufferAttribute(a, 3)) }
  g.setAttribute('aBone', new THREE.BufferAttribute(m.bone!, 3)); return g
}
/** Qo‘ldagi narsa: bitta suyakka mahkam ulanadi. */
function heldGeo(m: Model, mat: THREE.Matrix4, bone: number) {
  const g = modelGeo(m); g.setAttribute('position', new THREE.BufferAttribute(m.pos.slice(), 3)); const n = new Float32Array(m.pos.length); for (let i = 0; i < n.length; i++) n[i] = m.nor[((i / 3) | 0) * 4 + i % 3] / 127; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.applyMatrix4(mat)
  const b = new Float32Array(n.length); for (let i = 0; i < b.length; i += 3) b[i] = b[i + 1] = bone; g.setAttribute('aBone', new THREE.BufferAttribute(b, 3)); return g
}
const pose = (x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s))
/** O‘z qurolini ushlab turgan modellar: ustiga yana bitta qurol qo‘yilmaydi. */
const OWN_ARMS = new Set(['mitti-shoh', 'trol', 'buqa', 'jin-ovchi'])
function held(d: CharacterDef, m: Metrics, hi: boolean) {
  const s = .55 + .45 * d.body.height * charModel(d)!.h / 1.78, o: { geo: THREE.BufferGeometry; m: Model }[] = [], w = OWN_ARMS.has(d.model!) ? undefined : model(WEAPON_MODEL[d.weapon], hi), h = model(OFFHAND_MODEL[d.offhand], hi)
  if (w) o.push({ m: w, geo: heldGeo(w, pose(-m.armX, m.hand, .02, Math.PI / 2, 0, 0, s), B.weapon) })
  if (h) o.push({ m: h, geo: heldGeo(h, d.offhand === 'shield' ? pose(m.armX + .1, m.hand + .1, .03, 0, Math.PI / 2, 0, s) : pose(m.armX, m.hand, .02, .9, 0, 0, s), B.foreL) }); return o
}
/** Bitta turdagi personajlar to‘dasi. Suyaklar teksturada tayyor, protsessor faqat joyini beradi. */
export class CrowdBatch extends Batch {
  // "declare": make() ota-konstruktor ichida chaqiriladi, qiymat o‘chib ketmasligi kerak
  declare private fx: THREE.InstancedBufferAttribute
  declare private held: { geo: THREE.BufferGeometry; mat: THREE.Material; mesh: THREE.InstancedMesh }[]
  tris: number
  /** Bir turdan ko‘p bo‘lsa yengil uchburchaklar ishlaydi: [geometriya, to‘liq, yengil] */
  private lods: [THREE.BufferGeometry, THREE.BufferAttribute, THREE.BufferAttribute][] = []; private far = false
  constructor(parent: THREE.Object3D, public def: CharacterDef, hi: boolean, cap = 16, look: CrowdLook = {}) {
    const m = metrics(def), real = model(def.model, hi), g = real ? null : characterGeometry(def, hi), b = bake(m, isPole(def))
    const tex = new THREE.DataTexture(b.data, b.width, b.height, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true
    super(parent, real ? bodyGeo(real, def) : g!.build(true), skin(real ? modelMaterial(real) : softMaterial(), tex, true, !!real, look.wash), cap)
    this.tex = tex; this.tris = g ? g.triangles : real!.index.count / 3
    this.depth = skin(new THREE.MeshDepthMaterial(), tex, false); this.mesh.customDepthMaterial = this.depth
    if (real) { const h = held(def, m, hi); this.held = h.map(q => ({ geo: q.geo, mat: skin(modelMaterial(q.m), tex, true, true, look.wash), mesh: null! })); this.hold(); for (const q of this.held) this.tris += q.geo.index!.count / 3
      if (!hi) for (const [q, o] of [[this.geo, real], ...h.map(q => [q.geo, q.m] as const)] as [THREE.BufferGeometry, Model][]) if (o.far) this.lods.push([q, q.index!, new THREE.BufferAttribute(o.far, 1)]) }
    this.rim([this.geo, ...(this.held ?? []).map(q => q.geo)], tex, look.line)
  }
  /** Qurol va qalqon o‘sha personajlar bilan bitta joylashuvdan foydalanadi. */
  private hold() {
    for (const q of this.held ?? []) { if (q.mesh) { this.parent.remove(q.mesh); q.mesh.dispose() } const o = q.mesh = new THREE.InstancedMesh(q.geo, q.mat, 0); o.instanceMatrix = this.mesh.instanceMatrix; o.frustumCulled = false; o.castShadow = o.receiveShadow = this.cast; o.customDepthMaterial = this.depth; q.geo.setAttribute('aFx', this.fx); this.parent.add(o) }
  }
  private tex: THREE.DataTexture; private depth: THREE.Material
  protected override make() {
    const m = super.make(), old = this.fx
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); this.fx.setUsage(THREE.DynamicDrawUsage)
    if (old) this.fx.array.set(old.array)
    this.geo.setAttribute('aFx', this.fx); if (this.depth) m.customDepthMaterial = this.depth
    return m
  }
  protected override grow() { super.grow(); this.hold() }
  add(x: number, y: number, z: number, rot: number, scale: number, anim: AnimId, time: number, flash = 0, tilt = 0, sq = 0, from = 0, blend = 0) {
    const i = this.put(x, y, z, rot, scale * (1 + sq * .6), scale * (1 - sq), scale * (1 + sq * .6), tilt); this.fx.setXYZW(i, frameRow(anim, time), flash, from, blend)
  }
  override end() {
    const far = this.n > (this.far ? 14 : 18); if (far !== this.far) { this.far = far; for (const [g, a, b] of this.lods) g.setIndex(far ? b : a) }
    super.end(); for (const q of this.held ?? []) { q.mesh.count = this.n; q.mesh.visible = this.n > 0 } if (this.n) { this.fx.clearUpdateRanges(); this.fx.addUpdateRange(0, this.n * 4); this.fx.needsUpdate = true } }
  override dispose() { for (const q of this.held ?? []) { this.parent.remove(q.mesh); q.mesh.dispose(); q.geo.dispose(); q.mat.dispose() } super.dispose(); this.tex.dispose(); this.depth.dispose() }
}
export const BONE_COUNT = BONES

/** Yumshoq dumaloq soya: haqiqiy soyadan ancha arzon, telefonda shu ishlaydi. */
export function shadowBatch(parent: THREE.Object3D, cap = 64) {
  const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2)
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 u;void main(){u=position.xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 u;void main(){float a=smoothstep(1.,.25,length(u))*.55;gl_FragColor=vec4(.03,.03,.05,a);}' })
  const b = new Batch(parent, g, m, cap, false); b.mesh.renderOrder = 1; return b
}
