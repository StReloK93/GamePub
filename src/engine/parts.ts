import * as THREE from 'three'
import { propSize } from '../domain/models'
import type { AssetDef } from '../domain/types'
import { model, modelGeo, topOf, type Model } from './models'
import { propModel } from './props'
import { leafDepth, modelPropMaterial, propMaterial } from './surface'

/** Sahnaga qo‘yishga tayyor buyum: tayyor model yoki o‘zimiz yasagan shakl, ikkalasi ham bir xil ko‘rinishda. */
export interface Part { geo: THREE.BufferGeometry; mat: THREE.Material; depth?: THREE.Material }
export interface Parts { body: Part; head?: Part; headY: number; height: number; /** Modelning yuklanishi kutilyapti */ temp: boolean; /** Bino: anime uslubida konturli */ edge: boolean }
const GLOW: Partial<Record<AssetDef['kind'], number>> = { lamp: 1, crystal: .45 }

export function propParts(d: AssetDef, hi: boolean, still = false): Parts {
  const edge = !!d.tower || d.kind === 'castle', real = model(d.model, hi), part = (m: Model, sx: number, sy: number): Part => ({ geo: modelGeo(m, sx, sy), mat: modelPropMaterial(m, d.model === 'sehrli-kristall' ? .55 : GLOW[d.kind] ?? 0, edge ? 'tower' : 'nature') })
  if (real) {
    const s = propSize(d), t = topOf(d), top = model(t, hi)
    return { body: part(real, s.sx, s.sy), head: top ? part(top, 1, 1) : undefined, headY: s.h * .8 * s.sy, height: s.h * s.sy + (top ? .3 : 0), temp: !!t && !top, edge }
  }
  const m = propModel(d, hi), sway = still ? 0 : d.kind === 'tree' ? .022 : d.kind === 'bush' ? .02 : 0
  return { body: { geo: m.body.build(), mat: propMaterial(sway, m.body.leafy), depth: m.body.leafy ? leafDepth() : undefined }, head: m.head && { geo: m.head.build(), mat: propMaterial() }, headY: m.headY, height: m.height, temp: !!d.model, edge }
}
