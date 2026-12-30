import { Component } from 'react'
import { Ic } from './ui'

// Bir sayfada beklenmeyen bir hata olursa tüm uygulama kapanmaz/boş kalmaz: hata günlüğe yazılır ve “yeniden dene” sunulur.
export const logError = (kind: 'error' | 'rejection' | 'boundary', msg: string, stack?: string) => { try { void window.tank?.log(kind, msg, stack) } catch { /* yok say */ } }
export default class ErrorBoundary extends Component<{ children?: unknown; label?: string }, { err: Error | null }> {
  state: { err: Error | null } = { err: null }
  static getDerivedStateFromError(err: Error) { return { err } }
  componentDidCatch(err: Error) { logError('boundary', `${this.props.label ?? 'sayfa'}: ${err.message}`, err.stack) }
  render() {
    if (!this.state.err) return this.props.children as never
    return <div className="empty2 err" role="alert"><Ic n="warn" size={30} /><b>Bu bölüm beklenmedik bir hata verdi</b><p>Diğer bölümler çalışmaya devam ediyor; verilerin etkilenmedi. Hata ayrıntıları yerel günlüğe yazıldı.</p>
      <button className="btn g" onClick={() => this.setState({ err: null })}>Tekrar dene</button></div>
  }
}
