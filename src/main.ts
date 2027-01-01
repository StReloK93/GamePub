import './engine/saqla'
import './engine/device'
import './engine/ilova'
import '@fontsource-variable/outfit'
import './style.css'
import { createPinia } from 'pinia'
import { createApp, watch } from 'vue'
import App from './App.vue'
import { flushThumbs } from './engine/thumbs'
import { stage } from './engine/stage'
import { LANG } from './lang'
import { ST } from './engine/style'
import { useStudio } from './stores/studio'
import { HAND, TUT } from './engine/saqla'

document.documentElement.lang = LANG
const app = createApp(App).use(createPinia())
const store = useStudio()
watch(() => { const q = store.data.settings; return [q.anime !== false, q.rings !== false, q.bars !== false] }, ([a, r, b]) => { stage.setAnime(a); ST.rings = r; ST.bars = b }, { immediate: true })
// tools/ushla.ps1 oynani shu nomidan taniydi va sichqonchani ushlaydi, sozlamada o‘chirilsa qo‘yib yuboradi
watch(() => store.data.settings.lock !== false, on => { document.title = TUT && on ? 'OyinUstaxonasi' : 'O‘yin ustaxonasi' }, { immediate: true })
stage.init(store.data.settings.quality)
stage.before = flushThumbs
void document.fonts.load('700 40px "Outfit Variable"', '0123').finally(() => { if (!HAND) app.mount('#app') })
