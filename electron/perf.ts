import fs from 'fs'
import path from 'path'

// Açılış ölçümü: monotonic saat (process başlangıcından ms) ile aşama süreleri; açılış türü yalnızca güvenilir şekilde belirlenebiliyorsa yazılır.
export type BootType = 'first' | 'after-update' | 'after-reboot' | 'normal' | 'unknown'
export type RunMode = 'portable' | 'installed' | 'dev' | 'unknown'
export interface Boot { at: number; ver: string; type: BootType; stages: Record<string, number>; total: number; mode?: RunMode }
const file = (dir: string) => path.join(dir, 'boot-times.json')
const TYPES: BootType[] = ['first', 'after-update', 'after-reboot', 'normal', 'unknown']
export function loadBoots(dir: string): Boot[] {
  try {
    const v = JSON.parse(fs.readFileSync(file(dir), 'utf8')); if (!Array.isArray(v)) return []
    return v.filter(b => b && Number.isFinite(b.at)).map((b: any): Boot => b.stages
      ? { at: b.at, ver: String(b.ver ?? ''), mode: ['portable', 'installed', 'dev'].includes(b.mode) ? b.mode : undefined, type: TYPES.includes(b.type) ? b.type : 'unknown', stages: Object.fromEntries(Object.entries(b.stages as Record<string, number>).filter(([, x]) => Number.isFinite(x))), total: Number(b.total) || 0 }
      : { at: b.at, ver: '', type: 'unknown', stages: { ready: Number(b.ready) || 0, interactive: Number(b.interactive) || 0 }, total: Number(b.interactive) || 0 }).slice(-20) // eski biçim (v0.1.7)
  } catch { return [] }
}
// Önceki açılıştan sonra sistem yeniden başlatıldıysa "after-reboot". Windows Hızlı Başlatma ile kapat-aç, yeniden başlatma sayılmayabilir (os.uptime sıfırlanmaz).
// Öncelik: ilk kayıt > sürüm değişti (güncelleme sonrası) > sistem yeniden başladı > normal
export function classify(prevAt: number | null, osBootMs: number | null, prevVer?: string, ver?: string): BootType {
  if (prevAt === null) return 'first'
  if (prevVer && ver && prevVer !== ver) return 'after-update'
  return osBootMs === null ? 'unknown' : prevAt < osBootMs ? 'after-reboot' : 'normal'
}
export function addBoot(dir: string, ver: string, osBootMs: number | null, stages: Record<string, number>, now = Date.now(), mode: RunMode = 'unknown'): Boot[] {
  const list = loadBoots(dir), prev = list[list.length - 1], total = Math.round(stages.interactive ?? 0)
  const b: Boot = { at: now, ver, mode, type: classify(prev ? prev.at : null, osBootMs, prev?.ver, ver), stages: Object.fromEntries(Object.entries(stages).map(([k, v]) => [k, Math.round(v)])), total }
  const out = [...list, b].slice(-20); try { const f = file(dir), tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(out)); fs.renameSync(tmp, f) } catch { /* yazılamadı */ } return out
}
const agg = (xs: number[]) => xs.length ? { n: xs.length, min: Math.min(...xs), avg: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length), max: Math.max(...xs) } : null
export function summarize(list: Boot[]) {
  const by = (t: BootType) => list.filter(b => b.type === t)
  return { last: list[list.length - 1] ?? null, first: by('first')[0] ?? null, lastAfterUpdate: by('after-update').slice(-1)[0] ?? null, lastNormal: by('normal').slice(-1)[0] ?? null, lastAfterReboot: by('after-reboot').slice(-1)[0] ?? null,
    normal: agg(by('normal').map(b => b.total)), afterReboot: agg(by('after-reboot').map(b => b.total)), count: list.length }
}
// Portable sürüm: EXE her açılışta geçici klasöre çıkarılır; bu süre Electron süreci başlamadan ÖNCE geçtiği için uygulamanın kendi süreleri onu içermez.
// Çıkarma klasörünün oluşturulma zamanı (birthtime) ile süreç oluşturulma zamanı arasındaki fark = paketten çıkarma süresi. Makul değilse (belirsiz) null döner.
export function portableTimes(dirBirthMs: number | null, processCreateMs: number | null, nowMs: number): { extract: number; launchTotal: number } | null {
  if (dirBirthMs === null || processCreateMs === null || !Number.isFinite(dirBirthMs) || !Number.isFinite(processCreateMs)) return null
  const launchTotal = nowMs - dirBirthMs, extract = processCreateMs - dirBirthMs
  if (launchTotal <= 0 || launchTotal > 10 * 60_000 || extract < -2000 || extract > launchTotal) return null // klasör eski bir çalıştırmadan kalmış olabilir: ölçüm kullanılmaz
  return { extract: Math.max(0, extract), launchTotal }
}
export function modeSummary(list: Boot[]) {
  const p = list.filter(b => b.mode === 'portable' && Number.isFinite(b.stages.portableExtract)), avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null)
  return { portableN: p.length, extractAvg: avg(p.map(b => b.stages.portableExtract)), launchTotalAvg: avg(p.filter(b => Number.isFinite(b.stages.launchTotal)).map(b => b.stages.launchTotal)), launchTotalMax: p.length ? Math.max(...p.map(b => b.stages.launchTotal ?? 0)) : null }
}
