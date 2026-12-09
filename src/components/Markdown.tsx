import { mdBlocks, Inline } from '../lib/md'

const run = (v: Inline[]) => v.map((x, i) => x.t === 'b' ? <b key={i}>{x.v}</b> : x.t === 'i' ? <i key={i}>{x.v}</i> : x.t === 'code' ? <code key={i}>{x.v}</code> : x.t === 'link' ? <u key={i}>{x.v}</u> : <span key={i}>{x.v}</span>)
export default function Markdown({ text }: { text: string }) {
  return <div className="md">{mdBlocks(text).map((b, i) => b.k === 'h' ? <h4 key={i}>{run(b.v)}</h4> : b.k === 'li' ? <div key={i} className="li">• {run(b.v)}</div> : b.k === 'code' ? <pre key={i}>{b.v}</pre> : <p key={i}>{run(b.v)}</p>)}</div>
}
