<script setup lang="ts">
/**
 * Bar at the top. Below 1024 px: menu button, or the back button on subpages (`meta.back`), then the
 * title, and always the hub button at the right end. From 1024 px the bar only exists for the back
 * button of a subpage, the page shows its title itself and the hub is in the sidebar.
 */
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import HubLink from '@/components/shell/HubLink.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { useIsDesktop } from '@/composables/useMediaQuery'
import { t } from '@/i18n'
import { goBack, screenTitle } from '@/router'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const router = useRouter()
const ui = useUiStore()
const isDesktop = useIsDesktop()

const backTo = computed(() => route.meta.back ?? null)

function onBack(e: MouseEvent) {
  // Modified clicks open the target in a new tab as usual.
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
  e.preventDefault()
  void goBack(backTo.value!)
}
</script>

<template>
  <header
    v-if="backTo || !isDesktop"
    class="app-header"
    :class="{ 'is-narrow': route.meta.narrow }"
  >
    <a
      v-if="backTo"
      class="btn btn-ghost back"
      :class="{ 'btn-icon': !isDesktop }"
      :href="router.resolve(backTo).href"
      :aria-label="t('common.back')"
      @click="onBack"
    >
      <AppIcon name="chevron-left" :size="isDesktop ? 20 : 24" />
      <span v-if="isDesktop">{{ t('common.back') }}</span>
    </a>
    <button
      v-else
      type="button"
      class="btn btn-icon btn-ghost"
      :aria-label="t('nav.open')"
      :aria-expanded="ui.drawerOpen"
      @click="ui.toggleDrawer(true)"
    >
      <AppIcon name="menu" :size="24" />
    </button>

    <template v-if="!isDesktop">
      <!-- The page's own <h1> is hidden here, screen readers read that one. -->
      <span class="title ellipsis" aria-hidden="true">{{ screenTitle }}</span>
      <HubLink class="btn btn-icon btn-ghost" :aria-label="t('nav.hub')" :title="t('nav.hub')">
        <AppIcon name="hub" :size="22" />
      </HubLink>
    </template>
  </header>
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: var(--z-header);
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-height: var(--header-h);
  /* The icons, not their touch areas, line up with the page. */
  padding: 6px calc(var(--gutter) - 10px);
  background: var(--bg);
}

.title {
  flex: 1;
  padding: 0 var(--space-1);
  font-family: var(--font-display);
  font-weight: 600;
  font-size: var(--fs-xl);
  letter-spacing: -0.01em;
}

@media (min-width: 1024px) {
  .app-header {
    position: static;
    min-height: 0;
    padding: var(--space-3) calc(var(--gutter) - 12px) 0;
  }

  .is-narrow {
    width: 100%;
    max-width: calc(var(--narrow-max) + 2 * var(--gutter));
    margin: 0 auto;
  }

  .back {
    padding: 0 var(--space-3);
    color: var(--muted);
  }
}
</style>
