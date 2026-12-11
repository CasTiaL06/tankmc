// Arama sonuçları için sınırlı (adet + süre) önbellek: "bayat olanı hemen göster, güncelini arka planda getir"
export interface Entry<T> { v: T; at: number }
export class LruCache<T> {
  private m = new Map<string, Entry<T>>(); private max: number; private ttl: number
  constructor(max: number, ttl: number) { this.max = max; this.ttl = ttl }
  get(k: string, now = Date.now()): { v: T; fresh: boolean } | null { const e = this.m.get(k); if (!e) return null; if (now - e.at > this.ttl * 4) { this.m.delete(k); return null } this.m.delete(k); this.m.set(k, e); return { v: e.v, fresh: now - e.at < this.ttl } }
  set(k: string, v: T, now = Date.now()) { this.m.delete(k); this.m.set(k, { v, at: now }); while (this.m.size > this.max) this.m.delete(this.m.keys().next().value as string) }
  get size() { return this.m.size }
  clear() { this.m.clear() }
}
