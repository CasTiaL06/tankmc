import fs from 'fs'
import zlib from 'zlib'

const T = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0 } return t })()
export const crc32 = (b: Buffer) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
// Küçük, bağımsız zip yazıcı (Zip64 yok: en fazla 65000 dosya / 4 GB). Dosyaları tek tek diske yazar, belleği şişirmez.
export class ZipWriter {
  private fd: number
  private off = 0
  private cd: Buffer[] = []
  private n = 0
  constructor(file: string) { this.fd = fs.openSync(file, 'w') }
  private w(b: Buffer) { fs.writeSync(this.fd, b); this.off += b.length }
  add(name: string, data: Buffer, store = false) {
    if (this.n >= 65000 || this.off + data.length > 4_000_000_000) throw new Error('Zip sınırı aşıldı (65000 dosya / 4 GB)')
    const nb = Buffer.from(name, 'utf8'), comp = store ? data : zlib.deflateRawSync(data), m = store ? 0 : 8, crc = crc32(data)
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(m, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nb.length, 26)
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(m, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(this.off, 42)
    this.w(lh); this.w(nb); this.w(comp); this.cd.push(ch, nb); this.n++
  }
  finish() {
    const start = this.off; for (const b of this.cd) this.w(b)
    const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(this.n, 8); e.writeUInt16LE(this.n, 10); e.writeUInt32LE(this.off - start, 12); e.writeUInt32LE(start, 16)
    this.w(e); fs.closeSync(this.fd)
  }
  abort() { try { fs.closeSync(this.fd) } catch { /* zaten kapalı */ } }
}
