import * as THREE from 'three'
import { reactive } from 'vue'
import type { AssetDef, CharacterDef, GameMap } from '../domain/types'
import { CrowdBatch } from './batch'
import { propMaterial, U } from './surface'
import { characterHeight } from './character'
import { MapScene } from './mapScene'
import { propModel } from './props'
import { stage } from './stage'

/** Kichik rasmlar shu asosiy oynada chiziladi, har kadrda bir nechtadan. */
const out = reactive<Record<string, string>>({})
const queue = new Map<string, () => void>(), order: string[] = []
const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 80), cv = document.createElement('canvas')
const sun = new THREE.DirectionalLight('#ffdcb4', 4); sun.position.set(-3, 6, 7); scene.add(sun, new THREE.HemisphereLight('#b8c6da', '#5a4c42', 1.7))

function shot(key: string, w: number, h: number, look: THREE.Vector3, size: number, yaw: number, pitch: number, mapped = false) {
  const r = stage.renderer, d = r.getPixelRatio(), a = w / h
  cam.left = -size / 2 * a; cam.right = size / 2 * a; cam.top = size / 2; cam.bottom = -size / 2
  cam.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * 20, look.y + Math.sin(pitch) * 20, look.z + Math.cos(yaw) * Math.cos(pitch) * 20); cam.lookAt(look); cam.updateProjectionMatrix()
  const pw = Math.min(w, r.domElement.width), ph = Math.min(h, r.domElement.height)
  scene.environment = stage.quality.hi ? stage.scene.environment : null; scene.environmentIntensity = .8
  r.setViewport(0, 0, pw / d, ph / d); r.setScissor(0, 0, pw / d, ph / d); r.setScissorTest(true); r.setClearColor(0, 0); r.clear(); const land = U.uLand.value.z; if (!mapped) U.uLand.value.z = 0; r.render(scene, cam); U.uLand.value.z = land
  cv.width = w; cv.height = h; cv.getContext('2d')!.drawImage(r.domElement, 0, r.domElement.height - ph, pw, ph, 0, 0, w, h)
  out[key] = cv.toDataURL('image/webp', .9)
  r.setScissorTest(false); r.setViewport(0, 0, r.domElement.width / d, r.domElement.height / d)
}
function request(key: string, fn: () => void) {
  if (!(key in out) && !queue.has(key)) { queue.set(key, fn); order.push(key); if (order.length > 600) delete out[order.shift()!] }
  return out[key] ?? ''
}
/** Stage har kadrda chaqiradi. */
export function flushThumbs() {
  if (!queue.size || !stage.renderer) return
  // Sahna yo‘q yoki juda kichik bo‘lsa, rasm sig‘adigan vaqtinchalik o‘lcham beriladi
  const r = stage.renderer, small = r.domElement.width < 480 || r.domElement.height < 320
  if (small) { r.setPixelRatio(1); r.setSize(480, 320, false) }
  const t = performance.now()
  for (const [k, fn] of queue) { queue.delete(k); fn(); if (performance.now() - t > 9) break }
  if (small) stage.resize()
}
export type CharView = 'full' | 'head' | 'body'
export function characterThumb(d: CharacterDef, view: CharView = 'full') {
  const key = 'c' + view + JSON.stringify([d.race, d.hair, d.beard, d.hat, d.outfit, d.weapon, d.offhand, d.back, d.body, d.colors])
  const copy: CharacterDef = JSON.parse(JSON.stringify(d))
  return request(key, () => {
    const c = new CrowdBatch(scene, copy, view !== 'full', 1), H = characterHeight(copy) + (view === 'head' ? 0 : copy.race === 'rabbit' ? .34 : copy.hat === 'wizard' ? .16 : 0)
    c.begin(); c.add(0, 0, 0, 0, 1, 'idle', 0); c.end()
    if (view === 'head') shot(key, 160, 160, new THREE.Vector3(0, H - .19 * copy.body.head, 0), .56 * copy.body.head, .42, .12)
    else shot(key, 160, 160, new THREE.Vector3(0, H * .5, 0), H * 1.24, .42, .16)
    c.dispose()
  })
}
export function assetThumb(d: AssetDef) {
  const key = 'a' + JSON.stringify([d.kind, d.form, d.shape, d.colors, d.tower?.attack]), copy: AssetDef = JSON.parse(JSON.stringify(d))
  return request(key, () => {
    const m = propModel(copy, true), a = new THREE.Mesh(m.body.build(), propMaterial(0, m.body.leafy)), h = m.head && new THREE.Mesh(m.head.build(), propMaterial())
    scene.add(a); if (h) { h.position.y = m.headY; scene.add(h) }
    const b = new THREE.Box3().setFromObject(a); if (h) b.expandByObject(h); const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3())
    shot(key, 160, 160, c, Math.max(s.y * 1.12 + .22, Math.hypot(s.x, s.z) * 1.1), .6, .45)
    for (const x of [a, h]) if (x) { scene.remove(x); x.geometry.dispose(); x.material.dispose() }
  })
}
export function mapThumb(m: GameMap, assets: Map<string, AssetDef>, base?: AssetDef) {
  const key = 'm' + JSON.stringify([m, base?.id]) + [...new Set(m.items)].map(i => i && JSON.stringify(assets.get(i))).join(), copy: GameMap = JSON.parse(JSON.stringify(m)), as = new Map(assets)
  return request(key, () => {
    const land = U.uLand.value.clone(), s = new MapScene(scene, false, false, 5); s.setTerrain(copy); s.setItems(copy, as, base); s.tick(0)
    shot(key, 480, 320, new THREE.Vector3(copy.w / 2, .2, copy.h / 2), Math.max((copy.w + copy.h) * .52, 5), Math.PI / 4, .66, true); s.dispose(); U.uLand.value.copy(land)
  })
}
