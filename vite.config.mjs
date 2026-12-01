import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { bookDataFile, workspace } from './scripts/academy-book.mjs'
import { loadReaderBook } from './scripts/bilingual-book.mjs'

const originalPdf = resolve(workspace, 'ddd/Patterns,Principles and Practices of Domain-Driven Design.pdf')

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [
    tailwindcss(),
    {
      // The single browser bundle carries Lucide's client directive at its entry.
      name: 'hoist-lucide-client-directive',
      apply: 'build',
      transform: {
        filter: { id: /[\\/]lucide-react[\\/]dist[\\/]esm[\\/](?:Icon|context)\.mjs$/ },
        handler(code) {
          return { code: code.replace(/^"use client";$/m, ''), map: null }
        },
      },
    },
    {
      name: 'local-textbook',
      resolveId(id) {
        if (id === 'virtual:academy-book') return '\0' + id
      },
      load(id) {
        if (id !== '\0virtual:academy-book') return
        const hasOriginalPdf = existsSync(originalPdf)
        this.addWatchFile(bookDataFile)
        if (hasOriginalPdf) this.addWatchFile(originalPdf)
        this.addWatchFile(resolve(workspace, 'src/locales/zh-CN/source/translations.json'))
        this.addWatchFile(resolve(workspace, 'src/locales/zh-CN/source-reviewed.json'))
        return 'export default ' + JSON.stringify({ ...loadReaderBook(), hasOriginalPdf })
      },
      generateBundle() {
        if (!existsSync(originalPdf)) return
        this.emitFile({
          type: 'asset',
          fileName: 'book.pdf',
          source: readFileSync(originalPdf),
        })
      },
    },
    viteSingleFile(),
  ],
  build: {
    outDir: 'ddd/academy',
    reportCompressedSize: false,
    rolldownOptions: { output: { banner: '"use client";' } },
  },
})
