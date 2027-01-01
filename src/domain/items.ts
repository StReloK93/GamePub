import type { CharacterDef, Game } from './types'
import { isRanged } from './characters'
import { ownSkill } from './traits'

/** Buyum beradigan xususiyatlar. Yangisini qo‘shish: shu ro‘yxatga qator va sim.ts da ta’siri. */
export const ISTATS = {
  hp: { name: 'Jon', unit: '', max: 600, step: 10 }, regen: { name: 'Jon tiklanishi', unit: '/s', max: 30, step: .5 }, dmg: { name: 'Zarba', unit: '%', max: 200, step: 1 },
  haste: { name: 'Zarba tezligi', unit: '%', max: 150, step: 1 }, crit: { name: 'Krit ehtimoli', unit: '%', max: 80, step: 1 }, critx: { name: 'Krit kuchi', unit: '%', max: 300, step: 5 },
  bolt: { name: 'Chaqmoq ehtimoli', unit: '%', max: 100, step: 1 }, burn: { name: 'Kuydirish', unit: '%/s', max: 100, step: 1 }, aura: { name: 'Olov doirasi', unit: '%/s', max: 100, step: 1 }, frost: { name: 'Sekinlatish', unit: '%', max: 80, step: 1 },
  steal: { name: 'Jon so‘rish', unit: '%', max: 60, step: 1 }, armor: { name: 'Zirh', unit: '%', max: 60, step: 1 }, resist: { name: 'Sehrdan himoya', unit: '%', max: 60, step: 1 }, thorns: { name: 'Zarbani qaytarish', unit: '%', max: 200, step: 5 },
  dodge: { name: 'Chap berish', unit: '%', max: 60, step: 1 }, speed: { name: 'Yurish tezligi', unit: '%', max: 80, step: 1 }, gold: { name: 'Oltin', unit: '%', max: 200, step: 5 },
  // Faqat o‘ziga mos o‘yinlarda foyda beradiganlari
  mana: { name: 'Mana', unit: '', max: 400, step: 10 }, mreg: { name: 'Mana tiklanishi', unit: '/s', max: 20, step: .2 }, cdr: { name: 'Mahorat tezroq', unit: '%', max: 60, step: 1 }, siege: { name: 'Minoraga zarba', unit: '%', max: 200, step: 5 }, horde: { name: 'Qo‘shin va maxluqqa zarba', unit: '%', max: 150, step: 5 }, undead: { name: 'Skelet va zombiga zarba', unit: '%', max: 150, step: 5 }, light: { name: 'Ko‘rish', unit: ' katak', max: 6, step: 1 },
  yield: { name: 'Yig‘ish', unit: '%', max: 300, step: 10 }, fed: { name: 'Ochlikka chidam', unit: '%', max: 80, step: 5 }, night: { name: 'Tundagi zarba', unit: '%', max: 150, step: 5 }, tower: { name: 'Minoralar zarbasi', unit: '%', max: 100, step: 1 }, lead: { name: 'Sheriklar zarbasi', unit: '%', max: 60, step: 1 }, pull: { name: 'Tortib olish', unit: ' katak', max: 8, step: .5 },
} as const
export type IStat = keyof typeof ISTATS
export const STAT_IDS = Object.keys(ISTATS) as IStat[]
/** price: oddiy buyumning narxi yoki birlashtirish haqi. from: nimalardan yasaladi. */
export interface ItemDef { id: string; name: string; icon: string; price: number; from: string[]; stats: Partial<Record<IStat, number>>; /** Uch yo‘l do‘konidagi guruhi */ group?: GroupId; /** Tugma bilan ishlaydigan ta’siri */ act?: ActId; /** Sumkada tursa o‘zi ishlaydigan xususiyati */ prop?: PropId; /** Qahramonning o‘z buyumi: faqat unga sotiladi, i-mahoratini kuchaytiradi */ hero?: string; own?: { name: string; text: string }; /** Sarflanadigan: sumkada joy olmaydi, soni sanaladi */ use?: UseId }
/** Uch yo‘l do‘konining guruhlari. Hammasi uydagi do‘konda. */
export const GROUPS = { sarf: 'Sarflanadigan', asos: 'Kuch va mana', qurol: 'Qurol va zirh', sir: 'Noyob', arzon: 'Birinchi yig‘ma', himoya: 'Himoya, jamoa', sehr: 'Sehr', ogir: 'Og‘ir qurol', hiyla: 'Chaqqon, hiyla', oz: 'Qahramoniki' } as const
export type GroupId = keyof typeof GROUPS
export type ShopTab = GroupId | 'boshqa'
/** Uydagi do‘konlar: pastdagi ikonkalar ham, to‘liq ekranli do‘kon ham shu ro‘yxatdan. */
const FACE: Record<GroupId, string> = { sarf: 'shisha', asos: 'yoqut', qurol: 'y-tigh', sir: 'y-bolid', arzon: 'uchqur', himoya: 'qalqon', sehr: 'ayoz', ogir: 'y-krit', hiyla: 'soya', oz: 'j-qahr' }
/** Shu qahramonga ko‘rinadigan buyumlar. */
export const shelf = (lib: Map<string, ItemDef>, hero = '') => [...lib.values()].filter(i => !i.hero || i.hero === hero)
export const shopTabs = (lib: Map<string, ItemDef>, hero = '') => { const L = shelf(lib, hero), o: { id: ShopTab; name: string; icon: string }[] = []; for (const g of Object.keys(GROUPS) as GroupId[]) if (L.some(i => i.group === g)) o.push({ id: g, name: GROUPS[g], icon: FACE[g] }); const x = L.find(i => !i.group); if (x) o.push({ id: 'boshqa', name: 'Boshqa', icon: x.icon }); return o }
/** Bosiladigan buyumlar. skill – mavjud mahorat ta’siri, pow – kuchi; qolganlari sim.ts dagi useItem da. */
export const ACTS = {
  tez: { name: 'Yugurish', text: '4 soniya juda tez yurasiz', cd: 35 }, oltin: { name: 'Oltinga aylantirish', text: 'Yaqindagi bitta raqib askarini oltinga aylantiradi: +190 oltin va ikki karra tajriba', cd: 100 }, kochish: { name: 'Ko‘chish', text: 'O‘ramsiz istalgan binoga ko‘chasiz, tugmasi T', cd: 0 },
  nara: { name: 'Jang nog‘orasi', text: 'Yaqin sheriklar 6 soniya tezroq yuradi va kuchliroq uradi', cd: 45, skill: 'rally', pow: 1 }, shifo: { name: 'Jamoa shifosi', text: 'O‘zingiz va yaqin sheriklarga jon beradi', cd: 45, skill: 'heal', pow: 150 }, toliq: { name: 'To‘liq himoya', text: 'Sehr zarari, gangitish va sukut o‘tmaydi. 8 soniya, har ishlatganda bittaga qisqaradi, 4 gacha', cd: 65 },
  sakrash: { name: 'Sakrash', text: 'Bir zumda ko‘rsatilgan joyga o‘tasiz', cd: 13, skill: 'blink', pow: 1 }, yondir: { name: 'Otash', text: 'Bitta dushmanga kuchli sehr zarbasi', cd: 30, skill: 'storm', pow: 130 }, afsun: { name: 'Afsun', text: 'Bitta dushmanni 2,5 soniya butunlay to‘xtatadi', cd: 28, skill: 'stun', pow: 40 }, ayoz: { name: 'Ayoz doirasi', text: 'Atrofdagilarga sehr zarari beradi va sekinlatadi', cd: 28, skill: 'nova', pow: 130 }, tun: { name: 'Ko‘rinmaslik', text: '7 soniya raqib ko‘rmaydi, zarba bersangiz ochiladi', cd: 30, skill: 'hide', pow: 1 }, sukut: { name: 'Sukut', text: 'Atrofdagi raqiblar 3 soniya mahorat ishlata olmaydi', cd: 30, skill: 'mute', pow: 1.3 },
  manalar: { name: 'Mana ulashish', text: 'O‘zingiz va yaqin sheriklarga 120 mana beradi', cd: 45 }, saf: { name: 'Saf himoyasi', text: 'Siz va yaqin sheriklar 3 soniya 60% kam zarar olasiz', cd: 55 }, parda: { name: 'Sehr pardasi', text: 'Siz va yaqin sheriklar 8 soniya mahoratlardan ikki barobar kam zarar olasiz', cd: 50 },
  itar: { name: 'Turtki', text: 'Qaragan tomoningizga 4 katak otilasiz, zanjirdan ham chiqaradi', cd: 20 }, girdob: { name: 'Bo‘ron ko‘zi', text: '2 soniya hech kim sizga tegolmaydi, siz ham harakat qilolmaysiz', cd: 28 }, chaqir: { name: 'Qabila chaqirig‘i', text: 'Yoningizda 2 ta jangchi paydo bo‘ladi', cd: 50, skill: 'summon', pow: 110 }, ilgak: { name: 'Ilgak', text: 'Uzoqdagi bitta dushmanni o‘zingizga tortadi', cd: 24, skill: 'hook', pow: 80 }, yomgir: { name: 'Do‘l', text: 'Ko‘rsatilgan joyga 2 soniya muz yog‘adi', cd: 35, skill: 'rain', pow: 110 },
  qasos: { name: 'Qasos', text: '4,5 soniya sizga berilgan zarar raqibning o‘ziga ham tegadi', cd: 28 }, kishan: { name: 'Muz kishani', text: 'Bitta dushman joyidan qimirlay olmaydi', cd: 24, skill: 'root', pow: 70 }, yangila: { name: 'Yangilash', text: 'Hamma mahoratingiz darrov qayta tayyor bo‘ladi', cd: 150 },
  chanqoq: { name: 'Qon chanqog‘i', text: '5 soniya bergan zararingizning yana 60% i jon bo‘lib qaytadi', cd: 35 }, qalqon: { name: 'Yashin qalqoni', text: '8 soniya sizni urganlarga chaqmoq qaytadi', cd: 32 },
} as const satisfies Record<string, { name: string; text: string; cd: number; skill?: string; pow?: number }>
export type ActId = keyof typeof ACTS
/** O‘zi ishlaydigan xususiyatlar. cd – qayta tayyor bo‘lishi, 0 – doim ishlaydi. Ta’siri sim.ts dagi blow, hurt va spoils da. */
export const PROPS = {
  yorma: { name: 'Yorma zarba', text: 'Zarbangiz nishon yonidagilarga ham 40% tegadi', cd: 0 }, ijro: { name: 'Hukm', text: 'Joni 30% dan kam dushmanga yarim barobar ko‘p zarar berasiz', cd: 0 }, nishon: { name: 'Aniq nishon', text: 'Raqib qahramonga har 7 soniyada bir zarbangiz albatta krit bo‘ladi', cd: 7 }, buzgin: { name: 'Buzg‘in', text: 'Binoga har uchinchi zarbangiz ikki barobar', cd: 0 },
  gangit: { name: 'Gangitish', text: 'Zarbangiz 18% ehtimol bilan dushmanni 0,8 soniya qotiradi', cd: 0 }, eritma: { name: 'Eritma', text: 'Siz urgan dushmanning zirhi 4 soniya 14% ga kamayadi', cd: 0 }, muzlat: { name: 'Muzlatish', text: 'Har beshinchi zarbangiz dushmanni 0,7 soniya muzlatadi', cd: 0 }, zanjir: { name: 'Zanjirli chaqmoq', text: 'Har to‘rtinchi zarbangizdan chaqmoq to‘rt dushmanga sakraydi', cd: 0 },
  shiddat: { name: 'Shiddat', text: 'Har zarba urish tezligini 7% oshiradi, 6 martagacha. Urmasangiz so‘nadi', cd: 0 }, ovchi: { name: 'Ovchi haqi', text: 'Har askar va o‘rmon maxluqi uchun +7 oltin', cd: 0 }, oxirgi: { name: 'So‘nggi nafas', text: 'O‘limdan qutqarib, jonning 35% ini qaytaradi', cd: 120 }, qaytar: { name: 'Sehrqaytar', text: 'Raqib qahramonning bitta mahoratini to‘liq qaytaradi', cd: 15 },
  teri: { name: 'Sehr so‘ndirgich', text: 'Har 8 soniyada bitta mahorat zarari ikki barobar kamayadi', cd: 8 }, bardosh: { name: 'Bardosh', text: 'Joningiz 35% dan kamaysa, 30% kam zarar olasiz', cd: 0 }, tiklan: { name: 'Tiklanish', text: '5 soniya raqib qahramon tegmasa, jon tez to‘ladi', cd: 0 }, galaba: { name: 'G‘alaba nashidasi', text: 'Qahramon yiqitsangiz yoki yordam bersangiz, joningizning chorak qismi qaytadi', cd: 0 },
  manakush: { name: 'Mana kushandasi', text: 'Har zarbangiz raqib qahramonning 12 manasini yoqadi va shuncha qo‘shimcha zarar beradi', cd: 0 }, tigsehr: { name: 'Sehrli tig‘', text: 'Mahorat ishlatganingizdan keyingi birinchi zarba 70% kuchliroq', cd: 0 }, qaytim: { name: 'Chayon zahri', text: 'Har krit zarbangiz mahoratlaringizni 0,7 soniya tezroq tayyorlaydi', cd: 0 }, yalov: { name: 'Yalov', text: 'Mahoratingiz tekkan dushman yana 3 soniya kuyadi', cd: 0 },
  toliqkuch: { name: 'Sarkarda g‘ururi', text: 'Joningiz 75% dan ko‘p bo‘lsa, zarbangiz 20% kuchliroq', cd: 0 }, chopqir: { name: 'Chopqir', text: '4 soniya raqib qahramon tegmasa, yurishingiz 18% tezlashadi', cd: 0 }, tosiq: { name: 'Tun pardasi', text: 'Har 18 soniyada zararni yutadigan qalqon beradi, kuchi darajangiz bilan o‘sadi', cd: 18 },
  ruh: { name: 'Ruh idishi', text: 'Yaqinda qahramon yiqilsa, 150 jon va 80 mana olasiz', cd: 0 }, donolik: { name: 'Donolik', text: 'Mahoratingiz bergan zararning 15% i jon bo‘lib qaytadi', cd: 0 }, nur: { name: 'Ko‘zni oluvchi nur', text: 'Yaqiningizdagi dushmanlar sizga 15% kam zarar beradi', cd: 0 },
} as const satisfies Record<string, { name: string; text: string; cd: number }>
export type PropId = keyof typeof PROPS
/** Sarflanadiganlar: max – bir vaqtda nechta ko‘tarish mumkin. */
export const USES = { heal: { text: '8 soniya davomida jon to‘ladi. Raqib qahramon ursa to‘xtaydi', max: 5, key: 'H' }, mana: { text: '12 soniya davomida mana to‘ladi. Raqib qahramon ursa to‘xtaydi', max: 5, key: 'M' }, tp: { text: 'Jamoangizning istalgan binosi yoniga ko‘chiradi', max: 3, key: 'T' }, ward: { text: 'Turgan joyga qo‘yiladi va atrofini jamoangizga ko‘rsatib turadi', max: 4, key: 'V' }, bird: { text: 'Do‘kon uyda. Kuryer qushingiz bo‘lsa, jang maydonidan ham olasiz: qush qo‘lingizga yetkazib beradi', max: 1, key: '' } } as const
export type UseId = keyof typeof USES
export const BAG = 6, POTIONS = 5, POTION = { price: 35, heal: .4 }
const I = (id: string, name: string, price: number, stats: ItemDef['stats'], from: string[] = []): ItemDef => ({ id, name, icon: id, price, from, stats })
export const ITEMS: ItemDef[] = [
  I('tigh', 'Po‘lat tig‘', 90, { dmg: 14 }), I('yoqut', 'Qizil yoqut', 90, { hp: 45 }), I('qolqop', 'Chaqqon qo‘lqop', 90, { haste: 14 }), I('etik', 'Charm etik', 70, { speed: 9 }),
  I('sovut', 'Temir sovut', 80, { armor: 8 }), I('plash', 'Sehrli plash', 70, { resist: 12 }), I('pat', 'Burgut pati', 100, { crit: 8 }), I('tosh', 'Momaqaldiroq toshi', 110, { bolt: 10 }),
  I('muz', 'Muz bo‘lagi', 80, { frost: 15 }), I('qadah', 'Qon qadahi', 110, { steal: 3 }), I('choq', 'So‘nmas cho‘g‘', 100, { burn: 8 }), I('malham', 'Shifo malhami', 70, { regen: 1.5 }),
  I('keskir', 'Keskir', 90, { dmg: 22, crit: 15, critx: 30 }, ['tigh', 'pat']), I('qonxor', 'Qonxo‘r bolta', 80, { dmg: 24, steal: 6 }, ['tigh', 'qadah']), I('bolga', 'Bo‘ron bolg‘asi', 90, { bolt: 24, haste: 20 }, ['tosh', 'qolqop']),
  I('olov', 'Olovli mash’al', 80, { dmg: 20, burn: 18 }, ['tigh', 'choq']), I('ayoz', 'Ayoz tayog‘i', 70, { hp: 80, frost: 35 }, ['muz', 'yoqut']), I('uchqur', 'Uchqur etik', 60, { speed: 20, haste: 20 }, ['etik', 'qolqop']),
  I('tikan', 'Tikanli zirh', 80, { armor: 14, thorns: 35 }, ['sovut', 'tigh']), I('titan', 'Titan yuragi', 80, { hp: 110, regen: 3 }, ['yoqut', 'malham']), I('qalqon', 'Sehr qalqoni', 70, { hp: 70, resist: 30 }, ['plash', 'yoqut']), I('soya', 'Soya ridosi', 80, { dodge: 14, speed: 12, resist: 12 }, ['plash', 'etik']),
  I('yashin', 'Yashin bolg‘asi', 180, { dmg: 35, haste: 45, bolt: 45 }, ['bolga', 'olov']), I('ajal', 'Ajal qilichi', 180, { dmg: 60, crit: 30, critx: 80, steal: 8 }, ['keskir', 'qonxor']), I('ajdar', 'Ajdar boshi', 180, { hp: 230, regen: 6, armor: 18, thorns: 60 }, ['titan', 'tikan']),
  I('toj', 'Qish toji', 160, { hp: 200, frost: 60, resist: 40, regen: 3 }, ['ayoz', 'qalqon']), I('semurg', 'Semurg‘', 180, { dmg: 40, aura: 45, burn: 25, dodge: 16, speed: 15 }, ['olov', 'soya']), I('shamol', 'Shamol dubulg‘asi', 160, { speed: 30, haste: 45, crit: 20, dodge: 14 }, ['uchqur', 'keskir']),
]
export const starterItems = (): ItemDef[] => structuredClone(ITEMS)
export const itemMap = (g: Game) => new Map(g.items.map(i => [i.id, i]))
type Lib = Map<string, ItemDef>
/** Qaysi bosqich: 0 oddiy, 1 birlashgan, 2 eng kuchli. O‘ziga qaytib keladigan retseptda to‘xtaydi. */
/** Sumkaga tushadigan buyumlar: sarflanadigani hisobga kirmaydi. */
export const worn = (d?: ItemDef) => !!d && !d.use
export function tier(l: Lib, id: string, deep = 0): number { const d = l.get(id); return !d || deep > 4 ? 0 : d.from.length ? 1 + Math.max(...d.from.map(f => tier(l, f, deep + 1))) : 0 }
/** Hamma qismlari bilan to‘liq narxi. */
export function fullPrice(l: Lib, id: string, deep = 0): number { const d = l.get(id); return !d ? 0 : d.price + (deep > 4 ? 0 : d.from.reduce((a, f) => a + fullPrice(l, f, deep + 1), 0)) }
/** Sumkadagi qismlar hisobga olinganda qancha to‘lash kerak va qaysi qismlar ishlatiladi. */
export function quote(l: Lib, bag: string[], id: string): { pay: number; use: number[] } {
  const left = bag.map((b, i) => ({ b, i })), use: number[] = []
  const go = (x: string, top: boolean, deep: number): number => { if (!top) { const k = left.findIndex(q => q.b === x); if (k >= 0) { use.push(left.splice(k, 1)[0].i); return 0 } } const d = l.get(x); return !d ? 0 : d.price + (deep > 4 ? 0 : d.from.reduce((a, f) => a + go(f, false, deep + 1), 0)) }
  return { pay: go(id, true, 0), use }
}
export type Refuse = '' | 'gold' | 'full' | 'none'
export function canBuy(l: Lib, bag: string[], id: string, gold: number): Refuse { if (!l.has(id)) return 'none'; const q = quote(l, bag, id); if (l.get(id)!.use) return gold < q.pay ? 'gold' : ''; return bag.length - q.use.length >= BAG ? 'full' : gold < q.pay ? 'gold' : '' }
export const sellPrice = (l: Lib, id: string) => Math.floor(fullPrice(l, id) * .6)
/** Ikkita bir xil buyum ham qo‘shiladi; ehtimollar chegaradan oshmaydi. */
export function total(l: Lib, bag: string[]): Partial<Record<IStat, number>> { const o: Partial<Record<IStat, number>> = {}; for (const b of bag) for (const [k, v] of Object.entries(l.get(b)?.stats ?? {}) as [IStat, number][]) o[k] = Math.min(ISTATS[k].max * (k === 'hp' || k === 'dmg' ? 3 : 1), (o[k] ?? 0) + v); return o }
/** Qahramonga yarashadigan buyumlar tartibi: yaqin jangchiga chidam ham kerak, otuvchiga tezlik va krit. */
const PLAN = { near: ['qonxor', 'titan', 'uchqur', 'ajal', 'ajdar', 'yashin', 'toj'], far: ['uchqur', 'keskir', 'shamol', 'bolga', 'yashin', 'titan', 'ajal'] }
/** Uch yo‘l do‘konida kimga nima yarashadi: yaqin jangchi, kamonchi, sehrgar. */
export const LANE_PLAN = { near: ['y-uchar', 'y-sipar', 'y-kamar', 'y-tosiq', 'y-fil', 'y-ajal', 'y-yashin', 'y-arslon'], far: ['y-uchar', 'y-krit', 'y-nayza', 'y-ajal', 'y-qush', 'y-arslon', 'y-yashin'], wise: ['y-setik', 'y-gavhari', 'y-kitob', 'y-bitik', 'y-toj', 'y-niqob', 'y-ayoz', 'y-fil'] }
export const lanePlan = (d: CharacterDef) => LANE_PLAN[d.weapon === 'staff' ? 'wise' : isRanged(d) ? 'far' : 'near']
/** O‘z do‘koni bor kartalarda: buyum shu qahramonga qanchalik yarashadi. */
const WORTH: Partial<Record<IStat, [near: number, far: number]>> = { mana: [.05, .12], mreg: [3, 8], hp: [.3, .2], dmg: [1, 1], haste: [.7, 1.1], crit: [1, 1.4], critx: [.2, .25], steal: [4, 1.5], armor: [2, .8], regen: [6, 4], frost: [.4, .5], burn: [.9, 1], aura: [1, .2], bolt: [.9, .9], dodge: [1.5, 1.5], speed: [.8, .8], siege: [.35, .35], horde: [.35, .35], undead: [.7, .7], night: [.7, .7], cdr: [1, 1.2], tower: [.9, 1.2], lead: [1, 1], thorns: [.3, .05], light: [8, 8], yield: [.12, .12], fed: [.4, .4], pull: [5, 5] }
const worth = (d: ItemDef | undefined, far: boolean) => Object.entries(d?.stats ?? {}).reduce((a, [k, v]) => a + (WORTH[k as IStat]?.[+far] ?? .5) * v!, 0)
const covers = (l: Lib, have: string, want: string, deep = 0): boolean => have === want || deep < 5 && !!l.get(have)?.from.some(f => covers(l, f, want, deep + 1))
/** Keyingi olinadigan buyum: maqsad qo‘yilgan bo‘lsa o‘sha, bo‘lmasa tavsiya. Puli yetmasa uning olsa bo‘ladigan qismi. */
export const plan = (l: Lib, far: boolean) => { const by = (t: number) => [...l.keys()].filter(i => worn(l.get(i)) && (t < 2 ? tier(l, i) === t : tier(l, i) > 1)).sort((a, b) => worth(l.get(b), far) - worth(l.get(a), far)), mid = by(1); return [...mid.slice(0, 1), ...by(2), ...mid.slice(1)] }
export function advise(l: Lib, bag: string[], gold: number, hero: CharacterDef, goal = ''): { goal: string; buy: string } {
  const own = [...l.values()].filter(i => i.hero === hero.id).map(i => i.id), base = lanePlan(hero), list = [...(goal && !bag.includes(goal) ? [goal] : []), ...(own.length ? [base[0], own[0], base[1], own[1], ...base.slice(2)] : base), ...PLAN[isRanged(hero) ? 'far' : 'near'], ...plan(l, isRanged(hero))], want = list.find(i => l.has(i) && (!l.get(i)!.hero || l.get(i)!.hero === hero.id) && !bag.some(b => covers(l, b, i))) ?? ''
  if (!want) return { goal: '', buy: '' }
  const down = (id: string, deep: number): string => { if (!canBuy(l, bag, id, gold)) return id; const rest = [...bag]; for (const f of deep > 4 ? [] : l.get(id)?.from ?? []) { const k = rest.indexOf(f); if (k >= 0) { rest.splice(k, 1); continue } const r = down(f, deep + 1); if (r) return r } return '' }
  return { goal: want, buy: down(want, 0) }
}
export const statText = (k: IStat, v: number) => `${ISTATS[k].name} +${v}${ISTATS[k].unit}`

/** Qahramonning tugma bilan ishlaydigan mahorati. */
export const SKILLS = {
  spin: { name: 'Charx zarba', text: 'Atrofdagi hammani uradi', cd: 7 }, volley: { name: 'O‘q yomg‘iri', text: 'Eng yaqin guruh ustiga o‘q yog‘diradi', cd: 8 }, storm: { name: 'Chaqmoq bo‘roni', text: 'Chaqmoq yettita dushmanga sakraydi', cd: 9 },
  nova: { name: 'Ayoz to‘lqini', text: 'Atrofdagilarni uradi va muzlatib sekinlatadi', cd: 10 }, quake: { name: 'Zilzila', text: 'Yerni urib, dushmanni uloqtiradi va gangitadi', cd: 10 }, heal: { name: 'Shifo', text: 'O‘zini va yaqin sheriklarni davolaydi', cd: 14 },
  guard: { name: 'Qalqon devori', text: '4 soniya zarbaning 60 foizini to‘sadi, yonidagilarni gangitadi', cd: 11 }, meteor: { name: 'Olov toshi', text: 'Dushman ustiga olovli tosh tushadi va yondiradi', cd: 9 }, shade: { name: 'Soya sakrashi', text: 'Dushman orqasiga sakrab, juda kuchli zarba beradi', cd: 7 },
  bomb: { name: 'Portlovchi', text: 'Guruh o‘rtasiga portlovchi tashlaydi', cd: 8 }, fan: { name: 'Xanjar yelpig‘ichi', text: 'Oldidagilarga birdan yettita xanjar otadi', cd: 6 }, rally: { name: 'Jangovar na’ra', text: '6 soniya o‘zi va sheriklari tezroq yuradi, 30% kuchliroq uradi', cd: 14 },
  slash: { name: 'Shamol kesishi', text: 'Oldinga sapchib, yo‘lidagi hammani kesadi', cd: 6 }, rage: { name: 'G‘azab', text: '6 soniya tezroq uradi va zarbasidan jon oladi', cd: 14 }, drain: { name: 'Jon tortish', text: 'Atrofdagilarning jonini o‘ziga oladi', cd: 10 },
  hook: { name: 'Langar', text: 'Dushmanni ilib, o‘ziga tortib keladi', cd: 13 }, stun: { name: 'Gangitish', text: 'Bitta dushmanni 1,5 soniya qotirib qo‘yadi', cd: 11 }, blink: { name: 'Ko‘chish', text: 'Bir zumda oldinga yoki ko‘rsatilgan joyga o‘tadi', cd: 12 }, root: { name: 'Tuzoq', text: 'Joydagilarni 2 soniya yerga bog‘lab, kuydiradi', cd: 12 },
  sun: { name: 'Osmon g‘azabi', text: 'Xaritadagi hamma raqib qahramonga chaqmoq tushadi', cd: 60 }, summon: { name: 'Chaqiruv', text: '25 soniyaga yordamchi jangchilar chaqiradi', cd: 24 }, wave: { name: 'To‘lqin', text: 'Oldinga olov to‘lqini ketadi, yo‘lidagini kuydiradi', cd: 9 },
  mute: { name: 'Sukut', text: 'Atrofdagi raqiblar 3 soniya mahorat ishlata olmaydi', cd: 14 }, hide: { name: 'Ko‘rinmaslik', text: '7 soniya raqib ko‘rmaydi, zarba bersa ochiladi', cd: 20 }, rain: { name: 'Bo‘ron', text: 'Joy ustiga 2 soniya to‘xtovsiz zarba yog‘adi', cd: 15 },
} as const
export type SkillId = keyof typeof SKILLS
/** Yashirinish va quvishda jang yo‘q: har personajning mahorati o‘rniga mos hiylasi ishlaydi. */
export const TRICKS = {
  sprint: { name: 'Chopish', text: '3 soniya ancha tez yuguradi', cd: 18, len: 3 }, vanish: { name: 'Ko‘rinmaslik', text: '4 soniya hech kim ko‘rmaydi va tuta olmaydi', cd: 26, len: 4 }, shield: { name: 'Qalqon', text: '3 soniya uni tutib bo‘lmaydi', cd: 32, len: 3 },
  watch: { name: 'Sezish', text: '4 soniya hamma raqib devor ortidan ham ko‘rinadi', cd: 26, len: 4 }, roar: { name: 'Na’ra', text: 'Yaqindagi raqiblar 3 soniya sekinlashadi', cd: 26, len: 0 }, blink: { name: 'Sakrash', text: 'Devor ortiga sakrab o‘tadi', cd: 20, len: 0 },
} as const
export type TrickId = keyof typeof TRICKS
const TRICK: Record<SkillId, TrickId> = { hook: 'roar', stun: 'roar', blink: 'blink', root: 'roar', sun: 'watch', summon: 'vanish', wave: 'sprint', mute: 'vanish', hide: 'vanish', rain: 'watch', spin: 'sprint', nova: 'vanish', heal: 'shield', volley: 'watch', quake: 'roar', storm: 'blink', guard: 'shield', meteor: 'watch', shade: 'blink', bomb: 'roar', fan: 'sprint', rally: 'vanish', slash: 'sprint', rage: 'roar', drain: 'vanish' }
/** Quvlovchiga yashirinish hiylalari kerak emas, u o‘rniga sezadi yoki chopadi. */
export const trickOf = (d: CharacterDef, seeker: boolean): TrickId => { const t = TRICK[skillOf(d)]; return seeker ? t === 'vanish' ? 'watch' : t === 'shield' ? 'sprint' : t : t }
export const skillOf = (d: CharacterDef): SkillId => ownSkill(d) ?? (d.weapon === 'bow' ? 'volley' : d.weapon === 'staff' ? 'storm' : d.weapon === 'hammer' || d.weapon === 'club' ? 'quake' : 'spin')

/** Kuchli dushman turlari: to‘lqinda bittadan boshlanadi, sandiq va ko‘p oltin beradi. */
export const ELITES = { quick: { name: 'Chaqqon', color: '#f0c23c', hp: 1.7, speed: 1.4, dmg: 1 }, tough: { name: 'Bardoshli', color: '#6fb6e8', hp: 3.2, speed: .9, dmg: 1 }, wild: { name: 'Quturgan', color: '#f0563c', hp: 1.9, speed: 1.1, dmg: 1.6 }, heal: { name: 'Tiklanuvchi', color: '#6fd07a', hp: 2, speed: 1, dmg: 1.1 } } as const
export type EliteId = keyof typeof ELITES

/** O‘yin ichidagi kichik topshiriq: bajarsa oltin beriladi. */
export const QUESTS = {
  kills: { text: (n: number) => `${n} ta dushmanni yenging`, t: 45, n: [8, 12, 16] }, combo: { text: (n: number) => `${n} ta ketma-ket yenging`, t: 45, n: [5, 7, 10] }, crit: { text: (n: number) => `${n} marta krit uring`, t: 40, n: [6, 10, 15] }, skill: { text: (n: number) => `Mahorat bilan ${n} ta dushmanni uring`, t: 40, n: [6, 9, 14] },
} as const
export type QuestId = keyof typeof QUESTS
export interface Quest { id: QuestId; n: number; got: number; t: number; pay: number }
