import * as THREE from 'three'
import type { Sim, Unit } from '../domain/sim'
import { stage } from './stage'
import { zone } from './style'
import { U } from './surface'

const PX = 5, RAYS = 150
/** Uch yo‘l jangida jamoa ko‘rmayotgan joy ustidagi yengil soya. Ataylab och: joy bemalol ko‘rinadi, faqat raqib bor-yo‘qligi bilinmaydi. */
export class TeamFog {
  private d: Uint8Array; private tex: THREE.DataTexture; private mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private first = true
  constructor(parent: THREE.Object3D, private sim: Sim, private side: 0 | 1) {
    const { w, h } = sim.map; this.d = new Uint8Array(w * h * 4); this.tex = new THREE.DataTexture(this.d, w, h); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { mask: { value: this.tex }, o: { value: new THREE.Vector3() }, r: { value: new THREE.Vector3() }, u: { value: new THREE.Vector3() }, d: { value: new THREE.Vector3() }, y0: { value: 0 }, box: { value: new THREE.Vector2(w, h) } },
      vertexShader: 'uniform vec3 o,r,u,d;uniform float y0;varying vec2 g;void main(){vec3 p=o+r*position.x+u*position.y;p+=d*((y0-p.y)/d.y);g=p.xz;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'uniform sampler2D mask;uniform vec2 box;varying vec2 g;void main(){vec2 e=.5/box,q=clamp(g/box,0.,1.);float m=(texture2D(mask,q+e).r+texture2D(mask,q-e).r+texture2D(mask,q+vec2(e.x,-e.y)).r+texture2D(mask,q+vec2(-e.x,e.y)).r)*.25;gl_FragColor=vec4(.055,.1,.15,(1.-smoothstep(.12,.7,m))*.4);}' }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; parent.add(this.mesh)
  }
  draw(dt: number, y: number) {
    const U1 = this.mesh.material.uniforms, c = stage.camera, L = this.sim.lanes!, G = L.sight[this.side], k = this.first ? 1 : Math.min(1, dt * 7); stage.place(); const s = stage.size / 2, a = stage.w / stage.h, e = c.matrixWorld.elements
    U1.o.value.copy(c.position); U1.r.value.set(e[0], e[1], e[2]).multiplyScalar(s * a); U1.u.value.set(e[4], e[5], e[6]).multiplyScalar(s); U1.d.value.set(-e[8], -e[9], -e[10]); U1.y0.value = y + .2
    let ch = false; for (let i = 0; i < G.length; i++) { const v = this.d[i * 4], t = G[i] * 255; if (v === t) continue; const n = t - v, w = Math.round(n * k) || Math.sign(n); this.d[i * 4] = Math.abs(n) < 4 ? t : v + w; ch = true } if (ch) this.tex.needsUpdate = true; this.first = false
  }
  dispose() { this.tex.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent() }
}
/** Qorong‘ulik: faqat o‘yinchi ko‘rib turgan joy yorug‘. Borilgan joy xira esda qoladi, borilmagani butunlay qorong‘i.
 *  Niqob kichik rasmda chiziladi, ekranga bitta to‘rtburchak bilan tushadi: telefonga yengil. */
export class Fog {
  private c = document.createElement('canvas'); private m = document.createElement('canvas'); private x: CanvasRenderingContext2D; private mx: CanvasRenderingContext2D
  private tex: THREE.CanvasTexture; private mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private t = 1; private rot = 0; private first = true
  constructor(parent: THREE.Object3D, private sim: Sim) {
    const { w, h } = sim.map; for (const k of [this.c, this.m]) { k.width = w * PX; k.height = h * PX } this.x = this.c.getContext('2d')!; this.mx = this.m.getContext('2d')!
    this.tex = new THREE.CanvasTexture(this.c); this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter; this.tex.flipY = false; this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    // Ekran nuqtasi yerning qaysi joyiga tushishi: kamera ortografik, shuning uchun uchlarda hisoblab qo‘yish yetadi
    const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { mask: { value: this.tex }, o: { value: new THREE.Vector3() }, r: { value: new THREE.Vector3() }, u: { value: new THREE.Vector3() }, d: { value: new THREE.Vector3() }, y0: { value: 0 }, box: { value: new THREE.Vector2(w, h) }, tint: { value: new THREE.Color() }, uTex: U.uTex, uTime: U.uTime },
      vertexShader: 'uniform vec3 o,r,u,d;uniform float y0;varying vec2 g;void main(){vec3 p=o+r*position.x+u*position.y;p+=d*((y0-p.y)/d.y);g=p.xz;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `precision mediump sampler2DArray;uniform sampler2D mask;uniform vec2 box;uniform vec3 tint;uniform sampler2DArray uTex;uniform float uTime;varying vec2 g;
void main(){vec4 m=texture2D(mask,clamp(g/box,0.,1.));vec2 q=max(max(-g,g-box),0.);float out1=clamp(1.-max(q.x,q.y)*.7,0.,1.);float n=texture(uTex,vec3(g*.05+vec2(uTime*.012,uTime*.007),9.)).r*.65+texture(uTex,vec3(g*.13-vec2(uTime*.02,uTime*.011),9.)).r*.35;
float lit=smoothstep(.04,.75,m.r)*out1,seen=m.g*out1;float a=mix(mix(.955,.68,seen),.0,lit);a=clamp(a+(n-.5)*.7*(1.-lit)*(.3+seen),0.,.985);gl_FragColor=vec4(tint*(.3+n*n*4.*(.35+seen)),a);\n#include <colorspace_fragment>\n}` })
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; parent.add(this.mesh)
  }
  draw(dt: number, me: Unit | null) {
    const U1 = this.mesh.material.uniforms, c = stage.camera; this.mesh.visible = !!me; if (!me) return
    stage.place(); const s = stage.size / 2, a = stage.w / stage.h, e = c.matrixWorld.elements; U1.o.value.copy(c.position); U1.r.value.set(e[0], e[1], e[2]).multiplyScalar(s * a); U1.u.value.set(e[4], e[5], e[6]).multiplyScalar(s); U1.d.value.set(-e[8], -e[9], -e[10]); U1.y0.value = me.y + .3
    U1.tint.value.set(zone === 'sand' ? '#2a2114' : zone === 'stone' ? '#2b2619' : '#141c2a')
    const D = Math.atan2(Math.sin(me.rot - this.rot), Math.cos(me.rot - this.rot)); this.rot += this.first ? D : D * Math.min(1, dt * 9)
    if (!this.first && (this.t += dt) < .045) return
    const S = this.sim, all = S.on(me, 'watch'), pts: number[] = []; this.t = 0
    for (let i = 0; i < RAYS; i++) { const q = i / RAYS * Math.PI * 2, dx = Math.sin(q), dz = Math.cos(q), R = S.lookR(q - this.rot, me), d = S.clear(me.x, me.z, dx, dz, R), L = d < R ? d + .8 : d; pts.push((me.x + dx * L) * PX, (me.z + dz * L) * PX) }
    const poly = (x: CanvasRenderingContext2D) => { x.beginPath(); for (let i = 0; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.fill() }
    this.mx.fillStyle = this.first ? '#00ff00' : 'rgba(0,255,0,.3)'; poly(this.mx)
    const x = this.x, X = me.x * PX, Z = me.z * PX, F = (S.sight + S.glim(me)) * PX, g = x.createRadialGradient(X, Z, F * .45, X, Z, F * 1.02); g.addColorStop(0, 'rgb(255,0,0)'); g.addColorStop(1, 'rgb(30,0,0)')
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, this.c.width, this.c.height); x.drawImage(this.m, 0, 0); x.globalCompositeOperation = 'lighter'; x.fillStyle = all ? '#a00000' : g; if (all) x.fillRect(0, 0, this.c.width, this.c.height); else poly(x)
    for (const l of S.lamps) if (l.lit) { const g = x.createRadialGradient(l.x * PX, l.z * PX, 2, l.x * PX, l.z * PX, 3 * PX); g.addColorStop(0, 'rgb(230,60,0)'); g.addColorStop(1, 'rgb(0,0,0)'); x.fillStyle = g; x.fillRect((l.x - 3) * PX, (l.z - 3) * PX, 6 * PX, 6 * PX) }
    this.tex.needsUpdate = true; this.first = false
  }
  dispose() { this.tex.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent() }
}
