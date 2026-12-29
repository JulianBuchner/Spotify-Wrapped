/**
 * The shared icon list of all apps (24 px grid, stroke = currentColor, 2 px, round ends). A missing
 * icon is added here, not to one app. Plain data rendered as SVG elements, no v-html. Filled shapes
 * set `fill: 'currentColor', stroke: 'none'`.
 */

export interface IconNode {
  tag: 'path' | 'circle' | 'rect'
  attrs: Record<string, string | number>
}

const p = (d: string, extra: Record<string, string | number> = {}): IconNode => ({
  tag: 'path',
  attrs: { d, ...extra },
})
const c = (cx: number, cy: number, r: number, extra: Record<string, string | number> = {}) =>
  ({ tag: 'circle', attrs: { cx, cy, r, ...extra } }) as IconNode
const r = (x: number, y: number, width: number, height: number, rx = 2) =>
  ({ tag: 'rect', attrs: { x, y, width, height, rx } }) as IconNode

const FILLED = { fill: 'currentColor', stroke: 'none' }
const HEART =
  'M12 20.5l-1.3-1.2C6 15 3 12.2 3 8.8A4.8 4.8 0 0 1 7.8 4c1.6 0 3.2.8 4.2 2 1-1.2 2.6-2 4.2-2A4.8 4.8 0 0 1 21 8.8c0 3.4-3 6.2-7.7 10.5z'

export const ICONS = {
  chart: [p('M4 20V10M10 20V4M16 20v-7M22 20H2')],
  settings: [
    c(12, 12, 3),
    p(
      'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
    ),
  ],
  plus: [p('M12 5v14M5 12h14')],
  minus: [p('M5 12h14')],
  search: [c(11, 11, 7), p('m20 20-3.5-3.5')],
  check: [p('M5 12.5l4.5 4.5L19 7.5')],
  select: [r(4, 4, 16, 16, 4), p('m8.5 12.2 2.4 2.4 4.6-5')],
  'chevron-left': [p('M15 5l-7 7 7 7')],
  'chevron-right': [p('m9 5 7 7-7 7')],
  'chevron-down': [p('m6 9 6 6 6-6')],
  'chevron-up': [p('m18 15-6-6-6 6')],
  close: [p('M6 6l12 12M18 6L6 18')],
  menu: [p('M4 7h16M4 12h16M4 17h16')],
  trash: [p('M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6')],
  edit: [p('M12 20h9'), p('M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z')],
  refresh: [
    p('M21 4v6h-6M3 20v-6h6'),
    p('M5.1 9a7.5 7.5 0 0 1 12.4-2.8L21 10M3 14l3.5 3.8A7.5 7.5 0 0 0 18.9 15'),
  ],
  drag: [
    c(9, 6, 1.4, FILLED),
    c(15, 6, 1.4, FILLED),
    c(9, 12, 1.4, FILLED),
    c(15, 12, 1.4, FILLED),
    c(9, 18, 1.4, FILLED),
    c(15, 18, 1.4, FILLED),
  ],
  'arrow-up': [p('M12 19V5M5 12l7-7 7 7')],
  'arrow-down': [p('M12 5v14M19 12l-7 7-7-7')],
  'arrow-left': [p('M19 12H5M12 19l-7-7 7-7')],
  'arrows-x': [p('M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4')],
  'arrows-y': [p('M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4')],
  more: [c(5, 12, 1.8, FILLED), c(12, 12, 1.8, FILLED), c(19, 12, 1.8, FILLED)],
  'external-link': [
    p('M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'),
    p('M15 3h6v6M10 14 21 3'),
  ],
  info: [c(12, 12, 9), p('M12 11v5M12 8h.01')],
  alert: [
    p('M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z'),
    p('M12 9v4M12 17h.01'),
  ],
  sun: [
    c(12, 12, 4),
    p(
      'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41',
    ),
  ],
  moon: [p('M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z')],
  monitor: [r(2, 3, 20, 14), p('M8 21h8M12 17v4')],
  calendar: [r(3, 4, 18, 18), p('M16 2v4M8 2v4M3 10h18')],
  filter: [p('M3 5h18M6 12h12M10 19h4')],
  list: [p('M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01')],
  upload: [p('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'), p('M17 8l-5-5-5 5M12 3v12')],
  undo: [p('M3 7v6h6'), p('M21 17a9 9 0 0 0-15-6.7L3 13')],
  eye: [p('M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z'), c(12, 12, 3)],
  heart: [p(HEART)],
  'heart-filled': [p(HEART, FILLED)],
  hanger: [
    p('M9.5 7.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1 1-1.1 1.8v.5'),
    p('M12 12 3.6 17.2a1 1 0 0 0 .5 1.8h15.8a1 1 0 0 0 .5-1.8z'),
  ],
  outfit: [r(3, 3, 11, 18, 2), r(17, 3, 4, 8, 1.5), r(17, 14, 4, 7, 1.5)],
  pipette: [
    p('M4 20l1-4 8.5-8.5 3 3L8 19z'),
    p('M11.5 5.5l7 7M14 8l2.8-2.8a2.1 2.1 0 0 1 3 3L17 11'),
  ],
  star: [p('M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z')],
  archive: [r(3, 4, 18, 5, 1.5), p('M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4')],
  draft: [r(3, 5, 18, 14, 2), c(8.5, 10, 1.5), p('m4 17 5-4 3 2.5L16 11l5 5')],
  camera: [
    p('M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z'),
    c(12, 13, 3.5),
  ],
  images: [r(7, 3, 14, 14, 2), p('M17 21H5a2 2 0 0 1-2-2V7M8 15l4-4 3 3 2-2 4 4')],
  grid: [
    r(4, 4, 6.5, 6.5, 1),
    r(13.5, 4, 6.5, 6.5, 1),
    r(4, 13.5, 6.5, 6.5, 1),
    r(13.5, 13.5, 6.5, 6.5, 1),
  ],
  fit: [p('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5')],
  waves: [
    p(
      'M2 7c3.3-2.7 6.7-2.7 10 0s6.7 2.7 10 0M2 12.5c3.3-2.7 6.7-2.7 10 0s6.7 2.7 10 0M2 18c3.3-2.7 6.7-2.7 10 0s6.7 2.7 10 0',
    ),
  ],
  record: [c(12, 12, 9), c(12, 12, 2.5), p('M12 6.5A5.5 5.5 0 0 1 17.5 12')],
  bubbles: [c(8.5, 9, 5.5), c(18, 7, 3), c(16.5, 16.5, 4)],
  crop: [p('M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14')],
  rotate: [p('M20 4v6h-6'), p('M19.5 10A8 8 0 1 0 20 14')],
  copy: [r(9, 9, 12, 12), p('M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1')],
  download: [p('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'), p('M7 10l5 5 5-5M12 15V3')],
  cart: [c(9, 20, 1.3), c(18, 20, 1.3), p('M2 3h3l2.7 12.5h11L21 7H6')],
  tag: [p('M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z'), c(8, 8, 1.2, FILLED)],
  merge: [
    p('M6 3v4a5 5 0 0 0 5 5h2a5 5 0 0 1 5 5v4M18 3v4a5 5 0 0 1-3 4.6M6 21v-4a5 5 0 0 1 3-4.6'),
  ],
  hub: [p('m3 11 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z')],
  boxes: [r(3, 3, 8, 10, 1.5), r(14, 3, 7, 5, 1.5), r(14, 11, 7, 10, 1.5), r(3, 16, 8, 5, 1.5)],
  book: [
    p('M5 19.5V5a2 2 0 0 1 2-2h12v18H6.5A1.5 1.5 0 0 1 5 19.5zM5 19.5A1.5 1.5 0 0 1 6.5 18H19'),
  ],
  clock: [c(12, 12, 9), p('M12 7v5l3.5 2')],
  blocks: [r(3, 11, 10, 10, 1.5), r(14, 3, 7, 7, 1.5), p('M17 14v4a3 3 0 0 1-1 2.2')],
  page: [r(3, 4, 18, 16, 2), p('M3 9h18')],
  circle: [c(12, 12, 8.5)],
  'circle-half': [c(12, 12, 8.5), p('M12 3.5a8.5 8.5 0 0 1 0 17z', FILLED)],
  'circle-check': [c(12, 12, 8.5), p('m8.3 12.3 2.6 2.6 4.8-5.2')],
  globe: [c(12, 12, 9), p('M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18')],
  palette: [
    p(
      'M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2 0-1.5-1-1.5-1-2.5s.9-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.5-4-8-9-8z',
    ),
    c(8, 10, 1, FILLED),
    c(12, 7.5, 1, FILLED),
    c(16, 9.5, 1, FILLED),
  ],
  'star-filled': [
    p('M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z', FILLED),
  ],
  // Categories of clothes and films.
  shirt: [p('M8 3 3 6l2 4.5 2-1V21h10V9.5l2 1L21 6l-5-3a4 4 0 0 1-8 0z')],
  trousers: [p('M6 3h12l1.5 18h-5L12 9.5 9.5 21h-5zM6 6.5h12')],
  jacket: [
    p(
      'M8.5 3 4 5.5 3 19h4V11M15.5 3 20 5.5 21 19h-4V11M7 21h10V8M7 21V8M8.5 3 12 7l3.5-4zM12 7v14',
    ),
  ],
  shoe: [
    p(
      'M3 8v9a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-1.5c0-1.8-1.4-2.7-3.2-3L14 11.5 10.5 7 8 9.5C6 10 4.2 9.5 3 8zM3 15h18',
    ),
  ],
  accessory: [p('M4 14a8 8 0 0 1 16 0zM3 14h18v4H3zM12 6V4')],
  work: [p('M4 16a8 8 0 0 1 16 0M2.5 16h19v3h-19zM9.5 8.5V13M14.5 8.5V13')],
  winter: [p('M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5')],
  sport: [p('M3 9v6M6 6.5v11M18 6.5v11M21 9v6M6 12h12')],
} satisfies Record<string, IconNode[]>

export type IconName = keyof typeof ICONS
