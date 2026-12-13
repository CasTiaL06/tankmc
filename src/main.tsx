import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
// İlk görünür kare süresi (açılış tanılaması): açılış ekranı çizildikten hemen sonra işaretlenir
requestAnimationFrame(() => requestAnimationFrame(() => { void window.tank?.perf.mark('firstFrame') }))
createRoot(document.getElementById('root')!).render(<App />)
