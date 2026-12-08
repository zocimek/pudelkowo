import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { preview } from 'vite'

const { hostname, pathname, port } = new URL(process.argv[2])
const documentRoot = mkdtempSync(join(tmpdir(), 'pudelkowo-deployment-'))
process.once('exit', () =>
  rmSync(documentRoot, { recursive: true, force: true }),
)
cpSync('dist', join(documentRoot, pathname), { recursive: true })

await preview({
  configFile: false,
  appType: 'mpa',
  build: { outDir: documentRoot },
  preview: { host: hostname, port: Number(port), strictPort: true },
})
