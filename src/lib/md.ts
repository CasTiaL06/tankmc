// Modrinth açıklamaları (markdown) için güvenli, küçük çözümleyici. HTML ve görseller atılır, bağlantılar yalnızca metin olarak kalır; hiçbir şey HTML olarak işlenmez.
export type Inline = { t: 'text' | 'b' | 'i' | 'code' | 'link'; v: string }
export type Block = { k: 'h'; level: number; v: Inline[] } | { k: 'p'; v: Inline[] } | { k: 'li'; v: Inline[] } | { k: 'code'; v: string }
export function inline(src: string): Inline[] {
  const s = src.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/<[^>]*>/g, '')
  const out: Inline[] = [], re = /\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\n]+)\*|`([^`]+)`|\[([^\]]+)\]\([^)]*\)/g; let last = 0, m: RegExpExecArray | null
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ t: 'text', v: s.slice(last, m.index) })
    if (m[1] ?? m[2]) out.push({ t: 'b', v: (m[1] ?? m[2]) as string }); else if (m[3]) out.push({ t: 'i', v: m[3] }); else if (m[4]) out.push({ t: 'code', v: m[4] }); else out.push({ t: 'link', v: m[5] })
    last = m.index + m[0].length
  }
  if (last < s.length) out.push({ t: 'text', v: s.slice(last) })
  return out.filter(x => x.v !== '')
}
export function mdBlocks(md: string, max = 200): Block[] {
  const out: Block[] = [], lines = md.replace(/\r/g, '').split('\n'); let para: string[] = [], code: string[] | null = null
  const flush = () => { if (para.length) { const v = inline(para.join(' ')); if (v.length) out.push({ k: 'p', v }); para = [] } }
  for (const raw of lines) {
    if (out.length >= max) break
    if (/^\s*```/.test(raw)) { if (code) { out.push({ k: 'code', v: code.join('\n').slice(0, 2000) }); code = null } else { flush(); code = [] } continue }
    if (code) { code.push(raw); continue }
    const h = /^(#{1,4})\s+(.*)$/.exec(raw), li = /^\s*(?:[-*+]|\d+\.)\s+(.*)$/.exec(raw)
    if (h) { flush(); const v = inline(h[2]); if (v.length) out.push({ k: 'h', level: h[1].length, v }) }
    else if (li) { flush(); const v = inline(li[1]); if (v.length) out.push({ k: 'li', v }) }
    else if (!raw.trim()) flush()
    else para.push(raw.trim())
  }
  flush(); return out.slice(0, max)
}
