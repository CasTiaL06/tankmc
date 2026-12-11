// Modrinth açıklamaları için güvenli Markdown çözümleyici. Hiçbir şey HTML olarak işlenmez: çıktı bir ağaçtır, React metin düğümü olarak çizer.
// Yalnızca https bağlantıları; görseller yalnızca güvenilir CDN'lerden; HTML etiketleri atılır (img/a/başlık/br yalnızca Markdown karşılığına çevrilir).
export type Inline =
  | { t: 'text' | 'b' | 'i' | 's' | 'code'; v: string }
  | { t: 'link'; v: string; href: string }
  | { t: 'img'; alt: string; src: string; href?: string }
export type Block =
  | { k: 'h'; level: number; v: Inline[] } | { k: 'p'; v: Inline[] } | { k: 'q'; v: Inline[] } | { k: 'li'; depth: number; ord?: number; v: Inline[] }
  | { k: 'code'; v: string } | { k: 'hr' } | { k: 'table'; head: Inline[][]; rows: Inline[][][] }

export const IMG_HOSTS = ['cdn.modrinth.com', 'cdn-raw.modrinth.com', 'raw.githubusercontent.com', 'user-images.githubusercontent.com', 'i.imgur.com', 'github.com']
export const TRUSTED_HOSTS = ['modrinth.com', 'www.modrinth.com', 'github.com', 'discord.gg', 'discord.com', 'ko-fi.com', 'patreon.com', 'www.patreon.com', 'buymeacoffee.com', 'www.buymeacoffee.com', 'crowdin.com']
export function safeUrl(u: string): string | null {
  if (typeof u !== 'string' || u.length > 2000) return null
  try { const x = new URL(u.trim()); return x.protocol === 'https:' && !x.username && !x.password && x.hostname.includes('.') ? x.href : null } catch { return null }
}
export const safeImg = (u: string): string | null => { const s = safeUrl(u); return s && IMG_HOSTS.includes(new URL(s).hostname) ? s : null }

// HTML → Markdown karşılığı (img, a, başlıklar, br, p); kalan etiketler atılır
function deHtml(s: string): string {
  return s.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi, (m, src) => `![${(/\balt\s*=\s*["']([^"']*)["']/i.exec(m)?.[1] ?? '')}](${src})`)
    .replace(/<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, h, t) => `[${String(t).replace(/<[^>]*>/g, '').trim() || h}](${h})`)
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, n, t) => `\n${'#'.repeat(Math.min(4, +n))} ${String(t).replace(/<[^>]*>/g, '')}\n`)
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|details|summary|center)>/gi, '\n').replace(/<(li)[^>]*>/gi, '\n- ').replace(/<\/?(td|th)[^>]*>/gi, ' | ')
    .replace(/<\/?[a-z][^>]*>/gi, '')
}
const RE = /\[!\[([^\]]*)\]\(([^)\s]*)[^)]*\)\]\(([^)\s]*)[^)]*\)|!\[([^\]]*)\]\(([^)\s]*)[^)]*\)|\[([^\]]*)\]\(([^)\s]*)[^)]*\)|\*\*(.+?)\*\*|__(.+?)__|~~(.+?)~~|\*([^*\n]+)\*|`([^`]+)`|(https:\/\/[^\s<>)\]"']+)/g
export function inline(src: string): Inline[] {
  const s = deHtml(src), out: Inline[] = []; let last = 0, m: RegExpExecArray | null
  const text = (v: string) => { if (v) out.push({ t: 'text', v }) }
  RE.lastIndex = 0
  while ((m = RE.exec(s))) {
    text(s.slice(last, m.index)); last = m.index + m[0].length
    if (m[2] !== undefined) { // bağlantılı görsel
      const img = safeImg(m[2]), href = safeUrl(m[3]); if (img) out.push({ t: 'img', alt: m[1], src: img, href: href ?? undefined }); else if (href && m[1]) out.push({ t: 'link', v: m[1], href }); else text(m[1])
    } else if (m[5] !== undefined) { // görsel
      const img = safeImg(m[5]), href = safeUrl(m[5]); if (img) out.push({ t: 'img', alt: m[4], src: img }); else if (href && m[4]) out.push({ t: 'link', v: m[4], href }); else text(m[4])
    } else if (m[7] !== undefined) { // bağlantı (boş metinli bağlantılar atılır)
      const href = safeUrl(m[7]); if (href && m[6].trim()) out.push({ t: 'link', v: m[6], href }); else if (m[6].trim()) text(m[6])
    } else if (m[8] ?? m[9]) out.push({ t: 'b', v: (m[8] ?? m[9]) as string }); else if (m[10]) out.push({ t: 's', v: m[10] }); else if (m[11]) out.push({ t: 'i', v: m[11] }); else if (m[12]) out.push({ t: 'code', v: m[12] })
    else if (m[13]) { const href = safeUrl(m[13]); if (href) out.push({ t: 'link', v: m[13].length > 60 ? m[13].slice(0, 57) + '…' : m[13], href }); else text(m[13]) }
  }
  text(s.slice(last)); return out
}
const cells = (l: string) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim()).slice(0, 12)
export function mdBlocks(md: string, max = 400): Block[] {
  const lines = deHtml(md.replace(/\r/g, '').slice(0, 60000)).split('\n'), out: Block[] = []; let para: string[] = [], code: string[] | null = null
  const flush = () => { if (para.length) { const v = inline(para.join(' ')); if (v.length) out.push({ k: 'p', v }); para = [] } }
  for (let i = 0; i < lines.length && out.length < max; i++) {
    const raw = lines[i]
    if (/^\s*```/.test(raw)) { if (code) { out.push({ k: 'code', v: code.join('\n').slice(0, 3000) }); code = null } else { flush(); code = [] } continue }
    if (code) { code.push(raw); continue }
    const h = /^(#{1,4})\s+(.*)$/.exec(raw), li = /^(\s*)(?:([-*+])|(\d+)\.)\s+(.*)$/.exec(raw), q = /^\s*>\s?(.*)$/.exec(raw)
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(raw)) { flush(); out.push({ k: 'hr' }) }
    else if (raw.includes('|') && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1] ?? '')) { // GFM tablosu
      flush(); const head = cells(raw).map(inline), rows: Inline[][][] = []; i += 2
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() && rows.length < 60) rows.push(cells(lines[i++]).map(inline)); i--
      out.push({ k: 'table', head, rows })
    }
    else if (h) { flush(); const v = inline(h[2]); if (v.length) out.push({ k: 'h', level: h[1].length, v }) }
    else if (li) { flush(); const v = inline(li[4]); if (v.length) out.push({ k: 'li', depth: Math.min(3, Math.floor(li[1].replace(/\t/g, '  ').length / 2)), ord: li[3] ? +li[3] : undefined, v }) }
    else if (q) { flush(); const v = inline(q[1]); if (v.length) out.push({ k: 'q', v }) }
    else if (!raw.trim()) flush()
    else para.push(raw.trim())
  }
  flush(); return out.slice(0, max)
}
const weight = (b: Block): number => b.k === 'code' ? Math.min(b.v.length, 400) : b.k === 'table' ? 300 : b.k === 'hr' ? 20 : b.v.reduce((n, x) => n + (x.t === 'img' ? 160 : x.v.length), 0) + 24
// Önizleme: yalnızca blok sınırlarında keser; Markdown yapısı hiçbir zaman ortadan bölünmez
export function mdPreview(blocks: Block[], budget: number): { blocks: Block[]; cut: boolean } {
  let n = 0; const out: Block[] = []
  for (const b of blocks) { const w = weight(b); if (out.length && n + w > budget) return { blocks: out, cut: true }; out.push(b); n += w }
  return { blocks: out, cut: false }
}
