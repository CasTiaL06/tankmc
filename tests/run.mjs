// TankClient test çalıştırıcı: `npm test` (Node 22.6+ gerekir; TypeScript doğrudan çalıştırılır, ek bağımlılık yok)
// Elektron modüllerinin geçici bir kopyasını (göreli içe aktarmalara .ts eklenmiş) oluşturup her test dosyasını ayrı süreçte çalıştırır.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-test-')), E = path.join(tmp, 'e'), T = path.join(tmp, 't')
fs.mkdirSync(E); fs.mkdirSync(T)
for (const f of fs.readdirSync(path.join(root, 'electron')).filter(x => x.endsWith('.ts'))) fs.writeFileSync(path.join(E, f), fs.readFileSync(path.join(root, 'electron', f), 'utf8').replace(/from '\.\/([a-z]+)'/g, "from './$1.ts'"))
const url = p => pathToFileURL(p).href, fwd = p => p.replaceAll('\\', '/')
const only = process.argv[2]
let pass = 0, fail = 0
for (const f of fs.readdirSync(path.join(root, 'tests')).filter(x => x.endsWith('.test.ts')).sort()) {
  if (only && !f.startsWith(only)) continue
  const src = fs.readFileSync(path.join(root, 'tests', f), 'utf8').replaceAll('@RU/', url(root) + '/').replaceAll('@E/', url(E) + '/').replaceAll('@R/', fwd(root) + '/')
  const file = path.join(T, f); fs.writeFileSync(file, src)
  const r = spawnSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', file], { encoding: 'utf8', timeout: 120000 })
  const ok = (r.stdout.match(/^OK /gm) ?? []).length
  if (r.status === 0) { pass += ok; console.log(`✓ ${f.padEnd(18)} ${ok} kontrol`) } else { fail++; console.log(`✗ ${f}\n${(r.stderr || r.stdout).split('\n').filter(l => !/^OK /.test(l)).slice(0, 12).join('\n')}`) }
}
fs.rmSync(tmp, { recursive: true, force: true })
console.log(`\n${pass} kontrol geçti, ${fail} dosya başarısız`)
process.exit(fail ? 1 : 0)
