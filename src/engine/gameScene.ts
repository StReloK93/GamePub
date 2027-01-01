import * as THREE from 'three'
import type { AssetDef, CharacterDef, Game } from '../domain/types'
import type { Sim } from '../domain/sim'
import type { El } from '../domain/spells'
import { dressed, lookOf, starterAssets, STATES } from '../domain/assets'
import { CONE, type Lamp } from '../domain/sim'
import { ELITES } from '../domain/items'
import { fortSize } from '../domain/forts'
import { RUNES } from '../domain/kit'
import { play, playFx } from './sound'
import { frameRow, type AnimId } from './anims'
import { Batch, CrowdBatch, shadowBatch } from './batch'
import { ST } from './style'
import { propMaterial } from './surface'
import { characterHeight, metrics } from './character'
import { Fog, TeamFog } from './fog'
import { Geo } from './geo'
import { Shoal } from './shoal'
import { mapNeeds, MapScene } from './mapScene'
import { propParts, type Parts } from './parts'
import { drape } from './terrain'
import { stage } from './stage'

/** Personajlar xaritada shu nisbatda kichrayadi: bo‘yi taxminan bir katak. */
const SHOT = { arrow: '#ffe2a0', cannon: '#ff8a3c', ice: '#9fe6ff', magic: '#c78bff' }
const HC = new THREE.Color(), SCALE = .63, RAYS = 26
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s: number; c: THREE.Color; g: number }
const COL = { cast: '', gold: '#ffd23c', hit: '#ffffff', boom: '#ff8a2e', die: '#8f1f1a', coin: '#d1a24c', build: '#e8f1ee', base: '#a5281c', chop: '#c79b72', pick: '#d1a24c', found: '#d8a94e', eat: '#e4574a', shoot: '', swing: '', wave: '', level: '#e0b45c', power: '#8fb0b8', boss: '#7a2f2a', dash: '', spin: '', heart: '#a5281c', ruin: '#8a7f70', xp: '#8fb0b8', loot: '#e8c063', buy: '#c4dd84', miss: '#dfe8ec', nova: '#a8dcf5', quake: '#c9a87c', heal: '#8fe08a', burn: '#ff9a3c', quest: '#e8c063', lamp: '#ffb43c', curse: '#a45cff' }

/** Raqamlar rasmi: uchib chiqadigan zarar sonlari shu bitta rasmdan chiziladi. */
function digits() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 80; const x = c.getContext('2d')!; x.font = '700 66px "Outfit Variable", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'
  for (let i = 0; i < 10; i++) { x.strokeStyle = '#0c0a09'; x.lineWidth = 8; x.strokeText(String(i), i * 64 + 32, 43); x.fillStyle = '#fff'; x.fillText(String(i), i * 64 + 32, 43) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
/** Yassi effekt: rang va so‘nish nusxa rangida keladi. frag "u" (−1..1) bo‘yicha a ni hisoblaydi. */
const flatFx = (frag: string, depth = true) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: depth, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 u;varying vec3 c;varying float k;void main(){u=position.xz;mat4 m=instanceMatrix;k=m[0].w;m[0].w=0.;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*m*vec4(position,1.);}', fragmentShader: `varying vec2 u;varying vec3 c;varying float k;void main(){float r=length(u),a=0.;${frag} a=clamp(a,0.,1.);gl_FragColor=vec4(c*a,a);\n#include <colorspace_fragment>\n}` })
/** O‘yin boshlanishidan oldin yuklanishi kerak bo‘lgan personaj va buyumlar. */
export function gameNeeds(g: Game, chars: Map<string, CharacterDef>, assets: Map<string, AssetDef>, base?: AssetDef) {
  const used = JSON.stringify(g.blocks), all = [...assets.values()], first = (f: (a: AssetDef) => boolean) => all.find(f) ?? []
  // Holatlari boshqa model bilan ko‘rsatilsa, u ham oldindan yuklanadi
  const looks = [...all.filter(a => a.tower && used.includes(`"${a.id}"`)), ...(base ? [base] : [])].flatMap(d => STATES.map(q => dressed(d, lookOf(d, q.id).model)))
  const own = starterAssets(), lanes = g.blocks.some(b => b.type === 'lanes') ? ['kazarma', 'ballista'].map(i => assets.get(i) ?? own.find(a => a.id === i)!) : []
  return [...lanes, ...looks, ...[...chars.values()].filter(c => used.includes(`"${c.id}"`)), ...all.filter(a => used.includes(`"${a.id}"`)), ...mapNeeds(g.map, assets, base)].concat(first(a => a.kind === 'fence'), first(a => a.kind === 'lamp' && a.form === 1), first(a => a.kind === 'chest'))
}
const FLAT = () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
/** Qush: tanasi va yoyilgan qanotlari. Balandligi manfiy-musbat cho‘zilsa qanot qoqadi. */
const birdGeo = () => { const P: number[] = [], K: number[] = [], t = (c: string, ...v: number[]) => { const q = new THREE.Color(c); P.push(...v); for (let i = 0; i < 3; i++) K.push(q.r, q.g, q.b) }
  for (const s of [1, -1]) { t('#c9b48e', s * .07, 0, .2, s * .07, 0, -.16, s * .44, .2, .08); t('#8a5c30', s * .44, .2, .08, s * .07, 0, -.16, s * .42, .2, -.14); t('#5a3a20', s * .44, .2, .08, s * .42, .2, -.14, s * .8, .34, -.16); t('#c9b48e', 0, .07, .1, s * .08, 0, .18, 0, .02, .46); t('#8a5c30', 0, .07, .1, s * .08, 0, .18, s * .08, 0, -.2); t('#8a5c30', 0, .07, .1, s * .08, 0, -.2, 0, .04, -.3); t('#5a3a20', 0, .03, -.24, s * .15, .02, -.52, 0, .02, -.5); t('#c9b48e', 0, -.07, .1, s * .08, 0, .18, s * .08, 0, -.2) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); return g }
interface Num { v: number; x: number; y: number; z: number; t: number; dx: number; c: string }
export class GameScene {
  /** Kadrni bir lahza to‘xtatish va ekran silkinishi: PlayView shularni qo‘llaydi. */
  stop = 0; shake = 0
  private nums: Num[] = []; private numB: Batch; private arcs: { x: number; y: number; z: number; r: number; s: number; t: number; full: boolean; c: string }[] = []; private arcB: Batch; private ringB: Batch; private warns: { x: number; y: number; z: number; s: number; T: number; t: number }[] = []; private warnB: Batch; private waves: { x: number; y: number; z: number; s: number; t: number; c: string }[] = []; private waveB: Batch
  private box: Batch | null = null; private xp: Batch; private heart: Batch; private blade: Batch; private born = new Map<number, number>(); /** Harakatdan harakatga silliq o‘tish */ private moves = new Map<number, { act: string; row: number; from: number; k: number }>()
  private fog?: Fog; private veil?: TeamFog; private shoal?: Shoal; private runeB?: Batch; /** Kuryer qush */ private birdB?: Batch; private bagB?: Batch; private hear = 0
  group = new THREE.Group(); map: MapScene
  private crowds = new Map<string, { b: CrowdBatch; h: number; r: number }>(); private towers = new Map<string, { m: Parts; body: Batch; head?: Batch }>()
  private sh: Batch; private barBg: Batch; private bar: Batch; private shots: Record<string, Batch>; private bits: Bit[] = []; private bitB: Batch; private beams: { a: THREE.Vector3; b: THREE.Vector3; t: number; c: string }[] = []; private beamB: Batch; private gems: { m: Parts; b: Batch } | null = null
  private ring: THREE.Mesh; cursor: THREE.Mesh; private max = stage.quality.hi ? 260 : 130
  private cage: Batch; private rings: Batch; private dials: Batch; private team: Batch; private crowdLine = 1; private glow: Batch; private build: Record<'wall' | 'fire', Batch>; private cone: THREE.Mesh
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
    this.beamB = new Batch(this.group, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 24, false)
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.98, 1, 96).rotateX(-Math.PI / 2), flat('#ffffff', { opacity: .9 })); this.ring.visible = false; this.ring.renderOrder = 4
    this.cursor = new THREE.Mesh(new THREE.PlaneGeometry(.96, .96, 5, 5).rotateX(-Math.PI / 2), flat('#ffffff', { opacity: .5, depthTest: true, depthWrite: false })); this.cursor.visible = false; this.cursor.renderOrder = 2; this.group.add(this.ring, this.cursor)
    const all = [...assets.values(), ...starterAssets()], prop = (f: (a: AssetDef) => boolean) => { const p = propParts(all.find(f)!, q.hi).body; return new Batch(this.group, p.geo, p.mat, 16).rim() }
    this.build = { wall: prop(a => a.kind === 'fence'), fire: prop(a => a.kind === 'lamp' && a.form === 1) }
    const cg = new Geo(6); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; cg.at(Math.cos(a) * .36, 0, Math.sin(a) * .36, () => cg.rod(.022, 0, 1.15, '#38424d', 5)) } cg.loft([{ y: 1.13, rx: .4, c: '#38424d' }, { y: 1.2, rx: .4, c: '#38424d' }, { y: 1.34, rx: .03, c: '#38424d' }], { seg: 8 }); this.cage = new Batch(this.group, cg.build(), propMaterial(), 8)
    this.rings = new Batch(this.group, new THREE.RingGeometry(.3, .37, 28).rotateX(-Math.PI / 2), flat('#ffffff', { depthTest: true, depthWrite: false }), 16, false, true); this.rings.mesh.renderOrder = 2
    this.dials = new Batch(this.group, FLAT(), flatFx('float an=atan(u.x,-u.y)/6.2832+.5; a=smoothstep(.8,.85,r)*smoothstep(1.,.95,r)*(an<k?.95:.25)+smoothstep(1.,.6,r)*.12;'), 24, false, true); this.dials.mesh.renderOrder = 2
    // Jamoa halqasi: cheti qalin, ichi yengil bo‘yalgan doira
    this.team = new Batch(this.group, FLAT(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 u;varying vec3 c;void main(){u=position.xz;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 c;void main(){float r=length(u);float a=smoothstep(1.,.95,r)*(.22+.78*smoothstep(.8,.85,r));if(a<.01)discard;gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}' }), 64, false, true); this.team.mesh.renderOrder = 2
    this.glow = new Batch(this.group, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=position.xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;void main(){float a=smoothstep(1.,0.,length(u));gl_FragColor=vec4(1.,.55,.2,a*k);}' }), 16, false)
    this.cone = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide })); this.cone.frustumCulled = false; this.cone.renderOrder = 2; this.group.add(this.cone)
    this.cone.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RAYS * 9 * 8), 3).setUsage(THREE.DynamicDrawUsage))
    if (sim.has.dark && sim.players[me.player]?.unit) this.fog = new Fog(this.group, sim)
    if (sim.lanes) { if (sim.map.level.includes(1)) this.shoal = new Shoal(this.group, sim.map); this.veil = new TeamFog(this.group, sim, this.me.side as 0 | 1); this.runeB = new Batch(this.group, new THREE.OctahedronGeometry(.3, 0).scale(.8, 1.25, .8), new THREE.MeshLambertMaterial({ emissive: '#666666' }), 4, true, true); this.birdB = new Batch(this.group, birdGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 4); this.bagB = new Batch(this.group, new THREE.IcosahedronGeometry(.13, 0), new THREE.MeshLambertMaterial({ color: '#c98a4a', emissive: '#3a2410' }), 4) }
    if (sim.has.shop) { const c = propParts(all.find(a => a.kind === 'chest')!, q.hi).body; this.box = new Batch(this.group, c.geo, c.mat, 8).rim() }
    const gb = sim.gems.length ? assets.get(sim.game.blocks.find(b => b.type === 'gems')!.p.look as string) ?? [...assets.values()].find(a => a.kind === 'chest') : undefined
    if (gb) { const m = propParts(gb, q.hi); this.gems = { m, b: new Batch(this.group, m.body.geo, m.body.mat, 80).rim() } }
  }
  /** look: 1 – askar (bosiq jamoa rangi), 2 – qahramon (kontur jamoa rangida) */
  private crowd(d: Sim['units'][0]['def'], look = 0, team = 0) { const own = team === this.me.side, id = look ? `${d.id}:${look}:${team}` : d.id; let c = this.crowds.get(id); if (!c) this.crowds.set(id, c = { b: new CrowdBatch(this.group, d, stage.quality.hi, 32, look === 1 ? { wash: team ? '#a87f72' : '#7f95a6' } : look ? { line: own ? '#0b3f8f' : '#8f1408' } : {}), h: characterHeight(d) * SCALE, r: Math.max(.24, metrics(d).armX * 1.3) }); return c }
  private tower(d: AssetDef) { let t = this.towers.get(d.id); if (!t) { const m = propParts(d, stage.quality.hi); this.towers.set(d.id, t = { m, body: new Batch(this.group, m.body.geo, m.body.mat, 16, true, true), head: m.head && new Batch(this.group, m.head.geo, m.head.mat, 16, true, true) }); t.body.rim(); t.head?.rim() } return t }
  /** Qamal aravasi: tirik jonzot emas, shuning uchun buyum modeli bilan chiziladi. */
  private cart(u: Sim['units'][0], side: (x: number, y: number, z: number, r: number, c: THREE.Color) => unknown, mine: (t: number) => THREE.Color, bar: (u: Sim['units'][0], H: number, w: number, on: boolean) => void) {
    const e = this.tower(this.sim.lanes!.cart), sink = u.dead > 0 ? u.dead * .35 : 0, h = 1 + Math.min(1, u.flash) * .9; e.body.color(e.body.put(u.x, u.y - sink + (u.act === 'walk' || u.act === 'run' ? Math.abs(Math.sin(u.t * 9)) * .02 : 0), u.z, u.rot, .95), HC.setRGB(h * (u.team ? 1.1 : .92), h * .94, h * (u.team ? .86 : 1.1)))
    if (u.dead >= 0) return; if (ST.rings) side(u.x, u.y + .045, u.z, .44, mine(u.team)); bar(u, e.m.height * .95 + .2, .7, u.hp < u.max)
  }
  private stepT = 0; private casts: { id: number; t: number; T: number; c: string }[] = []
  /** Katak ustidagi belgi va minora masofasi. */
  select(cell: number, range: number, ok = true) {
    const on = cell >= 0; this.cursor.visible = on; this.ring.visible = on && range > 0; if (!on) return
    const x = cell % this.sim.map.w + .5, z = ((cell / this.sim.map.w) | 0) + .5, R = this.map.relief
    drape(this.cursor, R, x, z); (this.cursor.material as THREE.MeshBasicMaterial).color.set(ok ? '#d8a94e' : '#a5281c'); if (range) drape(this.ring, R, x, z, range, .06)
  }
  /** Minora tanlanganda qurish mumkin bo‘lgan kataklar yoritiladi. */
  showFree = false; private pads?: Batch; private padsOn = false
  private free() {
    if (!this.showFree && !this.padsOn) return; this.padsOn = this.showFree; const m = this.sim.map, R = this.map.relief
    this.pads ??= new Batch(this.group, new THREE.PlaneGeometry(.86, .86).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#dff0a8', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 256, false)
    this.pads.begin(); if (this.showFree) for (let c = 0; c < m.w * m.h; c++) if (this.sim.canBuild(c)) { const x = c % m.w + .5, z = ((c / m.w) | 0) + .5; this.pads.lay(x, R.at(x, z) + .05, z, R.slope(x, z, .4), 0, 1) } this.pads.end()
  }
  private jolt(stop: number, shake: number) { this.stop = Math.max(this.stop, stop); this.shake = Math.max(this.shake, shake) }
  /** Mahorat maydoni: halqa va kuchiga xos zarralar (olov ko‘tariladi, muz sochiladi, zulmat aylanadi). */
  private field(x: number, y: number, z: number, r: number, el: El, color: string) {
    this.waves.push({ x, y, z, s: r * 1.12, t: 0, c: color }); const C = new THREE.Color(color), up = el === 'fire' || el === 'holy' || el === 'poison' || el === 'blood', turn = el === 'dark' || el === 'moon' || el === 'wind', n = Math.round(Math.min(26, 6 + r * 5) * (stage.quality.hi ? 1 : .55)), dim = C.clone().multiplyScalar(.55)
    for (let i = 0; i < n && this.bits.length < this.max; i++) { const a = Math.random() * 6.283, q = r * Math.sqrt(Math.random()), S = Math.sin(a), K = Math.cos(a), v = turn ? 2.2 : up ? .25 : 1.5 + Math.random()
      this.bits.push({ x: x + S * q, y: y + .1, z: z + K * q, vx: turn ? K * v : S * v, vy: up ? 1.4 + Math.random() * 1.8 : el === 'earth' ? 2.4 + Math.random() * 2 : .8 + Math.random() * 1.2, vz: turn ? -S * v : K * v, t: 0, life: .42 + Math.random() * .3, s: (el === 'earth' ? .1 : .06) + Math.random() * .05, c: i % 3 ? C : dim, g: up ? -.5 : turn ? 0 : 9 }) }
  }
  private burst(x: number, y: number, z: number, c: string, n: number, v: number, s: number, g = 9, dir?: number) {
    const col = new THREE.Color(c); for (let i = 0; i < n && this.bits.length < this.max; i++) { const a = dir === undefined ? Math.random() * 6.28 : Math.PI / 2 - dir + (Math.random() - .5) * 1.5, k = v * (.4 + Math.random() * .6); this.bits.push({ x, y, z, vx: Math.cos(a) * k, vy: k * (.6 + Math.random()), vz: Math.sin(a) * k, t: 0, life: .35 + Math.random() * .35, s: s * (.6 + Math.random() * .7), c: col, g }) }
  }
  /** Qidiruvchi nimani ko‘rayotganini yerda ko‘rsatadi. */
  private cones() {
    const s = this.sim, p = this.cone.geometry.getAttribute('position') as THREE.BufferAttribute; let k = 0
    if (s.has.seek && !s.pass && s.hideT <= 0) for (const u of s.units) if (s.isSeeker(u) && u.dead < 0 && (!s.has.dark || (u.player !== this.me.player && s.shows(s.players[this.me.player]?.unit ?? null, this.me.side, u))) && k < RAYS * 3 * 8) for (let i = 0; i < RAYS; i++) {
      const P = [i, i + 1].map(j => { const a = u.rot + (j / RAYS * 2 - 1) * CONE, dx = Math.sin(a), dz = Math.cos(a), d = s.clear(u.x, u.z, dx, dz, s.seeRange); return [u.x + dx * d, u.z + dz * d] })
      p.setXYZ(k++, u.x, u.y + .05, u.z); p.setXYZ(k++, P[0][0], u.y + .05, P[0][1]); p.setXYZ(k++, P[1][0], u.y + .05, P[1][1])
    }
    this.cone.visible = k > 0; if (k) { this.cone.geometry.setDrawRange(0, k); p.needsUpdate = true }
  }
  /** Mash’al: yonmagani gulxan o‘tini va xira halqa, yonayotganida halqa to‘ladi. */
  private lamp(l: Lamp, t: number) {
    this.build.fire.put(l.x, l.y, l.z, l.cell, l.lit ? 1.15 : .8); this.dial(l.x, l.y, l.z, 1.3, l.k, l.lit ? '#ffb43c' : '#ffe7b0')
    if (!l.lit && !l.k) return
    this.glow.put(l.x, l.y + .07, l.z, 0, (l.lit ? 3 : 1 + l.k) + Math.sin(t * 9 + l.cell) * .08); if (Math.random() < (l.lit ? .25 : .1) && this.bits.length < this.max) this.burst(l.x, l.y + .35, l.z, Math.random() < .5 ? '#ff8a2e' : '#ffd23c', 1, .5, .09, -2.5)
  }
  private mist(x: number, y: number, z: number, t: number) { const i = this.dials.lay(x, y + .055, z, this.map.relief.slope(x, z, .5), 0, .95 + Math.sin(t * 7) * .08); (this.dials.mesh.instanceMatrix.array as Float32Array)[i * 16 + 3] = 1; this.dials.color(i, HC.set('#a45cff')) }
  /** Yerdagi aylana ko‘rsatkich: k bo‘yicha to‘ladi. */
  private dial(x: number, y: number, z: number, r: number, k: number, c: string) { const i = this.dials.lay(x, y + .05, z, this.map.relief.slope(x, z, r * .6), 0, r); (this.dials.mesh.instanceMatrix.array as Float32Array)[i * 16 + 3] = Math.max(.001, k); this.dials.color(i, HC.set(c)) }
  /** Bosilgan joy belgisi: kichrayib yo‘qoladigan halqa. */
  /** Mahorat mo‘ljali: joyi, ta’sir doirasi va yetish masofasi */ aim: { x: number; z: number; r: number; R: number } | null = null
  hover = -1; trail: { x: number; z: number }[] = []; private marks: { x: number; y: number; z: number; t: number; foe: boolean }[] = []
  mark(p: { x: number; y: number; z: number }, foe: boolean, add = false) { this.marks = [...(add ? this.marks : []), { x: p.x, y: p.y, z: p.z, t: 0, foe }] }
  draw(dt: number) {
    { const S = this.sim, r = S.baseMax ? S.baseHp / S.baseMax : 1, q = r <= 0 ? 'dead' : r < .5 ? 'hurt' : null; if (q !== this.map.baseState) { this.map.baseState = q; S.mapDirty = true } }
    if (this.sim.mapDirty) { this.sim.mapDirty = false; this.map.setItems(this.sim.map, this.assets, this.base) }
    this.free(); this.cones(); this.cage.begin(); this.rings.begin(); this.dials.begin(); this.team.begin(); this.glow.begin(); this.build.wall.begin(); this.build.fire.begin()
    const s = this.sim, soft = !stage.quality.shadows, eu = new THREE.Vector3(), R = this.map.relief
    const mine = (t: number) => HC.set(t === 2 ? '#ffc23c' : t === this.me.side ? '#2f9bff' : '#ff3526'), side = (x: number, y: number, z: number, r: number, c: THREE.Color) => this.team.color(this.team.lay(x, y, z, R.slope(x, z, .3), 0, r), c)
    const ring = (x: number, y: number, z: number, k: number, c: THREE.Color) => this.rings.color(this.rings.lay(x, y, z, R.slope(x, z, .3), 0, k), c), shade = (x: number, z: number, r: number) => { if (soft) this.sh.lay(x + .03, R.at(x + .03, z) + .03, z, R.slope(x, z, .25), 0, r) }
    for (const f of s.fx.splice(0)) {
      if (this.me.sound) playFx(f.type, Math.hypot(f.x - stage.target.x, f.z - stage.target.z))
      if (f.type === 'bolt') { this.beams.push({ a: new THREE.Vector3(f.x, f.y, f.z), b: new THREE.Vector3(f.x2, f.y2, f.z2), t: 0, c: f.color ?? '#fff3a0' }); continue }
      if (f.type === 'zone') { this.field(f.x, f.y, f.z, f.s, f.el, f.color); if (f.by === this.me.player) this.jolt(.012, .02); continue }
      if (f.type === 'cone') { this.arcs.push({ x: f.x, y: f.y + .3, z: f.z, r: f.r, s: f.s, t: 0, full: false, c: f.color }); const C = HC.set(f.color).clone(); for (let i = 0; i < (stage.quality.hi ? 34 : 18) && this.bits.length < this.max; i++) { const a = f.r + (Math.random() - .5) * 1.5, v = f.s * (1.3 + Math.random() * 1.6); this.bits.push({ x: f.x, y: f.y + .55, z: f.z, vx: Math.sin(a) * v, vy: .3 + Math.random(), vz: Math.cos(a) * v, t: 0, life: .34 + Math.random() * .16, s: .07 + Math.random() * .05, c: C, g: 2 }) } continue }
      if (f.type === 'warn') { this.warns.push({ x: f.x, y: f.y, z: f.z, s: f.s, T: f.t, t: 0 }); continue }
      const c = f.color ?? COL[f.type], me = f.by === this.me.player, near = Math.hypot(f.x - stage.target.x, f.z - stage.target.z) < 7
      switch (f.type) {
        case 'hit': this.burst(f.x, f.y, f.z, f.crit ? '#e0b45c' : c, f.crit ? 7 : 3, f.crit ? 2.6 : 1.6, f.crit ? .06 : .04, 6, f.r); if (f.n && me && f.crit && this.nums.length < 40) this.nums.push({ v: f.n, x: f.x, y: f.y + .35, z: f.z, t: 0, c: '#ff4030', dx: (Math.random() - .5) * .8 }); if (me && f.crit) this.jolt(.045, .05); else if (f.s && near) this.jolt(0, .07); break
        case 'boom': this.burst(f.x, f.y, f.z, c, 14, 3.2, .1); this.burst(f.x, f.y, f.z, '#6b5a66', 7, 1.6, .14, 1); this.waves.push({ x: f.x, y: f.y, z: f.z, s: 1.5, t: 0, c: '#fff0c8' }); if (near) this.jolt(0, .09); break
        case 'die': { const big = f.s === 2; this.burst(f.x, f.y, f.z, c, big ? 30 : 8, big ? 4.5 : 2.6, big ? .13 : .075, 8, f.r); this.burst(f.x, f.y, f.z, '#b8a88c', big ? 14 : 4, 1.4, .1, -1.5); if (big) { this.waves.push({ x: f.x, y: f.y, z: f.z, s: 4, t: 0, c: '#e0b45c' }); this.jolt(.16, .3) } else if (me) this.jolt(.03, .035); break }
        case 'swing': this.arcs.push({ x: f.x, y: f.y, z: f.z, r: f.r ?? 0, s: (f.s ?? 1.4) * 1.05, t: 0, full: false, c: f.crit ? '#d9b98a' : '#d8dcde' }); break
        case 'spin': this.arcs.push({ x: f.x, y: f.y, z: f.z, r: 0, s: (f.s ?? 2) * 1.05, t: 0, full: true, c: '#d5dde0' }); this.waves.push({ x: f.x, y: f.y - .2, z: f.z, s: (f.s ?? 2) * 1.2, t: 0, c: '#8fb0b8' }); if (me) this.jolt(.06, .14); break
        case 'dash': this.burst(f.x, f.y, f.z, '#b8a88c', 8, 1.2, .1, 1, (f.r ?? 0) + Math.PI); break
        case 'level': case 'power': case 'boss': this.waves.push({ x: f.x, y: f.y, z: f.z, s: f.type === 'boss' ? 3 : 2.2, t: 0, c }); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; this.bits.push({ x: f.x + Math.cos(a) * .4, y: f.y, z: f.z + Math.sin(a) * .4, vx: Math.cos(a) * .5, vy: 2 + Math.random() * 1.6, vz: Math.sin(a) * .5, t: 0, life: .7 + Math.random() * .3, s: .07, c: new THREE.Color(c), g: 1.5 }) } if (f.type === 'boss') this.jolt(0, .25); break
        case 'cast': { const own = f.team === this.me.side, k = own ? '#5fb4ff' : '#ff3526'; if (me) break; this.casts.push({ id: f.id!, t: 0, T: f.t || .01, c: k }); this.waves.push({ x: f.x, y: f.y, z: f.z, s: own ? 1.6 : 2.6, t: 0, c: k }); break }
        case 'curse': case 'lamp': this.waves.push({ x: f.x, y: f.y, z: f.z, s: 2.4, t: 0, c }); this.burst(f.x, f.y + .5, f.z, c, 18, 2.8, .08, 4); if (me) this.jolt(.05, .2); break
        case 'burn': this.burst(f.x, f.y, f.z, Math.random() < .5 ? c : '#ffd23c', 2, .7, .06, -2.5); break
        case 'miss': this.arcs.push({ x: f.x, y: f.y - .3, z: f.z, r: Math.random() * 6, s: .7, t: .2, full: true, c }); break
        case 'nova': case 'quake': this.waves.push({ x: f.x, y: f.y, z: f.z, s: (f.s ?? 2) * 1.15, t: 0, c }, { x: f.x, y: f.y, z: f.z, s: (f.s ?? 2) * .8, t: -.18, c: '#ffffff' }); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, r = (f.s ?? 2) * (.35 + Math.random() * .6); this.bits.push({ x: f.x + Math.sin(a) * r, y: f.y, z: f.z + Math.cos(a) * r, vx: 0, vy: 1.6 + Math.random() * 1.8, vz: 0, t: 0, life: .5 + Math.random() * .3, s: f.type === 'nova' ? .09 : .12, c: new THREE.Color(i % 3 ? c : f.type === 'nova' ? '#ffffff' : '#7a6a55'), g: 7 }) } if (me) this.jolt(.05, f.type === 'quake' ? .28 : .12); break
        case 'heal': case 'loot': case 'quest': case 'buy': if (f.type === 'buy' && !me) break; this.waves.push({ x: f.x, y: f.y, z: f.z, s: (f.s ?? 1.2) * 1.1, t: 0, c }); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; this.bits.push({ x: f.x + Math.cos(a) * .35, y: f.y, z: f.z + Math.sin(a) * .35, vx: 0, vy: 1.1 + Math.random(), vz: 0, t: 0, life: .6 + Math.random() * .3, s: .06, c: new THREE.Color(c), g: .8 }) } break
        case 'gold': if (me && f.n) this.nums.push({ v: f.n, x: f.x, y: f.y + .2, z: f.z, t: -.12, c: '#ffd23c', dx: 0 }); break
        case 'xp': this.burst(f.x, f.y, f.z, c, 3, 1, .035, 2); break
        case 'ruin': this.burst(f.x, f.y + .3, f.z, c, 22, 3, .12); this.burst(f.x, f.y + .3, f.z, '#5b554c', 10, 1.4, .16, -1); this.waves.push({ x: f.x, y: f.y, z: f.z, s: 1.8, t: 0, c: '#b8a88c' }); if (near) this.jolt(0, .16); break
        case 'chop': this.burst(f.x, f.y, f.z, c, 6, 1.8, .055); break
        case 'base': this.burst(f.x, f.y + .5, f.z, c, 20, 3.4, .1); this.waves.push({ x: f.x, y: f.y, z: f.z, s: 2.4, t: 0, c: '#a5281c' }); this.jolt(0, .22); break
        case 'coin': case 'pick': case 'found': case 'eat': case 'heart': this.burst(f.x, f.y + .2, f.z, c, 14, 2.6, .065); this.waves.push({ x: f.x, y: f.y, z: f.z, s: .9, t: 0, c }); break
        case 'build': this.burst(f.x, f.y + .1, f.z, c, 12, 2, .09, 3); this.waves.push({ x: f.x, y: f.y, z: f.z, s: 1.1, t: 0, c: '#b8a88c' }); break
      }
    }
    // Mahorat ishlatayotgan qahramon ostida doira to‘ladi, atrofidan uchqun ko‘tariladi
    this.casts = this.casts.filter(q => (q.t += dt) < q.T + .5); for (const q of this.casts) { const u = s.units.find(e => e.id === q.id); if (!u || u.dead >= 0 || !s.shows(s.players[this.me.player]?.unit ?? null, this.me.side, u)) continue; const k = Math.min(1, q.t / q.T); this.dial(u.x, u.y, u.z, 1.05 - Math.max(0, q.t - q.T) * .9, k, q.c); if (Math.random() < dt * 60 && this.bits.length < this.max) { const a = Math.random() * 6.283; this.bits.push({ x: u.x + Math.cos(a) * .7, y: u.y + .1, z: u.z + Math.sin(a) * .7, vx: 0, vy: 2.2, vz: 0, t: 0, life: .5, s: .09, c: new THREE.Color(q.c), g: 0 }) } }
    // Ko‘chish: qahramon turgan joyda ham, boradigan joyda ham doira to‘lib boradi, to‘lganda ko‘chadi
    for (const p of s.players) if (p.recall > 0 && p.unit && p.unit.dead < 0 && s.lanes) { const u = p.unit, k = 1 - p.recall / 3, own = p.side === this.me.side, c = own ? '#3c9bff' : '#ff5a3c', spots = [u as { x: number; y: number; z: number }]; if (own) { const q = s.center(p.toFort >= 0 ? s.around(p.toFort, 2) : u.home); if (Math.hypot(q.x - u.x, q.z - u.z) > 2.5) spots.push(q) } else if (!s.shows(s.players[this.me.player]?.unit ?? null, this.me.side, u)) continue
      for (const q of spots) { this.dial(q.x, q.y, q.z, 1.5, k, c); for (let i = 0; i < 2; i++) if (Math.random() < dt * (20 + k * 50) && this.bits.length < this.max) { const a = Math.random() * 6.283; this.bits.push({ x: q.x + Math.cos(a) * 1.25, y: q.y, z: q.z + Math.sin(a) * 1.25, vx: -Math.cos(a) * .6, vy: 1.6 + k * 2.4, vz: -Math.sin(a) * .6, t: 0, life: .8, s: .08, c: new THREE.Color(Math.random() < .3 ? '#ffffff' : c), g: 0 }) } } }
    this.marks = this.marks.filter(q => (q.t += dt) < .55)
    for (const q of this.marks) ring(q.x, q.y + .05, q.z, 1.25 * (1 - q.t / .6), HC.set(q.foe ? '#a5281c' : '#ffffff'))
    const last = this.trail.at(-1); if (last) ring(last.x, R.at(last.x, last.z) + .045, last.z, .42 + Math.sin(s.time * 6) * .05, HC.set('#ffffff'))
    if (this.aim && s.players[this.me.player]?.unit) { const a = this.aim, u = s.players[this.me.player].unit!; this.dial(u.x, u.y, u.z, a.R / .92, .001, '#dff0a8'); const d = Math.hypot(a.x - u.x, a.z - u.z), q = Math.min(1, a.R / (d || 1)), X = u.x + (a.x - u.x) * q, Z = u.z + (a.z - u.z) * q; this.dial(X, R.at(X, Z), Z, a.r, 1, '#dff0a8') }
    for (const c of this.crowds.values()) c.b.begin()
    for (const t of this.towers.values()) { t.body.begin(); t.head?.begin() }
    this.map.tick(dt, s.day)
    this.sh.begin(); this.barBg.begin(); this.bar.begin(); for (const k in this.shots) this.shots[k].begin()
    const cam = stage.camera.quaternion, m = new THREE.Matrix4(), right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam), col = new THREE.Color()
    const eye = s.players[this.me.player]?.unit ?? null; this.fog?.draw(dt, eye); this.veil?.draw(dt, eye?.y ?? stage.target.y - .4); let step = 0
    // Katta jangda ekrandan tashqaridagilar chizilmaydi
    const far = stage.size * Math.max(1, stage.w / stage.h) * .75 + 3, seen = (x: number, z: number) => !s.lanes || Math.hypot(x - stage.target.x, z - stage.target.z) < far
    // Uch yo‘lda jon chizig‘i: o‘ziniki yashil, raqibniki qizil, kattaroqning chizig‘i uzunroq. Qahramonda tagida mana
    const bar = (u: Sim['units'][0], H: number, w: number, on: boolean) => {
      if (!ST.bars || u.dead >= 0 || !on) return; const p = Math.max(0, u.hp / u.max), own = u.team === this.me.side, M = u.kit && own ? u.kit.mmax ? u.kit.mp / u.kit.mmax : 0 : -1, row = (y: number, h: number, q: number, c: string) => { eu.set(u.x, u.y + H + y, u.z).addScaledVector(right, -w * (1 - q) / 2); m.compose(eu, cam, new THREE.Vector3(Math.max(.001, w * q), h, 1)); this.bar.color(this.bar.matrix(m), col.set(c)) }
      eu.set(u.x, u.y + H - (M < 0 ? 0 : .035), u.z); m.compose(eu, cam, new THREE.Vector3(w + .06, M < 0 ? .13 : .19, 1)); this.barBg.matrix(m); row(0, .08, p, u.team === 2 ? '#d9b04a' : own ? '#74c044' : '#d8402f'); if (M >= 0) row(-.085, .045, M, '#4f9bff')
    }
    for (const u of s.units) {
      if (u.fort || (u.dead > 1.6 && !u.caught) || !seen(u.x, u.z)) continue
      if ((s.has.seek || s.has.dark || s.lanes) && u.player !== this.me.player && !s.shows(eye, this.me.side, u)) { if (eye && u.act === 'run' && !s.lanes) step = Math.max(step, 1 - Math.hypot(u.x - eye.x, u.z - eye.z) / 7); continue }
      if (s.lanes && u.kind === 2 && u.ai === 'lane') { this.cart(u, side, mine, bar); continue }
      const c = s.lanes && u.team < 2 ? this.crowd(u.def, u.kit ? 2 : 1, u.team) : this.crowd(u.def), sink = u.dead > 1.1 ? (u.dead - 1.1) * .9 : 0, big = u.boss ? 1.75 : u.elite ? 1.24 : u.kit && s.lanes ? u.buff.grow > 0 ? 1.62 : 1.3 : u.ai === 'champ' || u.kit ? 1.12 : u.ai === 'lane' ? .84 + u.super * .1 : s.lanes && u.ai === 'wild' ? [.74, .9, .96, 1.25][u.kind] : 1
      // Paydo bo‘lganda yerdan o‘sib chiqadi, zarba yeganda pachoqlanadi
      let age = this.born.get(u.id) ?? 0; if (age < 1) this.born.set(u.id, age = Math.min(1, age + dt * 3.2)); const pop = age < 1 ? 1 - (1 - age) ** 3 * Math.cos(age * 7) : 1
      let mv = this.moves.get(u.id); if (!mv) this.moves.set(u.id, mv = { act: u.act, row: 0, from: 0, k: 0 }); if (mv.act !== u.act) { mv.act = u.act; mv.from = mv.row; mv.k = 1 } mv.k = Math.max(0, mv.k - dt / (u.act === 'attack' || u.act === 'die' ? .08 : .17)); mv.row = frameRow(u.act as AnimId, Math.max(0, u.t))
      c.b.add(u.x, u.y - sink, u.z, u.rot, SCALE * big * Math.max(.05, pop), u.act as AnimId, Math.max(0, u.t), u.flash, 0, u.dead < 0 ? Math.sin(Math.min(1, u.flash) * Math.PI) * .16 : 0, mv.from, mv.k * mv.k * (3 - 2 * mv.k))
      if (u.caught) { this.cage.put(u.x, u.y, u.z); if (s.save) this.dial(u.x, u.y, u.z, .62, u.free, '#8fe08a'); continue }
      if (s.pass && s.isSeeker(u)) { this.mist(u.x, u.y, u.z, s.time); if (Math.random() < dt * 14 && this.bits.length < this.max) this.burst(u.x, u.y + .3, u.z, '#a45cff', 1, .5, .07, -2) }
      if (s.has.seek && u.dead < 0) { if (s.on(u, 'shield') || u.safe > 0) ring(u.x, u.y + .05, u.z, 1.6, HC.set('#8fe08a')); if (s.on(u, 'vanish')) ring(u.x, u.y + .05, u.z, 1.6, HC.set('#c9d6ff')) }
      if (ST.rings && u.dead < 0) side(u.x, u.y + .045, u.z, (u.player >= 0 || u.ai === 'champ' ? .42 : Math.min(.4, Math.max(.3, c.r))) * big * pop, u.player === this.me.player && s.players.length > 1 ? HC.set('#5fe3ff') : mine(u.team))
      if (u.elite && u.dead < 0) { ring(u.x, u.y + .04, u.z, 1.5 + Math.sin(s.time * 5 + u.id) * .08, col.set(ELITES[u.elite].color)); this.glow.put(u.x, u.y + .06, u.z, 0, .8) }
      if (u.burnT > 0 && u.dead < 0 && Math.random() < dt * 9 && this.bits.length < this.max) this.burst(u.x, u.y + .3, u.z, '#ff8a2e', 1, .5, .06, -2.5)
      if (u.id === this.hover && u.dead < 0) ring(u.x, u.y + .05, u.z, 1.4 * big, HC.set(ST.rings ? '#ffffff' : '#ff3526'))
      if (u.dead < 0) shade(u.x, u.z, c.r * big)
      if (s.lanes && u.dead < 0) { if (u.stun > 0) ring(u.x, u.y + c.h * big + .1, u.z, .8 + Math.sin(s.time * 14) * .12, HC.set('#ffe066')); if (u.buff.hide > 0) ring(u.x, u.y + .06, u.z, 1.7, HC.set('#c9a0ff')); if (u.buff.dbl > 0) ring(u.x, u.y + .06, u.z, 1.5, HC.set('#4f9bff')); if (u.buff.shell > 0) { const g = '#ffe9a8'; ring(u.x, u.y + .35, u.z, 1.25, HC.set(g)); ring(u.x, u.y + .8, u.z, 1.1, HC.set(g)) } if (u.buff.undying > 0 || u.buff.invert > 0) ring(u.x, u.y + .5, u.z, 1.5 + Math.sin(s.time * 9) * .12, HC.set(u.buff.invert > 0 ? '#b87cff' : '#fff3c8')); if (u.buff.root > 0) { ring(u.x, u.y + .05, u.z, 1, HC.set('#a7d84f')); ring(u.x, u.y + .16, u.z, .8, HC.set('#7fae52')) } if (u.buff.mark > 0) ring(u.x, u.y + c.h * big + .28, u.z, .6, HC.set('#ff4b43')); if (u.buff.blind > 0 || u.buff.fear > 0 || u.mute > 0) ring(u.x, u.y + c.h * big + .06, u.z, .7, HC.set(u.buff.fear > 0 ? '#b87cff' : u.mute > 0 ? '#8fb8ff' : '#6b6b6b')); if (u.kit && u.kit.soul > 0) this.glow.put(u.x, u.y + .06, u.z, 0, 1.3); bar(u, c.h * big + .18, u.boss ? 1.5 : u.kit ? 1 : u.kind > 1 && u.ai === 'wild' ? .7 : .5, u.hp < u.max || !!u.kit || u.super > 0); continue }
      if (ST.bars && u.dead < 0 && !u.boss && (u.hp < u.max || u.ai === 'champ') && u.max < 1e5) {
        const w = u.boss ? 1.3 : u.player >= 0 || u.ai === 'champ' ? .8 : u.elite ? .75 : .5, p = u.hp / u.max; eu.set(u.x, u.y + c.h * big + .16, u.z)
        m.compose(eu, cam, new THREE.Vector3(w + .06, .13, 1)); this.barBg.matrix(m); eu.addScaledVector(right, -w * (1 - p) / 2); m.compose(eu, cam, new THREE.Vector3(w * p, .075, 1)); this.bar.color(this.bar.matrix(m), col.set(u.team === 0 ? '#6f9a52' : p > .5 ? '#b8432e' : '#a5281c'))
      }
    }
    for (const l of s.lamps) this.lamp(l, s.time)
    for (const b of s.builds) { const p = s.center(b.cell), x = b.cell % s.map.w, z = (b.cell / s.map.w) | 0, wall = (X: number, Z: number) => s.builds.some(o => o.kind === 'wall' && o.cell === Z * s.map.w + X), side = wall(x, z - 1) || wall(x, z + 1); this.build[b.kind].put(p.x, p.y, p.z, b.kind === 'wall' && side ? Math.PI / 2 : 0, 1); shade(p.x, p.z, .5); if (b.kind === 'fire') this.glow.put(p.x, p.y + .07, p.z, 0, 2.6 + Math.sin(s.time * 9 + b.cell) * .08); if (ST.bars && b.hp < b.max) { eu.set(p.x, p.y + .95, p.z); m.compose(eu, cam, new THREE.Vector3(.56, .13, 1)); this.barBg.matrix(m); eu.addScaledVector(right, -.25 * (1 - b.hp / b.max)); m.compose(eu, cam, new THREE.Vector3(.5 * b.hp / b.max, .075, 1)); this.bar.color(this.bar.matrix(m), col.set('#7fd6e8')) } }
    ;(this.glow.mesh.material as THREE.ShaderMaterial).uniforms.k.value = .24 + .5 * (1 - s.day)
    this.map.puffs.length = 0
    const keep = (c: number, d: AssetDef, level: number, hp: number, max: number, flash: number, rot: number, kick: number, team: number, size = 1) => {
      // Ko‘rinishi holatiga qarab: daraja, shikast, vayrona
      const p = s.center(c), dead = hp <= 0, L = level > 1 ? lookOf(d, level > 2 ? 'l3' : 'l2') : null, D = dead ? lookOf(d, 'dead') : hp < max * .5 ? lookOf(d, 'hurt') : null
      const e = this.tower(dressed(d, D?.model ?? L?.model)), k = 1.18 * size * (L?.size ?? 1) * (D?.size ?? 1), T = (L?.tone ?? 1) * (D?.tone ?? 1), h = 1 + flash * .9; p.y = R.foot(p.x, p.z, .3); if (s.lanes) col.setRGB(T * h * (team ? 1.14 : .9), T * (team ? .88 : .98), T * (team ? .84 : 1.14)); else col.setRGB(T * h, T, T); if (d.tone) col.multiply(HC.set(d.tone))
      e.body.color(e.body.put(p.x, p.y, p.z, s.map.flat ? 0 : Math.PI / 4, k), col); if (e.head && !dead) e.head.color(e.head.put(p.x - Math.sin(rot) * .06 * kick, p.y + e.m.headY * k, p.z - Math.cos(rot) * .06 * kick, rot, k), col); shade(p.x, p.z, .52 * size)
      if (L?.smoke || D?.smoke) this.map.puffs.push({ x: p.x, y: p.y + e.m.height * k * (dead ? .4 : .8), z: p.z })
      if (ST.rings && !dead) side(p.x, p.y + .05, p.z, .62 * size * (L?.size ?? 1), mine(team))
      if (ST.bars && !dead && (hp < max || s.lanes)) { const w = s.lanes ? 1.5 : .62; eu.set(p.x, p.y + e.m.height * k + .22, p.z); m.compose(eu, cam, new THREE.Vector3(w + .06, .15, 1)); this.barBg.matrix(m); eu.addScaledVector(right, -w / 2 * (1 - hp / max)); m.compose(eu, cam, new THREE.Vector3(w * hp / max, .085, 1)); this.bar.color(this.bar.matrix(m), col.set(s.lanes ? team === this.me.side ? '#74c044' : '#d8402f' : '#7fb4c8')) }
    }
    for (const t of s.towers) keep(t.cell, t.def, t.level, t.hp, t.max, t.flash, t.rot, t.kick, 0)
    if (s.lanes) for (const u of s.lanes.forts) if (seen(u.x, u.z)) { const f = u.fort!; keep(f.cell, f.def, f.tier === 3 && f.rax === undefined || f.tier === 4 ? 2 : 1, u.hp, u.max, Math.min(1, u.flash), u.rot, Math.max(0, 1 - u.t * 5), u.team, fortSize(f.tier, f.rax, f.def.model)); if (u.dead < 0 && s.lanes.glyph[u.team as 0] > 0) ring(u.x, u.y + .1, u.z, 2.6, HC.set('#8fd0ff')); if (u.dead < 0 && f.range && eye && u.team !== this.me.side) { const d = Math.hypot(eye.x - u.x, eye.z - u.z); if (d < f.range + 2.5) this.dial(u.x, u.y, u.z, f.range / .92, .001, d < f.range ? '#ff3526' : '#ffb09a') } }
    // Ko‘rinmayotgan odamning qadami eshitiladi: yaqinlashgani sari balandroq
    if (this.me.sound && step > 0 && (this.hear -= dt) <= 0) { this.hear = .3; play('step', step * .9) }
    const hero = s.players[this.me.player]?.unit; if (this.me.sound && hero && hero.dead < 0 && hero.act === 'run' && (this.stepT -= dt) <= 0) { this.stepT = .31; play('step', .5) }
    for (const q of s.shots) { const dx = q.tx - q.x, dz = q.tz - q.z; const K = q.size ?? 1, B = this.shots[q.kind], r = Math.atan2(dx, dz), p = -Math.atan2(q.ty - q.y, Math.hypot(dx, dz)); B.put(q.x, q.y, q.z, r, K, K, K, p); if (K > 1.5) this.glow.put(q.x, s.groundAt(q.x, q.z) + .08, q.z, 0, K * .55) }
    if (this.gems) { this.gems.b.begin(); for (const g of s.gems) if (!g.taken) { this.gems.b.put(g.x, g.y + .04 + Math.abs(Math.sin(s.time * 2 + g.cell)) * .1, g.z, s.time * .8 + g.cell, .8); shade(g.x, g.z, .3) } this.gems.b.end() }
    // Yangi effektlar
    const put = (b: Batch, x: number, y: number, z: number, r: number, k: number, t: number, c: string, fade = 1) => { const i = b === this.warnB || b === this.waveB ? b.lay(x, y, z, R.slope(x, z, k * .6), r, k) : b.put(x, y, z, r, k), a = b.mesh.instanceMatrix.array as Float32Array; a[i * 16 + 3] = t; b.color(i, HC.set(c).multiplyScalar(fade)) }
    for (const b of [this.numB, this.arcB, this.ringB, this.warnB, this.waveB, this.xp, this.heart, this.blade]) b.begin()
    this.arcs = this.arcs.filter(a => (a.t += dt / (a.full ? .42 : .26)) < 1); for (const a of this.arcs) if (a.full) put(this.ringB, a.x, a.y, a.z, 0, a.s, a.t, a.c); else put(this.arcB, a.x, a.y, a.z, a.r, a.s, Math.max(.01, a.t), a.c)
    this.warns = this.warns.filter(a => (a.t += dt) < a.T); for (const a of this.warns) put(this.warnB, a.x, a.y + .05, a.z, 0, a.s, a.t / a.T, '#ff3b30')
    this.waves = this.waves.filter(a => (a.t += dt * 2.1) < 1); for (const a of this.waves) put(this.waveB, a.x, a.y + .06, a.z, 0, a.s, a.t, a.c)
    this.box?.begin(); for (const d of s.drops) if (d.kind === 'box') { this.box!.put(d.x, d.y - .16, d.z, s.time * .7, .72 + Math.sin(s.time * 5) * .03); this.glow.put(d.x, d.y - .12, d.z, 0, 1.1); shade(d.x, d.z, .3) } this.box?.end()
    if (this.runeB) { this.runeB.begin(); for (const d of s.drops) if (d.kind === 'rune' && d.rune) { const c = RUNES[d.rune].color; this.runeB.color(this.runeB.put(d.x, d.y + .55 + Math.sin(s.time * 2.4) * .08, d.z, s.time * 1.6, 1.15), HC.set(c)); ring(d.x, d.y + .06, d.z, 1.5 + Math.sin(s.time * 3) * .12, HC.set(c)) } if (s.lanes) for (const w of s.lanes.wards) if (w.team === this.me.side) { this.runeB.color(this.runeB.put(w.x, w.y + .8, w.z, s.time * .7, .8), HC.set('#ffdc7a')); ring(w.x, w.y + .06, w.z, .9, HC.set('#ffdc7a')) } this.runeB.end() }
    if (this.birdB && this.bagB) { this.birdB.begin(); this.bagB.begin(); for (const p of s.players) { const g = p.mail[0], u = p.unit; if (!g || !u || p.side !== this.me.side) continue; const h = s.center(u.home), k = Math.max(0, Math.min(1, 1 - g.t / g.all)), x = h.x + (u.x - h.x) * k, z = h.z + (u.z - h.z) * k, y = Math.max(s.groundAt(x, z), 0) + .5 + Math.sin(Math.PI * Math.min(.94, k + .12)) * 1.9, f = Math.sin(s.time * 13); this.birdB.put(x, y, z, Math.atan2(u.x - x, u.z - z), .95, .95 * (.25 + f * .85), .95); this.bagB.put(x, y - .22 + f * .03, z, s.time); shade(x, z, .4) } this.birdB.end(); this.bagB.end() }
    for (const d of s.drops) if (d.kind === 'box' || d.kind === 'rune') continue; else if (d.kind === 'xp') this.xp.put(d.x, d.y + Math.sin(s.time * 5 + d.x * 9) * .04, d.z, s.time * 3 + d.x, 1.15); else { this.heart.put(d.x, d.y + .08 + Math.sin(s.time * 4) * .05, d.z, Math.PI / 4, 1.4 + Math.sin(s.time * 8) * .1) }
    for (const p of s.players) { const k = p.powers.blades ?? 0, u = p.unit; if (k && u && u.dead < 0) for (let i = 0; i < k; i++) { const a = p.orbit + i / k * 6.283, R = s.bladeR(p); this.blade.put(u.x + Math.cos(a) * R, u.y + .42, u.z + Math.sin(a) * R, -a + Math.PI, 1.15) } }
    this.nums = this.nums.filter(q => (q.t += dt) < .8)
    for (const q of this.nums) { const e = q.t / .8, big = .34 * (e < .15 ? .5 + e * 5 : 1.25 - Math.min(1, (e - .15) * 4) * .25) * (e > .75 ? (1 - e) * 4 : 1) * (stage.size / 9), str = String(q.v); eu.set(q.x, q.y + (1 - (1 - e) ** 2) * .75, q.z).addScaledVector(right, q.dx * e); for (let i = 0; i < str.length; i++) { m.compose(new THREE.Vector3().copy(eu).addScaledVector(right, (i - (str.length - 1) / 2) * big * .62), cam, new THREE.Vector3(big, big, 1)); m.elements[3] = +str[i]; this.numB.color(this.numB.matrix(m), col.set(q.c)) } }
    for (const b of [this.numB, this.arcB, this.ringB, this.warnB, this.waveB, this.xp, this.heart, this.blade]) b.end()
    this.bitB.begin(); this.bits = this.bits.filter(b => (b.t += dt) < b.life)
    for (const b of this.bits) { b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const k = b.s * (1 - b.t / b.life); this.bitB.color(this.bitB.put(b.x, b.y, b.z, b.t * 9, k), b.c) }
    // Minora o‘qi ortidan yorqin iz qoldiradi: uzoqdan ham kimga uchayotgani ko‘rinadi
    for (const q of s.shots) { const K = q.size ?? 1; if (K < 1.5) continue; const dx = q.tx - q.x, dz = q.tz - q.z, l = Math.hypot(dx, dz) || 1; for (let i = 1; i < 6; i++) { const k = (1 - i * .16) * K * .085; this.bitB.color(this.bitB.put(q.x - dx / l * i * .12 * K, q.y + (q.y - q.ty) / l * i * .12 * K, q.z - dz / l * i * .12 * K, s.time * 3 + i, k), HC.set(SHOT[q.kind])) } }
    this.beamB.begin(); this.beams = this.beams.filter(b => (b.t += dt) < .16)
    for (const b of this.beams) { const N = 4; let a = b.a; for (let i = 1; i <= N; i++) { const e = b.a.clone().lerp(b.b, i / N); if (i < N) e.add(new THREE.Vector3((Math.random() - .5) * .25, (Math.random() - .5) * .25, (Math.random() - .5) * .25)); const d = e.clone().sub(a), l = d.length(), w = .045 * (1 - b.t / .2); m.compose(a.clone().add(e).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()), new THREE.Vector3(w, w, l)); this.beamB.color(this.beamB.matrix(m), HC.set(b.c)); a = e } }
    // Telefonda dushman 90 tadan oshganda konturi ingichkalashib yo‘qoladi: chiziladigan uchburchak uchdan birga kamayadi
    this.crowdLine += ((stage.quality.hi ? 1 : Math.min(1, Math.max(0, (120 - s.units.length) / 30))) - this.crowdLine) * Math.min(1, dt * 3)
    for (const c of this.crowds.values()) { c.b.line = c.b.n > 3 ? this.crowdLine : 1; c.b.end() }
    for (const t of this.towers.values()) { t.body.end(); t.head?.end() }
    for (const b of [this.cage, this.rings, this.dials, this.team, this.glow, this.build.wall, this.build.fire]) b.end()
    this.sh.end(); this.barBg.end(); this.bar.end(); for (const k in this.shots) this.shots[k].end(); this.bitB.end(); this.beamB.end()
  }
  dispose() {
    this.fog?.dispose(); this.veil?.dispose(); this.shoal?.dispose(); this.map.dispose(); for (const c of this.crowds.values()) c.b.dispose(); for (const t of this.towers.values()) { t.body.dispose(); t.head?.dispose() }
    for (const b of [this.cage, this.rings, this.dials, this.team, this.glow, this.build.wall, this.build.fire, this.sh, this.barBg, this.bar, this.bitB, this.beamB, ...Object.values(this.shots), this.numB, this.arcB, this.ringB, this.warnB, this.waveB, this.xp, this.heart, this.blade]) b.dispose(); this.gems?.b.dispose(); this.box?.dispose(); this.birdB?.dispose(); this.bagB?.dispose(); this.runeB?.dispose()
    for (const o of [this.ring, this.cursor, this.cone]) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } stage.scene.remove(this.group)
  }
}
