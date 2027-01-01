/**
 * All pages of this app. The frame is the parent route, the pages are its children and lazy loaded.
 * The addresses are those from before the redesign. `meta`: see src/router/index.ts.
 */
import type { RouteRecordRaw } from 'vue-router'
import SidebarFrame from '@/frames/sidebar/SidebarFrame.vue'
import '@/lib/oldSettings'

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: SidebarFrame,
    children: [
      {
        path: '',
        component: () => import('@/views/OverviewView.vue'),
        meta: { title: 'nav.overview' },
      },
      {
        path: 'recent',
        component: () => import('@/views/RecentView.vue'),
        meta: { title: 'nav.recent' },
      },
      {
        path: 'cloud',
        component: () => import('@/views/CloudView.vue'),
        meta: { title: 'nav.cloud' },
      },
      {
        path: 'record',
        component: () => import('@/views/RecordView.vue'),
        meta: { title: 'nav.record' },
      },
      {
        path: 'eras',
        component: () => import('@/views/ErasView.vue'),
        meta: { title: 'nav.eras' },
      },
      {
        path: 'genres',
        component: () => import('@/views/GenresView.vue'),
        meta: { title: 'nav.genres' },
      },
      {
        path: 'einstellungen',
        component: () => import('@/views/SettingsView.vue'),
        meta: { title: 'settings.title' },
      },
      {
        path: 'einstellungen/info',
        component: () => import('@/views/InfoView.vue'),
        meta: { title: 'info.title', back: '/einstellungen' },
      },
      { path: 'info', redirect: '/einstellungen/info' },
      {
        path: ':pathMatch(.*)*',
        component: () => import('@/views/NotFoundView.vue'),
        meta: { title: 'notFound.title', back: '/' },
      },
    ],
  },
]
