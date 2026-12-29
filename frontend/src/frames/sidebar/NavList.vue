<script setup lang="ts">
/**
 * Navigation shared by the sidebar (≥ 1024 px) and the drawer: main action, pages (src/nav.ts) and,
 * below a line at the bottom, settings and the way back to the hub. Above the line there is room for
 * one quiet number of the whole app (`ui.navNote`).
 */
import { useRoute } from 'vue-router'
import HubLink from '@/components/shell/HubLink.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import { t } from '@/i18n'
import { formatNumber } from '@/i18n/format'
import { MAIN_ACTION, PAGES } from '@/nav'
import { useUiStore } from '@/stores/ui'
import type { NavEntry } from './navEntry'

const emit = defineEmits<{ navigate: [] }>()

const route = useRoute()
const ui = useUiStore()
const SETTINGS: NavEntry = { label: 'settings.title', icon: 'settings', to: '/einstellungen' }

/** Subpages belong to their page, only the start page matches exactly. */
const isActive = ({ to }: NavEntry) =>
  route.path === to || (to !== '/' && route.path.startsWith(`${to}/`))
</script>

<template>
  <nav class="nav" :aria-label="t('nav.label')">
    <RouterLink
      v-if="MAIN_ACTION"
      class="nav-link nav-main"
      :to="MAIN_ACTION.to"
      @click="emit('navigate')"
    >
      <AppIcon :name="MAIN_ACTION.icon" :size="21" :stroke="2.4" />
      <span class="nav-label">{{ t(MAIN_ACTION.label) }}</span>
    </RouterLink>

    <template v-for="page in [...PAGES, SETTINGS]" :key="page.to">
      <template v-if="page === SETTINGS">
        <p v-if="ui.navNote" class="nav-note muted xsmall tabular">{{ ui.navNote() }}</p>
        <hr class="nav-divider" />
      </template>
      <RouterLink
        class="nav-link"
        :class="{ 'is-active': isActive(page) }"
        :to="page.to"
        :aria-current="isActive(page) ? 'page' : undefined"
        @click="emit('navigate')"
      >
        <AppIcon :name="page.icon" :size="21" />
        <span class="nav-label">{{ t(page.label) }}</span>
        <span v-if="page.count?.()" class="nav-count tabular">
          {{ formatNumber(page.count()) }}
        </span>
      </RouterLink>
    </template>
    <HubLink class="nav-link">
      <AppIcon name="hub" :size="21" />
      <span class="nav-label">{{ t('nav.hub') }}</span>
    </HubLink>
  </nav>
</template>

<style scoped>
.nav {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--space-2) var(--space-3) var(--space-3);
}

.nav-link {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex: none;
  min-height: var(--touch);
  padding: 0 var(--space-3);
  border-radius: var(--radius-md);
  color: var(--text-2);
  font-weight: 500;
  font-size: var(--fs-md);
}

.nav-link.is-active {
  background: var(--accent-soft);
  color: var(--text);
  font-weight: 600;
}

.nav-link.is-active :deep(.icon) {
  color: var(--accent-ink);
}

.nav-main {
  margin-bottom: var(--space-3);
  background: var(--accent);
  color: var(--on-accent);
  font-weight: 600;
}

.nav-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav-count {
  min-width: 24px;
  padding: 2px 7px;
  border-radius: var(--radius-pill);
  background: var(--raised);
  color: var(--text);
  font-size: var(--fs-xs);
  font-weight: 600;
  text-align: center;
}

/* The first of the two pushes everything below to the bottom. */
.nav-note {
  margin: auto 0 0;
  padding: var(--space-3) var(--space-3) var(--space-1);
}

.nav-divider {
  width: 100%;
  margin: auto 0 var(--space-2);
  border: 0;
  border-top: 1px solid var(--divider);
}

.nav-note + .nav-divider {
  margin-top: var(--space-1);
}

@media (hover: hover) {
  .nav-link:not(.is-active):not(.nav-main):hover {
    background: var(--hover);
    color: var(--text);
  }

  .nav-link.is-active:hover {
    color: var(--text);
  }

  .nav-main:hover {
    background: var(--accent-hover);
    color: var(--on-accent);
  }
}
</style>
