import * as THREE from 'three'
import { ST } from './style'

const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
/** Kompyuter uchun yakuniy ishlov: burchak va tirqishlardagi yumshoq soya, rang to‘yinganligi. Faqat "Tiniq" sifatda. */
export class Post {
  private rt: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget; private cam = new THREE.OrthographicCamera(); private scene = new THREE.Scene(); private quad: THREE.Mesh
  private a: THREE.ShaderMaterial; private b: THREE.ShaderMaterial
  constructor() {
    const d = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: d }); this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, format: THREE.RedFormat })
    const U = { tC: { value: this.rt.texture }, tD: { value: d }, tA: { value: this.ao.texture }, half_: { value: new THREE.Vector2() }, range: { value: 180 }, px: { value: new THREE.Vector2() }, uAo: { value: new THREE.Vector3() }, uVig: { value: 0 } }
    this.a = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, depthTest: false, depthWrite: false, fragmentShader: `
uniform sampler2D tD; uniform vec2 half_; uniform float range; varying vec2 v;
vec3 at(vec2 u){return vec3((u*2.-1.)*half_,-texture2D(tD,u).r*range);}
void main(){ float d=texture2D(tD,v).r; if(d>=.9999){gl_FragColor=vec4(1.);return;}
 vec3 p=at(v), n=normalize(cross(dFdx(p),dFdy(p))); vec2 f=mod(gl_FragCoord.xy,4.); float r0=(f.x*4.+f.y)/16.*6.283, o=0.;
 for(int i=0;i<12;i++){ float k=(float(i)+.5)/12., a=r0+float(i)*2.4; vec3 w=at(v+vec2(cos(a),sin(a))*k*.42/(half_*2.))-p; float l=length(w); o+=max(0.,dot(n,w)/(l+.0001)-.08)*smoothstep(.85,.2,l); }
 gl_FragColor=vec4(clamp(1.-o/12.*1.9,0.,1.)); }` })
    this.b = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, depthTest: false, depthWrite: false, blending: THREE.NoBlending, fragmentShader: `
uniform vec3 uAo; uniform float uVig; uniform sampler2D tC,tA; uniform vec2 px; varying vec2 v;
void main(){ vec4 c=texture2D(tC,v); float o=0.; for(int y=0;y<4;y++)for(int x=0;x<4;x++) o+=texture2D(tA,v+(vec2(float(x),float(y))-1.5)*px).r; o/=16.;
 vec3 k=c.a>.001?c.rgb/c.a:vec3(0.); k*=mix(uAo,vec3(1.),o); float l=dot(k,vec3(.3,.59,.11)); k=mix(vec3(l),k,.98); k=max(k,0.); vec2 q=v-.5; k*=1.-dot(q,q)*uVig;
 gl_FragColor=vec4(k,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*c.a,c.a); }` })
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.a); this.quad.frustumCulled = false; this.scene.add(this.quad)
  }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.OrthographicCamera) {
    const w = r.domElement.width, h = r.domElement.height; if (this.rt.width !== w || this.rt.height !== h) { this.rt.setSize(w, h); this.ao.setSize(w, h) }
    const u = this.a.uniforms; u.half_.value.set(cam.right, cam.top); u.range.value = cam.far - cam.near; u.px.value.set(1 / w, 1 / h); if (ST.anime) { u.uAo.value.set(.2, .23, .3); u.uVig.value = 0 } else { u.uAo.value.set(.14, .13, .16); u.uVig.value = .75 }
    r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); r.render(scene, cam)
    this.quad.material = this.a; r.setRenderTarget(this.ao); r.render(this.scene, this.cam)
    this.quad.material = this.b; r.setRenderTarget(null); r.render(this.scene, this.cam)
  }
  dispose() { this.rt.depthTexture?.dispose(); this.rt.dispose(); this.ao.dispose(); this.a.dispose(); this.b.dispose(); this.quad.geometry.dispose() }
}
