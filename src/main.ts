import '@fontsource-variable/gelasio'
import '@fontsource-variable/source-sans-3'
import './style.css'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { flushThumbs } from './engine/thumbs'
import { stage } from './engine/stage'
import { useStudio } from './stores/studio'

const app = createApp(App).use(createPinia())
stage.init(useStudio().data.settings.quality)
stage.before = flushThumbs
void document.fonts.load('700 40px "Gelasio Variable"', '0123').finally(() => app.mount('#app'))
