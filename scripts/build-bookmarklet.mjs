// Placeholder until Task 7 builds the real bookmarklet.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
mkdirSync('src/web/generated', { recursive: true })
if (!existsSync('src/bookmarklet/bookmarklet.ts')) {
  writeFileSync('src/web/generated/bookmarklet.ts', "export const BOOKMARKLET_HREF = 'javascript:void(0)'\n")
}
