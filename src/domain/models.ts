import data from './modelData.json'
import type { AssetDef, AssetKind, CharacterDef } from './types'

/** Tayyor realistik modellar ro‘yxati (CC0, manbasi public/models/models.json da). Yangisini qo‘shish: README, "Modellar". */
export interface ModelInfo { id: string; name: string }
export const CHAR_MODELS: ModelInfo[] = [
  { id: 'ritsar', name: 'Ritsar' }, { id: 'zirhli-ayol', name: 'Zirhli jangchi' }, { id: 'ovchi', name: 'Ovchi' }, { id: 'malika', name: 'Malika' }, { id: 'sehrgar', name: 'Sehrgar' }, { id: 'dehqon', name: 'Dehqon' }, { id: 'doppili', name: 'Polvon' },
  { id: 'ninja', name: 'Ninja' }, { id: 'ninja-qiz', name: 'Ninja qiz' }, { id: 'ronin', name: 'Ronin' }, { id: 'qaroqchi', name: 'Qaroqchi' }, { id: 'askar', name: 'Askar' }, { id: 'gaznoqob', name: 'Gaz niqobli' }, { id: 'omonqolgan', name: 'Omon qolgan' }, { id: 'robot', name: 'Robot' },
  { id: 'goblin', name: 'Goblin' }, { id: 'ork', name: 'Ork' }, { id: 'skelet', name: 'Skelet' }, { id: 'skelet-yalang', name: 'Suyak' }, { id: 'zombi', name: 'Zombi' }, { id: 'zombi-ayol', name: 'Zombi ayol' }, { id: 'yamalgan', name: 'Yamoq maxluq' }, { id: 'maxluq', name: 'Oqish maxluq' }, { id: 'alvasti', name: 'Alvasti' }, { id: 'bori', name: 'Bo‘ri odam' }, { id: 'ayiq', name: 'Ayiq' }, { id: 'dev', name: 'Dev' },
  { id: 'mitti-shoh', name: 'Mittilar shohi' }, { id: 'vampir', name: 'Vampir malika' }, { id: 'trol', name: 'G‘or troli' }, { id: 'buqa', name: 'Minotavr' }, { id: 'lich', name: 'Muz lichi' }, { id: 'rohib', name: 'Jangchi rohib' }, { id: 'viking', name: 'Viking' }, { id: 'gladiator', name: 'Gladiator' }, { id: 'jin-ovchi', name: 'Jin ovchisi' }, { id: 'olim-ritsar', name: 'Ajal ritsari' }, { id: 'jodugar', name: 'Jodugar' }, { id: 'tun-elfi', name: 'Tun elfi' },
]
export const ASSET_MODELS: Record<AssetKind, ModelInfo[]> = {
  tower: [{ id: 'kuzatuv', name: 'Kuzatuv' }, { id: 'tosh-minora', name: 'Tosh' }, { id: 'elf-minora', name: 'Muz' }, { id: 'sehr-minora', name: 'Sehrgar' }, { id: 'qora-minora', name: 'Qora' }, { id: 'dumaloq-minora', name: 'Dumaloq' }, { id: 'minora', name: 'Minora' }],
  castle: [{ id: 'sehrli-kristall', name: 'Kristall' }, { id: 'qasr', name: 'Qasr' }, { id: 'masjid', name: 'Gumbazli' }, { id: 'chodir', name: 'Chodir' }, { id: 'oq-chodir', name: 'Oq chodir' }],
  house: [{ id: 'uy', name: 'Sinchli uy' }, { id: 'tosh-uy', name: 'Tosh uy' }, { id: 'mexmonxona', name: 'Mehmonxona' }, { id: 'yogoch-uy', name: 'Yog‘och uy' }, { id: 'paxsa-uy', name: 'Paxsa uy' }, { id: 'otov', name: 'O‘tov' }, { id: 'tegirmon', name: 'Tegirmon' }, { id: 'rasta', name: 'Rasta' }, { id: 'temirchi', name: 'Temirchi' }, { id: 'quduq', name: 'Quduq' }, { id: 'tashlandiq-uy', name: 'Tashlandiq uy' }, { id: 'kazarma', name: 'Kazarma' }],
  tree: [{ id: 'palma', name: 'Xurmo' }, { id: 'kaktus', name: 'Kaktus' }, { id: 'tonka', name: 'To‘nka' }],
  rock: [{ id: 'xarsang', name: 'Xarsang' }, { id: 'kul-tosh', name: 'Kulrang tosh' }, { id: 'qizil-tosh', name: 'Qizil tosh' }, { id: 'qoya', name: 'Qoya' }],
  crystal: [{ id: 'kristall-tosh', name: 'Ametist' }, { id: 'sehrli-kristall', name: 'Sehrli' }],
  chest: [{ id: 'sandiq', name: 'Sandiq' }, { id: 'xazina', name: 'Xazina' }],
  lamp: [{ id: 'fonar', name: 'Fonar' }, { id: 'tosh-chiroq', name: 'Tosh chiroq' }, { id: 'gulxan', name: 'Gulxan' }],
  bush: [],
  fence: [{ id: 'panjara', name: 'Panjara' }, { id: 'tosh-devor', name: 'Tosh devor' }, { id: 'qum-qop', name: 'Qum qoplar' }],
  box: [{ id: 'quti', name: 'Quti' }, { id: 'ballista', name: 'Qamal aravasi' }, { id: 'bochka', name: 'Bochka' }, { id: 'qovoq', name: 'Qovoq' }, { id: 'neft-bochka', name: 'Temir bochka' }, { id: 'gola', name: 'G‘o‘la' }],
  ruin: [{ id: 'ustunlar', name: 'Ustunlar' }, { id: 'ravoq', name: 'Ravoq' }, { id: 'qasr-xaroba', name: 'Qasr xarobasi' }, { id: 'vayrona-uy', name: 'Vayrona uy' }, { id: 'vayrona-bino', name: 'Vayrona bino' }, { id: 'avtobus', name: 'Avtobus' }, { id: 'zang-mashina', name: 'Eski mashina' }],
}
export const WEAPON_MODEL: Partial<Record<CharacterDef['weapon'], string>> = { sword: 'q-qilich', axe: 'q-bolta', hammer: 'q-bolga', spear: 'q-nayza', bow: 'q-kamon', staff: 'q-hassa', pickaxe: 'q-chokich', dagger: 'q-xanjar', club: 'q-choqmor' }
export const OFFHAND_MODEL: Partial<Record<CharacterDef['offhand'], string>> = { shield: 'q-qalqon', torch: 'q-mashala' }
type Bones = { hip: number; neck: number; shoulder: number; elbow: number; hand: number; armX: number; legX: number; knee: number; ground: number; hunch: number; wide: number; reach: boolean }
export const charModel = (d: CharacterDef) => d.model ? (data.chars as Record<string, { h: number; m: Bones }>)[d.model] : undefined
/** Buyum o‘lchami: eni va bo‘yi surgichlar bilan o‘zgaradi. */
export function propSize(d: AssetDef) { const s = (data.props as unknown as Record<string, [number, number, number]>)[d.model!]; return { sx: .7 + d.shape.b * .6, sy: .7 + d.shape.a * .6, h: s?.[1] ?? 1 } }
