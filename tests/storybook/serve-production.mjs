import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'

const { hostname, pathname, port } = new URL(process.argv[2])
const documentRoot = mkdtempSync(join(tmpdir(), 'pudelkowo-deployment-'))
process.once('exit', () =>
  rmSync(documentRoot, { recursive: true, force: true }),
)
const outDir = join(documentRoot, pathname)
if (process.argv[3] === '--build') {
  await build({ build: { outDir, emptyOutDir: true } })
} else {
  cpSync('dist', outDir, { recursive: true })
}

await preview({
  configFile: false,
  appType: 'mpa',
  build: { outDir: documentRoot },
  preview: { host: hostname, port: Number(port), strictPort: true },
})
