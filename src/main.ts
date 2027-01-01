import './engine/device'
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

document.documentElement.lang = LANG; document.title = 'O‘yin ustaxonasi'
const app = createApp(App).use(createPinia())
const store = useStudio()
watch(() => { const q = store.data.settings; return [q.anime !== false, q.rings !== false, q.bars !== false] }, ([a, r, b]) => { stage.setAnime(a); ST.rings = r; ST.bars = b }, { immediate: true })
stage.init(store.data.settings.quality)
stage.before = flushThumbs
void document.fonts.load('700 40px "Outfit Variable"', '0123').finally(() => app.mount('#app'))
