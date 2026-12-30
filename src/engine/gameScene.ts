import * as THREE from 'three'
import type { AssetDef } from '../domain/types'
import type { Sim } from '../domain/sim'
import { starterAssets } from '../domain/assets'
import { CONE } from '../domain/sim'
import { playFx } from './sound'
import { frameRow, type AnimId } from './anims'
import { Batch, CrowdBatch, shadowBatch } from './batch'
import { propMaterial } from './surface'
import { characterHeight } from './character'
import { Geo } from './geo'
import { MapScene } from './mapScene'
import { propModel, type PropModel } from './props'
import { drape } from './terrain'
import { stage } from './stage'

/** Personajlar xaritada shu nisbatda kichrayadi: bo‘yi taxminan bir katak. */
const HC = new THREE.Color(), SCALE = .63, RAYS = 26
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s: number; c: THREE.Color; g: number }
const COL = { hit: '#ffffff', boom: '#ff8a2e', die: '#8f1f1a', coin: '#d1a24c', build: '#e8f1ee', base: '#a5281c', chop: '#c79b72', pick: '#d1a24c', found: '#d8a94e', eat: '#e4574a', shoot: '', swing: '', wave: '', level: '#e0b45c', power: '#8fb0b8', boss: '#7a2f2a', dash: '', spin: '', heart: '#a5281c', xp: '#8fb0b8' }

/** Raqamlar rasmi: uchib chiqadigan zarar sonlari shu bitta rasmdan chiziladi. */
function digits() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 80; const x = c.getContext('2d')!; x.font = '700 66px "Gelasio Variable", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'
  for (let i = 0; i < 10; i++) { x.strokeStyle = '#0c0a09'; x.lineWidth = 8; x.strokeText(String(i), i * 64 + 32, 43); x.fillStyle = '#fff'; x.fillText(String(i), i * 64 + 32, 43) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
/** Yassi effekt: rang va so‘nish nusxa rangida keladi. frag "u" (−1..1) bo‘yicha a ni hisoblaydi. */
const flatFx = (frag: string, depth = true) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: depth, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 u;varying vec3 c;varying float k;void main(){u=position.xz;mat4 m=instanceMatrix;k=m[0].w;m[0].w=0.;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*m*vec4(position,1.);}', fragmentShader: `varying vec2 u;varying vec3 c;varying float k;void main(){float r=length(u),a=0.;${frag} a=clamp(a,0.,1.);gl_FragColor=vec4(c*a,a);\n#include <colorspace_fragment>\n}` })
const FLAT = () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
interface Num { v: number; x: number; y: number; z: number; t: number; crit: boolean; mine: boolean; dx: number }
export class GameScene {
  /** Kadrni bir lahza to‘xtatish va ekran silkinishi: PlayView shularni qo‘llaydi. */
  stop = 0; shake = 0
  private nums: Num[] = []; private numB: Batch; private arcs: { x: number; y: number; z: number; r: number; s: number; t: number; full: boolean; c: string }[] = []; private arcB: Batch; private ringB: Batch; private warns: { x: number; y: number; z: number; s: number; T: number; t: number }[] = []; private warnB: Batch; private waves: { x: number; y: number; z: number; s: number; t: number; c: string }[] = []; private waveB: Batch
  private xp: Batch; private heart: Batch; private blade: Batch; private born = new Map<number, number>(); /** Harakatdan harakatga silliq o‘tish */ private moves = new Map<number, { act: string; row: number; from: number; k: number }>()
  group = new THREE.Group(); map: MapScene
  private crowds = new Map<string, { b: CrowdBatch; h: number }>(); private towers = new Map<string, { m: PropModel; body: Batch; head?: Batch }>()
  private sh: Batch; private barBg: Batch; private bar: Batch; private shots: Record<string, Batch>; private bits: Bit[] = []; private bitB: Batch; private beams: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = []; private beamB: Batch; private gems: { m: PropModel; b: Batch } | null = null
  private ring: THREE.Mesh; cursor: THREE.Mesh; private max = stage.quality.hi ? 260 : 130
  private cage: Batch; private rings: Batch; private glow: Batch; private build: Record<'wall' | 'fire', Batch>; private cone: THREE.Mesh
  constructor(private sim: Sim, private assets: Map<string, AssetDef>, private base?: AssetDef, private me: { player: number; side: number; sound: boolean } = { player: 0, side: 0, sound: false }) {
    const q = stage.quality; stage.scene.add(this.group)
    this.map = new MapScene(this.group, q.hi, q.shadows); this.map.setTerrain(sim.map); this.map.setItems(sim.map, assets, base)
    this.sh = shadowBatch(this.group, 256)
    const flat = (c: string, o = {}) => new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, ...o }), quad = () => new THREE.PlaneGeometry(1, 1)
    this.barBg = new Batch(this.group, quad(), flat('#1b1a24'), 128, false); this.bar = new Batch(this.group, quad(), flat('#ffffff'), 128, false, true); this.barBg.mesh.renderOrder = 5; this.bar.mesh.renderOrder = 6
    const G = (f: (g: Geo) => void) => { const g = new Geo(6); f(g); return new Batch(this.group, g.build(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#555555' }), 32, false) }
    this.shots = {
      arrow: G(g => g.at(0, 0, 0, () => { g.rod(.02, -.2, .16, '#7a4e30', 4); g.at(0, .16, 0, () => g.cone(.045, .1, '#dfe8ec', 4)); g.box(0, -.18, 0, .08, .1, .012, '#8f1f1a') }, Math.PI / 2)),
      cannon: G(g => g.ball(0, 0, 0, .11, .11, .11, '#24222c')), ice: G(g => g.at(0, 0, 0, () => g.loft([{ y: -.13, rx: .002, c: '#bfe8ff' }, { y: 0, rx: .07, c: '#bfe8ff' }, { y: .17, rx: .002, c: '#7fd6e8' }], { seg: 4, flat: true }), Math.PI / 2)), magic: G(g => g.ball(0, 0, 0, .09, .09, .09, '#c78bff')),
    }
    this.bitB = new Batch(this.group, new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), this.max, false, true)
    const M0 = new THREE.MeshBasicMaterial({ map: digits(), transparent: true, depthTest: false }); M0.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x=(vMapUv.x+instanceMatrix[0].w)*.1;').replace('#include <project_vertex>', 'mat4 im=instanceMatrix;im[0].w=0.;vec4 mvPosition=modelViewMatrix*im*vec4(transformed,1.);gl_Position=projectionMatrix*mvPosition;') }
    this.numB = new Batch(this.group, new THREE.PlaneGeometry(1, 1.25), M0, 64, false, true); this.numB.mesh.renderOrder = 9
    // k: effekt vaqti 0..1
    this.arcB = new Batch(this.group, FLAT(), flatFx('float an=atan(u.x,u.y)*k/abs(k), w=1.15, e=an+w-min(1.,abs(k)*1.6)*2.*w; float in1=smoothstep(.34+.3*abs(an),.5+.3*abs(an),r)*smoothstep(1.,.93,r); a=in1*step(abs(an),w)*smoothstep(.05,-.05,e)*smoothstep(-2.2,0.,e)*(1.-smoothstep(.55,1.,abs(k)))*.55;'), 16, false, true)
    this.ringB = new Batch(this.group, FLAT(), flatFx('float an=mod(atan(u.x,u.y)+k*9.,6.2832)/6.2832; a=smoothstep(.45,.9,r)*smoothstep(1.,.95,r)*(.25+.75*an)*(1.-k);'), 4, false, true)
    this.warnB = new Batch(this.group, FLAT(), flatFx('a=smoothstep(1.,.97,r)*(.14+.5*smoothstep(.93,.96,r)+.34*step(r,k));'), 16, false, true)
    this.waveB = new Batch(this.group, FLAT(), flatFx('float R=1.-pow(1.-k,3.); a=smoothstep(R-.22,R,r)*smoothstep(R+.02,R,r)*(1.-k);'), 16, false, true)
    for (const b of [this.arcB, this.ringB, this.waveB]) b.mesh.renderOrder = 4; this.warnB.mesh.renderOrder = 2
    const gem = new Geo(6).skin({ '#6fa7c0': 11, '#cfe3ea': 11 }); gem.loft([{ y: -.09, rx: .002, c: '#6fa7c0' }, { y: 0, rx: .062, c: '#cfe3ea' }, { y: .11, rx: .002, c: '#6fa7c0' }], { seg: 5, flat: true }); this.xp = new Batch(this.group, gem.build(), propMaterial(), 64, false)
    const ht = new Geo(10).skin({ '#8f1f1f': 9 }); for (const q of [-1, 1]) ht.at(q * .05, .05, 0, () => ht.ball(0, 0, 0, .075, .075, .055, '#8f1f1f'), 0, 0, 0); ht.at(0, .03, 0, () => ht.loft([{ y: -.15, rx: .004, c: '#8f1f1f' }, { y: 0, rx: .115, rz: .05, c: '#8f1f1f' }]), 0); this.heart = new Batch(this.group, ht.build(), propMaterial(), 8)
    const bl = new Geo(6).skin({ '#dfe8ec': 4, '#e8b93c': 4 }); bl.at(0, 0, 0, () => { bl.loft([{ y: -.05, rx: .02, rz: .07, c: '#dfe8ec' }, { y: .2, rx: .02, rz: .075, c: '#dfe8ec' }, { y: .36, rx: .002, rz: .002, c: '#dfe8ec' }], { seg: 4, flat: true }); bl.box(0, -.07, 0, .05, .04, .2, '#e8b93c'); bl.rod(.022, -.2, -.08, '#7a4e30', 5) }, Math.PI / 2); this.blade = new Batch(this.group, bl.build(), propMaterial(), 8)
    this.beamB = new Batch(this.group, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#fff3a0' }), 24, false)
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.98, 1, 96).rotateX(-Math.PI / 2), flat('#ffffff', { opacity: .9 })); this.ring.visible = false; this.ring.renderOrder = 4
    this.cursor = new THREE.Mesh(new THREE.PlaneGeometry(.96, .96, 5, 5).rotateX(-Math.PI / 2), flat('#ffffff', { opacity: .5, depthTest: true, depthWrite: false })); this.cursor.visible = false; this.cursor.renderOrder = 2; this.group.add(this.ring, this.cursor)
    const all = [...assets.values(), ...starterAssets()], prop = (f: (a: AssetDef) => boolean) => new Batch(this.group, propModel(all.find(f)!, q.hi).body.build(), propMaterial(), 16)
    this.build = { wall: prop(a => a.kind === 'fence'), fire: prop(a => a.kind === 'lamp' && a.form === 1) }
    const cg = new Geo(6); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; cg.at(Math.cos(a) * .36, 0, Math.sin(a) * .36, () => cg.rod(.022, 0, 1.15, '#38424d', 5)) } cg.loft([{ y: 1.13, rx: .4, c: '#38424d' }, { y: 1.2, rx: .4, c: '#38424d' }, { y: 1.34, rx: .03, c: '#38424d' }], { seg: 8 }); this.cage = new Batch(this.group, cg.build(), propMaterial(), 8)
    this.rings = new Batch(this.group, new THREE.RingGeometry(.3, .37, 28).rotateX(-Math.PI / 2), flat('#ffffff', { depthTest: true, depthWrite: false }), 16, false, true); this.rings.mesh.renderOrder = 2
    this.glow = new Batch(this.group, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=position.xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;void main(){float a=smoothstep(1.,0.,length(u));gl_FragColor=vec4(1.,.55,.2,a*k);}' }), 16, false)
    this.cone = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide })); this.cone.frustumCulled = false; this.cone.renderOrder = 2; this.group.add(this.cone)
    this.cone.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RAYS * 9 * 8), 3).setUsage(THREE.DynamicDrawUsage))
    const gb = sim.gems.length ? assets.get(sim.game.blocks.find(b => b.type === 'gems')!.p.look as string) ?? [...assets.values()].find(a => a.kind === 'chest') : undefined
    if (gb) { const m = propModel(gb, q.hi); this.gems = { m, b: new Batch(this.group, m.body.build(), propMaterial(), 80) } }
  }
  private crowd(d: Sim['units'][0]['def']) { let c = this.crowds.get(d.id); if (!c) this.crowds.set(d.id, c = { b: new CrowdBatch(this.group, d, stage.quality.hi, 32), h: characterHeight(d) * SCALE }); return c }
  private tower(d: AssetDef) { let t = this.towers.get(d.id); if (!t) { const m = propModel(d, stage.quality.hi); this.towers.set(d.id, t = { m, body: new Batch(this.group, m.body.build(), propMaterial(), 16), head: m.head && new Batch(this.group, m.head.build(), propMaterial(), 16) }) } return t }
  /** Katak ustidagi belgi va minora masofasi. */
  select(cell: number, range: number, ok = true) {
    const on = cell >= 0; this.cursor.visible = on; this.ring.visible = on && range > 0; if (!on) return
    const x = cell % this.sim.map.w + .5, z = ((cell / this.sim.map.w) | 0) + .5, R = this.map.relief
    drape(this.cursor, R, x, z); (this.cursor.material as THREE.MeshBasicMaterial).color.set(ok ? '#d8a94e' : '#a5281c'); if (range) drape(this.ring, R, x, z, range, .06)
  }
  private jolt(stop: number, shake: number) { this.stop = Math.max(this.stop, stop); this.shake = Math.max(this.shake, shake) }
  private burst(x: number, y: number, z: number, c: string, n: number, v: number, s: number, g = 9, dir?: number) {
    const col = new THREE.Color(c); for (let i = 0; i < n && this.bits.length < this.max; i++) { const a = dir === undefined ? Math.random() * 6.28 : Math.PI / 2 - dir + (Math.random() - .5) * 1.5, k = v * (.4 + Math.random() * .6); this.bits.push({ x, y, z, vx: Math.cos(a) * k, vy: k * (.6 + Math.random()), vz: Math.sin(a) * k, t: 0, life: .35 + Math.random() * .35, s: s * (.6 + Math.random() * .7), c: col, g }) }
  }
  /** Qidiruvchi nimani ko‘rayotganini yerda ko‘rsatadi. */
  private cones() {
    const s = this.sim, p = this.cone.geometry.getAttribute('position') as THREE.BufferAttribute; let k = 0
    if (s.has.seek && s.hideT <= 0) for (const u of s.units) if (s.isSeeker(u) && u.dead < 0 && k < RAYS * 3 * 8) for (let i = 0; i < RAYS; i++) {
      const P = [i, i + 1].map(j => { const a = u.rot + (j / RAYS * 2 - 1) * CONE, dx = Math.sin(a), dz = Math.cos(a), d = s.clear(u.x, u.z, dx, dz, s.seeRange); return [u.x + dx * d, u.z + dz * d] })
      p.setXYZ(k++, u.x, u.y + .05, u.z); p.setXYZ(k++, P[0][0], u.y + .05, P[0][1]); p.setXYZ(k++, P[1][0], u.y + .05, P[1][1])
    }
    this.cone.visible = k > 0; if (k) { this.cone.geometry.setDrawRange(0, k); p.needsUpdate = true }
  }
  /** Bosilgan joy belgisi: kichrayib yo‘qoladigan halqa. */
  hover = -1; trail: { x: number; z: number }[] = []; private marks: { x: number; y: number; z: number; t: number; foe: boolean }[] = []
  mark(p: { x: number; y: number; z: number }, foe: boolean) { this.marks = [{ x: p.x, y: p.y, z: p.z, t: 0, foe }] }
  draw(dt: number) {
    if (this.sim.mapDirty) { this.sim.mapDirty = false; this.map.setItems(this.sim.map, this.assets, this.base) }
    this.cones(); this.cage.begin(); this.rings.begin(); this.glow.begin(); this.build.wall.begin(); this.build.fire.begin()
    const s = this.sim, soft = !stage.quality.shadows, eu = new THREE.Vector3(), R = this.map.relief
    const ring = (x: number, y: number, z: number, k: number, c: THREE.Color) => this.rings.color(this.rings.lay(x, y, z, R.slope(x, z, .3), 0, k), c), shade = (x: number, z: number, r: number) => { if (soft) this.sh.lay(x + .03, R.at(x + .03, z) + .03, z, R.slope(x, z, .25), 0, r) }
    for (const f of s.fx.splice(0)) {
      if (this.me.sound) playFx(f.type, Math.hypot(f.x - stage.target.x, f.z - stage.target.z))
      if (f.type === 'bolt') { this.beams.push({ a: new THREE.Vector3(f.x, f.y, f.z), b: new THREE.Vector3(f.x2, f.y2, f.z2), t: 0 }); continue }
      if (f.type === 'warn') { this.warns.push({ x: f.x, y: f.y, z: f.z, s: f.s, T: f.t, t: 0 }); continue }
      const c = f.color ?? COL[f.type], me = f.by === this.me.player, near = Math.hypot(f.x - stage.target.x, f.z - stage.target.z) < 7
      switch (f.type) {
        case 'hit': this.burst(f.x, f.y, f.z, f.crit ? '#e0b45c' : c, f.crit ? 7 : 3, f.crit ? 2.6 : 1.6, f.crit ? .06 : .04, 6, f.r); if (f.n && this.nums.length < 40 && (me || f.s || f.n > 3)) this.nums.push({ v: f.n, x: f.x, y: f.y + .35, z: f.z, t: 0, crit: !!f.crit, mine: !!f.s, dx: (Math.random() - .5) * .8 }); if (me && f.crit) this.jolt(.045, .05); else if (f.s && near) this.jolt(0, .07); break
        case 'boom': this.burst(f.x, f.y, f.z, c, 14, 3.2, .1); this.burst(f.x, f.y, f.z, '#6b5a66', 7, 1.6, .14, 1); this.waves.push({ x: f.x, y: f.y, z: f.z, s: 1.5, t: 0, c: '#fff0c8' }); if (near) this.jolt(0, .09); break
        case 'die': { const big = f.s === 2; this.burst(f.x, f.y, f.z, c, big ? 30 : 8, big ? 4.5 : 2.6, big ? .13 : .075, 8, f.r); this.burst(f.x, f.y, f.z, '#b8a88c', big ? 14 : 4, 1.4, .1, -1.5); if (big) { this.waves.push({ x: f.x, y: f.y, z: f.z, s: 4, t: 0, c: '#e0b45c' }); this.jolt(.16, .3) } else if (me) this.jolt(.03, .035); break }
        case 'swing': this.arcs.push({ x: f.x, y: f.y, z: f.z, r: f.r ?? 0, s: (f.s ?? 1.4) * 1.05, t: 0, full: false, c: f.crit ? '#d9b98a' : '#d8dcde' }); break
        case 'spin': this.arcs.push({ x: f.x, y: f.y, z: f.z, r: 0, s: (f.s ?? 2) * 1.05, t: 0, full: true, c: '#d5dde0' }); this.waves.push({ x: f.x, y: f.y - .2, z: f.z, s: (f.s ?? 2) * 1.2, t: 0, c: '#8fb0b8' }); if (me) this.jolt(.06, .14); break
        case 'dash': this.burst(f.x, f.y, f.z, '#b8a88c', 8, 1.2, .1, 1, (f.r ?? 0) + Math.PI); break
        case 'level': case 'power': case 'boss': this.waves.push({ x: f.x, y: f.y, z: f.z, s: f.type === 'boss' ? 3 : 2.2, t: 0, c }); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; this.bits.push({ x: f.x + Math.cos(a) * .4, y: f.y, z: f.z + Math.sin(a) * .4, vx: Math.cos(a) * .5, vy: 2 + Math.random() * 1.6, vz: Math.sin(a) * .5, t: 0, life: .7 + Math.random() * .3, s: .07, c: new THREE.Color(c), g: 1.5 }) } if (f.type === 'boss') this.jolt(0, .25); break
        case 'xp': this.burst(f.x, f.y, f.z, c, 3, 1, .035, 2); break
        case 'chop': this.burst(f.x, f.y, f.z, c, 6, 1.8, .055); break
        case 'base': this.burst(f.x, f.y + .5, f.z, c, 20, 3.4, .1); this.waves.push({ x: f.x, y: f.y, z: f.z, s: 2.4, t: 0, c: '#a5281c' }); this.jolt(0, .22); break
        case 'coin': case 'pick': case 'found': case 'eat': case 'heart': this.burst(f.x, f.y + .2, f.z, c, 14, 2.6, .065); this.waves.push({ x: f.x, y: f.y, z: f.z, s: .9, t: 0, c }); break
        case 'build': this.burst(f.x, f.y + .1, f.z, c, 12, 2, .09, 3); this.waves.push({ x: f.x, y: f.y, z: f.z, s: 1.1, t: 0, c: '#b8a88c' }); break
      }
    }
    this.marks = this.marks.filter(q => (q.t += dt) < .55)
    for (const q of this.marks) ring(q.x, q.y + .05, q.z, 1.25 * (1 - q.t / .6), HC.set(q.foe ? '#a5281c' : '#ffffff'))
    const last = this.trail.at(-1); if (last) ring(last.x, R.at(last.x, last.z) + .045, last.z, .42 + Math.sin(s.time * 6) * .05, HC.set('#ffffff'))
    for (const c of this.crowds.values()) c.b.begin()
    for (const t of this.towers.values()) { t.body.begin(); t.head?.begin() }
    this.map.tick(dt, s.day)
    this.sh.begin(); this.barBg.begin(); this.bar.begin(); for (const k in this.shots) this.shots[k].begin()
    const cam = stage.camera.quaternion, m = new THREE.Matrix4(), right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam), col = new THREE.Color()
    for (const u of s.units) {
      if (u.dead > 1.6 && !u.caught) continue
      if (s.has.seek && u.player !== this.me.player && !s.visibleTo(this.me.side, u)) continue
      const c = this.crowd(u.def), sink = u.dead > 1.1 ? (u.dead - 1.1) * .9 : 0, big = u.boss ? 1.75 : 1
      // Paydo bo‘lganda yerdan o‘sib chiqadi, zarba yeganda pachoqlanadi
      let age = this.born.get(u.id) ?? 0; if (age < 1) this.born.set(u.id, age = Math.min(1, age + dt * 3.2)); const pop = age < 1 ? 1 - (1 - age) ** 3 * Math.cos(age * 7) : 1
      let mv = this.moves.get(u.id); if (!mv) this.moves.set(u.id, mv = { act: u.act, row: 0, from: 0, k: 0 }); if (mv.act !== u.act) { mv.act = u.act; mv.from = mv.row; mv.k = 1 } mv.k = Math.max(0, mv.k - dt / (u.act === 'attack' || u.act === 'die' ? .08 : .17)); mv.row = frameRow(u.act as AnimId, Math.max(0, u.t))
      c.b.add(u.x, u.y - sink, u.z, u.rot, SCALE * big * Math.max(.05, pop), u.act as AnimId, Math.max(0, u.t), u.flash, 0, u.dead < 0 ? Math.sin(Math.min(1, u.flash) * Math.PI) * .16 : 0, mv.from, mv.k * mv.k * (3 - 2 * mv.k))
      if (u.caught) { this.cage.put(u.x, u.y, u.z); continue }
      if (u.dead < 0 && (u.player >= 0 ? s.players.length > 1 || s.has.team || s.has.seek : s.has.team)) ring(u.x, u.y + .04, u.z, 1, col.set(u.player === this.me.player ? '#d8a94e' : u.team ? '#a5281c' : '#5f7f9e'))
      if (u.id === this.hover && u.dead < 0) ring(u.x, u.y + .05, u.z, 1.15, HC.set('#a5281c'))
      if (u.dead < 0) shade(u.x, u.z, .26 * u.def.body.width * big)
      if (u.dead < 0 && !u.boss && u.hp < u.max && u.max < 1e5) {
        const w = u.boss ? 1.3 : u.player >= 0 ? .8 : .5, p = u.hp / u.max; eu.set(u.x, u.y + c.h * big + .16, u.z)
        m.compose(eu, cam, new THREE.Vector3(w + .06, .13, 1)); this.barBg.matrix(m); eu.addScaledVector(right, -w * (1 - p) / 2); m.compose(eu, cam, new THREE.Vector3(w * p, .075, 1)); this.bar.color(this.bar.matrix(m), col.set(u.team === 0 ? '#6f9a52' : p > .5 ? '#b8432e' : '#a5281c'))
      }
    }
    for (const b of s.builds) { const p = s.center(b.cell), x = b.cell % s.map.w, z = (b.cell / s.map.w) | 0, wall = (X: number, Z: number) => s.builds.some(o => o.kind === 'wall' && o.cell === Z * s.map.w + X), side = wall(x, z - 1) || wall(x, z + 1); this.build[b.kind].put(p.x, p.y, p.z, b.kind === 'wall' && side ? Math.PI / 2 : 0, 1); shade(p.x, p.z, .5); if (b.kind === 'fire') this.glow.put(p.x, p.y + .07, p.z, 0, 2.6 + Math.sin(s.time * 9 + b.cell) * .08); if (b.hp < b.max) { eu.set(p.x, p.y + .95, p.z); m.compose(eu, cam, new THREE.Vector3(.56, .13, 1)); this.barBg.matrix(m); eu.addScaledVector(right, -.25 * (1 - b.hp / b.max)); m.compose(eu, cam, new THREE.Vector3(.5 * b.hp / b.max, .075, 1)); this.bar.color(this.bar.matrix(m), col.set('#7fd6e8')) } }
    ;(this.glow.mesh.material as THREE.ShaderMaterial).uniforms.k.value = .18 + .5 * (1 - s.day)
    for (const t of s.towers) { const p = s.center(t.cell), e = this.tower(t.def); p.y = R.foot(p.x, p.z, .3); const k = 1 + (t.level - 1) * .13; e.body.put(p.x, p.y, p.z, Math.PI / 4, k); e.head?.put(p.x - Math.sin(t.rot) * .06 * t.kick, p.y + e.m.headY * k, p.z - Math.cos(t.rot) * .06 * t.kick, t.rot, k); shade(p.x, p.z, .52) }
    for (const q of s.shots) { const dx = q.tx - q.x, dz = q.tz - q.z; this.shots[q.kind].put(q.x, q.y, q.z, Math.atan2(dx, dz), 1, 1, 1, -Math.atan2(q.ty - q.y, Math.hypot(dx, dz))) }
    if (this.gems) { this.gems.b.begin(); for (const g of s.gems) if (!g.taken) { this.gems.b.put(g.x, g.y + .04 + Math.abs(Math.sin(s.time * 2 + g.cell)) * .1, g.z, s.time * .8 + g.cell, .8); shade(g.x, g.z, .3) } this.gems.b.end() }
    // Yangi effektlar
    const put = (b: Batch, x: number, y: number, z: number, r: number, k: number, t: number, c: string, fade = 1) => { const i = b === this.warnB || b === this.waveB ? b.lay(x, y, z, R.slope(x, z, k * .6), r, k) : b.put(x, y, z, r, k), a = b.mesh.instanceMatrix.array as Float32Array; a[i * 16 + 3] = t; b.color(i, HC.set(c).multiplyScalar(fade)) }
    for (const b of [this.numB, this.arcB, this.ringB, this.warnB, this.waveB, this.xp, this.heart, this.blade]) b.begin()
    this.arcs = this.arcs.filter(a => (a.t += dt / (a.full ? .42 : .26)) < 1); for (const a of this.arcs) if (a.full) put(this.ringB, a.x, a.y, a.z, 0, a.s, a.t, a.c); else put(this.arcB, a.x, a.y, a.z, a.r, a.s, Math.max(.01, a.t), a.c)
    this.warns = this.warns.filter(a => (a.t += dt) < a.T); for (const a of this.warns) put(this.warnB, a.x, a.y + .05, a.z, 0, a.s, a.t / a.T, '#ff3b30')
    this.waves = this.waves.filter(a => (a.t += dt * 2.1) < 1); for (const a of this.waves) put(this.waveB, a.x, a.y + .06, a.z, 0, a.s, a.t, a.c)
    for (const d of s.drops) if (d.kind === 'xp') this.xp.put(d.x, d.y + Math.sin(s.time * 5 + d.x * 9) * .04, d.z, s.time * 3 + d.x, 1.15); else { this.heart.put(d.x, d.y + .08 + Math.sin(s.time * 4) * .05, d.z, Math.PI / 4, 1.4 + Math.sin(s.time * 8) * .1) }
    for (const p of s.players) { const k = p.powers.blades ?? 0, u = p.unit; if (k && u && u.dead < 0) for (let i = 0; i < k; i++) { const a = p.orbit + i / k * 6.283, R = s.bladeR(p); this.blade.put(u.x + Math.cos(a) * R, u.y + .42, u.z + Math.sin(a) * R, -a + Math.PI, 1.15) } }
    this.nums = this.nums.filter(q => (q.t += dt) < .8)
    for (const q of this.nums) { const e = q.t / .8, big = (q.crit ? .34 : q.mine ? .27 : .21) * (e < .15 ? .5 + e * 5 : 1.25 - Math.min(1, (e - .15) * 4) * .25) * (e > .75 ? (1 - e) * 4 : 1) * (stage.size / 9), str = String(q.v); eu.set(q.x, q.y + (1 - (1 - e) ** 2) * .75, q.z).addScaledVector(right, q.dx * e); for (let i = 0; i < str.length; i++) { m.compose(new THREE.Vector3().copy(eu).addScaledVector(right, (i - (str.length - 1) / 2) * big * .62), cam, new THREE.Vector3(big, big, 1)); m.elements[3] = +str[i]; this.numB.color(this.numB.matrix(m), col.set(q.mine ? '#ff6a5a' : q.crit ? '#ffd23c' : '#ffffff')) } }
    for (const b of [this.numB, this.arcB, this.ringB, this.warnB, this.waveB, this.xp, this.heart, this.blade]) b.end()
    this.bitB.begin(); this.bits = this.bits.filter(b => (b.t += dt) < b.life)
    for (const b of this.bits) { b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const k = b.s * (1 - b.t / b.life); this.bitB.color(this.bitB.put(b.x, b.y, b.z, b.t * 9, k), b.c) }
    this.beamB.begin(); this.beams = this.beams.filter(b => (b.t += dt) < .16)
    for (const b of this.beams) { const N = 4; let a = b.a; for (let i = 1; i <= N; i++) { const e = b.a.clone().lerp(b.b, i / N); if (i < N) e.add(new THREE.Vector3((Math.random() - .5) * .25, (Math.random() - .5) * .25, (Math.random() - .5) * .25)); const d = e.clone().sub(a), l = d.length(), w = .045 * (1 - b.t / .2); m.compose(a.clone().add(e).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()), new THREE.Vector3(w, w, l)); this.beamB.matrix(m); a = e } }
    for (const c of this.crowds.values()) c.b.end()
    for (const t of this.towers.values()) { t.body.end(); t.head?.end() }
    for (const b of [this.cage, this.rings, this.glow, this.build.wall, this.build.fire]) b.end()
    this.sh.end(); this.barBg.end(); this.bar.end(); for (const k in this.shots) this.shots[k].end(); this.bitB.end(); this.beamB.end()
  }
  dispose() {
    this.map.dispose(); for (const c of this.crowds.values()) c.b.dispose(); for (const t of this.towers.values()) { t.body.dispose(); t.head?.dispose() }
    for (const b of [this.cage, this.rings, this.glow, this.build.wall, this.build.fire, this.sh, this.barBg, this.bar, this.bitB, this.beamB, ...Object.values(this.shots), this.numB, this.arcB, this.ringB, this.warnB, this.waveB, this.xp, this.heart, this.blade]) b.dispose(); this.gems?.b.dispose()
    for (const o of [this.ring, this.cursor, this.cone]) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } stage.scene.remove(this.group)
  }
}
