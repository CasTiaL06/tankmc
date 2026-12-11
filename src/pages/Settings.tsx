import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Upd } from '../lib/useUpdate'
import type { Game } from '../lib/useGame'
import type { Target } from '../lib/useTarget'
import PageHead from '../components/PageHead'
import RamControl from '../components/RamControl'
import { Empty, Ic, Select, Skeleton, Slider, Tabs, Toggle } from '../components/ui'
import type { Opt } from '../components/ui'

const TABS = ['Oyun', 'Java', 'Klasörler', 'Görünüm', 'Launcher'] as const
type Tb = typeof TABS[number]
const RES = ['1280x720', '1600x900', '1920x1080', '2560x1440']
const Row = ({ t, s, children, col, wide }: { t: string; s?: ReactNode; children?: ReactNode; col?: boolean; wide?: boolean }) =>
  <div className={'set' + (col ? ' col' : '') + (wide ? ' wide' : '')}><div className="sttl">{t}{s && <small>{s}</small>}</div>{children}</div>
const mb = (n: number) => +(n / 1024).toFixed(1)

export default function Settings({ upd, g, t }: { upd: Upd; g: Game; t: Target }) {
  const api = window.tank?.settings
  const [tab, setTab] = useState<Tb>('Oyun')
  const [s, setS] = useState<AppSettings | null>(null), [maxRam, setMaxRam] = useState(16384), [defDir, setDefDir] = useState(''), [total, setTotal] = useState(16384)
  const [javas, setJavas] = useState<JavaInfo[] | null>(null), [need, setNeed] = useState<number | null>(null), [jerr, setJerr] = useState(''), [perf, setPerf] = useState<Extract<Awaited<ReturnType<NonNullable<typeof window.tank>['perf']['get']>>, { ok: true }> | null>(null)
  const timer = useRef<number>()
  useEffect(() => {
    api?.get().then(r => { setS(r.settings); setMaxRam(r.maxRamMb); setDefDir(r.defaultGameDir) })
    window.tank?.sys.info().then(r => { if (r.ok) setTotal(r.totalMb) })
    return () => clearTimeout(timer.current)
  }, [])
  useEffect(() => { if (tab === 'Java' && !javas) window.tank?.java.detect().then(r => setJavas(r.ok ? r.list : [])) }, [tab]) // yalnızca Java sekmesi açılınca, asenkron
  useEffect(() => { if (tab === 'Java' && t.r.mc) window.tank?.java.required(t.r.mc).then(r => setNeed(r.ok ? r.req?.major ?? null : null)) }, [tab, t.r.mc])
  useEffect(() => { if (tab === 'Launcher') window.tank?.perf.get().then(r => { if (r.ok) setPerf(r) }) }, [tab])
  if (!api) return <section className="view on"><PageHead title="Ayarlar" sub="Ayarlar yalnızca masaüstü uygulamasında kullanılabilir." /></section>
  if (!s) return <section className="view on"><PageHead title="Ayarlar" sub="Yükleniyor…" /><Skeleton h={90} r={14} /></section>
  const up = (p: Partial<AppSettings>) => { const n = { ...s, ...p }; setS(n); clearTimeout(timer.current); timer.current = window.setTimeout(() => { void api.set(n) }, 300) }
  const pickDir = async () => { const p = await api.pick('folder'); if (p) up({ gameDir: p }) }
  const useJava = (path: string) => { setJerr(''); up({ javaAuto: false, javaPath: path }) }
  const browse = async () => { const p = await api.pick('java'); if (!p) return; const r = await window.tank!.java.validate(p); if (r.ok) { setJavas(l => (l && !l.some(x => x.path === p) ? [...l, r.info] : l)); useJava(p) } else setJerr(r.error) }
  const cur = javas?.find(j => j.path === s.javaPath)
  const resList = RES.includes(s.resolution) ? RES : [s.resolution, ...RES]
  const resOpts: Opt[] = resList.map(r => ({ value: r, label: r.replace('x', '×') }))
  const gb = s.ramMb / 1024
  return (
    <section className="view on">
      <PageHead title="Ayarlar" sub="Değişiklikler otomatik kaydedilir ve sonraki oyun başlatmada uygulanır" />
      <Tabs tabs={TABS.map(x => [x, x] as [Tb, string])} value={tab} onChange={setTab} />
      <div className="pane on sgrid" key={tab}>
        {tab === 'Oyun' && <>
          <Row t="Ayrılan RAM" s={<>Tüm profillerde varsayılan olarak kullanılır. Bir profile <b>özel RAM</b> verdiysen o profil için bu değerin yerine o geçer (Kütüphane → profil → Düzenle).</>} col wide>
            <RamControl valueMb={s.ramMb} onChange={v => up({ ramMb: v })} totalMb={total} maxMb={maxRam} />
            <p className="st" style={{ margin: 0 }}>{gb >= 12 ? 'Çok yüksek RAM bazen çöp toplama duraklamalarını artırır; çoğu paket için 6–8 GB yeterlidir.' : 'Vanilla için 4–6 GB, büyük modlu profiller için 6–8 GB genelde yeterlidir.'}</p></Row>
          <Row t="Çözünürlük" s="Oyun penceresi boyutu"><Select value={s.resolution} options={resOpts} onChange={v => up({ resolution: v })} minWidth={150} /></Row>
          <Row t="Tam ekran" s="Oyunu tam ekran başlat"><Toggle on={s.fullscreen} onChange={v => up({ fullscreen: v })} label="Tam ekran" /></Row>
          <Row t="Görüş mesafesini TankClient yönetsin" s="Kapalıyken oyunun kendi ayarı kullanılır"><Toggle on={s.renderDistance > 0} onChange={v => up({ renderDistance: v ? 12 : 0 })} label="Görüş mesafesi" /></Row>
          {s.renderDistance > 0 && <Row t="Görüş mesafesi" s="Her başlatmada uygulanır; oyunda değiştirdiğin değerin üstüne yazılır. Vanilla en fazla 32 chunk destekler; daha uzağı için Mod Kütüphanesi’ndeki Uzak Görüş (LOD) modunu kullan." col wide>
            <div className="row" style={{ gap: 14 }}><Slider value={s.renderDistance} min={2} max={32} onChange={v => up({ renderDistance: v })} label="Görüş mesafesi" format={v => `${v} chunk`} /><b style={{ width: 84 }}>{s.renderDistance} chunk</b></div></Row>}</>}
        {tab === 'Java' && <>
          <Row t="Java’yı otomatik yönet" s="Önerilen: Minecraft sürümüne uygun Mojang Java’sı gerektiğinde indirilir ve kurulur."><Toggle on={s.javaAuto} onChange={v => up({ javaAuto: v })} label="Java’yı otomatik yönet" /></Row>
          <Row t="Seçili hedef için gereken Java" s={t.loading ? 'Yükleniyor…' : <>Minecraft {t.r.mc}{t.r.inst ? ` (${t.label})` : ''}</>}><b className="jneed">{need ? `Java ${need}` : '—'}</b></Row>
          {s.javaAuto && <Row t="Otomatik Java etkin" s={g.busy && g.prog ? `Şu an: ${g.prog.text}` : 'Java indirme ve kurulum durumu, oyun ilk kez başlatılırken alt çubukta ve İndirmeler sayfasında görünür.'} wide />}
          {!s.javaAuto && !s.javaPath && <div className="cmsg bad wide"><Ic n="warn" size={15} /><span>Otomatik Java kapalı ve elle Java seçilmedi; oyun başlatılamaz. Aşağıdan bir Java seç veya otomatik yönetimi aç.</span></div>}
          {!s.javaAuto && cur && need && cur.major < need && <div className="cmsg bad wide"><Ic n="warn" size={15} /><span>Seçili Java {cur.major}, Minecraft {t.r.mc} için yetersiz (Java {need} gerekir); oyun açılmayabilir.</span></div>}
          {!s.javaAuto && cur && need && cur.major > need && <div className="cmsg warn wide"><Ic n="info" size={15} /><span>Seçili Java {cur.major}, gereken sürümden ({need}) yeni; genelde çalışır ama garanti değildir.</span></div>}
          <div className="set col wide"><div className="sttl">Bilgisayarda algılanan Java kurulumları<small>Tarama arka planda yapılır; arayüz beklemez.</small></div>
            {javas === null && <><Skeleton h={54} r={12} /><Skeleton h={54} r={12} /></>}
            {javas && !javas.length && <Empty icon="box" title="Kurulu Java bulunamadı" text="Otomatik Java yönetimini kullanabilir veya java.exe dosyasını elle seçebilirsin." />}
            {javas?.map(j => { const sel = !s.javaAuto && s.javaPath === j.path, rec = need ? (j.major === need ? 'ok' : j.major < need ? 'old' : 'new') : ''; return (
              <div key={j.path} className={'jrow' + (sel ? ' sel' : '')}><div className="jmain"><b>Java {j.major} · {j.vendor}</b><small title={j.path}>{j.version} · {j.path}</small></div>
                {rec === 'ok' && <i className="bdg lt">Önerilen</i>}{rec === 'old' && <i className="bdg bad">Yetersiz</i>}{rec === 'new' && <i className="bdg">Daha yeni</i>}
                <button className={'btn sm' + (sel ? '' : ' g')} disabled={sel} onClick={() => useJava(j.path)}>{sel ? 'Kullanılıyor' : 'Kullan'}</button></div>) })}
            <div className="row" style={{ flexWrap: 'wrap' }}><button className="btn g" onClick={() => void browse()}><Ic n="folder" size={14} /> Elle seç ve doğrula…</button><button className="btn g" onClick={() => { setJavas(null); void window.tank?.java.detect(true).then(r => setJavas(r.ok ? r.list : [])) }}><Ic n="refresh" size={14} /> Yeniden tara</button></div>
            {jerr && <p className="rwarn">{jerr}</p>}{!s.javaAuto && s.javaPath && !cur && javas && <p className="st" style={{ margin: 0 }}>Seçili yol: {s.javaPath}</p>}</div></>}
        {tab === 'Klasörler' && <Row t="Minecraft klasörü" s="Yeni dosyalar buraya indirilir; mevcut dosyalar taşınmaz" col wide><div className="row"><input className="fi" type="text" readOnly title={s.gameDir || defDir} value={s.gameDir || defDir} aria-label="Minecraft klasörü" /><button className="btn g" onClick={pickDir}>Seç…</button>{s.gameDir && <button className="btn g" onClick={() => up({ gameDir: '' })}>Varsayılan</button>}</div></Row>}
        {tab === 'Görünüm' && <>
          <Row t="Arayüz boyutu" s="Windows ekran ölçeklendirmesine (%100/%125/%150) ek olarak uygulanır. Uygulama çok büyük veya küçük görünüyorsa değiştir; hemen uygulanır." col wide>
            <div className="row" style={{ gap: 14 }}><Slider value={s.uiScale} min={70} max={120} step={5} onChange={v => up({ uiScale: v })} label="Arayüz boyutu" format={v => `%${v}`} /><b style={{ width: 52 }}>%{s.uiScale}</b></div>
            <div className="seg">{[80, 90, 100, 110].map(v => <button type="button" key={v} className={s.uiScale === v ? 'on' : ''} onClick={() => up({ uiScale: v })}>%{v}{v === 90 ? ' (varsayılan)' : ''}</button>)}</div></Row>
          <Row t="Açıklamaları Türkçeye çevir" s="Minecraft haberleri ve paket açıklaması ücretsiz bir çeviri servisiyle (MyMemory) çevrilir; günlük sınırı vardır ve çeviri hatalı olabilir. Kapalıyken özgün metin gösterilir." wide><Toggle on={s.translate} onChange={v => up({ translate: v })} label="Çeviri" /></Row></>}
        {tab === 'Launcher' && <>
          <Row t="Otomatik güncelleme" s="Açılışta yeni sürüm olup olmadığını kontrol eder (GitHub Releases)"><Toggle on={s.autoUpdate} onChange={v => up({ autoUpdate: v })} label="Otomatik güncelleme" /></Row>
          <Row t="Beta sürümlerini dahil et" s="Önizleme (pre-release) sürümleri de önerilir"><Toggle on={s.betaUpdates} onChange={v => up({ betaUpdates: v })} label="Beta güncellemeler" /></Row>
          <Row t="Güncellemeler" s={upd.statusText}><button className="btn g" disabled={upd.state.phase === 'checking' || upd.state.phase === 'downloading' || !upd.state.repoSet} onClick={() => void upd.check()}>ŞİMDİ KONTROL ET</button></Row>
          <Row t="Oyun açılınca küçült" s="Oyun kapanınca launcher geri gelir"><Toggle on={s.minimizeOnLaunch} onChange={v => up({ minimizeOnLaunch: v })} label="Oyun açılınca küçült" /></Row>
          <Row t="Windows ile başlat" s={upd.state.mode === 'portable' ? 'Taşınabilir (portable) sürümde desteklenmez; kurulumlu sürümde çalışır' : 'Bilgisayar açılınca TankClient kendiliğinden başlar'}>{upd.state.mode === 'portable' ? <Toggle on={false} onChange={() => {}} label="Windows ile başlat" disabled /> : <Toggle on={s.startWithWindows} onChange={v => up({ startWithWindows: v })} label="Windows ile başlat" />}</Row>
          <Row t="Tanılama: bellek ve açılış süresi" s="Bu bilgisayarda ölçülen gerçek değerler (son 20 açılış). Hiçbir veri gönderilmez." col wide>
            {!perf && <Skeleton h={60} r={12} />}
            {perf && <><div className="chips"><span>Toplam bellek: {perf.totalMb} MB</span>{perf.mem.map((m, i) => <span key={i}>{m.type === 'Tab' ? 'Arayüz' : m.type === 'Browser' ? 'Ana süreç' : m.type === 'GPU' ? 'GPU' : m.type}: {m.mb} MB</span>)}</div>
              <div className="chips">{(['cold', 'warm'] as const).map(k => perf.summary[k] ? <span key={k}>{k === 'cold' ? 'Soğuk açılış (tahmini)' : 'Sıcak açılış'}: ort. {(perf.summary[k]!.avg / 1000).toFixed(1)} sn · en az {(perf.summary[k]!.min / 1000).toFixed(1)} · en çok {(perf.summary[k]!.max / 1000).toFixed(1)} ({perf.summary[k]!.n} ölçüm)</span> : null)}{!perf.boots.length && <span>Henüz açılış kaydı yok</span>}</div>
              <button className="btn g sm" style={{ alignSelf: 'flex-start' }} onClick={() => window.tank?.perf.get().then(r => { if (r.ok) setPerf(r) })}><Ic n="refresh" size={13} /> Yenile</button></>}</Row></>}
      </div>
    </section>
  )
}
