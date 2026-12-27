import { build } from 'vite'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { output } = await build({
  configFile: false,
  build: {
    write: false,
    modulePreload: false,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const html = output.find((a) => a.fileName === 'index.html').source
const js = output.find((a) => a.isEntry).code
const css = output.find((a) => a.fileName.endsWith('.css')).source
const mark = await readFile('public/mark.svg', 'base64')
const result = html
  .replaceAll('/mark.svg', 'data:image/svg+xml;base64,' + mark)
  .replace(/<script type="module"[^>]+><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () => '<script type="module">' + js.replaceAll('</script', '<\\/script') + '</script></body>',
  )
assert(!result.includes('"/assets/'))
await mkdir('evidence', { recursive: true })
const notices = await readFile('public/third-party.txt', 'utf8')
await writeFile('evidence/in-the-way.html', result + '\n<!--\n' + notices + '-->\n')
