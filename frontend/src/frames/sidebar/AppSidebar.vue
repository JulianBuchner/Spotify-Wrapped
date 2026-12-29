<script setup lang="ts">
/** Sidebar from 1024 px, always open. */
import AppName from '@/components/shell/AppName.vue'
import NavList from './NavList.vue'
</script>

<template>
  <aside class="sidebar">
    <div class="sidebar-head"><AppName to="/" /></div>
    <NavList />
  </aside>
</template>

<style scoped>
.sidebar {
  position: sticky;
  top: 0;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  background: var(--surface);
  border-right: 1px solid var(--divider);
}

.sidebar-head {
  flex: none;
  padding: var(--space-3) var(--space-4) var(--space-1);
}
</style>
