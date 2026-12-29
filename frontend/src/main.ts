import { createApp } from 'vue'
import { createPinia } from 'pinia'

// Self-hosted variable fonts (no CDN): Inter for text, Space Grotesk for headings and numbers.
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import '@/styles/tokens.css'
import '@/styles/accent.css'
import '@/styles/base.css'

import App from './App.vue'
import { onUnauthorized } from './api/client'
import { t } from './i18n'
import { router } from './router'
import { useSettingsStore } from './stores/settings'
import { useUiStore } from './stores/ui'

const app = createApp(App)
app.use(createPinia())

// Theme, accent and language before the first paint.
const ui = useUiStore()
ui.init()
useSettingsStore().init()

// 401 from any API call: short notice, then the hub login (api/client.ts).
onUnauthorized(() => ui.toast(t('error.unauthorized'), { kind: 'error' }))

app.use(router)
void router.isReady().then(() => app.mount('#app'))
