/**
 * Sichqoncha o‘yin ichida qoladi (ikki monitorda ham tashqariga chiqib ketmaydi). Brauzer ko‘rsatkichni yashirib, faqat siljishini aytadi,
 * shuning uchun ko‘rsatkich o‘zimizniki: joyi shu yerda yuritiladi va ostidagi tugma, xarita yoki maydonga oddiy sichqoncha hodisasi bo‘lib yetadi.
 */
export class MouseLock {
  x = innerWidth / 2; y = innerHeight / 2; on = false
  private over: Element | null = null; private held: Element | null = null; private last = { t: 0, el: null as Element | null }; private tipT = 0; private asked = 0; private off: (() => void)[] = []
  constructor(private cur: HTMLElement, private tip: HTMLElement, private lost: () => void, private changed: (on: boolean) => void) {
    const on = (t: string, f: (e: never) => void, el: Document | Window = window) => { el.addEventListener(t, f as EventListener, { capture: true, passive: false }); this.off.push(() => el.removeEventListener(t, f as EventListener, true)) }
    on('pointerlockchange', this.change, document); on('mousemove', this.move); on('mousedown', this.down); on('mouseup', this.up); on('wheel', this.wheel)
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointerover', 'pointerout', 'pointerenter', 'pointerleave', 'click', 'auxclick', 'dblclick', 'contextmenu', 'mouseover', 'mouseout']) on(t, this.eat)
  }
  /** Brauzer buni faqat bosishdan keyin beradi, Esc dan so‘ng esa bir soniyacha rad etadi: rad etsa, keyingi bosishda yana so‘raladi. */
  ask(x = this.x, y = this.y) {
    if (this.on || performance.now() - this.asked < 250) return; this.asked = performance.now(); this.x = x; this.y = y; const el = document.documentElement
    try { void (el.requestPointerLock as (o?: object) => Promise<void> | void).call(el, { unadjustedMovement: false })?.catch?.(() => {}) } catch { /* ruxsat yo‘q: oddiy sichqoncha bilan davom etadi */ }
  }
  free() { if (document.pointerLockElement) { this.quiet = true; document.exitPointerLock() } }
  private quiet = false
  dispose() { this.free(); this.hover(null); for (const f of this.off) f() }
  private change = () => { const was = this.on; this.on = !!document.pointerLockElement; this.cur.style.display = this.on ? 'block' : 'none'; this.changed(this.on); if (this.on) { this.put(); return } this.hover(null); this.held = null; if (was && !this.quiet) this.lost(); this.quiet = false }
  private eat = (e: Event) => { if (this.on && e.isTrusted) { e.stopImmediatePropagation(); e.preventDefault() } }
  private put() { this.cur.style.transform = `translate(${this.x}px, ${this.y}px)` }
  private at() { return document.elementFromPoint(Math.min(innerWidth - 1, this.x), Math.min(innerHeight - 1, this.y)) }
  private send(type: string, el: Element, e: MouseEvent, button = e.button) { const o = { bubbles: true, cancelable: true, composed: true, view: window, clientX: this.x, clientY: this.y, button, buttons: e.buttons, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey }; el.dispatchEvent(type.startsWith('pointer') ? new PointerEvent(type, { ...o, pointerId: 1, pointerType: 'mouse', isPrimary: true }) : new MouseEvent(type, o)) }
  /** :hover o‘rniga .hov sinfi, title o‘rniga o‘z yozuvimiz. */
  private hover(el: Element | null) {
    if (el === this.over) return; for (let q = this.over; q; q = q.parentElement) q.classList.remove('hov'); for (let q = el; q; q = q.parentElement) q.classList.add('hov'); this.over = el; clearTimeout(this.tipT); this.tip.style.display = 'none'
    const t = el?.closest<HTMLElement>('[title]'); if (!t?.title) return; this.tipT = window.setTimeout(() => { if (!this.on || this.over !== el || !t.isConnected) return; this.tip.textContent = t.title; const s = this.tip.style; s.display = 'block'; const w = this.tip.offsetWidth, h = this.tip.offsetHeight; s.transform = `translate(${Math.min(innerWidth - w - 8, this.x + 16)}px, ${this.y + 26 + h > innerHeight ? this.y - h - 10 : this.y + 26}px)` }, 380)
  }
  private move = (e: MouseEvent) => {
    if (!this.on || !e.isTrusted) return; e.stopImmediatePropagation(); this.x = Math.max(0, Math.min(innerWidth, this.x + e.movementX)); this.y = Math.max(0, Math.min(innerHeight, this.y + e.movementY)); this.put()
    const el = this.at(); this.hover(el); const to = this.held ?? el; if (to) this.send('pointermove', to, e, -1)
  }
  private down = (e: MouseEvent) => { if (!this.on || !e.isTrusted) return; this.eat(e); const el = this.at(); this.held = el; if (el) this.send('pointerdown', el, e) }
  private up = (e: MouseEvent) => {
    if (!this.on || !e.isTrusted) return; this.eat(e); const el = this.at(), from = this.held; this.held = null; if (from) this.send('pointerup', from.isConnected ? from : document.body, e); if (!el || !from || !(el === from || el.contains(from) || from.contains(el))) return
    if (e.button === 2) return this.send('contextmenu', el, e); if (e.button) return; if ((el.closest('button') as HTMLButtonElement | null)?.disabled) return; this.send('click', el, e); const now = performance.now(); if (this.last.el === el && now - this.last.t < 350) { this.send('dblclick', el, e); this.last.t = 0 } else this.last = { t: now, el }
  }
  private wheel = (e: WheelEvent) => {
    if (!this.on || !e.isTrusted) return; this.eat(e); const el = this.at(); for (let q = el; q; q = q.parentElement) if (q.scrollHeight > q.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(q).overflowY)) { q.scrollTop += e.deltaY; return }
    el?.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: this.x, clientY: this.y, deltaY: e.deltaY }))
  }
}
