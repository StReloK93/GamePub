import * as THREE from 'three'
import type { AssetDef, CharacterDef, Look } from '../domain/types'
import { clone } from '../domain/util'
import { ANIMS, type AnimId } from './anims'
import { CrowdBatch, shadowBatch } from './batch'
import { isReady, whenReady } from './models'
import { propParts } from './parts'
import { addHull } from './style'
import { propMaterial, U } from './surface'
import { characterHeight } from './character'
import { Geo } from './geo'
import { stage } from './stage'

/** Konstruktor sahnasi: taglik ustida bitta personaj yoki buyum. */
export class Preview {
  group = new THREE.Group(); rot = -.4; anim: AnimId = 'idle'; time = 0; onDone: (() => void) | null = null
  private crowd?: CrowdBatch; private parts: THREE.Mesh[] = []; private sh = shadowBatch(this.group, 1); private height = 1.8; private head?: THREE.Mesh
  private down: { x: number; id: number } | null = null
  constructor() {
    const g = new Geo(40); g.loft([{ y: -.3, rx: 1.02, c: '#2b2724' }, { y: -.1, rx: 1.06, c: '#2b2724' }, { y: -.09, rx: 1.06, c: '#8c7650' }, { y: -.03, rx: 1.06, c: '#5b4c34' }, { y: -.029, rx: 1.0, c: '#4b4540' }, { y: 0, rx: .97, c: '#4b4540' }])
    const m = new THREE.Mesh(g.build(), propMaterial()); m.receiveShadow = true; this.group.add(m); this.parts.push(m); stage.scene.add(this.group)
    const c = stage.canvas; c.addEventListener('pointerdown', this.pd); c.addEventListener('pointermove', this.pm); c.addEventListener('pointerup', this.pu); c.addEventListener('pointercancel', this.pu)
    stage.light(1); stage.adaptive = false; stage.sunAngle = -.75; stage.yaw = 0; stage.pitch = .3; stage.onFrame = this.frame
  }
  private pd = (e: PointerEvent) => { this.down = { x: e.clientX, id: e.pointerId }; stage.canvas.setPointerCapture(e.pointerId) }
  private pm = (e: PointerEvent) => { if (this.down?.id === e.pointerId) { this.rot += (e.clientX - this.down.x) * .012; this.down.x = e.clientX } }
  private pu = () => { this.down = null }
  private clear() { this.crowd?.dispose(); this.crowd = undefined; for (const m of this.parts.splice(1)) { this.group.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose() } this.head = undefined }
  private want: CharacterDef | AssetDef | null = null
  /** Model kelguncha eskisi turadi, kelgach almashadi. */
  private later(d: CharacterDef | AssetDef) { this.want = d; if (isReady([d], stage.quality.hi)) return false; void whenReady([d], stage.quality.hi).then(() => { if (this.want === d) 'race' in d ? this.character(d) : this.asset(d, this.look) }); return true }
  character(d: CharacterDef) { if (this.later(d)) return; this.clear(); this.crowd = new CrowdBatch(this.group, clone(d), !d.model || stage.quality.hi, 1); this.height = characterHeight(d) + .25; this.group.scale.setScalar(1) }
  /** look: shu holatdagi kattaligi va yorug‘ligi */
  private look?: Look
  asset(d: AssetDef, look?: Look) {
    this.look = look; if (this.later(d)) return; this.clear(); const m = propParts(clone(d), !d.model || stage.quality.hi, true)
    for (const [g, y] of [[m.body, 0], [m.head, m.headY]] as const) if (g) { const o = new THREE.Mesh(g.geo, g.mat); if (g.depth) o.customDepthMaterial = g.depth; o.position.y = y; o.castShadow = o.receiveShadow = true; this.group.add(o); this.parts.push(o); if (y) this.head = o }
    const k = look?.size ?? 1; for (const o of this.parts.slice(1)) { o.scale.setScalar(k); o.position.y *= k; if (look) { const q = new THREE.InstancedMesh(o.geometry, o.material, 1); q.setMatrixAt(0, new THREE.Matrix4()); q.setColorAt(0, new THREE.Color(look.tone, look.tone, look.tone)); q.scale.copy(o.scale); q.position.copy(o.position); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; this.group.remove(o); this.group.add(q); this.parts[this.parts.indexOf(o)] = q; if (this.head === o) this.head = q } }
    if (m.edge) for (const o of this.parts.slice(1)) addHull(o)
    this.height = m.height * k + .1; this.group.scale.setScalar(1)
  }
  /** Uslub almashganda hammasi qaytadan quriladi. */
  restyle() { const d = this.want, b = this.parts[0]; (b.material as THREE.Material).dispose(); b.material = propMaterial(); stage.light(1); if (d) 'race' in d ? this.character(d) : this.asset(d, this.look) }
  play(a: AnimId) { this.anim = a; this.time = 0 }
  private frame = (dt: number) => {
    this.time += dt; U.uLand.value.z = 0
    const a = ANIMS.find(x => x.id === this.anim)!
    if (!a.loop && this.time > a.time + (a.id === 'die' ? .9 : .25)) { this.time = 0; if (this.onDone) this.onDone() }
    if (this.crowd) { this.crowd.begin(); this.crowd.add(0, 0, 0, this.rot, 1, this.anim, this.time); this.crowd.end() }
    else for (const m of this.parts.slice(1)) m.rotation.y = this.rot + (m === this.head ? Math.sin(this.time * .8) * .5 : 0)
    this.sh.begin(); if (!stage.quality.shadows) this.sh.put(0, .015, 0, 0, this.crowd ? .42 : .55); this.sh.end()
    const H = Math.max(this.height, 1.2), size = Math.max(H * 1.5 + .5, 2.5 * stage.h / stage.w), low = this.crowd ? (stage.w > 460 ? .16 : .07) : 0; stage.view(0, H * .5 - .28 - size * low, 0, size * (1 + low))
  }
  dispose() {
    this.want = null
    const c = stage.canvas; c.removeEventListener('pointerdown', this.pd); c.removeEventListener('pointermove', this.pm); c.removeEventListener('pointerup', this.pu); c.removeEventListener('pointercancel', this.pu)
    this.clear(); this.sh.dispose(); this.parts[0].geometry.dispose(); stage.scene.remove(this.group); stage.onFrame = null; stage.adaptive = true; stage.sunAngle = -1.2
  }
}
