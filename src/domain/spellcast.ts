import { kitOf, skillCd, skillPower } from './kit'
import { OWN_ITEMS } from './kits'
import { BAD, EL, merge, ownId, PASS, type Good, type PassId, type Spell } from './spells'
import { girth } from './lanes'
import type { Sim, Unit } from './sim'

type At = { x: number; z: number }
type Spot = { x: number; y: number; z: number }
/** Bitta ishlatilgan mahorat: kim, kuchi, bitta qahramonga bergan jami zarari (chegarasi bor). */
interface Cast { u: Unit; i: number; sp: Spell; D: number; took: Map<number, number>; dir: At }
interface Zone { c: Cast; at: Spot; t: number; n: number; life: number; prey: Unit | null; step: number }
const dist = (a: At, b: At) => Math.hypot(a.x - b.x, a.z - b.z)
/** Bitta mahorat bitta qahramonning umumiy jonidan eng ko‘pi bilan shuncha oladi: oddiysi, kuchlisi. 6-darajagacha yana ham kam. */
export const CAP = { early: .32, skill: .45, ult: .7 }

/** Uch yo‘l jangidagi mahoratlar: spells.ts dagi ma’lumotni bajaradi, doimiy mahoratlar ta’siri ham shu yerda. */
export class Magic {
  private zones: Zone[] = []; private beat = 0
  constructor(private s: Sim) {}
  /** Qahramonning buyumi kuchaytirgan mahorati. */
  private cache = new Map<string, Spell>()
  spell(u: Unit, i: number): Spell | undefined {
    const k = kitOf(u.def).skills[i], a = k?.spell; if (!a) return; const p = this.s.players[u.player]; if (!p) return a
    const key = u.def.id + i + p.items.filter(x => x.startsWith('xos-')).join(); let o = this.cache.get(key); if (!o) { o = a; for (const q of OWN_ITEMS) if (q.hero === u.def.id && q.i === i && p.items.includes(ownId(q.hero, q.i))) o = merge(o, q.add); this.cache.set(key, o) } return o
  }
  cd(u: Unit, i: number) { return skillCd(u.def, u.kit!, i, this.s.stat(u).cdr) * (this.spell(u, i)?.cdk ?? 1) }
  /** Doimiy mahorat qiymati, o‘rganilmagan bo‘lsa 0. */
  pass(u: Unit | null | undefined, id: PassId) { if (!u?.kit) return 0; const S = kitOf(u.def).skills; for (let i = 0; i < 4; i++) if (S[i].pass === id) { const l = u.kit.lv[i]; return l ? PASS[id].v[l - 1] : 0 } return 0 }
  private foes(c: Cast, at: At, r: number) { return this.s.near2(c.u, r, at).filter(e => !e.fort || !!c.sp.dmg) }
  private mates(u: Unit, r: number, at: At = u) { return this.s.units.filter(e => e.team === u.team && !e.fort && e.dead < 0 && dist(e, at) < r) }
  private glow(at: Spot, el: Spell['el'], r: number, by: number) { this.s.fx.push({ type: 'zone', x: at.x, y: at.y, z: at.z, s: r, el, by, color: EL[el] }) }
  private ray(a: Spot, b: Spot, el: Spell['el']) { this.s.fx.push({ type: 'bolt', x: a.x, y: a.y + .7, z: a.z, x2: b.x, y2: b.y + .5, z2: b.z, color: EL[el] }) }

  /** i-mahorat. at – odam ko‘rsatgan joy, bo‘lmasa o‘zi nishon topadi. Nishon bo‘lmasa ishlamaydi. */
  cast(u: Unit, i: number, at?: At, free = false): boolean {
    const s = this.s, h = u.kit!, sp = this.spell(u, i), far = sp?.far ?? 0; if (!sp) return false
    let t: Unit | null = null, spot: Spot | null = null, mate: Unit | null = null
    const see = (R: number) => s.aimed(u, R, at)
    if (sp.aim === 'foe' || sp.aim === 'behind' || sp.aim === 'swap') { t = see(far); if (!t) return false }
    else if (sp.aim === 'ally') { let b = 1e9; for (const e of this.mates(u, far + .4)) { if (!e.kit) continue; const v = at ? dist(e, at) : e.hp / e.max; if (v < b && (!at || v < 1.8)) { b = v; mate = e } } mate ??= u }
    else if (sp.aim === 'all') { if (!this.all(u).length) return false }
    else if (sp.aim !== 'self') { t = at ? null : see(far); if (!t && !at && sp.aim !== 'dash' && sp.aim !== 'leap' && !sp.trap) return false }
    const a = at ?? t ?? (sp.trap ? u : { x: u.x + Math.sin(u.rot) * far, z: u.z + Math.cos(u.rot) * far }), l = dist(a, u) || 1, dir = l > .05 ? { x: (a.x - u.x) / l, z: (a.z - u.z) / l } : { x: Math.sin(u.rot), z: Math.cos(u.rot) }
    const q = Math.min(l, far); if (sp.aim === 'spot') { const x = l > .05 ? u.x + dir.x * q : u.x, z = l > .05 ? u.z + dir.z * q : u.z; spot = { x, y: s.groundAt(x, z), z } }
    const c: Cast = { u, i, sp, D: skillPower(u.def, h, i) * (u.player >= 0 || u.team !== s.tough ? 1 : s.hard.dmg ** .6), took: new Map(), dir }, by = u.player, from = { x: u.x, y: u.y, z: u.z }
    if (sp.aim === 'leap') { if (!s.hop(u, dir, Math.max(1.3, q))) return false; this.ray(from, u, sp.el) }
    u.act = sp.aim === 'self' || sp.aim === 'line' || sp.aim === 'dash' || sp.aim === 'behind' || (sp.aim === 'foe' && far < 3) ? 'attack' : 'cast'; u.t = .12; u.busy = .4; if (t || at || sp.aim === 'dash') u.rot = Math.atan2(dir.x, dir.z)
    if (sp.cost) u.hp = Math.max(1, u.hp - u.hp * sp.cost); this.kind(c, sp.aim === 'ally' ? mate! : u, sp.aim === 'ally'); if (sp.call) { s.lanes!.call(u, sp.call, c.D, sp.clone); this.glow(u, sp.el, 1.6, by) }
    if (sp.dance) this.dance(c, t!)
    else if (sp.aim === 'foe') this.single(c, t!)
    else if (sp.aim === 'all') for (const e of this.all(u)) this.later(c, e, sp.delay ?? .5, () => { this.pillar(e, sp.el); this.hit(c, e) })
    else if (sp.aim === 'behind' || sp.aim === 'swap') {
      const e = t!; if (sp.aim === 'swap') { const x = e.x, z = e.z, y = e.y; if (!e.boss) { e.x = from.x; e.z = from.z; e.y = from.y; e.way = Math.max(e.way, 0) } u.x = x; u.z = z; u.y = y; this.glow(e, sp.el, 1, by) }
      else { const g = .75 + girth(e), x = e.x + dir.x * g, z = e.z + dir.z * g; if (s.open2(x, z, u.y)) { u.x = x; u.z = z; u.y = s.groundAt(x, z); u.rot = Math.atan2(-dir.x, -dir.z) } else { u.x = e.x - dir.x * .7; u.z = e.z - dir.z * .7 } s.emit('swing', u, .35, undefined, { r: u.rot, s: 1.6, by, crit: true }) }
      this.ray(from, u, sp.el); this.glow(u, sp.el, 1, by); this.hit(c, e)
    }
    else if (sp.aim === 'dash') this.dash(c)
    else if (sp.aim === 'line') this.line(c, from)
    else if (sp.aim === 'cone') { s.fx.push({ type: 'cone', x: u.x, y: u.y, z: u.z, r: u.rot, s: far, color: EL[sp.el] }); for (const e of this.foes(c, u, far)) { const d = dist(e, u) || 1; if (((e.x - u.x) * dir.x + (e.z - u.z) * dir.z) / d > .6) s.wait(d * .04, () => this.hit(c, e)) } }
    else if (spot || sp.r) this.area(c, spot ?? u)
    if (!free) { const f = this.pass(u, 'focus'); if (f) { h.focusN = h.focus > 0 ? Math.min(3, h.focusN + 1) : 1; h.focusV = f; h.focus = 6 } const q2 = this.pass(u, 'after'); if (q2) { s.emit('quake', u, .1, EL.earth, { s: 2.2, by }); for (const e of s.near2(u, 2.2)) s.hurt(e, q2, u.team, u, false, 0, true) }
      const ec = this.pass(u, 'echo'); if (ec && s.r() * 100 < ec) s.wait(.45, () => { if (u.dead < 0 && u.stun <= 0) { this.cast(u, i, at, true); s.emit('power', u, .2, EL.dark, { by }) } }) }
    return true
  }
  all(u: Unit) { return this.s.units.filter(e => e.team === 1 - u.team && e.kit && e.dead < 0 && !(e.buff.hide > 0)) }
  /** O‘ziga va sheriklariga foydasi. */
  private kind(c: Cast, to: Unit, one: boolean) {
    const { sp, u } = c, s = this.s, by = u.player; if (sp.self) this.bless(c, u, sp.self); const L = one ? [to] : sp.team ? this.mates(u, sp.r ?? 5, sp.aim === 'spot' ? undefined : u) : sp.heal || sp.clean || sp.good ? [u] : []
    if (sp.aim === 'spot' && sp.team && (sp.heal || sp.good)) return // doira ichidagilarga, land() da
    for (const e of L) this.mend(c, e); if (L.length && sp.team) s.emit('quake', u, .1, EL[sp.el], { s: sp.r ?? 5, by })
  }
  private mend(c: Cast, e: Unit) { const { sp, u } = c, s = this.s; if (sp.clean) { e.slow = e.burnT = e.mute = 0; for (const k of BAD) e.buff[k] = 0 } if (sp.good) this.bless(c, e, sp.good); if (sp.heal) e.hp = Math.min(e.max, e.hp + c.D * sp.heal * (e.kit ? 1 : .6)); s.emit('heal', e, .2, EL[sp.el], { by: u.player, s: 1 }) }
  private bless(c: Cast, e: Unit, B: Partial<Record<Good, number>>) { for (const [k, v] of Object.entries(B) as [Good, number][]) { e.buff[k] = Math.max(e.buff[k], v); if (k === 'shell') e.shell = Math.max(e.shell, c.D * (c.sp.shell ?? 1)); if (k === 'pure') e.stun = e.mute = e.slow = e.burnT = 0 } this.s.emit('power', e, .2, EL[c.sp.el], { by: c.u.player }) }
  private later(c: Cast, e: Spot & { dead?: number }, T: number, fn: () => void) { this.s.fx.push({ type: 'warn', x: e.x, y: e.y, z: e.z, s: Math.max(.8, c.sp.r ?? .8), t: T }); this.s.wait(T, fn) }
  private pillar(e: Spot, el: Spell['el']) { this.s.fx.push({ type: 'bolt', x: e.x + .5, y: e.y + 7, z: e.z, x2: e.x, y2: e.y + .2, z2: e.z, color: EL[el] }); this.glow(e, el, 1, -1) }
  /** Bitta nishon: o‘q uchadi, kechikib tushadi yoki darrov tegadi, keyin yonidagilarga sakraydi. */
  private single(c: Cast, t: Unit) {
    const { sp, u } = c, s = this.s, go = (e: Unit) => { this.hit(c, e); if (sp.splash) { this.glow(e, sp.el, sp.splash, u.player); for (const q of this.foes(c, e, sp.splash)) if (q !== e) this.hit(c, q, .7) } if (sp.bounce) this.hop(c, e, sp.bounce) }
    if (sp.shot) { s.emit('shoot', u); s.shots.push({ kind: sp.shot, x: u.x, y: u.y + .8, z: u.z, target: t, tx: t.x, ty: t.y + .4, tz: t.z, speed: sp.speed ?? 13, dmg: 0, team: u.team, dead: false, from: u, size: 1.7, done: () => { if (t.dead < 0) go(t) } }); return }
    if (sp.delay) { this.ray(u, t, sp.el); s.fx.push({ type: 'warn', x: t.x, y: t.y, z: t.z, s: .9, t: sp.delay }); s.wait(sp.delay, () => { if (t.dead < 0 && u.dead < 0) { this.ray(u, t, sp.el); this.pillar(t, sp.el); go(t) } }); return }
    if ((sp.far ?? 0) > 3) this.ray(u, t, sp.el); else s.emit('swing', u, .35, undefined, { r: u.rot, s: 1.6, by: u.player, crit: true })
    const n = sp.n ?? 1; for (let i = 0; i < n; i++) i ? s.wait(i * sp.gap!, () => { if (t.dead < 0 && u.dead < 0 && u.stun <= 0 && dist(u, t) < (sp.far ?? 2) + 2) { this.hit(c, t); s.emit('swing', u, .35, undefined, { r: u.rot + i, s: 1.3, by: u.player }) } }) : go(t)
  }
  private hop(c: Cast, e: Unit, left: number, done = new Set([e.id])) {
    const s = this.s; s.wait(.16, () => { let b: Unit | null = null, bd = 4; for (const q of this.foes(c, e, 4)) { if (q.fort || q === e || !s.lanes!.seen(c.u.team, q)) continue; const d = dist(q, e) + (done.has(q.id) ? 3 : 0) - (q.kit ? .6 : 0); if (d < bd) { bd = d; b = q } } if (!b) return; done.add(b.id); this.ray(e, b, c.sp.el); this.hit(c, b, .9); if (left > 1) this.hop(c, b, left - 1, done) })
  }
  private dance(c: Cast, t: Unit) {
    const { u, sp } = c, s = this.s, n = sp.n!; let e = t; u.safe = n * sp.gap! + .2; u.busy = u.safe
    const go = (i: number) => { if (u.dead >= 0) return; if (i) { const L = this.foes(c, e, sp.r!).filter(q => !q.fort && s.lanes!.seen(u.team, q)); if (!L.length) { u.safe = u.busy = 0; return } const H = L.filter(q => q.kit), M = H.length ? H : L; e = M[Math.floor(s.r() * M.length)] } const a = s.r() * 6.28, x = e.x + Math.sin(a) * .7, z = e.z + Math.cos(a) * .7, f = { x: u.x, y: u.y, z: u.z }; if (s.open2(x, z, e.y)) { u.x = x; u.z = z; u.y = s.groundAt(x, z) } u.rot = Math.atan2(e.x - u.x, e.z - u.z); u.act = 'attack'; u.t = .1; this.ray(f, u, sp.el); s.emit('swing', u, .35, undefined, { r: u.rot, s: 1.7, by: u.player, crit: true }); this.hit(c, e); if (i + 1 < n) s.wait(sp.gap!, () => go(i + 1)) }; go(0)
  }
  private dash(c: Cast) {
    const { u, sp, dir } = c, s = this.s, W = s.clear(u.x, u.z, dir.x, dir.z, sp.far!), T = W / 10.5, x0 = u.x, z0 = u.z, done = new Set<number>(); u.dx = dir.x; u.dz = dir.z; u.dash = T; s.emit('dash', u, .1, undefined, { r: u.rot })
    if (sp.dmg) for (const e of this.foes(c, { x: x0 + dir.x * W / 2, z: z0 + dir.z * W / 2 }, W / 2 + 1)) { const x = e.x - x0, z = e.z - z0, a = x * dir.x + z * dir.z; if (a < -.3 || a > W + .8 || Math.abs(x * dir.z - z * dir.x) > .9 + girth(e) || done.has(e.id)) continue; done.add(e.id); s.wait(Math.max(0, a / 10.5), () => this.hit(c, e)) }
    s.wait(T * .5, () => this.glow(u, sp.el, 1, u.player)); s.wait(T, () => this.glow(u, sp.el, 1.2, u.player))
  }
  private line(c: Cast, from: Spot) {
    const { u, sp, dir } = c, s = this.s, far = sp.far!, w = sp.w ?? .8, by = u.player
    if (sp.roll) { this.zones.push({ c, at: { ...from }, t: 0, n: sp.n!, life: 99, prey: null, step: far / sp.n! }); return }
    const go = (rev: boolean) => { const done = new Set<number>(); let end = far; if (sp.first) { let b = 1e9; for (const e of s.near2(u, far, from)) { const x = e.x - from.x, z = e.z - from.z, a = x * dir.x + z * dir.z; if (a > 0 && a < b && Math.abs(x * dir.z - z * dir.x) < w + girth(e)) b = a } end = Math.min(far, b + .1) }
      for (let i = 1; i <= Math.ceil(end); i++) s.wait((rev ? end - i : i) * .05, () => { const x = from.x + dir.x * i, z = from.z + dir.z * i; this.glow({ x, y: s.groundAt(x, z), z }, sp.el, w, by) })
      for (const e of this.foes(c, from, end + .5)) { const x = e.x - from.x, z = e.z - from.z, a = x * dir.x + z * dir.z; if (a > 0 && Math.abs(x * dir.z - z * dir.x) < w + girth(e) && !done.has(e.id)) { done.add(e.id); s.wait((rev ? end - a : a) * .05, () => this.hit(c, e)) } } }
    const n = sp.n ?? 1; for (let i = 0; i < n; i++) i ? s.wait(i * (sp.gap ?? .25), () => go(false)) : go(false); if (sp.back) s.wait(far * .05 + .15, () => go(true))
  }
  private area(c: Cast, at: Spot) {
    const { u, sp } = c, s = this.s, r = sp.r ?? 1.5, n = sp.n ?? 1, p = { x: at.x, y: at.y, z: at.z }, later = Math.max(0, sp.delay ?? 0)
    if (sp.trap) { this.glow(p, sp.el, .6, u.player); this.zones.push({ c, at: p, t: .6, n: 1, life: 40, prey: null, step: 0 }); return }
    const start = () => { const z: Zone = { c, at: sp.follow ? u : p, t: sp.gap ?? 0, n: n - 1, life: 99, prey: null, step: 0 }; this.pulse(z); if (n > 1) this.zones.push(z) }
    if (!sp.dmg && !this.harms(sp) && !(sp.team && sp.aim === 'spot')) return; if (later) { s.fx.push({ type: 'warn', ...p, s: r, t: later }); s.wait(later, () => { if (sp.aim === 'self') { p.x = u.x; p.y = u.y; p.z = u.z } start() }) } else { if (n > 1 && !sp.follow) s.fx.push({ type: 'warn', ...p, s: r, t: n * (sp.gap ?? 0) }); start() }
  }
  harms(sp: Spell) { return !!(sp.dmg || sp.stun || sp.slow || sp.mute || BAD.some(k => sp[k])) }
  /** Maydonning bitta zarbasi. */
  private pulse(z: Zone) {
    const { c, at } = z, { sp, u } = c, s = this.s, r = sp.r ?? 1.5, by = u.player
    if (sp.pick) { const L = this.foes(c, at, r).filter(e => !e.fort && s.lanes!.seen(u.team, e)); if (!L.length) { this.glow({ x: at.x + (s.r() - .5) * r, y: at.y, z: at.z + (s.r() - .5) * r }, sp.el, .5, by); return } const H = L.filter(e => e.kit), e = H.length && s.r() < .6 ? H[Math.floor(s.r() * H.length)] : L[Math.floor(s.r() * L.length)]; this.ray({ x: at.x, y: at.y + .6, z: at.z }, e, sp.el); this.glow(e, sp.el, .7, by); this.hit(c, e); return }
    const o = sp.scatter ? { x: at.x + (s.r() - .5) * r, y: at.y, z: at.z + (s.r() - .5) * r } : at, R = sp.scatter ? r * .62 : r; if (sp.chase) this.pillar(o, sp.el); this.glow(o, sp.el, R, by)
    for (const e of this.foes(c, o, R)) this.hit(c, e, 1, o); if (sp.team && sp.aim === 'spot') for (const e of this.mates(u, R + .3, o)) this.mend(c, e)
  }
  /** Bitta nishonga hamma ta’siri. */
  hit(c: Cast, e: Unit, k = 1, mid: At = c.u) {
    const { sp, u } = c, s = this.s; if (e.dead >= 0 || u.team === e.team) return; if (e.fort) { if (sp.dmg) s.hurt(e, c.D * sp.dmg * k * .35, u.team, u, false, 0, true); return }
    if (e.dash > 0 || e.safe > 0) return; if (e.buff.pure > 0) { s.emit('miss', e, .6, '#ffd98a', { by: e.player }); return }
    let d = c.D * (sp.dmg ?? 0) * k; if (sp.pct) d += e.max * sp.pct / 100 * (e.boss ? .25 : 1); const was = e.hp
    if (sp.kill && !e.boss && e.hp < e.max * sp.kill / 100) { s.emit('boom', e, .4, EL.blood); d = e.hp * 20; s.hurt(e, d, u.team, u, false, 0, true) }
    else if (d) { if (e.kit) { const lim = e.max * (u.kit!.rank < 6 ? CAP.early : c.i === 3 ? CAP.ult : CAP.skill), got = c.took.get(e.id) ?? 0; d = Math.min(d, Math.max(0, lim - got)); c.took.set(e.id, got + d) } if (d > 0) s.hurt(e, d, u.team, u, false, 0, true) }
    if (sp.steal) { const q = Math.max(0, was - Math.max(0, e.hp)) * sp.steal; if (q && u.dead < 0) u.hp = Math.min(u.max, u.hp + q) }
    if (e.dead >= 0) { if (sp.reset && u.kit) u.kit.cd[c.i] = Math.min(u.kit.cd[c.i], .5); return }
    const B = e.boss ? .35 : 1, res = (v: number) => v * B; if (sp.stun) e.stun = Math.max(e.stun, res(sp.stun)); if (sp.mute) e.mute = Math.max(e.mute, res(sp.mute)); if (sp.frog) { const q = res(sp.frog); e.mute = Math.max(e.mute, q); e.buff.disarm = Math.max(e.buff.disarm, q); e.slow = Math.max(e.slow, q); e.chill = .35; s.emit('curse', e, .3, EL.poison, { by: -1 }) }
    for (const b of BAD) if (sp[b]) { e.buff[b] = Math.max(e.buff[b], res(sp[b]!)); if (b === 'fear' || b === 'taunt') e.hexBy = u } if (sp.slow) { e.chill = e.slow > 0 ? Math.min(e.chill, sp.slow[1]) : sp.slow[1]; if (e.boss) e.chill = Math.max(.6, e.chill); e.slow = Math.max(e.slow, sp.slow[0]) } if (sp.thin) e.thin = Math.max(e.thin, sp.thin)
    if (sp.burn) { e.burn = Math.max(e.burnT > 0 ? e.burn : 0, c.D * sp.burn[0]); e.burnT = Math.max(e.burnT, sp.burn[1]); e.burnBy = u } if (sp.mburn && e.kit) e.kit.mp = Math.max(0, e.kit.mp - sp.mburn)
    if (e.boss || e.ai === 'fort') return; const m = mid === c.u && sp.aim === 'line' ? c.dir : { x: e.x - mid.x, z: e.z - mid.z }, l = Math.hypot(m.x, m.z) || 1, shove = (x: number, z: number, q: number) => { e.kx += x * q * 9; e.kz += z * q * 9 }
    if (sp.push) shove(m.x / l, m.z / l, sp.push); if (sp.toss) shove(-c.dir.x, -c.dir.z, sp.toss); if (sp.pull) { const to = { x: mid.x - e.x, z: mid.z - e.z }, L = Math.hypot(to.x, to.z) || 1; shove(to.x / L, to.z / L, Math.max(0, Math.min(sp.pull, L - .7))) }
  }

  step(dt: number) {
    const s = this.s
    if (this.zones.length) { for (const z of this.zones) { const { sp, u } = z.c; if ((z.life -= dt) <= 0 || (sp.follow && u.dead >= 0)) { z.n = 0; continue }
      if (sp.trap) { if ((z.t -= dt) <= 0 && s.near2(u, .8, z.at).some(e => !e.fort)) { s.emit('boom', z.at, .2, EL[sp.el]); this.pulse(z); z.n = 0 } continue }
      if (sp.chase) { if (!z.prey || z.prey.dead >= 0 || dist(z.prey, z.at) > 5) { z.prey = null; let b = 4.5; for (const e of this.foes(z.c, z.at, 4.5)) { const d = dist(e, z.at) - (e.kit ? 2 : 0); if (!e.fort && d < b && s.lanes!.seen(u.team, e)) { b = d; z.prey = e } } } if (z.prey) { const d = dist(z.prey, z.at), q = Math.min(1, 2.1 * dt / (d || 1)); z.at.x += (z.prey.x - z.at.x) * q; z.at.z += (z.prey.z - z.at.z) * q; z.at.y = z.prey.y } }
      if ((z.t -= dt) <= 0) { z.t += sp.gap ?? .5; if (sp.roll) { z.at.x += z.c.dir.x * z.step; z.at.z += z.c.dir.z * z.step; z.at.y = s.groundAt(z.at.x, z.at.z) } this.pulse(z); z.n-- } } this.zones = this.zones.filter(z => z.n > 0) }
    if ((this.beat -= dt) > 0) return; const T = .25; this.beat += T
    for (const e of s.units) if (e.au[0] || e.au[1] || e.au[2] || e.au[3]) e.au[0] = e.au[1] = e.au[2] = e.au[3] = 0
    for (const u of s.units) { const h = u.kit; if (!h || u.dead >= 0) continue; h.focus -= T; h.swift = Math.max(0, h.swift - T * .5); h.idle += T
      const iron = this.pass(u, 'iron'), gr = this.pass(u, 'grace'), fa = this.pass(u, 'faith'), ch = this.pass(u, 'chill')
      if (iron || gr || fa) for (const e of this.mates(u, 5)) { e.au[0] = Math.max(e.au[0], iron); e.au[1] = Math.max(e.au[1], gr, fa * .12); if (gr) e.au[3] = Math.max(e.au[3], 0); if (fa) e.au[3] = Math.max(e.au[3], fa); if (gr && e.kit) e.kit.mp = Math.min(e.kit.mmax, e.kit.mp + gr * .5 * T) }
      if (ch) for (const e of s.near2(u, 3.4)) if (!e.fort) e.au[2] = Math.max(e.au[2], ch)
      const kn = this.pass(u, 'knit'); if (kn) u.hp = Math.min(u.max, u.hp + u.max * kn / 100 * (1 - u.hp / u.max) * 1.6 * T); const fi = this.pass(u, 'field'); if (fi && (h.field -= T) <= 0) { h.field = 12; u.shell = Math.max(u.shell, fi); u.buff.shell = 11; s.emit('power', u, .2, EL.storm, { by: u.player }) }
      if (s.fires(u, 'tosiq')) { u.shell = Math.max(u.shell, 90 + h.rank * 14); u.buff.shell = 9; s.emit('power', u, .2, EL.dark, { by: u.player }) }
      if (this.pass(u, 'stalk') && h.idle > 2 && u.buff.hide <= 0 && s.time - Math.max(-9, ...h.by.values()) > 2) u.buff.hide = .6
    }
    for (const e of s.units) if (e.au[1] && e.dead < 0) e.hp = Math.min(e.max, e.hp + e.au[1] * T)
  }
  /** Urish va yurish tezligiga qo‘shimcha, foizda. */
  haste(u: Unit) { const b = this.pass(u, 'berserk'); return (u.buff.quick > 0 ? 50 : 0) + (b ? b * (1 - u.hp / u.max) : 0) - u.au[2] }
  walk(u: Unit) { const h = u.kit; return (u.buff.root > 0 ? 0 : 1) * (1 - u.au[2] / 100) * (h ? 1 + (h.focus > 0 ? h.focusN * h.focusV / 100 : 0) + h.swift * .05 + (this.pass(u, 'last') && u.hp < u.max * .4 ? .2 : 0) + (this.s.owns(u, 'chopqir') && this.s.time - Math.max(-9, ...h.by.values()) > 4 ? .18 : 0) : 1) }
  /** Oddiy zarbadan oldin: kuchini o‘zgartiradi, −1 – tegmadi. */
  before(u: Unit, t: Unit, d: number): number {
    const s = this.s, h = u.kit; if (u.buff.blind > 0 && s.r() < .6) { s.emit('miss', t, .6, undefined, { by: u.player }); return -1 } if (!h || t.team === u.team) return d; const P = (i: PassId) => this.pass(u, i); let x = 0
    if (!t.fort) { if ((x = P('back')) && (t.x - u.x) * Math.sin(t.rot) + (t.z - u.z) * Math.cos(t.rot) > .15 * dist(u, t)) { d *= 1 + x / 100; s.emit('hit', t, .6, EL.dark, { by: -1 }) } if ((x = P('finish')) && t.hp < t.max * .4) d *= 1 + x / 100; if ((x = P('might'))) d += u.max * x / 100; const c = this.pass(t, 'calm'); if (c && s.r() * 100 < c) { s.emit('miss', t, .6, EL.wind, { by: t.player }); t.hp = Math.min(t.max, t.hp + t.max * .02); return -1 } }
    if ((x = P('stalk')) && h.idle > 2) d *= 1 + x / 100; h.idle = 0; return d
  }
  after(u: Unit, t: Unit, d: number) {
    const s = this.s, h = u.kit; if (!h || t.team === u.team) return; const P = (i: PassId) => this.pass(u, i), by = u.player; let x = 0; h.blows++; h.row = h.foe === t.id ? h.row + 1 : 1; h.foe = t.id
    if ((x = P('fangs')) && !t.fort) u.hp = Math.min(u.max, u.hp + d * x / 100); if (t.fort) return
    if ((x = P('cleave'))) { const L = s.near2(u, 1.7, t).filter(e => e !== t && !e.fort); if (L.length) s.emit('swing', u, .3, undefined, { r: u.rot, s: 2, by }); for (const e of L) s.sear(e, d * x / 100, u) }
    if ((x = P('multi'))) { let k = 0; for (const e of s.near2(u, 2.6, t)) if (e !== t && !e.fort && k < x) { k++; s.shots.push({ kind: 'arrow', x: u.x, y: u.y + .55, z: u.z, target: e, tx: e.x, ty: e.y + .45, tz: e.z, speed: 12, dmg: 0, team: u.team, dead: false, from: u, done: () => { if (e.dead < 0) s.hurt(e, d * .5, u.team, u, false, 0, false) } }) } }
    if (t.dead >= 0) return; const B = t.boss ? .3 : 1
    if ((x = P('bash')) && s.r() * 100 < x) { t.stun = Math.max(t.stun, .8 * B); s.emit('quake', t, .1, EL.storm, { s: .8, by }) } if ((x = P('dirty')) && s.r() * 100 < x) { t.buff.blind = 1.5; s.emit('burn', t, .6, EL.earth, { by: -1 }) }
    if ((x = P('third')) && h.blows % 3 === 0) { s.hurt(t, d * x / 100, u.team, u, false, 0, false); t.chill = .7; t.slow = Math.max(t.slow, 1); s.emit('swing', u, .35, undefined, { r: u.rot, s: 1.7, by, crit: true }); if (t.dead >= 0) return }
    if ((x = P('hunt')) && h.row % 3 === 0) { s.hurt(t, t.max * x / 100 * (t.boss ? .25 : 1), u.team, u, false, 0, true); this.glow(t, 'holy', .7, by); if (t.dead >= 0) return }
    if ((x = P('cold'))) { t.chill = t.slow > 0 ? Math.min(t.chill, 1 - x / 100) : 1 - x / 100; t.slow = Math.max(t.slow, 1.4); h.swift = Math.min(5, h.swift + 1.5) }
    if ((x = P('venom'))) { const k = t.burnT > 0 && t.burnBy === u ? Math.min(6, t.burn / x + 1) : 1; t.burn = x * k; t.burnT = 3.5; t.burnBy = u }
  }
  /** Zarar yetgunicha: qalqon yutadi, belgi oshiradi, o‘lmaslik to‘xtatadi. basic – oddiy zarba. */
  take(u: Unit, d: number, src: Unit | null, basic: boolean): number {
    const s = this.s; if (src) { if (src.buff.weak > 0) d *= .65; if (src.buff.grow > 0 && basic) d *= 1.35 } if (u.buff.mark > 0) d *= 1.25; if (u.buff.grow > 0) d *= .8; const la = this.pass(u, 'last'); if (la && u.hp < u.max * .4) d *= 1 - la / 100
    if (u.buff.invert > 0) { u.hp = Math.min(u.max, u.hp + d * .8); s.emit('heal', u, .2, EL.dark, { by: -1, s: .6 }); return 0 }
    if (src && basic && src.team !== u.team && !src.fort && src.dead < 0 && u.stun <= 0) { let x = this.pass(u, 'counter'); if (x && dist(u, src) < 2 && s.r() * 100 < x) { u.rot = Math.atan2(src.x - u.x, src.z - u.z); s.emit('swing', u, .35, undefined, { r: u.rot, s: 1.5, by: u.player, crit: true }); s.sear(src, u.dmg * .8, u) } x = this.pass(u, 'zap'); if (x && s.r() * 100 < x) { src.stun = Math.max(src.stun, src.boss ? .1 : .4); this.ray(u, src, 'storm'); s.sear(src, 10 + u.dmg * .3, u) } }
    if (u.buff.shell > 0 && u.shell > 0) { const q = Math.min(d, u.shell); u.shell -= q; d -= q; if (u.shell <= 0) { u.buff.shell = 0; s.emit('nova', u, .1, EL.holy, { s: .9, by: -1 }) } }
    if (u.buff.undying > 0) d = Math.min(d, Math.max(0, u.hp - 1)); return d
  }
  /** Kimdir yiqildi: yaqinidagi qahramonlarning yig‘adigan mahoratlari. */
  slain(u: Unit, src: Unit | null) {
    const s = this.s; if (u.fort) return; if (src?.kit && src.team !== u.team) { let x = this.pass(src, 'feast'); if (x) { src.hp = Math.min(src.max, src.hp + src.max * x / 100 * (u.kit ? 2 : 1)); s.emit('heal', src, .2, EL.blood, { by: src.player, s: .7 }) } x = this.pass(src, 'greed'); if (x && !u.kit) { const p = s.players[src.player]; src.hp = Math.min(src.max, src.hp + 8 + x); if (p) { p.purse += x; s.emit('gold', u, .95, undefined, { n: x, by: src.player }) } } }
    for (const e of s.units) { if (!e.kit || e === u || e.dead >= 0 || dist(e, u) > 6) continue; const a = this.pass(e, 'heap'); if (a) { const v = a * (u.kit ? 3 : 1); if (e.kit.heap < a * 40) { e.kit.heap += v; e.max += v; e.hp += v } } const b = this.pass(e, 'tithe'); if (b) { e.kit.mp = Math.min(e.kit.mmax, e.kit.mp + b); this.glow(e, 'ice', .6, e.player) } }
  }
  /** Bot uchun: mahorat hozir foyda beradimi. */
  wise(u: Unit, i: number, t: Unit | null, d: number, near: number, flee: boolean): boolean {
    const s = this.s, sp = this.spell(u, i)!, far = sp.far ?? 0, hurt = u.hp / u.max, big = !!t?.kit || !!t?.boss, mate = (r: number, k: number) => s.units.some(e => e.team === u.team && !!e.kit && e.dead < 0 && e.hp < e.max * k && dist(e, u) < r)
    if (sp.aim === 'all') { const p = skillPower(u.def, u.kit!, i) * sp.dmg!; return this.all(u).some(e => e.hp < p * 1.2) || (big && d < 6) } if (sp.self?.invert || sp.self?.reborn || sp.good?.undying) return hurt < .38 && !!t || mate(6, .3) && !!sp.good
    if (sp.aim === 'ally') return mate(far, sp.heal ? .6 : .75) && (near > 0 || !!sp.heal); if (sp.heal && !sp.dmg) return mate(sp.r ?? 3, .6)
    if (sp.trap) return big || near > 2; if (sp.aim === 'leap' || (sp.aim === 'dash' && !sp.dmg)) return flee ? hurt < .35 : big && d > 1.6 && d < far && (hurt > .55 || t!.hp < t!.max * .35)
    if (flee) return !!(sp.self?.hide || sp.self?.pure || sp.self?.shell || sp.fear || (sp.stun && sp.aim === 'foe')) && !!t && d < Math.max(3, far); if (!t || t.fort) return false; if (!this.harms(sp) || sp.call) return big && d < 4.5
    if (!(big || (i < 3 && u.kit!.mp > u.kit!.mmax * .6 && (near > 2 && (sp.r || sp.aim === 'line' || sp.aim === 'cone'))))) return false; if (sp.kill) return t.hp < t.max * (sp.kill / 100 + .12) && d < far; return d < (far ? far - .3 : (sp.r ?? 2) * .85)
  }
}
