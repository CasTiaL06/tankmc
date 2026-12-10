import { execFile } from 'child_process'
import fs from 'fs'
import path from 'path'

// Kurulu Java'ları bulur ve doğrular. Tamamı asenkrondur (java -version zaman aşımlıdır); arayüzü bloke etmez.
export interface JavaInfo { path: string; major: number; version: string; vendor: string }
export type Probe = (exe: string) => Promise<JavaInfo | null>

export function parseJavaVersion(out: string): Omit<JavaInfo, 'path'> | null {
  const m = /version "([^"]{1,40})"/.exec(out); if (!m) return null
  const v = m[1], parts = v.split(/[._+-]/), first = parseInt(parts[0], 10), major = first === 1 ? parseInt(parts[1], 10) : first
  if (!Number.isFinite(major) || major < 5 || major > 99) return null
  const vendor = /Temurin|Adoptium/i.test(out) ? 'Temurin' : /Zulu/i.test(out) ? 'Zulu' : /Corretto/i.test(out) ? 'Corretto' : /Microsoft/i.test(out) ? 'Microsoft' : /GraalVM/i.test(out) ? 'GraalVM' : /Semeru|OpenJ9/i.test(out) ? 'Semeru' : /Java\(TM\)/i.test(out) ? 'Oracle' : /OpenJDK/i.test(out) ? 'OpenJDK' : 'Java'
  return { major, version: v, vendor }
}
export const probeJava: Probe = exe => new Promise(resolve => {
  try { execFile(exe, ['-version'], { timeout: 5000, windowsHide: true, maxBuffer: 64 * 1024 }, (_e, so, se) => { const p = parseJavaVersion(String(se || so || '')); resolve(p ? { path: exe, ...p } : null) }) } catch { resolve(null) }
})
const kids = (d: string) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => path.join(d, e.name)) } catch { return [] } }
const VENDORS = ['Java', 'Eclipse Adoptium', 'Microsoft', 'Zulu', 'Amazon Corretto', 'BellSoft', 'Semeru', 'AdoptOpenJDK', 'Eclipse Foundation']
// Aranacak java.exe yolları: JAVA_HOME, PATH, yaygın kurulum klasörleri ve TankClient'ın kendi çalışma ortamları
export function candidates(env: NodeJS.ProcessEnv, extraDirs: string[] = []): string[] {
  const out: string[] = [], add = (p: string) => { if (p) out.push(p) }
  if (env.JAVA_HOME) add(path.join(env.JAVA_HOME, 'bin', 'java.exe'))
  for (const d of String(env.PATH ?? env.Path ?? '').split(path.delimiter)) if (d) add(path.join(d.replace(/"/g, ''), 'java.exe'))
  const roots = [env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramW6432, env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs')].filter(Boolean) as string[]
  for (const r of roots) for (const v of VENDORS) for (const k of kids(path.join(r, v))) add(path.join(k, 'bin', 'java.exe'))
  for (const d of extraDirs) for (const k of kids(d)) add(path.join(k, 'bin', 'java.exe'))
  return out
}
export async function detect(env: NodeJS.ProcessEnv, extraDirs: string[], probe: Probe = probeJava): Promise<JavaInfo[]> {
  const seen = new Set<string>(), list: string[] = []
  for (const c of candidates(env, extraDirs)) { let k = c.toLowerCase(); try { if (!fs.statSync(c).isFile()) continue; k = fs.realpathSync(c).toLowerCase() } catch { continue } if (!seen.has(k)) { seen.add(k); list.push(c) } }
  const found: JavaInfo[] = []; let i = 0
  await Promise.all(Array.from({ length: 4 }, async () => { while (i < list.length && i < 40) { const r = await probe(list[i++]); if (r) found.push(r) } }))
  const keys = new Set<string>()
  return found.filter(j => { const k = j.path.toLowerCase(); return keys.has(k) ? false : (keys.add(k), true) }).sort((a, b) => b.major - a.major || a.path.localeCompare(b.path))
}
// Elle seçilen dosya: java.exe/javaw.exe olmalı, var olmalı ve gerçekten Java olmalı
export async function validate(exe: unknown, probe: Probe = probeJava): Promise<{ ok: true; info: JavaInfo } | { ok: false; error: string }> {
  if (typeof exe !== 'string' || !exe || exe.length > 260) return { ok: false, error: 'Geçersiz dosya yolu' }
  if (!/[\\/]javaw?\.exe$/i.test(exe)) return { ok: false, error: 'Seçilen dosya java.exe değil' }
  try { if (!fs.statSync(exe).isFile()) return { ok: false, error: 'Dosya bulunamadı' } } catch { return { ok: false, error: 'Dosya bulunamadı' } }
  const info = await probe(exe); return info ? { ok: true, info } : { ok: false, error: 'Bu dosya çalışan bir Java gibi görünmüyor (java -version yanıt vermedi)' }
}
export type Fit = 'ok' | 'old' | 'newer'
// Minecraft'ın istediği Java sürümüne göre uygunluk: eski sürüm çalışmaz; yeni sürüm genelde çalışır ama garanti değildir
export const fit = (have: number, need: number): Fit => (have === need ? 'ok' : have < need ? 'old' : 'newer')
export function recommend(need: number, list: JavaInfo[]): JavaInfo | null { return list.find(j => j.major === need) ?? list.filter(j => j.major > need).sort((a, b) => a.major - b.major)[0] ?? null }
