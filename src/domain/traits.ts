import type { CharacterDef, Race } from './types'
import type { SkillId } from './items'

/** Personajning tug‘ma hususiyati: doim ishlaydi, tugmasi yo‘q. Ta’siri sim.ts da (hurt, fall, move). */
export const TRAITS = {
  none: { name: 'Hususiyatsiz', text: 'Oddiy jangchi' },
  block: { name: 'Qalqonboz', text: 'Har to‘rtinchi zarbani butunlay qaytaradi' }, eagle: { name: 'Burgut ko‘z', text: 'Uzoqdagi nishonga 40% kuchliroq uradi' }, ember: { name: 'Olovli zarba', text: 'Zarbasi 3 soniya kuydiradi' },
  ambush: { name: 'Pistirma', text: '3 soniya urmay turgandan keyingi birinchi zarbasi ikki karra' }, toil: { name: 'Mehnatkash', text: 'Joni doim sekin tiklanib turadi' }, luck: { name: 'Omon qolish', text: 'Joni kamayganda zarbalarning yarmidan qochadi' },
  loot: { name: 'O‘ljachi', text: 'Yenggan dushmanidan 50% ko‘p oltin oladi' }, lead: { name: 'Sardor', text: 'Yonidagi sheriklari 20% kuchliroq uradi' }, line: { name: 'Safda turish', text: 'Yonida sherigi bo‘lsa 25% kam zarar oladi' },
  duel: { name: 'Duelchi', text: 'Bitta nishonga ketma-ket urgan sari kuchayadi' }, blood: { name: 'Qon hidi', text: 'Zarbasidan jon oladi' }, thorn: { name: 'Qalin teri', text: 'Olgan zararining chorak qismini qaytaradi' },
  dodge: { name: 'Chaqqon', text: 'Har beshinchi zarbadan qochib qoladi' }, rage: { name: 'Quturish', text: 'Joni kamaygan sari kuchliroq uradi' }, rise: { name: 'Qayta turish', text: 'Bir marta yiqilgach yana turadi' },
  plate: { name: 'Po‘lat tana', text: 'Bitta zarba jonining 12 foizidan ko‘pini ololmaydi' }, infect: { name: 'Zaharli tish', text: 'Zarbasi zaharlaydi va sekinlatadi' }, offer: { name: 'Qurbonlik', text: 'Yiqilsa yaqin sheriklarini davolaydi' },
  siphon: { name: 'Jonxo‘r', text: 'Yaqinidagilardan to‘xtovsiz jon so‘raydi' }, frost: { name: 'Sovuq zarba', text: 'Zarbasi sekinlatadi' }, burst: { name: 'Portlovchi', text: 'Yiqilgach portlaydi, yaqin turmang' }, heavy: { name: 'Og‘ir qo‘l', text: 'Zarbasi nishon yonidagilarga ham tegadi' },
  // Yangi qahramonlar
  stone: { name: 'Tog‘ yuragi', text: 'Yurmay turganda 35% kam zarar oladi' }, feast: { name: 'Qon bayrami', text: 'Kimnidir yiqitsa, jonining 20% i qaytadi' }, mend: { name: 'Tez bitish', text: '4 soniya zarba yemasa, joni tez to‘ladi' }, ram: { name: 'Suzish', text: 'Har to‘rtinchi zarbasi gangitib, uloqtiradi' }, rime: { name: 'Ayoz parda', text: 'Yaqindan urgan dushman sekinlashadi' }, twin: { name: 'Qo‘sh musht', text: 'Har uchinchi zarbasi ikki marta tegadi' }, brawl: { name: 'Jang zavqi', text: 'Atrofida har bir dushman uchun 8% kuchliroq uradi' }, champ: { name: 'Yakkama-yakka', text: 'Yonida bitta dushman bo‘lsa 30% kuchliroq uradi' }, hunter: { name: 'Yirik ov', text: 'Boshliq va sara dushmanga 40% kuchliroq uradi' }, sunder: { name: 'Zirh yemirish', text: 'Zarbasi dushman zirhini 4 soniya zaiflashtiradi' }, jinx: { name: 'Afsun', text: 'Zarbasi 15% ehtimol bilan dushmanni 1 soniya qotiradi' }, reap: { name: 'Yakun', text: 'Joni 30% dan kam dushmanga 60% kuchliroq uradi' }, grit: { name: 'Polvon irodasi', text: 'Joni 40% dan kamayganda zararning yarmini yengadi' }, venom: { name: 'Zaharli qon', text: 'Kim ursa, o‘sha zaharlanadi' }, stab: { name: 'Orqadan zarba', text: 'Orqadan ursa 60% kuchliroq' }, grow: { name: 'O‘sish', text: 'Har yiqitgan dushmani umumiy jonini 4% oshiradi, 10 martagacha' }, ward: { name: 'Nur qalqoni', text: 'Sehr va portlashdan 45% kam zarar oladi' },
} as const
export type TraitId = keyof typeof TRAITS
/** Har tayyor personajning o‘z hususiyati va mahorati: ikkitasi bir xil emas. */
const KIN: Record<string, [TraitId, SkillId]> = {
  knight: ['block', 'guard'], archer: ['eagle', 'volley'], mage: ['ember', 'meteor'], cat: ['ambush', 'shade'], dehqon: ['toil', 'heal'], rabbit: ['luck', 'bomb'], pirate: ['loot', 'fan'], malika: ['lead', 'rally'], askar: ['line', 'spin'], ronin: ['duel', 'slash'],
  bori: ['blood', 'rage'], bear: ['thorn', 'quake'], goblin: ['dodge', 'fan'], orc: ['rage', 'quake'], skeleton: ['rise', 'spin'], robot: ['plate', 'storm'], zombie: ['infect', 'drain'], 'zombi-ayol': ['offer', 'nova'], alvasti: ['siphon', 'drain'], skelbow: ['frost', 'volley'], maxluq: ['burst', 'bomb'], dev: ['heavy', 'quake'],
  'mitti-shoh': ['stone', 'quake'], 'vampir': ['feast', 'drain'], 'trol': ['mend', 'bomb'], 'buqa': ['ram', 'quake'], 'lich': ['rime', 'nova'], 'rohib': ['twin', 'blink'], 'viking': ['brawl', 'rage'], 'gladiator': ['champ', 'slash'], 'jin-ovchi': ['hunter', 'fan'], 'olim-ritsar': ['sunder', 'drain'], 'jodugar': ['jinx', 'mute'], 'tun-elfi': ['reap', 'hide'], 'doppili': ['grit', 'guard'], 'gaznoqob': ['venom', 'bomb'], 'ninja-qiz': ['stab', 'shade'], 'yamalgan': ['grow', 'storm'], 'zirhli-ayol': ['ward', 'heal'],
}
const RACE: Partial<Record<Race, TraitId>> = { orc: 'rage', robot: 'plate', skeleton: 'rise', cat: 'ambush', zombie: 'infect', rabbit: 'luck', bear: 'thorn', elf: 'eagle' }
export const traitOf = (d: CharacterDef): TraitId => d.trait && d.trait in TRAITS ? d.trait : KIN[d.id]?.[0] ?? RACE[d.race] ?? (d.offhand === 'shield' ? 'block' : 'none')
export const ownSkill = (d: CharacterDef): SkillId | undefined => d.skill ?? KIN[d.id]?.[1]

/** Shu kartadagi o‘zgarish: hp, speed, damage – karra; armor, resist – foiz. */
export interface Tune { name?: string; trait?: TraitId; skill?: SkillId; hp?: number; speed?: number; damage?: number; armor?: number; resist?: number }
export function tuneChar(c: CharacterDef, t?: Tune): CharacterDef {
  if (!t) return c; const s = c.stats; if (t.name) c.name = t.name; if (t.trait) c.trait = t.trait; if (t.skill) c.skill = t.skill
  s.hp = Math.round(s.hp * (t.hp ?? 1)); s.speed = Math.round(s.speed * (t.speed ?? 1) * 100) / 100; s.damage = Math.round(s.damage * (t.damage ?? 1)); s.armor = t.armor ?? s.armor; s.resist = t.resist ?? s.resist; return c
}
/** Har tayyor kartada jonzotlar o‘sha joyga mos: nomi, kuchi va hususiyati boshqa. */
export const TUNES: Record<string, Record<string, Tune>> = {
  td: { goblin: { name: 'O‘rmon goblini', hp: .67, speed: 1.2 }, zombie: { name: 'Mox bosgan zombi', trait: 'toil', hp: .85 }, skeleton: { hp: .74 }, orc: { trait: 'block', hp: .8 }, alvasti: { name: 'O‘rmon alvastisi', trait: 'offer' }, dev: { trait: 'block', hp: .8 } },
  gates: { goblin: { name: 'Kon goblini', trait: 'line', hp: .68 }, skeleton: { name: 'Tosh skelet', armor: 20, hp: .62 }, maxluq: { name: 'G‘or maxluqi', trait: 'offer', hp: .9 }, orc: { name: 'Tog‘ orki', trait: 'block', hp: .72 }, dev: { name: 'Tog‘ devi', trait: 'block', hp: .8 } },
  siege: { goblin: { name: 'Cho‘l goblini', speed: 1.12, hp: .8 }, skeleton: { name: 'Qum skeleti', hp: .75 }, bori: { name: 'Cho‘l bo‘risi', speed: 1.12, trait: 'dodge', hp: .72 }, alvasti: { name: 'Qum alvastisi', trait: 'offer' }, orc: { name: 'Qamalchi ork', trait: 'block', speed: .92, hp: .9 }, dev: { name: 'Cho‘l devi', trait: 'block', hp: .8 } },
  arena: { goblin: { name: 'Gladiator goblin', trait: 'ambush' }, skeleton: { name: 'Gladiator skelet', trait: 'duel' }, skelbow: { name: 'Olov kamonchi', trait: 'ember' }, orc: { name: 'Maydon orki' } },
  crypt: { skeleton: { name: 'Qadimgi skelet' }, skelbow: { name: 'Zindon kamonchisi' }, zombie: { name: 'Chirigan zombi' }, dev: { name: 'Zindon devi', trait: 'siphon' } },
  lanes: { skeleton: { name: 'Suyak askar', trait: 'none' }, skelbow: { name: 'Suyak kamonchi', trait: 'none' }, maxluq: { name: 'O‘rmon maxluqi' }, dev: { name: 'Daryo devi' }, 'zombi-ayol': { hp: 2, speed: 1.25 }, zombie: { speed: 1.15 }, rabbit: { hp: 1.5 } },
  survival: { skeleton: { name: 'Tungi skelet', trait: 'ambush' }, zombie: { name: 'Och zombi' }, maxluq: { name: 'Zaharli maxluq' } },
  team: { skeleton: { name: 'Qizil soqchi', trait: 'line' }, orc: { name: 'Qizil sarkarda', trait: 'lead', skill: 'rally' } },
  treasure: { bori: { name: 'Qor bo‘risi', trait: 'frost', speed: 1.05 }, skelbow: { name: 'Muz kamonchi' }, maxluq: { name: 'Muz maxluqi', resist: 55 } },
}
