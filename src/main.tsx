import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { logError } from './components/ErrorBoundary'
window.addEventListener('error', e => logError('error', e.message, e.error?.stack))
window.addEventListener('unhandledrejection', e => logError('rejection', String((e.reason as Error)?.message ?? e.reason), (e.reason as Error)?.stack))
// İlk görünür kare süresi (açılış tanılaması): açılış ekranı çizildikten hemen sonra işaretlenir
requestAnimationFrame(() => requestAnimationFrame(() => { void window.tank?.perf.mark('firstFrame') }))
createRoot(document.getElementById('root')!).render(<App />)
