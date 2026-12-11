import { useMemo } from 'react'
import { mdBlocks, mdPreview } from '../lib/md'
import type { Block, Inline } from '../lib/md'

const run = (v: Inline[], on: (u: string) => void) => v.map((x, i) => {
  if (x.t === 'b') return <b key={i}>{x.v}</b>
  if (x.t === 'i') return <i key={i}>{x.v}</i>
  if (x.t === 's') return <s key={i}>{x.v}</s>
  if (x.t === 'code') return <code key={i}>{x.v}</code>
  if (x.t === 'link') return <a key={i} className="mdlink" href={x.href} title={x.href} onClick={e => { e.preventDefault(); on(x.href) }}>{x.v}</a>
  if (x.t === 'img') { const im = <img className="mdi" alt={x.alt} src={x.src} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={e => { (e.currentTarget as unknown as HTMLElement).style.display = 'none' }} />; return x.href ? <a key={i} className="mdlink" href={x.href} title={x.href} onClick={e => { e.preventDefault(); on(x.href!) }}>{im}</a> : <span key={i}>{im}</span> }
  return <span key={i}>{x.v}</span>
})
// Güvenli Markdown görünümü. maxChars verilirse önizleme blok sınırında kesilir.
export default function Markdown({ text, maxChars, onLink }: { text: string; maxChars?: number; onLink: (url: string) => void }) {
  const { blocks, cut } = useMemo(() => { const b = mdBlocks(text); return maxChars ? mdPreview(b, maxChars) : { blocks: b, cut: false } }, [text, maxChars])
  const el = (b: Block, i: number) => b.k === 'h' ? <h4 key={i} className={'h' + b.level}>{run(b.v, onLink)}</h4>
    : b.k === 'li' ? <div key={i} className="li" style={{ marginLeft: b.depth * 16 }}><span className="bl">{b.ord ? b.ord + '.' : '•'}</span><span>{run(b.v, onLink)}</span></div>
    : b.k === 'q' ? <blockquote key={i}>{run(b.v, onLink)}</blockquote> : b.k === 'code' ? <pre key={i}>{b.v}</pre> : b.k === 'hr' ? <hr key={i} />
    : b.k === 'table' ? <div key={i} className="mdt"><table><thead><tr>{b.head.map((c, j) => <th key={j}>{run(c, onLink)}</th>)}</tr></thead><tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{run(c, onLink)}</td>)}</tr>)}</tbody></table></div>
    : <p key={i}>{run(b.v, onLink)}</p>
  return <div className={'md seltxt' + (cut ? ' cut' : '')}>{blocks.map(el)}</div>
}
export { mdBlocks }
