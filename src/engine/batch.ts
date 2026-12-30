import * as THREE from 'three'
import type { CharacterDef } from '../domain/types'
import { bake, BONES, frameRow, type AnimId } from './anims'
import { detail, dress, litMaterial } from './surface'
import { characterGeometry, isPole, metrics } from './character'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler()

/** Har kadrda qaytadan to‘ldiriladigan nusxalar: bir turdagi hamma narsa bitta chizish buyrug‘ida. */
export class Batch {
  mesh: THREE.InstancedMesh
  declare protected depthMat?: THREE.Material
  /** Soya uchun alohida material (barglar shakli bilan tushsin). */
  shadeWith(m: THREE.Material) { this.depthMat = m; this.mesh.customDepthMaterial = m; return this }
  n = 0
  constructor(protected parent: THREE.Object3D, public geo: THREE.BufferGeometry, protected mat: THREE.Material, protected cap = 32, protected cast = true, protected colored = false) { this.mesh = this.make() }
  protected make() {
    const m = new THREE.InstancedMesh(this.geo, this.mat, this.cap)
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = this.cast; m.receiveShadow = this.cast; m.count = 0; if (this.depthMat) m.customDepthMaterial = this.depthMat
    if (this.colored) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3)
    this.parent.add(m); return m
  }
  protected grow() { const o = this.mesh; this.cap *= 2; this.mesh = this.make(); this.mesh.instanceMatrix.array.set(o.instanceMatrix.array); if (o.instanceColor) this.mesh.instanceColor!.array.set(o.instanceColor.array); this.mesh.renderOrder = o.renderOrder; this.parent.remove(o); o.dispose() }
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
    this.mesh.count = this.n; this.mesh.visible = this.n > 0
    if (!this.n) return
    const a = this.mesh.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 16); a.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
  dispose() { this.parent.remove(this.mesh); this.mesh.dispose(); this.geo.dispose(); this.mat.dispose() }
}

const SKIN_HEAD = `attribute vec3 aBone; attribute vec4 aFx; uniform highp sampler2D uBones; varying float vFlash;
mat3x4 boneAt(float b,int f){int x=int(b+.5)*3;return mat3x4(texelFetch(uBones,ivec2(x,f),0),texelFetch(uBones,ivec2(x+1,f),0),texelFetch(uBones,ivec2(x+2,f),0));}
mat3x4 boneM;\n`
const BONE = `int fr=int(aFx.x+.5);boneM=boneAt(aBone.x,fr);if(aBone.z>.001)boneM=boneM*(1.-aBone.z)+boneAt(aBone.y,fr)*aBone.z;
if(aFx.w>.01){ int f2=int(aFx.z+.5); mat3x4 b2=boneAt(aBone.x,f2); if(aBone.z>.001) b2=b2*(1.-aBone.z)+boneAt(aBone.y,f2)*aBone.z; boneM=boneM*(1.-aFx.w)+b2*aFx.w; }\n`
function skin(m: THREE.Material, tex: THREE.Texture, lit: boolean) {
  const hi = detail(); m.onBeforeCompile = s => {
    s.uniforms.uBones = { value: tex }
    s.vertexShader = SKIN_HEAD + s.vertexShader
    if (lit) {
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', BONE + 'vFlash=aFx.y;vec3 objectNormal=vec4(normal,0.)*boneM;').replace('#include <begin_vertex>', 'vec3 transformed=vec4(position,1.)*boneM;')
      s.fragmentShader = 'varying float vFlash;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(1.),vFlash);\n#include <opaque_fragment>'); dress(s, { rep: 1.3, ground: .8, pat: .6, rim: .3, sat: .46, hi })
    } else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', BONE + 'vFlash=0.;vec3 transformed=vec4(position,1.)*boneM;')
  }
  m.customProgramCacheKey = () => 'skin' + lit + hi
  return m
}

/** Bitta turdagi personajlar to‘dasi. Suyaklar teksturada tayyor, protsessor faqat joyini beradi. */
export class CrowdBatch extends Batch {
  // "declare": make() ota-konstruktor ichida chaqiriladi, qiymat o‘chib ketmasligi kerak
  declare private fx: THREE.InstancedBufferAttribute
  tris: number
  constructor(parent: THREE.Object3D, public def: CharacterDef, hi: boolean, cap = 16) {
    const g = characterGeometry(def, hi), b = bake(metrics(def), isPole(def))
    const tex = new THREE.DataTexture(b.data, b.width, b.height, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true
    super(parent, g.build(true), skin(litMaterial(), tex, true), cap)
    this.tex = tex; this.tris = g.triangles
    this.depth = skin(new THREE.MeshDepthMaterial(), tex, false); this.mesh.customDepthMaterial = this.depth
  }
  private tex: THREE.DataTexture; private depth: THREE.Material
  protected override make() {
    const m = super.make(), old = this.fx
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); this.fx.setUsage(THREE.DynamicDrawUsage)
    if (old) this.fx.array.set(old.array)
    this.geo.setAttribute('aFx', this.fx); if (this.depth) m.customDepthMaterial = this.depth
    return m
  }
  add(x: number, y: number, z: number, rot: number, scale: number, anim: AnimId, time: number, flash = 0, tilt = 0, sq = 0, from = 0, blend = 0) {
    const i = this.put(x, y, z, rot, scale * (1 + sq * .6), scale * (1 - sq), scale * (1 + sq * .6), tilt); this.fx.setXYZW(i, frameRow(anim, time), flash, from, blend)
  }
  override end() { super.end(); if (this.n) { this.fx.clearUpdateRanges(); this.fx.addUpdateRange(0, this.n * 4); this.fx.needsUpdate = true } }
  override dispose() { super.dispose(); this.tex.dispose(); this.depth.dispose() }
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
