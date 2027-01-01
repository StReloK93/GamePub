import * as THREE from 'three'
import type { GameMap } from '../domain/types'
import { U } from './surface'

/** Uch yo‘l xaritasidagi sayoz daryo: kechib o‘tiladi. Bitta yassi sirt, qirg‘oqni yerning o‘zi kesadi, shuning uchun telefonga yengil. */
export class Shoal {
  private mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private tex: THREE.DataTexture
  constructor(parent: THREE.Object3D, m: GameMap) {
    const d = new Uint8Array(m.w * m.h * 4); for (let i = 0; i < m.w * m.h; i++) d[i * 4] = m.level[i] === 0 ? 255 : 0; this.tex = new THREE.DataTexture(d, m.w, m.h); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.needsUpdate = true
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h).rotateX(-Math.PI / 2).translate(m.w / 2, .15, m.h / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { mask: { value: this.tex }, box: { value: new THREE.Vector2(m.w, m.h) }, uTex: U.uTex, uTime: U.uTime },
      vertexShader: 'varying vec2 g;void main(){g=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `precision mediump sampler2DArray;uniform sampler2D mask;uniform vec2 box;uniform sampler2DArray uTex;uniform float uTime;varying vec2 g;
void main(){float m=texture2D(mask,g/box).r,n=texture(uTex,vec3(g*.11+vec2(uTime*.018,-uTime*.018),9.)).r*.6+texture(uTex,vec3(g*.27-vec2(uTime*.03,-uTime*.012),9.)).r*.4;
float a=smoothstep(.3,.8,m);if(a<.01)discard;float foam=smoothstep(.62,.45,m+(n-.5)*.3)*.3,glint=smoothstep(.56,.74,n)*.16;vec3 c=mix(vec3(.03,.2,.3),vec3(.1,.42,.5),n)+glint+foam;gl_FragColor=vec4(c,a*(.66+glint*.5+foam*.3));\n#include <colorspace_fragment>\n}` }))
    this.mesh.renderOrder = 1; parent.add(this.mesh)
  }
  dispose() { this.tex.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent() }
}
