import fs from 'fs'
import path from 'path'

// Arayüz hata günlüğü: kullanıcı sorunlarını teşhis için; boyutu sınırlıdır (256 KB, bir önceki dosya .old olarak tutulur) ve yalnızca yerelde kalır.
export const MAX = 256 * 1024
const clean = (s: unknown, n: number) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n)
export function line(kind: unknown, message: unknown, stack: unknown, now = Date.now()): string {
  const k = ['error', 'rejection', 'boundary'].includes(String(kind)) ? String(kind) : 'error'
  return `${new Date(now).toISOString()} [${k}] ${clean(message, 400)}${stack ? '\n' + clean(stack, 1500) : ''}\n`
}
export function append(dir: string, kind: unknown, message: unknown, stack: unknown, now = Date.now()): boolean {
  try {
    fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, 'renderer.log')
    try { if (fs.statSync(f).size > MAX) fs.renameSync(f, f + '.old') } catch { /* dosya yok */ }
    fs.appendFileSync(f, line(kind, message, stack, now)); return true
  } catch { return false }
}
