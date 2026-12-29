/**
 * Sets the standard accent of the app: writes src/styles/accent.css, each theme in the tone it can
 * read, and the favicon.
 *
 *   npm run accent -- "#a3d65c"
 */
import { writeFileSync } from 'node:fs'
import { isHexColor } from '../shared/color.ts'
import { accentTokens, type AccentBase } from '../src/lib/accent.ts'
import { faviconSvg } from '../src/lib/appMark.ts'
import { themeTokens } from '../src/styles/testTokens.ts'

const hex = process.argv[2]?.toLowerCase()
if (!isHexColor(hex)) throw new Error('Usage: npm run accent -- "#rrggbb"')

const dark = accentTokens(hex, 'dark', themeTokens.dark as AccentBase)
const light = accentTokens(hex, 'light', themeTokens.light as AccentBase)

writeFileSync(
  'src/styles/accent.css',
  `/*
 * Standard accent of this app, written by \`npm run accent\` from ${hex}. An own colour from the
 * settings overrides it (src/lib/accent.ts). src/styles/tokens.spec.ts checks the contrast.
 */

:root {
  --accent: ${dark['--accent']};
  /* Text and icons ON the accent. */
  --on-accent: ${dark['--on-accent']};
  /* The accent as text. */
  --accent-ink: ${dark['--accent-ink']};
  /* Active heart on a picture, in both themes the tone of the dark one. */
  --glass-accent: ${dark['--glass-accent']};
}

[data-theme='light'] {
  --accent: ${light['--accent']};
  --on-accent: ${light['--on-accent']};
  --accent-ink: ${light['--accent-ink']};
}
`,
)
writeFileSync('public/favicon.svg', faviconSvg(dark['--accent']))
console.log(`dark ${dark['--accent']}, light ${light['--accent']}`)
