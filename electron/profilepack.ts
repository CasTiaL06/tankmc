import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { ZipWriter } from './zipwrite'
import { readZip } from './zip'
import { safeJoin } from './launchargs'
import { cleanInstance, commit, get, instDir, loadAll, lock } from './modinstall'
import type { Ctx, Instance } from './modinstall'

// Profil dışa/içe aktarma: tek bir .zip (profile.json + files/…). Dünyalar (saves) isteğe bağlıdır; günlükler ve geçici dosyalar hiç dahil edilmez.
const SKIP = new Set(['logs', 'crash-reports', '.cache', '.tc-update'])
const tick = () => new Promise<void>(r => setImmediate(r))
function* walk(dir: string, rel = ''): Generator<string> {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name
    if (e.isDirectory()) yield* walk(dir, r); else if (e.isFile()) yield r
  }
}
export async function exportProfile(c: Ctx, id: string, dest: string, withSaves: boolean) {
  const { i } = get(c, id), dir = instDir(c, id), z = new ZipWriter(dest); let files = 0, bytes = 0
  try {
    const meta = { format: 1, app: 'TankClient', name: i.name, mc: i.mc, loader: i.loader, loaderVersion: i.loaderVersion, ramMb: i.ramMb, mods: i.mods, content: i.content, packFiles: i.packFiles, pack: i.pack, icon: i.icon, biome: i.biome }
    z.add('profile.json', Buffer.from(JSON.stringify(meta, null, 2)))
    for (const rel of walk(dir)) {
      const top = rel.split('/')[0]
      if (top === 'saves' ? !withSaves : SKIP.has(top)) continue
      if (rel.endsWith('.part') || rel.endsWith('.tmp')) continue
      const data = fs.readFileSync(path.join(dir, rel)); z.add('files/' + rel, data, /\.(jar|zip|png|jpg|ogg|mrpack)$/i.test(rel)); files++; bytes += data.length
      if (files % 25 === 0) await tick()
    }
    z.finish(); return { files, bytes }
  } catch (e) { z.abort(); fs.rmSync(dest, { force: true }); throw e }
}
export const importProfile = (c: Ctx, file: string) => lock(async () => {
  if (fs.statSync(file).size > 700_000_000) throw new Error('Dosya çok büyük (en fazla 700 MB)')
  const entries = readZip(fs.readFileSync(file), 30000), pj = entries.find(e => e.name === 'profile.json')
  if (!pj) throw new Error('Geçerli bir TankClient profil dosyası değil')
  let meta: any; try { meta = JSON.parse(pj.read().toString('utf8')) } catch { throw new Error('Profil bilgisi okunamadı') }
  if (meta?.format !== 1) throw new Error('Desteklenmeyen profil dosyası sürümü')
  const l = loadAll(c); if (l.length >= 50) throw new Error('En fazla 50 profil oluşturulabilir')
  const inst = cleanInstance({ ...meta, id: crypto.randomUUID() }); if (!inst) throw new Error('Profil bilgileri geçersiz')
  const dir = instDir(c, inst.id); fs.mkdirSync(dir, { recursive: true })
  try {
    let n = 0
    for (const e of entries) {
      if (e.dir || !e.name.startsWith('files/')) continue
      const rel = e.name.slice(6); if (!rel || rel.includes('\\')) continue
      const dest = safeJoin(dir, rel); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, e.read()); n++
    }
    fs.mkdirSync(path.join(dir, 'mods'), { recursive: true })
    const has = (p: string) => fs.existsSync(path.join(dir, p)) || fs.existsSync(path.join(dir, p + '.disabled'))
    inst.mods = inst.mods.filter(m => has('mods/' + m.file))
    inst.content = inst.content?.filter(r => has(`${r.kind === 'datapack' ? `saves/${r.world}/datapacks` : r.kind === 'shader' ? 'shaderpacks' : 'resourcepacks'}/${r.file}`))
    if (!inst.content?.length) inst.content = undefined
    l.push(inst); commit(c, l); return { instance: inst as Instance, files: n }
  } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e }
})
