# O‘yin ustaxonasi

Personaj, minora, xarita va qoidalarni bitta dasturda yasab, shu yerning o‘zida o‘ynaladigan dastur.
Vue 3, TypeScript, Three.js, Tailwind 4. Personaj, bino va buyumlar tayyor realistik modellar (CC0), daraxt, o‘t va yer koddan yasaladi.

## Ishga tushirish
`ishga-tushirish.bat` faylini ikki marta bosing (Node.js 20.19 yoki yangiroq kerak). Birinchi marta kutubxonalarni o‘zi o‘rnatadi. O‘yin Chrome yoki Edge ning alohida, chekkasiz to‘liq ekranida ochiladi (`tools/oyna.mjs`), sichqonchani shu ekranda `tools/ushla.ps1` ushlab turadi (Alt+Tab bosilsa qo‘yib yuboradi, sozlamada o‘chiriladi). Chiqish: bosh sahifadagi yopish belgisi yoki Alt+F4. Oddiy oyna kerak bo‘lsa, `OYIN_OYNA=1`. Kartalar brauzerda va `%LOCALAPPDATA%\OyinUstaxonasi\saqlov.json` faylida saqlanadi (`tools/saqla.mjs`), shuning uchun o‘yin oynasi va oddiy brauzer bir xil kartalarni ko‘radi.

### Telefonga o‘rnatish
`main` ga har push bo‘lganda `.github/workflows/pages.yml` o‘yinni GitHub Pages ga qo‘yadi (bir marta: Settings > Pages > Source: GitHub Actions). Telefonda Chrome bilan ochib, bosh sahifadagi “Ilova qilib o‘rnatish” bosiladi. `tools/ilova.mjs` internetsiz ishlashi va yangilanishi uchun sw.js yasaydi. Onlayn xonalar u yerda ishlamaydi.

Kompyuterda jang paytida sichqoncha o‘yin ichida ushlab turiladi (`src/engine/mouseLock.ts`), Esc bo‘shatadi; sozlamalardan o‘chiriladi. Bosh sahifadagi telefon belgisi o‘yinni telefon o‘lchamida ochadi (`src/components/PhoneTest.vue`, `src/engine/device.ts`).
Qo‘lda: `npm install`, keyin `npm run dev`. Tekshirish: `npm test`, `npm run typecheck`.

## Ikki bo‘lim
**O‘ynash**: karta tanlanadi, keyin rejim (minora qurish, qahramon yoki ikkalasi), qiyinlik (Oson, O‘rtacha, Qiyin, Dahshat) va qahramon.
**Redaktor**: kartaning xaritasi, binolari, personajlari va qoidalari. Har karta o‘z nusxasiga ega: bir kartadagi o‘zgarish boshqasiga ta’sir qilmaydi, kerak bo‘lsa “Hamma kartaga shunday qo‘yish” tugmasi bor.
Binoda “Holatlar” (2 va 3-daraja, shikastlangan, buzilgan: modeli, kattaligi, yorug‘ligi, tutuni) va “Kuch” (har daraja uchun zarba, uzoqlik, tezlik, narx; joni, zirhi) bo‘limlari bor.

## Boshqaruv

Qahramon bir vaqtda faqat bitta usulda yuradi: **jostik** (kompyuterda W A S D) yoki **bosib yurish**. O‘yin oldidan, pauzada va Sozlamalarda tanlanadi (`ControlPick.vue`).

**O‘yinda (telefon):** Minora kartasini xaritaga sudrab qo‘yish mumkin.

**O‘yinda (kompyuter):** minoralar: 1-9 tanlash, U kuchaytirish, R tuzatish, X sotish, N keyingi to‘lqin. Esc to‘xtatadi.

**Muharrirlarda:** Ctrl+Z orqaga, Ctrl+Y oldinga. Xaritada: 1-6 asboblar, [ va ] mo‘yqalam kattaligi, G kataklar, F butun xarita, W A S D yoki bo‘sh joy tugmasi bilan surish. B, L, R, T: mo‘yqalam, chiziq, to‘rtburchak, to‘ldirish. I yoki Alt + bosish: namuna olish. ? tugmalar ro‘yxati.

## Do‘stlar bilan o‘ynash
Kompyuterda dasturni oching, o‘yinni tanlab “Do‘stlar bilan” ni bosing va xona oching. Ekrandagi manzilni shu Wi-Fi ga ulangan telefonlar brauzerda ochadi. Windows ruxsat so‘rasa, xususiy tarmoq uchun ruxsat bering. O‘yinni xona egasining qurilmasi hisoblaydi, shuning uchun uning oynasi ochiq tursin.
Internet orqali o‘ynash uchun Node.js ishlaydigan server kerak: `npm run build`, keyin `npm start` (port `PORT` o‘zgaruvchisida, odatda 5180).

## Tuzilishi
- `src/domain`: grafikaga bog‘liq bo‘lmagan qism. `blocks.ts` qoida bloklari, `sim.ts` o‘yinni yurituvchi, `levels.ts` o‘n bir xil karta rejasi (labirint va zindon ham) va avto xarita, `launch.ts` rejim va qiyinlik, `map.ts` xarita va yo‘l, `characters.ts`, `assets.ts`.
- `src/engine`: chizish. `models.ts` tayyor modellarni yuklaydi, `character.ts` va `props.ts` koddan yasaladiganlarini, `anims.ts` harakatlar, `batch.ts` to‘dani bitta buyruqda chizadi.
- `src/engine/surface.ts` (g‘isht, yog‘och, barg kabi sirt naqshlari), `src/domain/relief.ts` (kataklardan yaxlit, silliq yer sirti; personaj va buyumlar ham shu sirtda turadi), `groundTex.ts` (maysa, tuproq, qum, qor, tosh rasmlari: koddan chiziladi), `terrain.ts` (yer, suv, o‘t), `post.ts` (kompdagi yuqori sifat uchun soya va kontrast).
- `src/domain/walk.ts`: yo‘l topish va to‘siqni aylanib o‘tish. Sichqoncha bilan joyga bosish `PlayView.vue` da.
- `src/engine/sound.ts`: tovush va musiqa, fayllari `public/sounds` da (`tools/ovozlar/yasa.py` tayyorlagan). `src/stores/net.ts` va `server/`: onlayn xonalar.
- `src/views`: sahifalar. `src/components`: umumiy tugma, slayder, oynalar.

## Uslub
Ranglar va detal egasi tanlagan ikki rasmdan olingan: “Yovvoyi tabiat” va “Zona”. Oltin quyosh, sarg‘ish yashil maysa, toshli yo‘l, tiniq yashil-ko‘k suv, mox bosgan toshlar. UI yassi: to‘q yashil yarim shaffof panellar, Outfit shrifti, bitta chiziqli belgilar. Och yashil faqat asosiy tugma va tanlangan narsa uchun, tilla rang mukofot uchun, qizil jon va xavf uchun. Hammasi `src/style.css` da, belgilar `src/components/GIcon.vue` da, yer ranglari `src/engine/groundTex.ts` da, yorug‘lik `src/engine/stage.ts` dagi `light()` da.

3D: odamga yaqin nisbat (bo‘y taxminan olti bosh), bosiq ranglar (`mute`, `src/domain/util.ts`), metall, zirh to‘r, teri va mato sirtlari (`src/engine/surface.ts`). Kompyuterda haqiqiy metall aksi va soyalar, telefonda yengil material ishlaydi. Tayyor modellar haqida: “Modellar” bo‘limi.

### Jiddiy anime ko‘rinishi
`src/engine/walls.ts`: yonma-yon turgan “Yaxlit devor”lar bitta shaklga qo‘shiladi. `src/engine/style.ts`: soya keskin bo‘laklarga ajratiladi (`celCode`), qora kontur (`hullMaterial`, `Batch.rim`), yer soddaroq (`groundCode`), rang ishlovi (`gradeFor`). Sozlamalarda ham, o‘yin pauzasida ham uchta alohida tugma bor (`LookSwitches.vue`): jiddiy anime, jamoa halqalari (bizniki ko‘k, dushman qizil), jon chiziqlari. Anime o‘chirilsa realistik ko‘rinish qaytadi. Har o‘lkaning o‘z yorug‘ligi bor (`ZONES`): qum va qor bosiqroq. Kontur telefonda ham turadi, faqat 90 tadan ko‘p personajda ingichkalashadi; telefon qiynalsa avval tiniqlik biroz tushadi va yengillashsa qaytadi (`stage.adapt`).

## Modellar

`public/models` da har model ikki faylda: `-l.bin` telefon uchun (ichida olomon uchun yana ham yengil ro‘yxat bor), `-h.bin` kompyuter uchun (naqsh, metall va g‘adir-budur xaritalari bilan). Manbasi va litsenziyasi `public/models/models.json` da: hammasi CC0, mint.gg dan, bir nechta tosh Poly Haven niki.

- Dasturning o‘zida almashtirish: Personajlar yoki Buyumlar sahifasida "Tayyor model" ro‘yxati. "O‘zim yasayman" qismlardan yig‘iladigan eski usul.
- Boshlang‘ich to‘plamdagi modelni almashtirish: `src/domain/characters.ts` va `src/domain/assets.ts` dagi `REAL`. Ro‘yxat va nomlar: `src/domain/models.ts`, o‘lchamlar: `src/domain/modelData.json`.
- Harakatlar modelga bog‘liq emas: hammasi bitta suyakda, `src/engine/anims.ts` dagi 13 ta harakat har modelda ishlaydi.
- Yangi model qo‘shish: `tools/modellar` (Python: numpy, scipy, scikit-image, meshoptimizer, xatlas, mediapipe, pillow). `specs.py` ga personaj yoki `props.py` ga buyum yoziladi, `dl.py` yuklaydi, `pose.py` bo‘g‘imlarni topadi, `chars.py`/`props.py` yengillashtiradi, `far.py` olomon turini qo‘shadi, `manifest.py` ro‘yxatni yangilaydi, `rasm.mjs` kichik rasmni chizadi. Skriptlardagi `/tmp/g`, `/tmp/m` yo‘llarini o‘zingiznikiga almashtiring.

## Ovozlar manbasi
- Mahorat belgilari: game-icons.net (Lorc, Delapouite va boshqalar, https://game-icons.net), CC BY 3.0. Rangi o‘zgartirilgan (`src/engine/skillIcons.ts`). Bu yozuv ham Sozlamalarda turishi shart.
- "Oculus Audio Pack 01" by Oculus VR, LLC (https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/), licensed under CC BY 4.0. Files renamed to the UCS naming convention; OGG previews transcoded from the original WAVs. Kesilgan, birlashtirilgan va MP3 ga o‘girilgan. Bu yozuv dasturda ham turishi shart (Sozlamalar, “Ovoz va modellar mualliflari”).
- Bosh sahifa rasmi (`src/assets/manzara.webp`) va uch yo‘l jangi musiqasi (`public/sounds/mus-ertak.mp3`): ElevenLabs bilan yaratilgan.
- Kenney “Impact Sounds” va “Interface Sounds”: CC0.
- Musiqa (OpenGameArt, CC0): “beautiful forest orchestra”, “Calm fireplace guitar song” (ShggothSlave), “Hope orchestral battle music”, “Lonely night / night_tune3”.

## Jang va kuchlar
- Zirh jismoniy zarbani (o‘q, to‘p, qilich), himoya sehrli zarbani (muz, chaqmoq) foizda kamaytiradi. Ork kabi “Minoralarga hujum qiladi” belgilangan dushman minorani buzadi, buzilgan minora otmaydi, tuzatsa bo‘ladi.
- Minora bosilsa, avval kimni urishi tanlanadi (oldindagi, kuchlisi, zaifi, yaqini) va nechta dushman yenggani ko‘rinadi. To‘lqin belgisi bosilsa, hamma to‘lqinlar ro‘yxati ochiladi.
- Yashirinish bloki: topilgan odam chiqadi, qidiruvchiga aylanadi, do‘sti qutqarguncha qafasda turadi yoki la’natni o‘ziga oladi. “Mash’allar” bloki: yashiringanlar yoqadi, quvlovchi chalasini o‘chiradi. Bu o‘yinlarda har personajning bitta hiylasi bor (`items.ts`, TRICKS).
- “Kuch tanlash” bloki: dushmandan tushgan uchqunlar darajani oshiradi, har darajada uchta kuchdan biri tanlanadi. Ro‘yxat `src/domain/powers.ts` da.
- “Boshliq” bloki: belgilangan to‘lqinlarda ulkan dushman keladi, zarbasidan oldin yerda qizil doira chiqadi.
- To‘liq ekran: yuqoridagi tugma, pauza oynasi yoki Sozlamalar (`src/full.ts`). Kompyuterda Chrome’da chiqish uchun Esc bosib turiladi.
- Klaviatura: W A S D yoki bosib yurish, Shift sakrab qochish, Q qahramon mahorati, H shifo shishasi, B do‘kon, G tavsiya qilingan buyumni olish, 1-2-3 kuch tanlash, bo‘sh joy to‘xtatish.

## Do‘kon va buyumlar

- “Do‘kon va buyumlar” bloki: boshlang‘ich oltin, dushman va to‘lqin uchun mukofot. Minorali rejimda oltin umumiy, minorasiz rejimda har o‘yinchining o‘z hamyoni.
- Buyumlar har kartada alohida: redaktordagi “Jihozlar” bo‘limi (nomi, rasmi, narxi, qismlari, xususiyatlari). Tayyor ro‘yxat, mahoratlar, kuchli dushmanlar va topshiriqlar: `src/domain/items.ts`. Ta’siri: `src/domain/sim.ts`.
- Yangi xususiyat: `ISTATS` ga qator, `sim.ts` da `p.st.<nomi>` ishlatiladi.
- Buyum rasmlari `src/assets/jihozlar/`, mint.gg CC0 modellaridan `tools/modellar/buyum.mjs` bilan chizilgan.

## Yangi janr qanday qo‘shiladi
Janr kodda yozilmaydi. Yangi imkoniyat kerak bo‘lsa, `blocks.ts` ga blok (gap va sozlamalari), `sim.ts` ga uning ishlashi bir marta qo‘shiladi. Keyin u hamma o‘yinda ishlaydi.

Ishlar brauzer xotirasida saqlanadi. Sozlamalar oynasidan faylga saqlab oling.

## Hususiyat, mahorat va do‘konlar

- `src/domain/traits.ts`: 22 ta tug‘ma hususiyat (`TRAITS`), qaysi personajda qaysisi (`KIN`) va har kartadagi o‘zgarishlar (`TUNES`: nomi, joni, tezligi, hususiyati). Ta’siri `sim.ts` dagi `hurt`, `fall`, `move` ichida.
- `src/domain/items.ts`: 25 ta mahorat (`SKILLS`). O‘yinchi, bot qahramon va boshliq bitta `Sim.cast` dan foydalanadi.
- `src/domain/shops.ts`: har karta uchun alohida do‘kon (`SHOPS`). Yangi do‘kon qo‘shib, `blocks.ts` dagi kartaga `shop` nomini yozing. Rasmlar `src/assets/jihozlar/`, ular `tools/modellar/buyum.mjs` bilan chizilgan.
- `GameMap.flat`: kamera qiya emas, to‘g‘ri tomondan qaraydi (uch yo‘l kartasi, 104×104).

## Uch yo‘l jangi

Qoidalar `src/domain/lanes.ts` da, blok `lanes`, tayyor o‘yin “Uch qo‘rg‘on yo‘li” (karta `uchyol`, `levels.ts`).

Namuna: Warcraft III dagi DotA 6.83 (solishtirish: `dota-solishtirish/farqlar.md`). Qahramon, nom, rasm va buyumlar o‘zimizniki.

- **Qahramon** (`src/domain/kit.ts`): har birida to‘rt mahorat (`KITS`), mana, 25 darajagacha o‘sish, har darajada bitta ochko. To‘rtinchisi 6, 11, 16-darajada. Kuch, chaqqonlik, aql: jon, zirh va zarba tezligi, mana.
- **Vaqtlar**: `TEMPOS` jadvali. "Tez" (8–15 daqiqa) va "Asl" (DotA vaqtlari) boshlash oynasida tanlanadi.
- **Oltin va tajriba**: oltinni oxirgi zarbani bergan oladi, tajriba yaqindagi qahramonlarga bo‘linadi. Joni yarmidan kam o‘z askarini urib olsa, raqib yarim tajriba oladi.
- **Binolar**: har yo‘lda uch minora va ikki kazarma, yurak oldida ikki minora. Kazarma qulasa o‘sha yo‘lda qo‘shin kuchayadi, oltitasi qulasa hamma yo‘lda. Qalqon 5 soniya himoya qiladi. Yonida raqib askari bo‘lmagan ichki bino kam zarar oladi.
- **O‘rmon va daryo**: 12 uya (kichikdan qadimgigacha), ikki joyda belgilar (`RUNES`), boshliq bir martalik tirilish beradi.
- **Ko‘rish**: jamoa ko‘rmagan joyda raqib ko‘rinmaydi (`Lanes.look`), ustida och soya (`TeamFog`, `engine/fog.ts`). Sayoz daryo: `engine/shoal.ts`.
- **Panel**: `components/LanesHud.vue`. Kompyuterda pastki panel: Q W E R mahorat (sichqoncha turgan joyga), Shift bilan o‘rganish, A zarba, S to‘xtash, T binoga ko‘chish, C kamerani qaytarish, Tab jadval, ekran cheti kamerani suradi. Jostik usulida mahoratlar Q E R F. Telefonda mahorat tugmasini bosib surilsa mo‘ljalga olinadi.
- **Do‘kon** (`domain/shops.ts` dagi `yol`, `components/LanesShop.vue`): faqat uyda. Ochiq do‘konda raqam – bo‘lim, Q W E R / A S D F / Z X C V – katak (ikkinchi bosish oladi). Qahramon uyga kirsa, pastdagi jang tugmalari o‘rniga do‘kon ikonkalari chiqadi; bosilsa to‘liq ekranli do‘kon ochiladi, yakka o‘yin kutib turadi. Minoralar yo‘l o‘rtasida (`lanes.ts` dagi `middle`). Karta DotA kichik xaritasidan o‘lchangan: egri daryo `map.ts` dagi `riverZ`, uyalar va so‘qmoqlar `levels.ts` dagi `uchyol`. Kompyuterda boshqaruv DotA dagidek: o‘ng tugma yurish va urish, chap tugma tanlash, A keyin chap tugma hujum, ekran cheti yoki strelkalar kamera. Erkin kamera: telefonda o‘ng yarmini surish, ikki barmoq yoki kichik xarita, “Qahramonga” tugmasi qaytaradi. Uydan kuryer qush olgan odam uzoqdan ham xarid qiladi, qush buyumni yetkazadi (`canShop`, `trip`, `barter`). Kuryerni urib bo‘lmaydi.
- **Buyum xususiyati**: bosiladigani `ACTS`, o‘zi ishlaydigani `PROPS` (`domain/items.ts`), qaysi buyumda qaysisi `OWN` da (`domain/shops.ts`), ta’siri `sim.ts` dagi `blow`, `hurt`, `spoils`, `useItem` da.
- **Mahoratni sezish**: `sim.tell` skill boshlanganini e’lon qiladi (`cast` fx): oyoq ostida doira, tepasida nomi (`PlayView.vue` dagi `shouts`). Botlar uchun tayyorlanish vaqti `lanes.ts` dagi `mind` da.
- **Holat qatori**: `domain/status.ts` va `components/StatusRow.vue`. Yakuniy jadval: `components/ScoreTable.vue`.
- **Tanlash** (`components/UnitCard.vue`): telefonda bir barmoqni bosib turib, ikkinchisi bilan jonzotga tegilsa xususiyatlari chiqadi, hech kim yurmaydi. Kompyuterda chap tugma. Dushmanga bitta barmoq bilan tegilsa (jostik usulida ham) qahramon unga hujum qiladi.
- **Ekrandagi sonlar**: faqat o‘z krit zarbangiz (qizil) va olingan oltin (sariq).

## Til

Dastur ingliz tilida ochiladi, o‘zbekcha va ruscha bosh sahifada yoki Sozlamalar > Language / Til da tanlanadi. Kodda matnlar o‘zbekcha yoziladi, `tools/til.mjs` yig‘ish paytida `src/lang/en.json` dagi har matnni tarjimaga ulaydi. Yangi matn qo‘shilsa, `en.json` ga inglizchasi, `ru.json` ga ruschasi ham yoziladi; yetishmaganini `node tools/til.mjs` yoki testlar ko‘rsatadi. Saqlangan o‘yinlardagi tayyor nomlar ham almashadi, odam o‘zi yozgan nomlar o‘zgarmaydi.

## Qorong‘ulik
“Qorong‘ulik” bloki qo‘yilgan kartada o‘yinchi faqat ko‘zi tushgan joyni ko‘radi (oldida va atrofida necha katak ekani blokda). Qoida: `sim.ts` (`shows`, `lookR`), ko‘rinishi: `engine/fog.ts`.
