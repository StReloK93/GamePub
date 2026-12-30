# O‘yin ustaxonasi

Personaj, minora, xarita va qoidalarni bitta dasturda yasab, shu yerning o‘zida o‘ynaladigan dastur.
Vue 3, TypeScript, Three.js, Tailwind 4. Hamma model koddan yasaladi, rasm yoki model fayllari yo‘q.

## Ishga tushirish
`ishga-tushirish.bat` faylini ikki marta bosing (Node.js 20.19 yoki yangiroq kerak). Birinchi marta kutubxonalarni o‘zi o‘rnatadi.
Qo‘lda: `npm install`, keyin `npm run dev`. Tekshirish: `npm test`, `npm run typecheck`.

## Do‘stlar bilan o‘ynash
Kompyuterda dasturni oching, o‘yinni tanlab “Do‘stlar bilan” ni bosing va xona oching. Ekrandagi manzilni shu Wi-Fi ga ulangan telefonlar brauzerda ochadi. Windows ruxsat so‘rasa, xususiy tarmoq uchun ruxsat bering. O‘yinni xona egasining qurilmasi hisoblaydi, shuning uchun uning oynasi ochiq tursin.
Internet orqali o‘ynash uchun Node.js ishlaydigan server kerak: `npm run build`, keyin `npm start` (port `PORT` o‘zgaruvchisida, odatda 5180).

## Tuzilishi
- `src/domain`: grafikaga bog‘liq bo‘lmagan qism. `blocks.ts` qoida bloklari, `sim.ts` o‘yinni yurituvchi, `map.ts` xarita va yo‘l, `characters.ts`, `assets.ts`.
- `src/engine`: chizish. `character.ts` va `props.ts` modellarni yasaydi, `anims.ts` harakatlar, `batch.ts` to‘dani bitta buyruqda chizadi.
- `src/engine/surface.ts` (g‘isht, yog‘och, barg kabi sirt naqshlari), `src/domain/relief.ts` (kataklardan yaxlit, silliq yer sirti; personaj va buyumlar ham shu sirtda turadi), `groundTex.ts` (maysa, tuproq, qum, qor, tosh rasmlari: koddan chiziladi), `terrain.ts` (yer, suv, o‘t), `post.ts` (kompdagi yuqori sifat uchun soya va kontrast).
- `src/domain/walk.ts`: yo‘l topish va to‘siqni aylanib o‘tish. Sichqoncha bilan joyga bosish `PlayView.vue` da.
- `src/engine/sound.ts`: tovush va musiqa, hammasi koddan. `src/stores/net.ts` va `server/`: onlayn xonalar.
- `src/views`: sahifalar. `src/components`: umumiy tugma, slayder, oynalar.

## Uslub
Jiddiy, to‘q uslub: deyarli qora fon, yupqa qirrali metall ramka, bronza belgilar, pergament rangli yozuv. Bronza to‘ldirilgan tugma ekranda bitta asosiy amal uchun, qon qizil jon va xavf uchun. Ranglar, tugma, panel, portret halqasi va jon chizig‘i `src/style.css` da, belgilar `src/components/GIcon.vue` da.

3D: odamga yaqin nisbat (bo‘y taxminan olti bosh), bosiq ranglar (`mute`, `src/domain/util.ts`), metall, zirh to‘r, teri va mato sirtlari (`src/engine/surface.ts`). Kompyuterda haqiqiy metall aksi va soyalar, telefonda yengil material ishlaydi. Hamma shakl koddan yasaladi, tashqi model yo‘q.

## Jang va kuchlar
- “Kuch tanlash” bloki: dushmandan tushgan uchqunlar darajani oshiradi, har darajada uchta kuchdan biri tanlanadi. Ro‘yxat `src/domain/powers.ts` da.
- “Boshliq” bloki: belgilangan to‘lqinlarda ulkan dushman keladi, zarbasidan oldin yerda qizil doira chiqadi.
- Klaviatura: W A S D yoki bosib yurish, Shift sakrab qochish, Q charx zarba, 1-2-3 kuch tanlash, bo‘sh joy to‘xtatish.

## Yangi janr qanday qo‘shiladi
Janr kodda yozilmaydi. Yangi imkoniyat kerak bo‘lsa, `blocks.ts` ga blok (gap va sozlamalari), `sim.ts` ga uning ishlashi bir marta qo‘shiladi. Keyin u hamma o‘yinda ishlaydi.

Ishlar brauzer xotirasida saqlanadi. Sozlamalar oynasidan faylga saqlab oling.
