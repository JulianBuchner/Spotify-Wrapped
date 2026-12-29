/** Writes public/favicon.svg from the mark and the standard accent (dark theme). */
import { writeFileSync } from 'node:fs'
import { faviconSvg } from '../src/lib/appMark.ts'
import { themeTokens } from '../src/styles/testTokens.ts'

writeFileSync('public/favicon.svg', faviconSvg(themeTokens.dark['--accent']!))
