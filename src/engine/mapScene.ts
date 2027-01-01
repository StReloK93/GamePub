import * as THREE from 'three'
import type { AssetDef, GameMap, StateId } from '../domain/types'
import { field, gatesOf, neighbours, PATH, walkable, WATER } from '../domain/map'
import { Relief, vnoise } from '../domain/relief'
import { pickPoint } from '../domain/walk'
import { dressed, lookOf, starterAssets } from '../domain/assets'
import { hash } from '../domain/util'
import { Batch, shadowBatch } from './batch'
import { isReady } from './models'
import { propParts, type Parts } from './parts'
import { MAT, propMaterial, wallMaterial, U } from './surface'
import { floraMaterial, floraMesh, groundMaterial, groundMesh, SoilMap, type SoilU, waterMaterial, waterMesh } from './terrain'
import { Geo, shade } from './geo'
import { stage } from './stage'
import { setZone, zone } from './style'
import { isJoined, wallMesh, type Torch } from './walls'

function portal() {
  const g = new Geo(8).skin({ '#57504a': MAT.rock, '#7a2f2a': MAT.glow, '#d8683a': MAT.glow, '#e4574a': MAT.gem }), s = '#57504a'
  g.box(0, .03, .02, 1, .06, .5, shade(s, .8)); g.box(0, .08, .02, .84, .05, .38, s)
  for (const k of [-1, 1]) { g.box(k * .32, .2, 0, .26, .22, .3, shade(s, .8)); for (let i = 0; i < 4; i++) g.at(k * (.31 - i * .012), .38 + i * .16, 0, () => g.box(0, 0, 0, .19 - i * .008, .15, .21, i % 2 ? s : shade(s, 1.1)), 0, k * i * .07); g.at(k * .47, .06, .1, () => g.cone(.05, .3, shade(s, .9), 5), 0, 0, -k * .3); g.ball(k * .32, 1.13, 0, .05, .07, .05, '#e4574a', { seg: 6, rows: 4, flat: true }) }
  g.box(0, 1.0, 0, .9, .15, .26, shade(s, 1.12)); g.box(0, 1.1, 0, .3, .1, .22, s); g.ball(0, 1.17, .04, .075, .09, .075, '#e4574a', { seg: 6, rows: 4, flat: true })
  g.at(0, .52, 0, () => g.ball(0, 0, 0, .23, .42, .02, '#7a2f2a', { seg: 14 })); g.at(0, .52, .02, () => g.ball(0, 0, 0, .14, .29, .02, '#d8683a', { seg: 12 })); return g
}
let mosaic: THREE.Texture | null = null
/** Qahramon maydonchasidagi o‘yma tosh doira. Bir marta chiziladi. */
function medallion() {
  if (mosaic) return mosaic
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!; x.translate(S / 2, S / 2)
  const disc = (r: number, f: string) => { x.fillStyle = f; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill() }
  const star = (n: number, R: number, r: number, f: string, a = 0, st = '') => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const t = a + i * Math.PI / n, k = i % 2 ? r : R; x[i ? 'lineTo' : 'moveTo'](Math.cos(t) * k, Math.sin(t) * k) } x.closePath(); x.fillStyle = f; x.fill(); if (st) { x.strokeStyle = st; x.lineWidth = 5; x.stroke() } }
  // Eskirgan tosh doira: halqalar, o‘yma sakkiz qirrali yulduz, bronza hoshiya
  const line = (r: number, w: number, f: string) => { x.strokeStyle = f; x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke() }
  disc(250, '#4a443c'); disc(240, '#6d6557'); for (let i = 0; i < 24; i++) { const t = i * Math.PI / 12; x.strokeStyle = '#38332c'; x.lineWidth = 4; x.beginPath(); x.moveTo(Math.cos(t) * 190, Math.sin(t) * 190); x.lineTo(Math.cos(t) * 240, Math.sin(t) * 240); x.stroke() }
  disc(190, '#3d3831'); disc(180, '#625a4d'); line(185, 5, '#8a6d3f'); star(8, 172, 118, '#4b453b', 0, '#2f2b25'); star(8, 150, 104, '#6f6657', Math.PI / 8, '#2f2b25'); star(8, 92, 60, '#3d3831', 0, '#8a6d3f'); line(40, 5, '#8a6d3f'); disc(22, '#4b453b')
  x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 1500; i++) { const a = hash(i) * 6.28, r = Math.sqrt(hash(i + 7e3)) * 250, k = hash(i + 3e3); x.fillStyle = k > .5 ? `rgba(190,176,150,${.05 + k * .1})` : `rgba(20,16,12,${.08 + k * .25})`; x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, 1 + k * 7, 0, 7); x.fill() }
  for (let i = 0; i < 9; i++) { let a = hash(i + 40) * 6.28, X = Math.cos(a) * 230, Y = Math.sin(a) * 230; x.strokeStyle = 'rgba(20,16,12,.6)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(X, Y); a += Math.PI; for (let k = 0; k < 6; k++) { X += Math.cos(a + (hash(i * 9 + k) - .5) * 2) * 26; Y += Math.sin(a + (hash(i * 9 + k) - .5) * 2) * 26; x.lineTo(X, Y) } x.stroke() }
  mosaic = new THREE.CanvasTexture(c); mosaic.colorSpace = THREE.SRGBColorSpace; mosaic.anisotropy = 4; return mosaic
}
/** Kattaligi va burilishi katakka qarab doim bir xil chiqadi. */
export const itemRot = (d: AssetDef, i: number, flat = false) => d.kind === 'tree' || d.kind === 'rock' || d.kind === 'crystal' || d.kind === 'bush' || d.kind === 'box' ? hash(i) * 6.28 : d.kind === 'tower' || d.kind === 'castle' ? flat ? 0 : Math.PI / 4 : hash(i) > .5 ? 0 : Math.PI / 2

const GC = new THREE.Color(), TC = new THREE.Color(), CH = 8, sat = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v
// Soya yo‘nalishi: kamera burchagi (45°) va quyosh burchagidan
let SX = 0, SZ = 0; const sunFrom = (flat?: boolean) => { const a = (flat ? 0 : Math.PI / 4) - 1.2 + Math.PI; SX = Math.sin(a); SZ = Math.cos(a) }
/** Yerdagi yorug‘lik dog‘i. */
export function glowBatch(parent: THREE.Object3D, cap: number) {
  return new Batch(parent, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: 'varying vec2 u;varying vec3 c;void main(){u=position.xz;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 c;void main(){float a=max(0.,1.-length(u));gl_FragColor=vec4(c*a*a,0.);}' }), cap, false, true)
}
/** Yumshoq tutun yoki bulut: kameraga qaragan yoki yerga yotgan doira. */
function puffBatch(parent: THREE.Object3D, cap: number, color: string, a: number, flat = false) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(color) }, ...U }, vertexShader: flat ? 'varying vec2 u;varying vec2 w;void main(){u=position.xy*2.;w=vec2(instanceMatrix[3].x,instanceMatrix[3].z);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position.x,0.,-position.y,1.);}' : 'varying vec2 u;varying vec2 w;void main(){u=position.xy*2.;w=vec2(0.);vec4 p=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);p.xy+=position.xy*2.*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying vec2 u;varying vec2 w;uniform vec3 c;uniform float uNight;uniform mediump sampler2DArray uTex;void main(){float r=length(u);if(r>1.)discard;float n=${flat ? 'texture(uTex,vec3(u*.22+w*.13,9.)).r*.9+texture(uTex,vec3(u*.5+w*.3,0.)).r*.6' : '.75'};float a=smoothstep(1.,.15,r)*smoothstep(.42,.8,n*(1.25-r*.55))*${a.toFixed(2)};gl_FragColor=vec4(c*mix(1.,.3,uNight),a);}` })
  return new Batch(parent, new THREE.PlaneGeometry(1, 1), m, cap, false)
}
/** Shu xaritaga kerak bo‘ladigan hamma buyumlar (atrofdagi o‘rmon bilan). */
export const mapNeeds = (m: GameMap, assets: Map<string, AssetDef>, base?: AssetDef) => [...new Set(m.items)].map(i => i && assets.get(i)).filter((d): d is AssetDef => !!d).concat(base ?? [], starterAssets().filter(a => a.id === 'rock' || a.id === 'palm' || a.id === 'crystal'))
/** Xaritaning ko‘rinishi: yer, buyumlar, chiqish joyi va baza. Muharrir ham, o‘yin ham shuni ishlatadi. */
export class MapScene {
  group = new THREE.Group()
  relief: Relief; private soil: SoilMap; private su: SoilU = { uA: { value: null }, uB: { value: null }, uBox: { value: new THREE.Vector4() }, uEvil: { value: 0 } }; private mats: THREE.Material[]
  private walls: THREE.Mesh | null = null; private torches: Torch[] = []; private torch: Batch; private fires: Batch
  private far: THREE.Mesh[] = []; private edge: THREE.LineLoop | null = null
  /** Muharrirda: o‘yin maydonining chegara chizig‘i */
  showEdge = false; showGrid = false; private gridOn = false; private grid?: THREE.LineSegments
  /** Yer 8×8 katakli bo‘laklarda: chizganda faqat o‘zgargani qayta quriladi, ekrandan tashqaridagisi chizilmaydi. */
  private chunks = new Map<string, { busy: string; mesh: THREE.Mesh[] }>()
  private glow: Batch; private smoke: Batch; private flies: Batch; private spots: { x: number; y: number; z: number; c: string; s: number }[] = []; private pipes: { x: number; y: number; z: number }[] = []; private t = 0; private W = 0; private D = 0
  private models = new Map<string, { key: string; m: Parts; body: Batch; head?: Batch }>()
  private medal: Batch; private portal: Batch; private walk = new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat); /** Baza va minoralar holati: o‘yin sahnasi to‘ldiradi */ baseState: StateId | null = null; puffs: { x: number; y: number; z: number }[] = []; private spawn: Batch; shadows: Batch
  showSpawn = false
  constructor(parent: THREE.Object3D, private hi: boolean, private shadowsOn: boolean, E = 13) {
    parent.add(this.group); this.relief = new Relief(E); this.soil = new SoilMap(hi ? 8 : 6)
    this.mats = [groundMaterial(this.su), propMaterial(), waterMaterial(this.su), floraMaterial(), wallMaterial()]
    this.glow = glowBatch(this.group, 16); this.smoke = puffBatch(this.group, 32, '#8b8580', .45);
    this.flies = new Batch(this.group, new THREE.OctahedronGeometry(.018, 0), new THREE.MeshBasicMaterial({ color: '#d8b860' }), 40, false)
    this.medal = new Batch(this.group, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: medallion(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 2); this.medal.mesh.castShadow = false
    const tg = new Geo(6); tg.rod(.022, -.1, .1, '#4a3626', 5); tg.box(0, .1, 0, .09, .05, .09, '#3a3a40'); this.torch = new Batch(this.group, tg.build(), propMaterial(), 32); this.fires = new Batch(this.group, new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#ffb84a' }), 32, false)
    this.portal = new Batch(this.group, portal().build(), propMaterial(), 1)
    const g = new Geo(20); g.loft([{ y: 0, rx: .36, c: '#6d6557' }, { y: .03, rx: .34, c: '#6d6557' }, { y: .031, rx: .26, c: '#3d4a5c' }, { y: .04, rx: .02, c: '#3d4a5c' }]); g.at(0, .55, 0, () => g.loft([{ y: 0, rx: .003, c: '#a8813f' }, { y: .22, rx: .13, c: '#a8813f' }, { y: .3, rx: .1, c: '#c9a35a' }], {}))
    this.spawn = new Batch(this.group, g.build(), propMaterial(), 1); this.shadows = shadowBatch(this.group, 128)
  }
  model(d: AssetDef) {
    const key = JSON.stringify([d.model, isReady([d], this.hi), d.kind, d.form, d.shape, d.colors, d.tower?.attack]); let e = this.models.get(d.id)
    if (e && e.key !== key) { e.body.dispose(); e.head?.dispose(); e = undefined }
    if (!e) { const m = propParts(d, this.hi); e = { key, m, body: new Batch(this.group, m.body.geo, m.body.mat, 16), head: m.head && new Batch(this.group, m.head.geo, m.head.mat, 16) }; if (d.kind === 'castle') { e.body.dispose(); const n = propParts(d, this.hi).body; e.body = new Batch(this.group, n.geo, n.mat, 2, true, true) } if (m.edge) { e.body.rim(); e.head?.rim() } if (m.body.depth && this.shadowsOn) e.body.shadeWith(m.body.depth); this.models.set(d.id, e) }
    return e
  }
  setTerrain(m: GameMap) {
    const R = this.relief, dirty = R.update(m), old = new Set(this.chunks.keys()), hi = this.hi, near = (x0: number, z0: number, x1: number, z1: number) => { if (!dirty) return false; for (let z = Math.max(0, z0 + R.E - 1); z < Math.min(R.H, z1 + R.E + 1); z++) for (let x = Math.max(0, x0 + R.E - 1); x < Math.min(R.W, x1 + R.E + 1); x++) if (dirty[z * R.W + x]) return true; return false }
    const cnt = [0, 0, 0, 0, 0, 0, 0]; for (const g of m.ground) cnt[g]++; cnt[0] += cnt[6]; const top = Math.max(cnt[0], cnt[3], cnt[4], cnt[5]); setZone(top === cnt[3] ? 'sand' : top === cnt[4] ? 'snow' : top === cnt[5] ? 'stone' : 'grass')
    this.W = m.w; this.su.uEvil.value = m.evil ? 1 : 0; this.D = m.h; U.uLand.value.set(m.w, m.h, 1, 0)
    if (dirty) { this.soil.update(R, dirty); this.su.uA.value = this.soil.a; this.su.uB.value = this.soil.b; this.su.uBox.value.set(-R.E, -R.E, 1 / R.W, 1 / R.H) }
    const busy = (x: number, z: number) => { const a = Math.floor(x), b = Math.floor(z); return a >= 0 && b >= 0 && a < m.w && b < m.h && !!m.items[b * m.w + a] && Math.hypot(x - a - .5, z - b - .5) < .3 }
    const make = (id: string, x0: number, z0: number, x1: number, z1: number, out: boolean) => {
      let items = ''; if (!out) for (let b = z0; b < z1; b++) for (let a = x0; a < x1; a++) items += m.items[b * m.w + a] ? 'b' : ' '
      old.delete(id); const was = this.chunks.get(id); if (was && was.busy === items && !near(x0, z0, x1, z1)) return
      this.drop(id); const mesh: THREE.Mesh[] = [], add = (g: THREE.BufferGeometry, i: number, cast = false) => { if (!g.index?.count) return g.dispose(); const o = new THREE.Mesh(g, this.mats[i]); o.receiveShadow = true; o.castShadow = cast; o.matrixAutoUpdate = false; if (i === 2) o.renderOrder = 1; this.group.add(o); mesh.push(o) }
      add(groundMesh(R, x0, z0, x1, z1, out ? 2 : hi ? 1 : 2, out ? .3 : .1), 0); add(waterMesh(R, x0, z0, x1, z1), 2)
      const k = 6, f = out ? floraMesh(R, busy, hi, Math.max(x0, -k), Math.max(z0, -k), Math.min(x1, m.w + k), Math.min(z1, m.h + k), .7) : floraMesh(R, busy, hi, x0, z0, x1, z1, 1, m.evil ? (x, z) => x < m.w / 2 && m.level[(z | 0) * m.w + (x | 0)] === 2 : undefined); add(f.flora, 3); add(f.stones, 1)
      this.chunks.set(id, { busy: items, mesh })
    }
    for (let z = 0; z < m.h; z += CH) for (let x = 0; x < m.w; x += CH) make(x + ',' + z, x, z, Math.min(x + CH, m.w), Math.min(z + CH, m.h), false)
    const E = R.E; make('n', -E, -E, m.w + E, 0, true); make('s', -E, m.h, m.w + E, m.h + E, true); make('w', -E, 0, 0, m.h, true); make('e', m.w, 0, m.w + E, m.h, true)
    for (const id of old) this.drop(id)
    if (dirty || this.gridOn !== this.showGrid) { this.gridOn = this.showGrid; this.horizon(m) }
  }
  /** Tuman ichidagi cheksiz tekislik va (muharrirda) maydon chegarasi. */
  private horizon(m: GameMap) {
    for (const o of this.far.splice(0)) { this.group.remove(o); o.geometry.dispose() } if (this.edge) { this.group.remove(this.edge); this.edge.geometry.dispose(); (this.edge.material as THREE.Material).dispose(); this.edge = null }
    const E = this.relief.E - 1, B = 90, w = m.w, h = m.h
    for (const [x0, z0, x1, z1] of [[-B, -B, w + B, -E], [-B, h + E, w + B, h + B], [-B, -E, -E, h + E], [w + E, -E, w + B, h + E]]) { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, -.03, (z0 + z1) / 2), o = new THREE.Mesh(g, this.mats[0]); this.group.add(o); this.far.push(o) }
    if (this.grid) { this.group.remove(this.grid); this.grid.geometry.dispose(); (this.grid.material as THREE.Material).dispose(); this.grid = undefined }
    if (!this.showEdge) return
    if (this.showGrid) {
      const q: number[] = [], K = 2, dot = (x: number, z: number) => q.push(x, Math.max(this.relief.at(x, z), this.relief.sea(x, z)) + .035, z)
      for (let z = 1; z < h; z++) for (let i = 0; i < w * K; i++) { dot(i / K, z); dot((i + 1) / K, z) }
      for (let x = 1; x < w; x++) for (let i = 0; i < h * K; i++) { dot(x, i / K); dot(x, (i + 1) / K) }
      this.grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(q, 3)), new THREE.LineBasicMaterial({ color: '#f4f0dc', transparent: true, opacity: .34, depthWrite: false })); this.grid.renderOrder = 3; this.group.add(this.grid)
    }
    const p: number[] = [], N = 4, put = (x: number, z: number) => p.push(x, Math.max(this.relief.at(x, z), this.relief.sea(x, z)) + .04, z)
    for (let i = 0; i < w * N; i++) put(i / N, 0); for (let i = 0; i < h * N; i++) put(w, i / N); for (let i = w * N; i > 0; i--) put(i / N, h); for (let i = h * N; i > 0; i--) put(0, i / N)
    this.edge = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: '#e0c48a', transparent: true, opacity: .55 })); this.edge.renderOrder = 3; this.group.add(this.edge)
  }
  private drop(id: string) {
    const c = this.chunks.get(id); if (!c) return
    for (const o of c.mesh) { this.group.remove(o); o.geometry.dispose() } this.chunks.delete(id)
  }
  /** Ekrandan tashqaridagi daraxt, tosh va binolar chizilmaydi: katta kartada ham telefon yengil ishlaydi. */
  private seen = ''
  private cull() {
    const t = stage.target, S = stage.size, key = `${Math.round(t.x)},${Math.round(t.z)},${Math.round(S * 2)},${stage.w}x${stage.h}`; if (key === this.seen) return; this.seen = key
    const c = Math.cos(stage.yaw), s = Math.sin(stage.yaw), p = Math.sin(stage.pitch), q = Math.cos(stage.pitch), H = S / 2, W = H * stage.w / stage.h, more = this.shadowsOn ? 3 : 1.6
    const sees = (x: number, y: number, z: number) => { const a = x - t.x, b = z - t.z, X = a * c - b * s, Y = -(a * s + b * c) * p + (y - t.y) * q; return X > -W - more && X < W + more && Y > -H - 2.8 && Y < H + more }
    for (const e of this.models.values()) { e.body.cull(sees); e.head?.cull(sees) } this.shadows.cull(sees)
  }
  /** Jonli mayda narsalar: bulut, tutun, tungi chiroq va yaltiroqqurtlar. */
  tick(dt: number, day = 1) {
    U.uLand.value.set(this.W, this.D, 1, 0); U.uWalk.value = this.walk; if (this.group.parent === stage.scene || this.group.parent?.parent === stage.scene) this.cull(); this.t += dt; const t = this.t, n = 1 - day, W = this.W, D = this.D, k = this.hi ? 1 : 0
    this.glow.begin(); for (const g of this.spots) this.glow.color(this.glow.put(g.x, g.y + .06, g.z, 0, g.s * (1 + Math.sin(t * 5 + g.x) * .02)), GC.set(g.c).multiplyScalar(g.s > 2.2 ? .34 + .34 * n : .06 + .62 * n)); this.glow.end()
    this.fires.begin(); for (const q of this.torches) { const f = 1 + Math.sin(t * 9 + q.x * 3) * .12 + Math.sin(t * 15 + q.z) * .08; this.fires.put(q.x, q.y + .16, q.z, t + q.x, .085, .15 * f, .085) } this.fires.end()
    this.smoke.begin(); for (const p of this.puffs.length ? [...this.pipes, ...this.puffs] : this.pipes) for (let i = 0; i < 5; i++) { const q = (t * .28 + i / 5) % 1; this.smoke.put(p.x + q * .3 + Math.sin(t + i) * .03, p.y + q * .9, p.z - q * .3, 0, (.05 + q * .17) * Math.min(1, (1 - q) * 3)) } this.smoke.end()
    this.flies.begin(); if (n > .3) for (let i = 0; i < (k ? 36 : 16); i++) { const x = hash(i) * W + Math.sin(t * .5 + i) * .8, z = hash(i + 50) * D + Math.cos(t * .4 + i * 2) * .8, y = this.relief.at(x, z), q = Math.max(0, Math.sin(t * 2 + i * 1.7)); if (q > 0) this.flies.put(x, y + .4 + hash(i + 9) * .9 + Math.sin(t + i) * .15, z, 0, q * n) } this.flies.end()
  }
  /** Redaktorda ko‘rinadigan jang binolari (o‘yinda ularni gameScene chizadi) */ forts: { cell: number; def: AssetDef; size: number; team: number; on: boolean }[] = []
  setItems(m: GameMap, assets: Map<string, AssetDef>, baseAsset?: AssetDef, extra?: { begin(): void; draw(): void }) {
    sunFrom(m.flat)
    for (const e of this.models.values()) { e.body.begin(); e.head?.begin() }
    this.shadows.begin(); this.portal.begin(); this.spawn.begin(); this.medal.begin()
    this.spots = []; this.pipes = []; const R = this.relief
    if (this.walls) { this.group.remove(this.walls); this.walls.geometry.dispose(); this.walls = null } const W = wallMesh(m, assets, zone === 'stone'); this.torches = W?.torches ?? []
    if (W) { this.walls = new THREE.Mesh(W.geo, this.mats[4]); this.walls.castShadow = this.walls.receiveShadow = true; this.walls.matrixAutoUpdate = false; this.group.add(this.walls) }
    this.torch.begin(); for (const q of this.torches) { this.torch.put(q.x, q.y, q.z); this.spots.push({ x: q.x, y: R.at(q.x, q.z), z: q.z, c: '#ff9a3c', s: 2.3 }) } this.torch.end()
    // Telefonda: quyoshdan teskari tomonga cho‘zilgan yumshoq soya
    const sh = (x: number, _y: number, z: number, r: number, h = 0) => { if (!this.shadowsOn) { const X = x + SX * h * .32, Z = z + SZ * h * .32; this.shadows.lay(X, R.at(X, Z) + .035, Z, R.slope(X, Z, .35), Math.atan2(SX, SZ), r * .8, r * .8 + h * .3) } }
    m.items.forEach((id, i) => {
      const d = id && assets.get(id); if (!d || isJoined(d)) return
      const e = this.model(d), x = i % m.w + .5, z = ((i / m.w) | 0) + .5, nat = d.kind === 'tree' || d.kind === 'rock' || d.kind === 'bush', y = nat ? R.at(x, z) - .02 : R.foot(x, z, .32), s = d.kind === 'tree' ? 1.12 + hash(i + 3) * .5 : nat ? .9 + hash(i + 3) * .35 : d.kind === 'house' && m.evil && m.level[i] === 2 ? 1.5 : 1, rot = itemRot(d, i, m.flat)
      { const k = e.body.put(x, y, z, rot, s); if (d.tone) e.body.color(k, GC.set(d.tone)) } e.head?.put(x, y + e.m.headY, z, rot); sh(x, y, z, .5, Math.min(1.4, e.m.height * .7))
      if (d.kind === 'lamp') this.spots.push({ x, y, z, c: d.colors.accent, s: 1.7 }); else if (d.kind === 'crystal') this.spots.push({ x, y, z, c: d.colors.main, s: 1.1 }); else if (d.kind === 'house') this.spots.push({ x, y, z, c: '#ffb347', s: 1.2 })
      if (d.kind === 'house' && d.form === 0 && !d.model) { const w = .55 + d.shape.b * .25, h = .3 + d.shape.a * .35 + .04 + (.2 + d.shape.c * .3) + .16, X = w * .25, Z = -.1; this.pipes.push({ x: x + X * Math.cos(rot) + Z * Math.sin(rot), y: y + h, z: z - X * Math.sin(rot) + Z * Math.cos(rot) }) }
    })
    this.open(m); this.wild(m, assets, sh)
    const ctr = (i: number) => { const x = i % m.w + .5, z = ((i / m.w) | 0) + .5; return [x, R.at(x, z), z] as const }
    if (!this.walls) for (const c of gatesOf(m)) { const [x, y, z] = ctr(c), n = neighbours(m, c).find(q => m.ground[q] === PATH) ?? c + 1; this.portal.put(x, R.foot(x, z, .3), z, Math.atan2(n % m.w - c % m.w, ((n / m.w) | 0) - ((c / m.w) | 0)), 1.15); sh(x, y, z, .55, .6); this.spots.push({ x, y, z, c: '#7a2f2a', s: 1.4 }) }
    if (m.base >= 0 && baseAsset) { const [x, y, z] = ctr(m.base), L = this.baseState && lookOf(baseAsset, this.baseState), b = this.model(L ? dressed(baseAsset, L.model) : baseAsset).body, k = L ? L.size : 1, T = L ? L.tone : 1, f = R.foot(x, z, .5); b.color(b.put(x, f, z, m.flat ? 0 : Math.PI / 4, 1.45 * k), GC.setRGB(T, T, T)); if (L?.smoke) this.pipes.push({ x: x + .3, y: f + .9, z }, { x: x - .4, y: f + .6, z: z + .3 }); sh(x, y, z, .95, 1); this.spots.push({ x, y, z, c: '#ffb347', s: 1.6 }) }
    if (m.spawn >= 0 && m.ground[m.spawn] === PATH) { const [x, y, z] = ctr(m.spawn); this.medal.put(x, y + .03, z, m.flat ? 0 : Math.PI / 4, 2.7) }
    if (m.spawn >= 0 && this.showSpawn) this.spawn.put(...ctr(m.spawn))
    for (const f of this.forts) { const [x, , z] = ctr(f.cell), y = R.foot(x, z, .3), e = this.model(f.def), k = 1.18 * f.size, T = f.on ? 1.6 : 1; GC.setRGB(T * (f.team ? 1.14 : .9), T * (f.team ? .88 : .98), T * (f.team ? .84 : 1.14)); if (f.def.tone) GC.multiply(TC.set(f.def.tone)); e.body.color(e.body.put(x, y, z, 0, k), GC); if (e.head) e.head.color(e.head.put(x, y + e.m.headY * k, z, 0, k), GC); sh(x, y, z, .8, 1); if (f.on) this.spawn.put(x, R.at(x, z), z) }
    extra?.draw()
    for (const e of this.models.values()) { e.body.end(); e.head?.end(); e.body.keep(); e.head?.keep() }
    this.shadows.keep(); this.seen = ''
    this.shadows.end(); this.portal.end(); this.spawn.end(); this.medal.end()
  }
  /** Ochiq kataklar rasmi: yer shaderi yopiq va tashqi joyni to‘qroq qiladi. */
  private reach: ArrayLike<number> = []
  private open(m: GameMap) {
    const W = m.w + 2, H = m.h + 2; if (this.walk.image.width !== W || this.walk.image.height !== H) { this.walk.dispose(); this.walk = new THREE.DataTexture(new Uint8Array(W * H), W, H, THREE.RedFormat); this.walk.magFilter = this.walk.minFilter = THREE.LinearFilter; this.walk.unpackAlignment = 1 }
    const from = [m.spawn, m.base, ...gatesOf(m)].filter(c => c >= 0), f = this.reach = from.length ? field(m, from, false) : new Int16Array(m.w * m.h).map((_, i) => walkable(m, i) ? 1 : -1), d = this.walk.image.data as Uint8Array; d.fill(0)
    for (let i = 0; i < m.w * m.h; i++) d[((i / m.w | 0) + 1) * W + i % m.w + 1] = f[i] >= 0 || m.ground[i] === WATER ? 255 : 0
    this.walk.needsUpdate = true; U.uWalk.value = this.walk
  }
  /** Xarita atrofidagi tabiat: tumanga qarab ketgan o‘rmon va toshlar, tik joylarda xarsanglar. O‘yinga ta’sir qilmaydi. */
  private wild(m: GameMap, assets: Map<string, AssetDef>, sh: (x: number, y: number, z: number, r: number, h?: number) => void) {
    // Zindon atrofi bo‘sh va qorong‘i, labirint tashqarisida esa siyrak daraxtlar
    if (this.walls && zone === 'stone') return
    const f = this.reach, W = m.w, open = (x: number, z: number) => x >= 0 && z >= 0 && x < W && z < m.h && f[z * W + x] >= 0, R = this.relief, nat = [...new Set(m.items)].map(i => i && assets.get(i)).filter((d): d is AssetDef => !!d && (d.kind === 'tree' || d.kind === 'rock')), all = starterAssets(), main = R.g[0], trees = nat.filter(d => d.kind === 'tree'), rocks = nat.filter(d => d.kind === 'rock')
    if (!trees.length) trees.push(all.find(a => a.id === (main === 3 ? 'palm' : main === 0 ? 'oak' : 'pine'))!); if (!rocks.length) rocks.push(all.find(a => a.id === 'rock')!)
    const put = (d: AssetDef, x: number, z: number, s: number, seed: number, sink = .02) => { const y = R.at(x, z); this.model(d).body.put(x, y - sink, z, hash(seed) * 6.28, s); sh(x, y, z, d.kind === 'tree' ? .5 * s : .3 * s, d.kind === 'tree' ? 1 : .3) }
    const reach = Math.min(R.E - 2, this.hi ? 9 : 5)
    for (let z = -reach; z < m.h + reach; z++) for (let x = -reach; x < m.w + reach; x++) {
      const d = Math.max(-x, -z, x - m.w + 1, z - m.h + 1); if (d < 1) continue
      const s = x * 31.7 + z * 57.1, X = x + .2 + hash(s) * .6, Z = z + .2 + hash(s + 1) * .6, g = R.ground(X, Z), q = hash(s + 2), wood = vnoise(x * .3, z * .3, 41); if (g === WATER || g === PATH || R.soil(X, Z)[WATER] > .2 || R.mix[PATH] > .2) continue
      // Chet qatori zich devor: kamera tomonda past xarsanglar, narigi tomonda daraxtlar. Oradan o‘tib bo‘lmasligi ko‘rinib turadi
      if (d === 1) { const near = x >= W || z >= m.h; if (near) { put(rocks[Math.floor(hash(s + 3) * rocks.length)], x + .5, z + .5, 1 + hash(s + 4) * .35, s, .05); continue } put(q < .72 ? trees[Math.floor(hash(s + 3) * trees.length)] : rocks[0], x + .5 + (hash(s) - .5) * .25, z + .5 + (hash(s + 1) - .5) * .25, 1.25 + hash(s + 4) * .5, s); continue }
      const dens = (main === 3 || main === 5 ? .06 : .14 + sat((wood - .4) * 2) * .4) * (this.hi ? 1 : .6)
      if (q < dens) put(trees[Math.floor(hash(s + 3) * trees.length)], X, Z, 1.25 + hash(s + 4) * .85, s); else if (q > .97) put(rocks[Math.floor(hash(s + 3) * rocks.length)], X, Z, .8 + hash(s + 4) * 1.2, s, .06)
    }
    // Yopiq kataklar orasidagi tirqish: tosh bilan to‘ladi, aks holda ochiq joydek ko‘rinadi
    const wall = (i: number) => { const id = m.items[i], k = id && assets.get(id)?.kind; return k === 'tree' || k === 'rock' || k === 'crystal' || k === 'bush' }
    for (let z = 0; z < m.h; z++) for (let x = 0; x < W; x++) { const i = z * W + x; if (!wall(i)) continue; for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const X = x + a, Z = z + b; if (X < 0 || X >= W || Z >= m.h || !wall(Z * W + X)) continue
      const beside = a && b ? open(X, z) || open(x, Z) : b ? open(x - 1, z) || open(x + 1, z) || open(X - 1, Z) || open(X + 1, Z) : open(x, z - 1) || open(x, z + 1) || open(X, Z - 1) || open(X, Z + 1); if (!beside) continue
      const s = i * 5.3 + a * 17 + b * 29; put(rocks[Math.floor(hash(s) * rocks.length)], x + .5 + a / 2, z + .5 + b / 2, .55 + hash(s + 1) * .3, s, .05) } }
    // Ikki daraja farq — yurib bo‘lmaydigan jar: xarsanglar buni ko‘rsatib turadi
    for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) for (const [a, b] of [[1, 0], [0, 1]]) {
      if (x + a >= m.w || z + b >= m.h) continue; const i = z * m.w + x, j = i + b * m.w + a; if (Math.abs(m.level[i] - m.level[j]) < 2) continue
      const s = i * 3.7 + a * 91; put(rocks[0], x + .5 + a * .5 + (hash(s) - .5) * .3, z + .5 + b * .5 + (hash(s + 1) - .5) * .3, .62 + hash(s + 2) * .4, s, .05)
    }
  }
  /** Nur xaritaning qaysi katagiga tushganini topadi. */
  pick(m: GameMap, ray: THREE.Ray): number { return pickPoint(m, ray.origin, ray.direction, this.relief)?.cell ?? -1 }
  dispose() {
    this.group.parent?.remove(this.group); for (const id of [...this.chunks.keys()]) this.drop(id); for (const o of this.far) o.geometry.dispose(); if (this.edge) { this.edge.geometry.dispose(); (this.edge.material as THREE.Material).dispose() } for (const q of this.mats) q.dispose(); this.soil.dispose(); this.walk.dispose(); for (const b of [this.glow, this.smoke, this.flies, this.torch, this.fires]) b.dispose(); this.walls?.geometry.dispose()
    for (const e of this.models.values()) { e.body.dispose(); e.head?.dispose() }
    this.models.clear(); this.portal.dispose(); this.medal.dispose(); this.spawn.dispose(); this.shadows.dispose()
  }
}
