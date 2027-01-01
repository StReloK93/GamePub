import { ISTATS, PROPS, type IStat } from './items'
import { kitOf } from './kit'
import type { Sim, Unit } from './sim'

/** Holat qatoridagi bitta belgi. t – qolgan soniya (0 – doim ishlaydi), cd – qayta tayyor bo‘lishiga qolgani, pic – buyum rasmi. */
export interface Status { id: string; icon: string; pic?: string; name: string; text: string; t: number; all: number; cd: number; bad?: boolean }
const BUFF: Record<string, [icon: string, name: string, text: string, all: number, pic?: string]> = {
  dbl: ['crit', 'Ikki karra zarba', 'Oddiy zarba ikki barobar', 45], fast: ['speed', 'Tez yurish', 'Yurish 60% tezroq', 30], mend: ['regen', 'Shifo', 'Jon va mana to‘lyapti', 30], pure: ['star', 'To‘liq himoya', 'Mahorat zarari va qotirish o‘tmaydi', 8], drink: ['heart', 'Jon to‘lmoqda', 'Raqib qahramon ursa to‘xtaydi', 8], brew: ['mana', 'Mana to‘lmoqda', 'Raqib qahramon ursa to‘xtaydi', 12], hide: ['hide', 'Ko‘rinmaslik', 'Raqib ko‘rmaydi', 7],
  guard: ['guard', 'Himoya', '60% kam zarar', 4], rage: ['rage', 'G‘azab', 'Tez uradi va zarbasidan jon oladi', 6], rally: ['rally', 'Jangovar ruh', 'Tezroq yuradi va kuchliroq uradi', 6], cloak: ['resist', 'Sehr pardasi', 'Mahorat zarari ikki barobar kam', 8], mirror: ['thorns', 'Qasos', 'Zarar urganning o‘ziga ham tegadi', 4.5], lust: ['steal', 'Qon chanqog‘i', 'Zararning 60% i jon bo‘lib qaytadi', 5], shock: ['bolt', 'Yashin qalqoni', 'Urganlarga chaqmoq qaytadi', 8],
}
/** Jonzotda hozir nima ishlab turibdi: avval vaqtinchalik ta’sirlar, keyin doim ishlaydigan mahorat va buyum xususiyatlari. */
export function statusOf(s: Sim, u: Unit, always = true): Status[] {
  const o: Status[] = [], add = (id: string, icon: string, name: string, text: string, t: number, all: number, bad = false) => o.push({ id, icon, name, text, t, all, cd: 0, bad }), p = s.players[u.player]
  if (u.stun > 0) add('stun', 'stun', 'Qotirilgan', 'Yura va ura olmaydi', u.stun, 1.5, true); if (u.mute > 0) add('mute', 'mute', 'Sukut', 'Mahorat ishlata olmaydi', u.mute, 3, true); if (u.slow > 0) add('slow', 'frost', 'Sekinlashgan', 'Yurishi sekin', u.slow, 2, true); if (u.burnT > 0) add('burn', 'burn', 'Yonyapti', 'Har lahza jon yo‘qotadi', u.burnT, 3, true); if (u.thin > 0) add('thin', 'armor', 'Eritma', 'Zirhi 14% kam', u.thin, 4, true)
  for (const [k, v] of Object.entries(u.buff)) if (v > 0 && BUFF[k]) add(k, BUFF[k][0], BUFF[k][1], BUFF[k][2], v, BUFF[k][3])
  if (u.kit && u.kit.soul > 0) add('soul', 'up', 'Qayta tirilish', 'Yiqilsa bir marta shu joyda tiriladi', u.kit.soul, 300); if (p?.rushT > 0 && p.rush) add('rush', 'haste', 'Shiddat', 'Urish tezligi oshgan', p.rushT, 3)
  if (!always) return o
  if (u.kit) kitOf(u.def).skills.forEach((k, i) => { if (k.st && u.kit!.lv[i]) add('k' + i, Object.keys(k.st)[0], k.name, Object.entries(k.st).map(([q, v]) => `${ISTATS[q as IStat].name} +${Math.round(v * u.kit!.lv[i] * 10) / 10}${ISTATS[q as IStat].unit}`).join(', '), 0, 0) })
  for (const id of new Set(p?.items ?? [])) { const d = s.lib.get(id); if (d?.prop) o.push({ id, icon: '', pic: d.icon, name: PROPS[d.prop].name, text: PROPS[d.prop].text, t: 0, all: PROPS[d.prop].cd, cd: Math.max(0, p.useCd[d.prop] ?? 0) }) }
  return o
}
/** Ekranda ko‘rinadigan sonlar: sekundiga zarbalar va yurish tezligi (100 – sekundiga bir katak). */
export const hitRate = (s: Sim, u: Unit) => (1 / (u.fort ? 1.1 : u.kit ? s.beat(u) : 1.25)).toFixed(2)
export const moveRate = (s: Sim, u: Unit) => Math.round(s.pace(u) * 100)
