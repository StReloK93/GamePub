import * as THREE from 'three'
import { reactive, toRaw } from 'vue'
import type { AssetDef, CharacterDef, GameMap } from '../domain/types'
import { starterCharacters } from '../domain/characters'
import { CrowdBatch } from './batch'
import { arrived, isReady, whenReady } from './models'
import { propParts } from './parts'
import { addHull, LINE, ST, sunLum } from './style'
import { U } from './surface'
import { characterHeight } from './character'
import { mapNeeds, MapScene } from './mapScene'
import { VIEW } from './mapCamera'
import { stage } from './stage'

/** Kichik rasmlar shu asosiy oynada chiziladi, har kadrda bir nechtadan. */
const out = reactive<Record<string, string>>({})
const queue = new Map<string, () => void>(), order: string[] = []
const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 80), cv = document.createElement('canvas')
const sun = new THREE.DirectionalLight('#ffdcb4', 4); sun.position.set(-3, 6, 7); scene.add(sun, new THREE.HemisphereLight('#b8c6da', '#5a4c42', 1.7))

function shot(key: string, w: number, h: number, look: THREE.Vector3, size: number, yaw: number, pitch: number, mapped = false, sunny = 4) {
  sun.intensity = sunny
  // Anime: rasm o‘z yorug‘ligi va o‘lchami bilan chiziladi, sahnaniki keyin qaytariladi
  const lit = U.uLit.value.clone(), dim = U.uDim.value.clone(), sl = U.uSunL.value, res = LINE.res.value.clone(); U.uLit.value.set(1.8, 1.7, 1.5); U.uDim.value.set(.4, .42, .72); U.uSunL.value = sunLum(sun); LINE.res.value.set(w * .8, h * .8)
  const r = stage.renderer, d = r.getPixelRatio(), a = w / h
  cam.left = -size / 2 * a; cam.right = size / 2 * a; cam.top = size / 2; cam.bottom = -size / 2
  cam.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * 20, look.y + Math.sin(pitch) * 20, look.z + Math.cos(yaw) * Math.cos(pitch) * 20); cam.lookAt(look); cam.updateProjectionMatrix()
  const pw = Math.min(w, r.domElement.width), ph = Math.min(h, r.domElement.height)
  scene.environment = stage.quality.hi ? stage.scene.environment : null; scene.environmentIntensity = .8
  r.setViewport(0, 0, pw / d, ph / d); r.setScissor(0, 0, pw / d, ph / d); r.setScissorTest(true); r.setClearColor(0, 0); r.clear(); const land = U.uLand.value.z; if (!mapped) U.uLand.value.z = 0; r.render(scene, cam); U.uLand.value.z = land
  U.uLit.value.copy(lit); U.uDim.value.copy(dim); U.uSunL.value = sl; LINE.res.value.copy(res)
  cv.width = w; cv.height = h; cv.getContext('2d')!.drawImage(r.domElement, 0, r.domElement.height - ph, pw, ph, 0, 0, w, h)
  out[key] = cv.toDataURL('image/webp', .9)
  r.setScissorTest(false); r.setViewport(0, 0, r.domElement.width / d, r.domElement.height / d)
}
/** Rasm tayyor bo‘lguncha singan belgi chiqmasin: shaffof nuqta. */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='
const asked = new Set<string>()
/** Modeli hali kelmagan narsaning rasmi kutib turadi, kelgach chiziladi. */
function request(key: string, fn: () => void, need: (AssetDef | CharacterDef)[]) {
  if (!(key in out) && !queue.has(key)) {
    if (!isReady(need, false)) { void arrived.value; if (!asked.has(key)) { asked.add(key); void whenReady(need, false).then(() => { asked.delete(key); request(key, fn, need) }) } return '' }
    queue.set(key, fn); order.push(key); if (order.length > 600) delete out[order.shift()!] }
  return out[key] ?? ''
}
/** Stage har kadrda chaqiradi. */
export function flushThumbs() {
  if (!queue.size || !stage.renderer) return
  // Sahna yo‘q yoki juda kichik bo‘lsa, rasm sig‘adigan vaqtinchalik o‘lcham beriladi
  const r = stage.renderer, [W, H] = [...queue.keys()].some(k => k[0] === 'M') ? [960, 640] : [...queue.keys()].some(k => k.startsWith('cbig')) ? [480, 500] : [480, 320], small = r.domElement.width < W || r.domElement.height < H
  if (small) { r.setPixelRatio(1); r.setSize(W, H, false) }
  const t = performance.now()
  for (const [k, fn] of queue) { queue.delete(k); fn(); if (performance.now() - t > 9) break }
  if (small) stage.resize()
}
/** Boshi oldinga egilgan yoki katta gavdalilarda yuz qayerda: tepadan pastga, oldinga, kadr kengligi */
const FACE: Record<string, [number, number, number]> = { orc: [.3, .2, .62], trol: [.44, .3, .8], buqa: [.28, .22, .8], bori: [.26, .32, .66], robot: [.18, .05, .6], gladiator: [.28, 0, .58], ronin: [.2, 0, .5], 'mitti-shoh': [.2, .05, .52] }
/** face va big: qahramon tanlashdagi tiniq yuz va bo‘y-basti (anime uslubisiz) */
export type CharView = 'full' | 'head' | 'body' | 'face' | 'big'
/** Tayyor yuzlar (tools/yuzlar.mjs): qahramon tanlash oynasi kutmasdan ochiladi. Model, rang yoki gavda o‘zgartirilgan bo‘lsa, rasm joyida chiziladi. */
const YUZ = import.meta.glob<string>('../assets/yuzlar/*.webp', { eager: true, import: 'default' }), sameFace = (c: CharacterDef) => JSON.stringify([c.model, c.body, c.colors])
let ready: Map<string, string> | undefined
const baked = (d: CharacterDef) => { if (new URLSearchParams(location.search).has('chiz')) return undefined; ready ??= new Map(starterCharacters().flatMap(c => { const u = YUZ[`../assets/yuzlar/${c.id}.webp`]; return u ? [[sameFace(c), u]] : [] })); return ready.get(sameFace(d)) }
export function characterThumb(d: CharacterDef, view: CharView = 'full') {
  if (view === 'face' && d.model) { const u = baked(d); if (u) return u }
  const clear = view === 'face' || view === 'big', key = 'c' + (clear ? '' : ST.anime) + view + JSON.stringify([d.model, d.race, d.hair, d.beard, d.hat, d.outfit, d.weapon, d.offhand, d.back, d.body, d.colors])
  const copy: CharacterDef = JSON.parse(JSON.stringify(d)); if (view === 'face') copy.weapon = copy.offhand = 'none'
  return request(key, () => {
    const raw = toRaw(ST), was = raw.anime; if (clear) raw.anime = false
    const c = new CrowdBatch(scene, copy, view !== 'full' && !copy.model, 1), H = characterHeight(copy) + (copy.model ? 0 : view === 'head' ? 0 : copy.race === 'rabbit' ? .34 : copy.hat === 'wizard' ? .16 : 0)
    c.begin(); c.add(0, 0, 0, 0, 1, 'idle', 0); c.end()
    const F = FACE[d.model === 'ork' ? 'orc' : d.model ?? ''] ?? [.16, 0, .44]; if (view === 'face') shot(key, 128, 128, new THREE.Vector3(0, H - F[0] * copy.body.head, F[1]), F[2] * copy.body.head, .34, .08, false, 2.5); else if (view === 'big') shot(key, 400, 480, new THREE.Vector3(0, H * .5, 0), H * 1.16, .36, .1, false, 2.6)
    else if (view === 'head') shot(key, 160, 160, new THREE.Vector3(0, H - .19 * copy.body.head, 0), .56 * copy.body.head, .42, .12)
    else shot(key, 160, 160, new THREE.Vector3(0, H * .5, 0), H * 1.24, .42, .16)
    raw.anime = was; c.dispose()
  }, [copy]) || BLANK
}
export function assetThumb(d: AssetDef) {
  const key = 'a' + ST.anime + JSON.stringify([d.model, d.kind, d.form, d.shape, d.colors, d.tower?.attack]), copy: AssetDef = JSON.parse(JSON.stringify(d))
  return request(key, () => {
    const m = propParts(copy, !copy.model, true), a = new THREE.Mesh(m.body.geo, m.body.mat), h = m.head && new THREE.Mesh(m.head.geo, m.head.mat)
    scene.add(a); if (h) { h.position.y = m.headY; scene.add(h) }
    if (m.edge) { addHull(a); if (h) addHull(h) }
    const b = new THREE.Box3().setFromObject(a); if (h) b.expandByObject(h); const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3())
    shot(key, 160, 160, c, Math.max(s.y * 1.12 + .22, Math.hypot(s.x, s.z) * 1.1), .6, .45, false, copy.model ? 2.1 : 4)
    for (const x of [a, h]) if (x) { scene.remove(x); x.geometry.dispose(); x.material.dispose() }
  }, [copy]) || BLANK
}
export function mapThumb(m: GameMap, assets: Map<string, AssetDef>, base?: AssetDef, big = false) {
  const key = (big ? 'M' : 'm') + ST.anime + JSON.stringify([m, base?.id]) + [...new Set(m.items)].map(i => i && JSON.stringify(assets.get(i))).join(), copy: GameMap = JSON.parse(JSON.stringify(m)), V = VIEW(m.flat), as = new Map(assets)
  return request(key, () => {
    const land = U.uLand.value.clone(), wk = U.uWalk.value, s = new MapScene(scene, false, false, 5); s.setTerrain(copy); s.setItems(copy, as, base); s.tick(0)
    shot(key, big ? 960 : 480, big ? 640 : 320, new THREE.Vector3(copy.w / 2, .2, copy.h / 2), copy.flat ? copy.h * .86 : Math.max((copy.w + copy.h) * .46, 5), V.yaw, V.pitch, true); s.dispose(); U.uLand.value.copy(land); U.uWalk.value = wk
  }, mapNeeds(copy, as, base))
}
