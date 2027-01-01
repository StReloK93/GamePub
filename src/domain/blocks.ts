import type { AssetDef, Block, BlockType, BlockValue, CharacterDef, Game } from './types'
import { fillAsset } from './assets'
import { starterItems, type ItemDef } from './items'
import { fillChar } from './characters'
import { generateMap, PLANS, type PlanId, type Theme } from './levels'
import { route } from './map'
import { SHOPS, type ShopId } from './shops'
import { tuneChar, TUNES } from './traits'
import { clone, uid } from './util'

/** Gap ichidagi o‘zgaradigan joy. Yangi janr uchun kod emas, shu gaplar yig‘iladi. */
export type Slot =
  | { k: string; kind: 'num'; min: number; max: number; step?: number; unit?: string }
  | { k: string; kind: 'one'; options: { id: string; name: string }[] }
  | { k: string; kind: 'char' }
  | { k: string; kind: 'chars' }
  | { k: string; kind: 'towers' }
  | { k: string; kind: 'asset'; of: AssetDef['kind'] }
export type Part = string | Slot
export type Group = 'who' | 'what' | 'end'
export interface BlockInfo { name: string; hint: string; group: Group; many?: boolean; def: () => Record<string, BlockValue>; say: (p: Record<string, BlockValue>) => Part[] }

const num = (k: string, min: number, max: number, unit = '', step = 1): Slot => ({ k, kind: 'num', min, max, unit, step })
/** Uch yo‘lda bot qahramonlar shu ro‘yxatdan tasodifan tanlanadi. */
export const LIGHT = ['knight', 'archer', 'malika', 'ronin', 'dehqon', 'mage', 'rabbit', 'cat', 'doppili', 'rohib', 'viking', 'gladiator', 'jin-ovchi', 'zirhli-ayol', 'mitti-shoh', 'ninja-qiz'], SHADE = ['orc', 'pirate', 'robot', 'bori', 'zombie', 'zombi-ayol', 'vampir', 'trol', 'buqa', 'lich', 'olim-ritsar', 'jodugar', 'tun-elfi', 'gaznoqob', 'yamalgan']
export const GROUPS: { id: Group; name: string; ask: string }[] = [
  { id: 'who', name: 'Kim o‘ynaydi', ask: 'O‘yinchi nima qila oladi?' },
  { id: 'what', name: 'Nima bo‘ladi', ask: 'O‘yin davomida nimalar sodir bo‘ladi?' },
  { id: 'end', name: 'Qanday tugaydi', ask: 'Qachon yutadi, qachon yutqazadi?' },
]
export const BLOCKS: Record<BlockType, BlockInfo> = {
  hero: { name: 'Qahramon', hint: 'O‘yinchi bitta personajni boshqaradi', group: 'who', def: () => ({ char: 'knight', revive: 5 }), say: () => ['O‘yinchi', { k: 'char', kind: 'char' }, 'bo‘lib o‘ynaydi. Yiqilsa,', num('revive', 1, 60, ' soniyada'), 'qayta tiriladi.'] },
  towers: { name: 'Minoralar', hint: 'O‘yinchi oltinga minora quradi', group: 'who', def: () => ({ set: ['t-arrow', 't-cannon', 't-ice', 't-bolt'] }), say: () => ['O‘yinchi', { k: 'set', kind: 'towers' }, 'qura oladi. Narxi, zarbasi va darajalari Binolar bo‘limida.'] },
  gold: { name: 'Oltin', hint: 'Boshlang‘ich pul va mukofotlar', group: 'who', def: () => ({ start: 150, kill: 6, wave: 30 }), say: () => ['Boshida', num('start', 0, 2000, ' oltin', 10), 'bor. Har dushman uchun', num('kill', 0, 100, ' oltin'), ', har to‘lqin uchun', num('wave', 0, 500, ' oltin', 5), 'beriladi.'] },
  waves: {
    name: 'Dushman to‘lqinlari', hint: 'Dushmanlar guruh bo‘lib keladi', group: 'what', many: true,
    def: () => ({ chars: ['goblin', 'skeleton', 'orc'], first: 5, gap: 18, count: 10, size: 6, more: 2, power: 14, elite: 3, to: 'base', when: 'always' }),
    say: p => ['Har', num('gap', 5, 120, ' soniyada'), { k: 'chars', kind: 'chars' }, 'to‘lqini keladi, birinchisi', num('first', 1, 120, '-soniyada'), '. Birinchi to‘lqinda', num('size', 1, 100, ' ta'), 'dushman, keyin har safar', num('more', 0, 30, ' taga'), 'ko‘p va', num('power', 0, 100, '%'), 'kuchliroq. Jami',
      { k: 'count', kind: 'num', min: 1, max: 60, unit: ' ta' }, 'to‘lqin. Ular', { k: 'to', kind: 'one', options: [{ id: 'base', name: 'bazaga' }, { id: 'hero', name: 'qahramonga' }] }, p.to === 'hero' ? 'hujum qiladi,' : 'yuradi,', { k: 'when', kind: 'one', options: [{ id: 'always', name: 'har doim' }, { id: 'night', name: 'faqat tunda' }] }, 'chiqadi. Sandiq tashlaydigan kuchli dushman', num('elite', 1, 60, '-to‘lqindan'), 'boshlab qo‘shiladi.'],
  },
  base: { name: 'Baza', hint: 'Dushmandan himoya qilinadigan joy', group: 'what', def: () => ({ look: 'registon', hp: 20 }), say: () => ['Himoya qilinadigan baza:', { k: 'look', kind: 'asset', of: 'castle' }, '. U', num('hp', 1, 500, ' ta'), 'dushmanga chidaydi.'] },
  gems: { name: 'Xazina yig‘ish', hint: 'Xaritaga sochilgan narsalarni yig‘ish', group: 'what', def: () => ({ look: 'chest', n: 12, pay: 10 }), say: () => ['Xaritaga', num('n', 1, 80, ' ta'), { k: 'look', kind: 'asset', of: 'chest' }, 'sochiladi. Qahramon har birini olganda', num('pay', 0, 200, ' oltin', 5), 'oladi.'] },
  night: { name: 'Tun va kun', hint: 'Tunda dushman tezlashadi', group: 'what', def: () => ({ len: 40, fast: 25 }), say: () => ['Tun va kun har', num('len', 10, 300, ' soniyada', 5), 'almashadi. Tunda dushmanlar', num('fast', 0, 150, '%', 5), 'tezroq yuradi.'] },
  team: { name: 'Jamoalar', hint: 'Ko‘k va qizil jamoa jang qiladi', group: 'what', def: () => ({ blue: ['knight', 'archer'], red: ['orc', 'skeleton'], size: 4, back: 5 }), say: () => ['Ko‘k jamoada', { k: 'blue', kind: 'chars' }, ', qizil jamoada', { k: 'red', kind: 'chars' }, 'jang qiladi. Har jamoada', num('size', 1, 20, ' ta'), 'jangchi bor. Yiqilgan jangchi', num('back', 1, 60, ' soniyada'), 'qaytadi. O‘yinchi ko‘k jamoada.'] },
  seek: {
    name: 'Yashirinish', hint: 'Birov yashirinadi, birov qidiradi', group: 'what', def: () => ({ role: 'hide', hiders: ['rabbit', 'cat', 'dehqon'], nh: 5, seeker: ['bear'], ns: 1, wait: 10, see: 4, fast: 0, then: 'out', fuse: 22 }),
    say: p => ['O‘yinchi', { k: 'role', kind: 'one', options: [{ id: 'hide', name: 'yashirinadi' }, { id: 'seek', name: 'qidiradi' }] }, '.', { k: 'nh', kind: 'num', min: 1, max: 20, unit: ' ta' }, { k: 'hiders', kind: 'chars' }, 'yashirinadi,', num('ns', 1, 8, ' ta'), { k: 'seeker', kind: 'chars' }, 'qidiradi. Yashirinishga', num('wait', 0, 60, ' soniya'), 'beriladi. Qidiruvchi', num('see', 2, 9, ' katak'), 'uzoqni ko‘radi va', num('fast', 0, 100, '%', 5), 'tezroq. Topilgan', { k: 'then', kind: 'one', options: [{ id: 'out', name: 'o‘yindan chiqadi' }, { id: 'join', name: 'qidiruvchiga aylanadi' }, { id: 'save', name: 'do‘sti qutqarguncha qafasda turadi' }, { id: 'pass', name: 'la’natni o‘ziga oladi' }] }, ...(p.then === 'pass' ? [', quvgan esa qutuladi. Har', num('fuse', 8, 90, ' soniyada'), 'la’nat kimda bo‘lsa, o‘sha o‘yindan chiqadi.'] : ['.'])],
  },
  dark: { name: 'Qorong‘ulik', hint: 'Devor orti va uzoqdagilar ko‘rinmaydi', group: 'what', def: () => ({ see: 8, near: 3 }), say: () => ['Har kim faqat ko‘zi tushgan joyni ko‘radi: oldida', num('see', 3, 16, ' katak'), ', atrofida', num('near', 1, 10, ' katak'), '. Devor orti qorong‘i.'] },
  lanes: {
    name: 'Uch yo‘l jangi', hint: 'Ikki qo‘rg‘on, qo‘shinlar va minoralar', group: 'what', def: () => ({ pace: 'fast', blue: [...LIGHT], red: [...SHADE], size: 5, back: 8, bfoot: ['askar'], bbow: ['archer'], rfoot: ['skeleton'], rbow: ['skelbow'], troop: 3, first: 60, forts: ['e-kamon', 'e-sehr', 'e-toj'], rforts: ['q-kamon-m', 'q-sehr-m', 'q-toj-m'], core: 'yurak', rcore: 'qora-qasr', hp: 6000, wild: ['goblin', 'maxluq', 'bear', 'alvasti'], boss: ['dev'] }),
    say: () => ['Jang', { k: 'pace', kind: 'one', options: [{ id: 'fast', name: 'tez (8–15 daqiqa)' }, { id: 'full', name: 'asl DotA vaqtida' }] }, '. Har jamoada', num('size', 1, 5, ' ta'), 'qahramon: ko‘klar', { k: 'blue', kind: 'chars' }, ', qizillar', { k: 'red', kind: 'chars' }, '. Yiqilgani kamida', num('back', 2, 60, ' soniyada', 2), 'qaytadi, darajasi oshgani sayin kechroq. Har to‘lqinda har yo‘ldan', num('troop', 1, 8, ' ta'), 'piyoda va bitta kamonchi chiqadi, birinchisi', num('first', 1, 120, '-soniyada'), '. Ko‘k qo‘shin', { k: 'bfoot', kind: 'chars' }, 'va', { k: 'bbow', kind: 'chars' }, ', qizil qo‘shin', { k: 'rfoot', kind: 'chars' }, 'va', { k: 'rbow', kind: 'chars' }, '. Ko‘k yo‘llarni', { k: 'forts', kind: 'towers' }, 'qo‘riqlaydi, qizil yo‘llarni', { k: 'rforts', kind: 'towers' }, '. Ko‘k qo‘rg‘on yuragi', { k: 'core', kind: 'asset', of: 'castle' }, ', qizilniki', { k: 'rcore', kind: 'asset', of: 'castle' }, ', joni', num('hp', 200, 20000, '', 100), '. O‘rmonda kichigidan kattasigacha', { k: 'wild', kind: 'chars' }, ', daryoda boshliq', { k: 'boss', kind: 'chars' }, 'yashaydi.'],
  },
  lamps: { name: 'Mash’allar', hint: 'Yashiringanlar yoqadi, quvlovchi o‘chiradi', group: 'what', def: () => ({ all: 8, n: 5, sec: 9 }), say: () => ['Xaritada', num('all', 1, 16, ' ta'), 'mash’al turadi. Yashiringanlar yonida', num('sec', 1, 30, ' soniya'), 'tursa yonadi, quvlovchi chala yonganini o‘chiradi.', num('n', 1, 16, ' tasi'), 'yonsa hammasi yongan hisoblanadi.'] },
  gather: { name: 'Resurs yig‘ish', hint: 'Daraxt kesish, tosh va meva terish', group: 'who', def: () => ({ wood: 4, stone: 3, food: 2, back: 45 }), say: () => ['Qahramon yonida turib yig‘adi: daraxtdan', num('wood', 1, 30, ' ta'), 'yog‘och, tosh va kristalldan', num('stone', 1, 30, ' ta'), 'tosh, mevali butadan', num('food', 1, 30, ' ta'), 'meva. Olingani', num('back', 5, 600, ' soniyada', 5), 'qayta o‘sadi.'] },
  bag: { name: 'Sumka', hint: 'Sumka hajmi va boshlang‘ich narsalar', group: 'who', def: () => ({ cap: 30, start: 2 }), say: () => ['Sumkaga har narsadan', num('cap', 1, 500, ' tadan'), 'sig‘adi. Boshida har biridan', num('start', 0, 100, ' tadan'), 'bor.'] },
  craft: { name: 'Yasash', hint: 'Devor, gulxan va qurol', group: 'who', def: () => ({ wall: 4, fireW: 6, fireS: 3, weapon: 6 }), say: () => ['Devor', num('wall', 1, 50, ' yog‘och'), 'turadi. Gulxan', num('fireW', 1, 50, ' yog‘och'), 'va', num('fireS', 0, 50, ' tosh'), 'turadi, u davolaydi va tunda dushmanni sekinlatadi. Qurolni kuchaytirish', num('weapon', 1, 50, ' tosh'), 'turadi.'] },
  hunger: { name: 'Ochlik', hint: 'Ovqat yemasa jon kamayadi', group: 'what', def: () => ({ len: 100, gives: 25, hurt: 3 }), say: () => ['Qahramon', num('len', 10, 900, ' soniyada', 5), 'och qoladi. Bitta meva', num('gives', 1, 100, '%'), 'to‘ydiradi. Och qolsa har soniyada', num('hurt', 1, 50, ' jon'), 'ketadi.'] },
  powers: { name: 'Kuch tanlash', hint: 'Daraja oshganda uchta kuchdan biri', group: 'who', def: () => ({ every: 6 }), say: () => ['Yengilgan dushmandan uchqun tushadi. Birinchi', num('every', 2, 60, ' ta'), 'uchqunda daraja oshadi va o‘yinchi uchta kuchdan birini tanlaydi. Keyingi darajalar sekinroq keladi.'] },
  shop: { name: 'Do‘kon va buyumlar', hint: 'Oltinga buyum olib, ularni birlashtirish', group: 'who', def: () => ({ start: 120, kill: 6, wave: 25 }), say: () => ['Qahramonda 6 ta buyumga joy bor. Boshida', num('start', 0, 2000, ' oltin', 10), 'beriladi, har dushman uchun', num('kill', 0, 200, ' oltin'), ', yengilgan to‘lqin uchun', num('wave', 0, 500, ' oltin', 5), 'qo‘shiladi. Buyumlar va ularning kuchi Jihozlar bo‘limida.'] },
  boss: { name: 'Boshliq', hint: 'Ba’zi to‘lqinlarda ulkan dushman keladi', group: 'what', def: () => ({ char: 'dev', every: 4, hp: 5 }), say: () => ['Har', num('every', 1, 20, '-to‘lqinda'), { k: 'char', kind: 'char' }, 'boshliq bo‘lib keladi. U odatdagidan', num('hp', 1, 50, ' karra'), 'chidamli va katta.'] },
  win: {
    name: 'G‘alaba', hint: 'O‘yinchi qachon yutadi', group: 'end', many: true, def: () => ({ when: 'waves', n: 120 }),
    say: p => ['O‘yinchi yutadi:', { k: 'when', kind: 'one', options: [{ id: 'waves', name: 'hamma to‘lqin yengilsa' }, { id: 'time', name: 'shuncha vaqt chidasa' }, { id: 'kills', name: 'shuncha dushman yengilsa' }, { id: 'gems', name: 'hamma xazina yig‘ilsa' }, { id: 'found', name: 'hamma yashiringan topilsa' }, { id: 'lamps', name: 'mash’allar yonsa' }, { id: 'last', name: 'oxirgi bo‘lib qolsa' }, { id: 'days', name: 'shuncha kun yashasa' }, { id: 'core', name: 'raqib qo‘rg‘oni qulasa' }, { id: 'score', name: 'jamoasi shuncha dushman yengsa' }] },
      ...(p.when === 'time' ? [num('n', 10, 1800, ' soniya', 10)] : p.when === 'kills' ? [num('n', 1, 2000, ' ta', 5)] : p.when === 'days' ? [num('n', 1, 60, ' kun')] : p.when === 'score' ? [num('n', 1, 500, ' ta')] : [])],
  },
  lose: {
    name: 'Mag‘lubiyat', hint: 'O‘yinchi qachon yutqazadi', group: 'end', many: true, def: () => ({ when: 'base', n: 180 }),
    say: p => ['O‘yinchi yutqazadi:', { k: 'when', kind: 'one', options: [{ id: 'base', name: 'baza qulasa' }, { id: 'hero', name: 'qahramon yiqilsa' }, { id: 'time', name: 'vaqt tugasa' }, { id: 'caught', name: 'o‘yinchi topilsa' }, { id: 'lamps', name: 'mash’allar yonsa' }, { id: 'core', name: 'o‘z qo‘rg‘oni qulasa' }, { id: 'score', name: 'qizil jamoa shuncha yengsa' }] }, ...(p.when === 'time' ? [num('n', 10, 1800, ' soniya', 10)] : p.when === 'score' ? [num('n', 1, 500, ' ta')] : [])],
  },
}
export const block = (type: BlockType, p: Record<string, BlockValue> = {}): Block => ({ id: uid(), type, p: { ...BLOCKS[type].def(), ...p } })
export const find = (g: Game, t: BlockType) => g.blocks.find(b => b.type === t)

export interface Template { id: string; name: string; text: string; theme: Theme; plan: PlanId; seed: number; /** Shu kartaning do‘koni */ shop?: ShopId; blocks: () => Block[] }
const td = (chars: string[], p: Record<string, BlockValue> = {}, gold: Record<string, BlockValue> = {}, boss: Record<string, BlockValue> = {}) => [block('towers'), block('gold', { start: 200, kill: 9, wave: 45, ...gold }), block('waves', { chars, first: 12, gap: 24, count: 15, size: 6, more: 1, power: 8, ...p }), block('boss', { every: 5, hp: 4, ...boss }), block('base'), block('win'), block('lose')]
export const TEMPLATES: Template[] = [
  { id: 'td', name: 'O‘rmon yo‘li', text: 'Bitta uzun yo‘l. Burilishlarga minora qurib, bazani saqlang', theme: 'forest', plan: 'ilon', seed: 4, shop: 'ormon', blocks: () => td(['goblin', 'skeleton', 'zombie', 'orc', 'alvasti']) },
  { id: 'gates', name: 'Ikki darvoza', text: 'Dushman ikki tomondan keladi. Kuchingizni to‘g‘ri bo‘ling', theme: 'stone', plan: 'ikki', seed: 12, shop: 'tog', blocks: () => td(['goblin', 'skeleton', 'maxluq', 'orc', 'robot'], { count: 15, size: 7, power: 6 }, { start: 200 }) },
  { id: 'siege', name: 'Cho‘l qamali', text: 'Yo‘l bazani aylanib o‘raladi, bitta minora ikki marta otadi', theme: 'desert', plan: 'spiral', seed: 7, shop: 'chol', blocks: () => td(['goblin', 'skeleton', 'bori', 'alvasti', 'orc', 'robot'], { count: 15, size: 7, more: 1, power: 6 }, { start: 250 }, { every: 5, hp: 3.5 }) },
  { id: 'arena', name: 'Sahro maydoni', text: 'Bitta qahramon bilan to‘rt tomondan kelgan dushmanga chidaysiz', theme: 'desert', plan: 'maydon', seed: 6, shop: 'jang', blocks: () => [block('hero', { char: 'knight' }), block('powers', { every: 6 }), block('shop', { kill: 5 }), block('waves', { chars: ['goblin', 'skeleton', 'skelbow', 'bori', 'orc'], to: 'hero', first: 4, gap: 11, size: 6, more: 2, count: 24, power: 32 }), block('boss', { every: 4, hp: 4 }), block('win', { when: 'time', n: 240 }), block('lose', { when: 'hero' })] },
  { id: 'hide', name: 'Qishloqda bekinmachoq', text: 'O‘t, uy va qutilar orasida yashirinasiz yoki o‘zingiz qidirasiz', theme: 'forest', plan: 'qishloq', seed: 5, blocks: () => [block('hero', { char: 'rabbit' }), block('seek', { nh: 6, ns: 2, see: 5, fast: 10, wait: 12 }), block('dark'), block('win', { when: 'time', n: 120 }), block('lose', { when: 'caught' })] },
  { id: 'city', name: 'Eski shahar', text: 'Tor ko‘chalar va hovlilarda qidiruv', theme: 'desert', plan: 'shahar', seed: 9, blocks: () => [block('hero', { char: 'dehqon' }), block('seek', { role: 'seek', seeker: ['dehqon'], hiders: ['rabbit', 'cat', 'pirate'], nh: 7, see: 5, fast: 15 }), block('dark'), block('win', { when: 'found' }), block('lose', { when: 'time', n: 180 })] },
  { id: 'maze', name: 'Labirint', text: 'Beshta mash’alni yoqing, tutilgan do‘stingizni qafasdan qutqaring', theme: 'forest', plan: 'maze', seed: 8, blocks: () => [block('hero', { char: 'cat' }), block('seek', { hiders: ['cat', 'rabbit', 'dehqon'], nh: 6, seeker: ['bori'], ns: 2, see: 5, fast: 6, wait: 10, then: 'save' }), block('dark', { see: 7 }), block('lamps'), block('win', { when: 'lamps' }), block('lose', { when: 'caught' }), block('lose', { when: 'time', n: 200 })] },
  { id: 'curse', name: 'La’nat', text: 'La’nat kimga tegsa o‘shaniki. Vaqt tugaganda sizda bo‘lmasin, oxirgi qolgan yutadi', theme: 'desert', plan: 'labirint', seed: 21, blocks: () => [block('hero', { char: 'pirate' }), block('seek', { hiders: ['dehqon', 'cat', 'archer', 'malika', 'knight'], nh: 6, seeker: ['skeleton'], ns: 1, wait: 4, fast: 14, then: 'pass', fuse: 22 }), block('dark', { near: 4 }), block('win', { when: 'last' }), block('lose', { when: 'caught' })] },
  { id: 'dungeon', name: 'Zindonda quvish', text: 'Tutilgan odam ham quvlovchiga aylanadi. Oxirigacha qoching', theme: 'stone', plan: 'zindon', seed: 15, blocks: () => [block('hero', { char: 'pirate' }), block('seek', { hiders: ['pirate', 'dehqon', 'archer', 'malika'], nh: 9, seeker: ['skeleton'], ns: 2, see: 6, fast: 8, wait: 8, then: 'join' }), block('dark'), block('win', { when: 'time', n: 120 }), block('lose', { when: 'caught' })] },
  { id: 'crypt', name: 'Zindon xazinasi', text: 'Xonama-xona yurib xazina yig‘asiz, skeletlar iz quvadi', theme: 'stone', plan: 'zindon', seed: 27, shop: 'zindon', blocks: () => [block('hero', { char: 'knight' }), block('powers', { every: 6 }), block('shop', { kill: 7 }), block('gems', { n: 22, pay: 12 }), block('dark', { near: 5 }), block('waves', { chars: ['skeleton', 'skelbow', 'zombie'], to: 'hero', first: 3, gap: 12, size: 5, more: 1, elite: 5, count: 40, power: 7 }), block('boss', { every: 5, hp: 4 }), block('win', { when: 'gems' }), block('lose', { when: 'hero' })] },
  { id: 'lanes', name: 'Uch qo‘rg‘on yo‘li', text: 'Qo‘shiningiz bilan minoralarni yiqitib, raqib qo‘rg‘onini oling', theme: 'forest', plan: 'uchyol', seed: 5, shop: 'yol', blocks: () => [block('hero', { char: 'knight', revive: 7 }), block('shop', { start: 625, kill: 6 }), block('lanes'), block('win', { when: 'core' }), block('lose', { when: 'core' })] },
  { id: 'survival', name: 'Yovvoyi yer', text: 'Kunduzi yig‘asiz va qurasiz, tunda zombilardan omon qolasiz', theme: 'forest', plan: 'omon', seed: 3, shop: 'omon', blocks: () => [block('hero', { char: 'dehqon' }), block('gather'), block('bag'), block('craft'), block('hunger'), block('powers', { every: 6 }), block('shop', { start: 160, kill: 12 }), block('night', { len: 50, fast: 25 }), block('waves', { chars: ['zombie', 'zombi-ayol', 'skeleton', 'maxluq'], to: 'hero', when: 'night', first: 2, gap: 16, size: 3, more: 1, elite: 5, count: 60, power: 9 }), block('win', { when: 'days', n: 4 }), block('lose', { when: 'hero' })] },
  { id: 'team', name: 'Uch yo‘lak', text: 'Ko‘k jamoa bilan qizillarni yengasiz: tepalik, maydon yoki chakalakzor orqali', theme: 'stone', plan: 'jang', seed: 41, shop: 'jamoa', blocks: () => [block('hero', { char: 'knight', revive: 5 }), block('shop', { start: 200, kill: 22 }), block('team', { blue: ['knight', 'archer', 'malika'], red: ['orc', 'skelbow', 'skeleton', 'bori'], size: 5 }), block('win', { when: 'score', n: 60 }), block('lose', { when: 'score', n: 60 })] },
  { id: 'treasure', name: 'Qorli xarobalar', text: 'Tunda quvayotgan dushmandan qochib xazina yig‘asiz', theme: 'snow', plan: 'labirint', seed: 33, shop: 'qor', blocks: () => [block('hero', { char: 'cat' }), block('shop', { kill: 7 }), block('gems', { n: 32, pay: 12 }), block('waves', { chars: ['bori', 'skelbow', 'maxluq'], to: 'hero', first: 1, gap: 10, size: 5, more: 1, elite: 6, count: 40, power: 5 }), block('night'), block('win', { when: 'gems' }), block('lose', { when: 'hero' })] },
]
export function gameFrom(t: Template, lib: { assets: AssetDef[]; characters: CharacterDef[]; items?: ItemDef[] }, name = t.name): Game {
  const [w, h] = PLANS.find(p => p.id === t.plan)!.size, assets = clone(lib.assets).map(a => fillAsset(a)), characters = clone(lib.characters).map(c => tuneChar(fillChar(c), TUNES[t.id]?.[c.id]))
  return { id: uid(), name, text: t.text, map: generateMap({ w, h, theme: t.theme, plan: t.plan, seed: t.seed }, assets), blocks: t.blocks(), assets, characters, items: clone(t.shop ? SHOPS[t.shop].items : lib.items ?? starterItems()), updated: Date.now() }
}

export interface Problem { text: string; fix: 'map' | BlockType; block?: string }
/** O‘yinni boshlashga xalaqit beradigan narsalar. Bo‘sh ro‘yxat = o‘ynasa bo‘ladi. */
export function problems(g: Game): Problem[] {
  const { characters: chars, assets } = g, o: Problem[] = [], has = (t: BlockType) => !!find(g, t), C = new Set(chars.map(c => c.id)), A = new Set(assets.map(a => a.id))
  const hero = find(g, 'hero') ?? find(g, 'seek') ?? find(g, 'team') ?? find(g, 'lanes'), waves = g.blocks.filter(b => b.type === 'waves')
  if (!hero && !has('towers')) o.push({ text: 'O‘yinchi hech narsa qila olmaydi. Qahramon yoki Minoralar blokini qo‘shing.', fix: 'hero' })
  if (hero?.type === 'hero' && !C.has(hero.p.char as string)) o.push({ text: 'Qahramon tanlanmagan.', fix: 'hero', block: hero.id })
  if (hero && g.map.spawn < 0) o.push({ text: 'Xaritada qahramon joyi belgilanmagan.', fix: 'map' })
  if (has('towers') && !(find(g, 'towers')!.p.set as string[]).some(x => A.has(x))) o.push({ text: 'Birorta ham minora tanlanmagan.', fix: 'towers', block: find(g, 'towers')!.id })
  if (has('towers') && !has('gold')) o.push({ text: 'Minora qurish uchun Oltin bloki kerak.', fix: 'gold' })
  for (const w of waves) {
    if (!(w.p.chars as string[]).some(x => C.has(x))) o.push({ text: 'To‘lqinda birorta ham dushman tanlanmagan.', fix: 'waves', block: w.id })
    if (w.p.to === 'base' && !has('base')) o.push({ text: 'Dushman bazaga yuradi, lekin Baza bloki yo‘q.', fix: 'base' })
    if (w.p.to === 'hero' && !hero) o.push({ text: 'Dushman qahramonga hujum qiladi, lekin Qahramon bloki yo‘q.', fix: 'hero' })
  }
  const boss = find(g, 'boss'); if (boss && !waves.length) o.push({ text: 'Boshliq to‘lqin bilan keladi, Dushman to‘lqinlari blokini qo‘shing.', fix: 'waves' }); if (boss && !C.has(boss.p.char as string)) o.push({ text: 'Boshliq uchun personaj tanlanmagan.', fix: 'boss', block: boss.id })
  if (has('powers') && !hero) o.push({ text: 'Kuch tanlash uchun Qahramon bloki kerak.', fix: 'hero' })
  if (has('shop') && !hero) o.push({ text: 'Do‘kon uchun Qahramon bloki kerak.', fix: 'hero' })
  if (has('shop') && !g.items.length) o.push({ text: 'Do‘konda birorta ham buyum yo‘q. Jihozlar bo‘limida qo‘shing.', fix: 'shop' })
  if (waves.length && g.map.start < 0) o.push({ text: 'Xaritada dushman chiqadigan joy belgilanmagan.', fix: 'map' })
  if (has('base') && g.map.base < 0) o.push({ text: 'Xaritada baza joyi belgilanmagan.', fix: 'map' })
  if (waves.some(w => w.p.to === 'base') && g.map.start >= 0 && g.map.base >= 0 && !route(g.map).ok) o.push({ text: 'Dushman bazaga yetib borolmaydi. Yo‘lni ulang yoki to‘siqni oling.', fix: 'map' })
  for (const [t, ks] of [['seek', ['hiders', 'seeker']], ['team', ['blue', 'red']], ['lanes', ['blue', 'red', 'bfoot', 'rfoot']]] as const) { const b = find(g, t); if (b && ks.some(k => !(b.p[k] as string[]).some(x => C.has(x)))) o.push({ text: `${BLOCKS[t].name} blokida personaj tanlanmagan.`, fix: t, block: b.id }) }
  if ((has('seek') || has('team') || has('lanes')) && g.map.start < 0) o.push({ text: 'Xaritada qidiruvchi yoki qizil jamoa chiqadigan joy (dushman belgisi) yo‘q.', fix: 'map' })
  if (has('seek') && has('team')) o.push({ text: 'Yashirinish va Jamoalar birga ishlamaydi, bittasini olib tashlang.', fix: 'seek', block: find(g, 'seek')!.id })
  if (has('lanes') && (has('seek') || has('team') || has('towers') || waves.length)) o.push({ text: 'Uch yo‘l jangi Yashirinish, Jamoalar, Minoralar va To‘lqinlar bilan birga ishlamaydi.', fix: 'lanes', block: find(g, 'lanes')!.id })
  if (g.blocks.some(b => b.p.when === 'core') && !has('lanes')) o.push({ text: 'Qo‘rg‘on sharti uchun Uch yo‘l jangi bloki kerak.', fix: 'lanes' })
  if (has('lamps') && !has('seek')) o.push({ text: 'Mash’allar Yashirinish bloki bilan ishlaydi.', fix: 'seek' })
  for (const t of ['gather', 'hunger', 'craft'] as const) if (has(t) && !hero) o.push({ text: `${BLOCKS[t].name} uchun Qahramon bloki kerak.`, fix: 'hero' })
  if ((has('craft') || has('hunger')) && !has('gather')) o.push({ text: 'Yasash va ovqat uchun Resurs yig‘ish bloki kerak.', fix: 'gather' })
  if (waves.some(w => w.p.when === 'night') && !has('night')) o.push({ text: 'To‘lqin tunda chiqadi, lekin Tun va kun bloki yo‘q.', fix: 'night' })
  if (has('gems') && !hero) o.push({ text: 'Xazinani yig‘ish uchun Qahramon bloki kerak.', fix: 'hero' })
  if (!has('win')) o.push({ text: 'O‘yinchi qachon yutishi aytilmagan.', fix: 'win' })
  for (const b of g.blocks) {
    if (b.type === 'win' && (b.p.when === 'waves' || b.p.when === 'kills') && !waves.length) o.push({ text: 'G‘alaba dushmanga bog‘liq, lekin to‘lqinlar yo‘q.', fix: 'waves' })
    if (b.type === 'win' && b.p.when === 'gems' && !has('gems')) o.push({ text: 'G‘alaba xazinaga bog‘liq, lekin Xazina bloki yo‘q.', fix: 'gems' })
    if (b.p.when === 'days' && b.type === 'win' && !has('night')) o.push({ text: 'Kunlarni sanash uchun Tun va kun bloki kerak.', fix: 'night' })
    if ((b.type === 'win' || b.type === 'lose') && b.p.when === 'score' && !has('team')) o.push({ text: 'Jamoa hisobi uchun Jamoalar bloki kerak.', fix: 'team' })
    if (b.p.when === 'lamps' && !has('lamps')) o.push({ text: 'Shart mash’allarga bog‘liq, lekin Mash’allar bloki yo‘q.', fix: 'lamps' })
    if (b.type === 'win' && b.p.when === 'last' && find(g, 'seek')?.p.then !== 'pass') o.push({ text: '“Oxirgi bo‘lib qolsa” sharti la’nat o‘yini uchun. Yashirinish blokida “la’natni o‘ziga oladi” ni tanlang.', fix: 'seek', block: find(g, 'seek')?.id })
    if (((b.type === 'win' && b.p.when === 'found') || (b.type === 'lose' && b.p.when === 'caught')) && !has('seek')) o.push({ text: 'Topilish sharti uchun Yashirinish bloki kerak.', fix: 'seek' })
    if (b.type === 'lose' && b.p.when === 'base' && !has('base')) o.push({ text: 'Mag‘lubiyat bazaga bog‘liq, lekin Baza bloki yo‘q.', fix: 'base' })
    if (b.type === 'lose' && b.p.when === 'hero' && !hero) o.push({ text: 'Mag‘lubiyat qahramonga bog‘liq, lekin u yo‘q.', fix: 'hero' })
  }
  const seen = new Set<string>(); return o.filter(p => !seen.has(p.text) && seen.add(p.text))
}
