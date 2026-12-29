/** Hex tokens of tokens.css and accent.css for the *.spec.ts files. */
import { existsSync, readFileSync } from 'node:fs'

const css = ['tokens', 'accent']
  .map((name) => `src/styles/${name}.css`)
  // An app that gets its first accent has no accent.css yet (scripts/accent.ts).
  .filter((file) => existsSync(file))
  .map((file) => readFileSync(file, 'utf8'))
  .join('\n')
  .replace(/\/\*[\s\S]*?\*\//g, '')

/** `--name: #hex` pairs of every rule whose selector contains `selector`. */
function hexTokens(selector: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [, head, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!head!.includes(selector)) continue
    for (const [, name, value] of body!.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/g)) {
      out[name!] = value!
    }
  }
  return out
}

const root = hexTokens(':root')

export const themeTokens = {
  dark: root,
  light: { ...root, ...hexTokens("[data-theme='light']") },
}
