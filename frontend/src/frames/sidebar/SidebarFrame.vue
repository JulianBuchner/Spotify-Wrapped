<script setup lang="ts">
/** Frame of a sidebar app: sidebar (≥ 1024 px) or drawer, header, the screen, the round button. */
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import NoticeBar from '@/components/shell/NoticeBar.vue'
import { useIsDesktop } from '@/composables/useMediaQuery'
import { loadCounts, MAIN_ACTION } from '@/nav'
import { useUiStore } from '@/stores/ui'
import AppDrawer from './AppDrawer.vue'
import AppFab from './AppFab.vue'
import AppHeader from './AppHeader.vue'
import AppSidebar from './AppSidebar.vue'

const ui = useUiStore()
const route = useRoute()
const isDesktop = useIsDesktop()
loadCounts()
const hasFab = computed(() => MAIN_ACTION && !route.meta.noFab)

// The drawer has no place on desktop.
watch(isDesktop, (desktop) => {
  if (desktop) ui.toggleDrawer(false)
})
</script>

<template>
  <div class="frame" :class="{ 'has-sidebar': isDesktop, 'no-fab': !hasFab }">
    <AppSidebar v-if="isDesktop" />
    <AppDrawer v-else />
    <div class="main">
      <AppHeader />
      <NoticeBar />
      <main id="main" tabindex="-1">
        <!-- A new path is a new screen, also between two items or from edit to new. -->
        <RouterView v-slot="{ Component }">
          <component :is="Component" :key="route.path" />
        </RouterView>
      </main>
    </div>
    <AppFab v-if="!isDesktop && hasFab" />
  </div>
</template>

<style scoped>
.frame {
  --sticky-top: var(--header-h);
}

.frame.has-sidebar {
  /* The header scrolls away. */
  --sticky-top: 0px;
  display: grid;
  grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
}

.main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 100dvh;
}

.no-fab {
  --page-end: var(--space-6);
}

/* Takes what header and notice leave, so a large area ends at the end of the window. */
.main > main {
  flex: 1 0 auto;
  min-height: 0;
  outline: none;
}
</style>
