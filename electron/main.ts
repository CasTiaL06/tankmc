import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import os from 'os'
import path from 'path'
import * as settings from './settings'
import * as auth from './auth'
import { resolveDataDir } from './paths'
import * as game from './launcher'
import * as servers from './serverlist'
import { ping } from './mcping'
import * as mr from './modrinth'
import * as mi from './modinstall'
import * as news from './news'
import * as stats from './stats'
import { Downloads } from './downloads'
import * as up from './updater'
import * as gameopts from './gameopts'
import * as accounts from './accounts'
import * as ct from './content'
import * as jd from './javadetect'
import { planTarget } from './launchtarget'
import * as perf from './perf'
import * as sicons from './srvicons'
import * as ic from './imgcache'
import * as ft from './featured'
import * as rl from './runlock'
import * as rlog from './rlog'
import * as vm from './vermgr'
import { javaCheck } from './javacheck'
import { performance } from 'perf_hooks'
import * as pp from './profilepack'
import * as li from './loaderinfo'
import { PROVIDERS, providerFor, ContentProvider } from './provider'
import * as tr from './translate'
import { UPDATE_REPO } from './config'
import { readBody } from './fetchbytes'
import fs from 'fs'
import { spawn } from 'child_process'

// Taşınabilir sürüm: veri exe'nin yanındaki TankClient-Data klasöründe. Kurulumlu sürüm: %APPDATA%\TankClient.
// Eski TANKmc-Data / TANKmc verisi varsa kopyalanır (eskisi silinmez).
app.setName('TankClient')
const data = resolveDataDir({ portableDir: process.env.PORTABLE_EXECUTABLE_DIR, appData: app.getPath('appData') })
app.setPath('userData', data.dir)
// Tek örnek: aynı veri dizinine iki TankClient yazmasın (profil/ayar dosyalarının bozulmasını önler); ikinci başlatma mevcut pencereyi öne getirir
const single = app.requestSingleInstanceLock()
if (!single) app.quit()

let win: BrowserWindow
// İndirme merkezi: değişiklikler en fazla ~3 kez/sn arayüze iletilir
let dlPending = false
const dl = new Downloads(data.dir, () => { if (dlPending) return; dlPending = true; setTimeout(() => { dlPending = false; win?.webContents.send('downloads:update', dl.list()) }, 300) })
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 820, minHeight: 560, show: false, // ilk kare çizilmeden gösterilmez (siyah/boş pencere oluşmaz)
    backgroundColor: '#08080a', frame: false, title: 'TankClient',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  })
  if (app.isPackaged) win.loadFile(path.join(__dirname, '../dist/index.html'))
  else win.loadURL('http://localhost:5173')
  marks.windowCreated = performance.now()
  win.webContents.on('did-finish-load', () => { applyZoom(); marks.loaded = performance.now() })
  let shown = false
  const showWin = () => { if (shown) return; shown = true; marks.shown = performance.now(); win.show(); win.webContents.invalidate() }
  win.once('ready-to-show', () => { marks.readyToShow = performance.now(); showWin() })
  setTimeout(showWin, 4000) // güvenlik ağı: ready-to-show gelmezse pencere yine de gösterilir
  // Başka pencerelerin arkasında açılıp ilk kez öne gelen/küçültmeden dönen pencerede Chromium'un örtülü-pencere kareleri yenilenir (GPU hızlandırması açık kalır)
  win.on('restore', () => win.webContents.invalidate()); win.on('focus', () => win.webContents.invalidate())
  // Güvenlik: yeni pencere açılamaz, uygulama dışına gezinilemez, izin istekleri reddedilir
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e: { preventDefault(): void }, url: string) => { if (!(app.isPackaged ? url.startsWith('file://') : url.startsWith('http://localhost:5173'))) e.preventDefault() })
  win.webContents.session.setPermissionRequestHandler((_wc: unknown, _p: string, cb: (ok: boolean) => void) => cb(false))
}
// Özel başlık çubuğu: pencere denetimleri arayüzden yönetilir
ipcMain.handle('win:min', () => win.minimize())
ipcMain.handle('win:max', () => { if (win.isMaximized()) win.unmaximize(); else win.maximize() })
ipcMain.handle('win:close', () => win.close())
ipcMain.handle('auth:restore', async () => { const r = await auth.restore(); return r.user ? { ok: true, user: r.user } : { ok: false, error: r.notice ?? '' } })
ipcMain.handle('auth:login', async () => {
  try { return { ok: true, user: await auth.login(c => win.webContents.send('auth:code', c), t => win.webContents.send('auth:step', t)) } }
  catch (e) { return { ok: false, error: auth.friendly(e) } }
})
ipcMain.handle('auth:cancel', () => auth.cancelLogin())
ipcMain.handle('auth:logout', () => auth.logout())
ipcMain.handle('game:versions', async () => { try { return { ok: true, versions: await game.listVersions() } } catch (e) { return { ok: false, error: 'Sürüm listesi alınamadı: ' + (e as Error).message } } })
ipcMain.handle('game:play', async (_e, id: unknown, address: unknown, profileId: unknown) => {
  if (game.busy()) return { ok: false, error: 'Oyun zaten hazırlanıyor veya çalışıyor.' }
  const plan = planTarget(mi.loadAll(mctx()), { profileId, version: id }) // profil ile istek uyuşmuyorsa hiçbir şey başlatılmaz
  if (!plan.ok) return { ok: false, error: plan.error }
  const jc = await launchCheck(profileId, id); if (!jc.ok) return { ok: false, error: jc.message } // otomatik Java kapalıyken geçersiz/yetersiz Java ile başlatılmaz
  const version = plan.version, profileDir = plan.instId ? mi.profileDir(mctx(), plan.instId) : undefined, loader = plan.loader, loaderVersion = plan.loaderVersion, profileName = plan.name
  let cfg = settings.sanitize(settings.load(data.dir), maxRam())
  if (plan.instId) cfg = { ...cfg, ramMb: plan.ramMb ? Math.min(plan.ramMb, maxRam()) : cfg.ramMb, ...(plan.javaPath ? { javaAuto: false, javaPath: plan.javaPath } : {}) } // profile özel RAM ve Java ayarı genel ayarın yerine geçer
  let join: { host: string; port: number | null } | undefined
  if (address != null) {
    join = typeof address === 'string' ? servers.parseAddress(address) ?? undefined : undefined
    if (!join) return { ok: false, error: 'Geçersiz sunucu adresi.' }
  }
  // Görüş mesafesi (0 = oyunun kendi ayarı): her başlatmada oyun klasöründeki options.txt'ye yazılır
  if (cfg.renderDistance > 0) { try { gameopts.applyOptions(profileDir ?? (cfg.gameDir || path.join(data.dir, 'minecraft')), { renderDistance: String(cfg.renderDistance) }) } catch { /* yazılamadı: oyun yine başlar */ } }
  const acc = accounts.load(data.dir), offAcc = acc.active === 'ms' ? undefined : acc.offline.find(o => o.id === acc.active), off = offAcc ? { name: offAcc.name, uuid: offAcc.uuid } : undefined
  rl.setActive(plan.instId ?? null)
  const label = profileName ? `${profileName} · ${version}` : `Vanilla ${version}`; let started = 0
  const t = dl.start('game', `Minecraft ${version}${loader && loader !== 'vanilla' ? ' · ' + loader : ''}${profileName ? ' · ' + profileName : ''}`)
  void game.play(version, (ch, p) => {
    win.webContents.send(ch, p)
    const st = ch === 'game:state' ? (p as { state: string }).state : ''
    if (st === 'running') { started = Date.now(); try { os.setPriority(process.pid, os.constants.priority.PRIORITY_BELOW_NORMAL) } catch { /* izin yok */ } } // oyun CPU'yu daha rahat kullansın
    if (st === 'exited' || st === 'error') { rl.clearActive(); try { os.setPriority(process.pid, os.constants.priority.PRIORITY_NORMAL) } catch { /* yok say */ } }
    if ((st === 'exited' || st === 'error') && started) { stats.record(data.dir, { start: started, end: Date.now(), label, version }); started = 0 }
    if (st === 'running' && cfg.minimizeOnLaunch) win.minimize()
    if ((st === 'exited' || st === 'error') && win.isMinimized()) { win.restore(); win.focus() }
  }, cfg, join, profileDir, loader, t, off, loaderVersion)
  return { ok: true }
})

// Ayarlar: yalnızca doğrulanmış değerler diske yazılır. RAM üst sınırı = fiziksel bellek - 1 GB.
const maxRam = () => Math.min(32768, Math.max(2048, (Math.floor(os.totalmem() / 2 ** 30) - 1) * 1024))
ipcMain.handle('settings:get', () => ({ settings: settings.sanitize(settings.load(data.dir), maxRam()), maxRamMb: maxRam(), defaultGameDir: path.join(data.dir, 'minecraft') }))
// Windows ile başlat: yalnızca kurulumlu sürümde (portable EXE her açılışta geçici klasöre açıldığı için yolu kalıcı değildir)
const applyLogin = () => { try { if (app.isPackaged && data.mode === 'installed') app.setLoginItemSettings({ openAtLogin: settings.load(data.dir).startWithWindows }) } catch { /* ayar uygulanamadı */ } }
const applyZoom = () => { try { win.webContents.setZoomFactor(settings.sanitize(settings.load(data.dir), maxRam()).uiScale / 100) } catch { /* pencere yok */ } }
ipcMain.handle('settings:set', (_e, raw: unknown) => { const s = settings.sanitize(raw, maxRam()); settings.save(data.dir, s); applyZoom(); applyLogin(); return s })
ipcMain.handle('settings:pick', async (_e, kind: unknown) => {
  if (kind !== 'java' && kind !== 'folder') return null
  const r = await dialog.showOpenDialog(win, kind === 'java' ? { properties: ['openFile'], filters: [{ name: 'Java', extensions: ['exe'] }] } : { properties: ['openDirectory', 'createDirectory'] })
  return r.canceled ? null : r.filePaths[0]
})
// Sunucu listesi: diskte servers.json; durum bilgisi doğrudan sunucudan okunur (sahte sayı yok).
ipcMain.handle('servers:list', () => servers.load(data.dir))
const srvKey = (address: string) => { const a = servers.parseAddress(address); return a ? sicons.iconKey(a.host, a.port) : '' }
// Kayıtlı ikonlar: sunucu sorgusunu beklemeden, kartlar açılır açılmaz gösterilir
ipcMain.handle('servers:icons', () => { const out: Record<string, string> = {}; for (const s of servers.load(data.dir)) { const k = srvKey(s.address), v = k ? sicons.loadIcon(data.dir, k) : null; if (v) out[s.id] = v } return out })
ipcMain.handle('servers:save', (_e, raw: unknown) => {
  const old = servers.load(data.dir), l = servers.sanitizeList(raw); servers.save(data.dir, l)
  const keep = new Set(l.map(s => srvKey(s.address))); for (const s of old) { const k = srvKey(s.address); if (k && !keep.has(k)) sicons.removeIcon(data.dir, k) } // silinen sunucunun ikonu temizlenir
  return l
})
const pingCache = new Map<string, { at: number; p: Promise<unknown> }>()
// Aynı sunucu için 15 sn önbellek + eşzamanlı sorguların birleştirilmesi (sunucuya gereksiz yük bindirmez)
ipcMain.handle('servers:ping', async (_e, address: unknown) => {
  const a = typeof address === 'string' ? servers.parseAddress(address) : null
  if (!a) return { online: false, error: 'Geçersiz adres' }
  const key = `${a.host}:${a.port ?? ''}`, hit = pingCache.get(key)
  if (hit && Date.now() - hit.at < 15_000) return hit.p
  const p = ping(a.host, a.port).then(r => { if (r.online && r.favicon) sicons.saveIcon(data.dir, sicons.iconKey(a.host, a.port), r.favicon); return r }) // çevrimdışı sonuç mevcut ikonu silmez
  pingCache.set(key, { at: Date.now(), p }); if (pingCache.size > 60) pingCache.delete(pingCache.keys().next().value as string)
  return p
})
// Mod kütüphanesi (Modrinth). Ağ ve dosya işlemleri yalnızca ana süreçte yapılır; renderer'a ham erişim verilmez.
const h = (ch: string, fn: (...a: any[]) => unknown) => ipcMain.handle(ch, async (_e, ...a) => { try { return { ok: true, ...(await fn(...a) as object) } } catch (e) { return { ok: false, error: (e as Error).message, kind: (e as { kind?: string }).kind, list: (e as { list?: string[] }).list } } })
const free = (i: unknown) => rl.assertFree(String(i)) // oyun o profil için çalışırken/hazırlanırken dosya değişikliği yapılmaz
const mctx = () => ({ root: data.dir, api: { getJson: mr.getJson, postJson: mr.postJson, getBytes: (u: string) => mr.getBytes(u) } })
// Açıklama çevirisi: ücretsiz MyMemory servisi, önbellekli ve günlük sınırlı; olmazsa özgün metin gösterilir
const decode = (s: string) => s.replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const trn = tr.createTranslator(data.dir, async text => {
  const u = new URL('https://api.mymemory.translated.net/get'); u.searchParams.set('q', text); u.searchParams.set('langpair', 'Autodetect|tr')
  const r = await fetch(u, { headers: { 'User-Agent': mr.UA }, signal: AbortSignal.timeout(8000) })
  if (r.status === 429) return { quota: true }
  const j: any = await r.json().catch(() => ({})), t = String(j?.responseData?.translatedText ?? '')
  if (/MYMEMORY WARNING/i.test(t) || j?.quotaFinished === true || Number(j?.responseStatus) === 429) return { quota: true }
  return Number(j?.responseStatus) === 200 && t ? { text: decode(t) } : {}
})
const trOn = () => settings.load(data.dir).translate
const trList = async <T extends { desc: string }>(items: T[]) => { if (!trOn() || !items.length) return; const m = await trn.many(items.map(x => x.desc)); for (const x of items) x.desc = m.get(x.desc) ?? x.desc }
// Mod/paket işlemleri indirme merkezinde görevdir: ilerleme, hız ve iptal buradan yönetilir
const withTask = async (kind: 'mod' | 'pack', title: string, run: (c: mi.Ctx) => Promise<any>, name: (r: any) => string) => {
  const t = dl.start(kind, title)
  try {
    const r = await run({ root: data.dir, api: { getJson: mr.getJson, postJson: mr.postJson, getBytes: async (u: string, size?: number) => {
      t.expect(size ?? 0, 1); const b = await mr.getBytes(u, 300_000_000, { signal: t.signal, onBytes: n => t.bytes(n) }); t.fileDone(); return b } } })
    t.finish(name(r)); return r
  } catch (e) { t.fail(t.cancelled ? 'İptal edildi' : (e as Error).message); throw e }
}
// Otomatik güncelleme (GitHub Releases). İndirilen dosya SHA-256 ile doğrulanır; kurulum yalnızca kullanıcı onayıyla başlar.
interface UState { phase: 'idle' | 'checking' | 'uptodate' | 'available' | 'downloading' | 'ready' | 'error'; current: string; mode: 'portable' | 'installed'; repoSet: boolean; version?: string; notes?: string; prerelease?: boolean; canAuto?: boolean; page?: string; error?: string; file?: string }
let ust: UState = { phase: 'idle', current: app.getVersion(), mode: data.mode, repoSet: !!UPDATE_REPO }
let pendingUpdate: { release: up.Release; asset: up.Asset | null } | null = null
const setU = (p: Partial<UState>) => { ust = { ...ust, ...p }; win?.webContents.send('update:state', ust) }
const gh = async (u: string) => { const r = await fetch(u, { headers: { 'User-Agent': mr.UA, Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status === 404 ? 'Depo veya sürüm bulunamadı (depo herkese açık mı?)' : r.status === 403 ? 'GitHub istek sınırına ulaşıldı, biraz sonra tekrar dene' : `GitHub hatası (${r.status})`); return r }
async function checkUpdate() {
  if (!UPDATE_REPO) return setU({ phase: 'error', error: 'Güncelleme deposu tanımlı değil (README).' })
  if (ust.phase === 'downloading' || ust.phase === 'ready') return
  setU({ phase: 'checking', error: undefined })
  try {
    const cfg = settings.sanitize(settings.load(data.dir), maxRam())
    const r = await up.checkForUpdate({ repo: UPDATE_REPO, current: app.getVersion(), beta: cfg.betaUpdates, mode: data.mode }, { getJson: async u => (await gh(u)).json() })
    if (!r) { pendingUpdate = null; return setU({ phase: 'uptodate', version: undefined, canAuto: undefined }) }
    pendingUpdate = r; setU({ phase: 'available', version: r.release.version, notes: r.release.notes, prerelease: r.release.prerelease, canAuto: !!r.asset, page: r.release.page })
  } catch (e) { setU({ phase: 'error', error: (e as Error).message }) }
}
async function downloadUpdate() {
  const p = pendingUpdate
  if (!p || !p.asset || ust.phase !== 'available') throw new Error('İndirilecek güncelleme yok')
  const a = p.asset, t = dl.start('update', `TankClient ${p.release.version} güncellemesi`)
  setU({ phase: 'downloading', error: undefined })
  try {
    const want = await up.expectedHash(p.release, a, async u => (await gh(u)).text())
    t.expect(a.size, 1)
    const r = await fetch(a.url, { headers: { 'User-Agent': mr.UA }, signal: AbortSignal.any([AbortSignal.timeout(900000), t.signal]) })
    if (!r.ok) throw new Error(`İndirme hatası (${r.status})`)
    const buf = await readBody(r, n => t.bytes(n), 400_000_000)
    up.verifySha256(buf, want)
    // Portable: yeni EXE mevcut EXE'nin yanına; yazılamazsa (veya kurulumlu) veri klasöründeki updates altına
    const fallback = path.join(data.dir, 'updates', a.name); let dest = data.mode === 'portable' && process.env.PORTABLE_EXECUTABLE_DIR ? path.join(process.env.PORTABLE_EXECUTABLE_DIR, a.name) : fallback
    try { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, buf) } catch { dest = fallback; fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, buf) }
    t.fileDone(); t.finish(); setU({ phase: 'ready', file: dest })
  } catch (e) {
    const msg = t.cancelled ? 'Güncelleme indirmesi iptal edildi.' : (e as Error).message
    t.fail(msg); setU({ phase: 'available', error: msg })
  }
}
function applyUpdate() {
  const f = ust.file
  if (ust.phase !== 'ready' || !f || !fs.existsSync(f)) throw new Error('Hazır güncelleme yok')
  const env = { ...process.env }; for (const k of Object.keys(env)) if (k.startsWith('PORTABLE_EXECUTABLE')) delete env[k]
  spawn(f, [], { detached: true, stdio: 'ignore', env }).unref(); app.quit() // kurulumlu: kurulum sihirbazı, portable: yeni sürüm açılır
}
h('update:state', () => ({ state: ust }))
h('update:check', async () => { await checkUpdate(); return { state: ust } })
h('update:download', async () => { await downloadUpdate(); return { state: ust } })
h('update:apply', () => { applyUpdate(); return {} })
h('update:notes', () => { if (ust.page && ust.page.startsWith(`https://github.com/${UPDATE_REPO}/`)) void shell.openExternal(ust.page); return {} })
h('downloads:list', () => ({ tasks: dl.list() }))
h('downloads:cancel', (id: unknown) => ({ cancelled: dl.cancel(String(id)) }))
h('downloads:clear', () => { dl.clear(); return {} })
// ---- İçerik kaynakları, profil yönetimi, yükleyici bilgisi, içerik (shader/kaynak/veri paketi) ve paket güncelleme ----
const PROV: Record<string, ContentProvider> = { modrinth: { search: o => mr.search(o), detail: id => mr.projectDetail(id) } }
// ---- Sistem, Java ve kurulu sürümler (hepsi asenkron; arayüzü bloke etmez) ----
h('sys:info', () => ({ totalMb: Math.round(os.totalmem() / 1048576), freeMb: Math.round(os.freemem() / 1048576), cores: os.cpus().length, maxRamMb: maxRam() }))
let javaCache: { at: number; v: jd.JavaInfo[] } | null = null
h('java:detect', async (force: unknown) => {
  if (!force && javaCache && Date.now() - javaCache.at < 60_000) return { list: javaCache.v }
  const v = await jd.detect(process.env, [path.join(data.dir, 'minecraft', 'runtime'), path.join(settings.load(data.dir).gameDir || '', 'runtime')].filter(x => path.isAbsolute(x)))
  javaCache = { at: Date.now(), v }; return { list: v }
})
h('java:validate', async (p: unknown) => { const r = await jd.validate(p); if (!r.ok) throw new Error(r.error); return { info: r.info } })
h('java:required', async (mc: unknown) => ({ req: await game.javaRequirement(String(mc)) }))
// ---- Öne çıkan içerik: kalıcı liste + disk görsel önbelleği (açılışı/ana sayfayı bloke etmez) ----
const imgFetch: ic.Fetcher = async (url: string) => { const r = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': mr.UA } }); if (Number(r.headers.get('content-length') ?? 0) > ic.MAX_IMG) return { status: 413, buf: Buffer.alloc(0) }; return { status: r.status, buf: Buffer.from(await r.arrayBuffer()) } }
h('img:get', async (urls: unknown, fetchMissing: unknown) => ({ map: await ic.getMany(data.dir, Array.isArray(urls) ? urls : [], imgFetch, fetchMissing === true) }))
let featRefreshing = false
async function refreshFeatured() {
  if (featRefreshing) return; featRefreshing = true
  try { const r = await mr.search({ query: '', type: 'mod', sort: 'downloads' }), hits = ft.save(data.dir, r.hits.slice(0, 4)); if (hits.length) { void ic.getMany(data.dir, hits.flatMap(x => [x.icon, x.cover]), imgFetch, true); win?.webContents.send('featured:update', { hits, at: Date.now() }) } } catch { /* çevrimdışı: mevcut kopya kalır */ } finally { featRefreshing = false }
}
h('featured:get', () => { const c = ft.load(data.dir); if (ft.needsRefresh(c ? c.at : null)) void refreshFeatured(); return { hits: c?.hits ?? [], at: c?.at ?? 0 } })
const vdir = () => path.join(settings.load(data.dir).gameDir || path.join(app.getPath('userData'), 'minecraft'), 'versions')
h('versions:info', async () => {
  const insts = mi.loadAll(mctx()), ids = game.installedVersions(settings.load(data.dir).gameDir), out: { id: string; kind: string; mc: string; loader?: string; size: number; usedBy: string[] }[] = []
  for (const id of ids) { const e = vm.parseEntry(id); out.push({ ...e, size: await vm.dirSize(path.join(vdir(), id)), usedBy: vm.usedBy(insts, e) }) }
  return { list: out }
})
h('versions:plan', async (id: unknown) => ({ plan: await vm.plan(vdir(), String(id), mi.loadAll(mctx())) }))
h('versions:remove', async (id: unknown) => vm.remove(vdir(), String(id), mi.loadAll(mctx()), game.busy()))
// Başlatma ön kontrolü (arayüz butonu ve oyun başlatma aynı denetimi kullanır)
const launchCheck = async (profileId: unknown, version: unknown) => {
  const plan = planTarget(mi.loadAll(mctx()), { profileId, version }); if (!plan.ok) return { ok: false as const, code: 'target', message: plan.error }
  const cfg = settings.sanitize(settings.load(data.dir), maxRam()), auto = plan.javaPath ? false : cfg.javaAuto, path2 = plan.javaPath ?? cfg.javaPath
  let need: number | null = null; if (!auto) { try { need = (await game.javaRequirement(plan.version))?.major ?? null } catch { need = null } }
  return javaCheck({ auto, javaPath: path2, need, mc: plan.version, fromProfile: !!plan.javaPath }, jd.validate)
}
h('launch:check', async (profileId: unknown, version: unknown) => ({ check: await launchCheck(profileId, version) }))
h('game:installed', () => ({ ids: game.installedVersions(settings.load(data.dir).gameDir) }))
h('prov:list', () => ({ providers: PROVIDERS }))
h('mods:detail', (id: unknown, provider: unknown) => providerFor(provider, PROV).detail(String(id)))
h('mods:compat', (pid: unknown, kind: unknown, instId: unknown) => {
  const i = mi.loadAll(mctx()).find(x => x.id === instId)
  return mr.compatVersions({ pid: String(pid), kind: String(kind), mc: i?.mc, loader: i?.loader })
})
h('mods:changelog', (id: unknown) => mr.versionChangelog(String(id)))
// Açıklama çevirisi arka planda: yalnızca önbellekte olanlar anında döner, kalanlar çevrilip yazılır; en çok 24 metin
h('tr:many', async (list: unknown) => {
  if (!trOn() || !Array.isArray(list)) return { map: {} }
  const texts = [...new Set(list.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 600))].slice(0, 24)
  const m = texts.length ? await trn.many(texts) : new Map<string, string>(), map: Record<string, string> = {}
  for (const t of texts) { const v = m.get(t); if (v && v !== t) map[t] = v }
  return { map }
})
const cats = new Map<string, { at: number; v: string[] }>()
h('mods:categories', async (kind: unknown) => { const k = String(kind); const c = cats.get(k); if (c && Date.now() - c.at < 3600_000) return { categories: c.v }; const v = await mr.categories(k); cats.set(k, { at: Date.now(), v }); return { categories: v } })
const LH = new Set(['meta.fabricmc.net', 'meta.quiltmc.org', 'files.minecraftforge.net', 'maven.minecraftforge.net', 'maven.neoforged.net'])
const lget = async (u: string) => { const x = new URL(u); if (x.protocol !== 'https:' || !LH.has(x.hostname)) throw new Error('İzin verilmeyen adres'); const r = await fetch(u, { headers: { 'User-Agent': mr.UA }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`Yükleyici bilgisi alınamadı (${r.status})`); return r }
const lio = { getJson: async (u: string) => (await lget(u)).json(), getText: async (u: string) => (await lget(u)).text() }
const lk = (k: unknown) => { if (k !== 'fabric' && k !== 'quilt' && k !== 'forge' && k !== 'neoforge') throw new Error('Geçersiz yükleyici'); return k }
const gcache = new Map<string, { at: number; v: string[] }>()
h('loaders:games', async (k: unknown) => { const kind = lk(k), c = gcache.get(kind); if (c && Date.now() - c.at < 600_000) return { games: c.v }; const v = await li.supportedGames(kind, lio); gcache.set(kind, { at: Date.now(), v }); return { games: v } })
h('loaders:versions', async (k: unknown, mc: unknown) => ({ versions: await li.loaderVersions(lk(k), String(mc), lio) }))
h('prof:update', (id: unknown, patch: unknown) => mi.updateInstance(mctx(), String(id), (patch && typeof patch === 'object' ? patch : {}) as any))
h('prof:duplicate', (id: unknown) => mi.duplicateInstance(mctx(), String(id)))
h('prof:worlds', (id: unknown) => ({ worlds: ct.listWorlds(mctx(), String(id)) }))
h('prof:export', async (id: unknown, withSaves: unknown) => {
  const i = mi.loadAll(mctx()).find(x => x.id === id); if (!i) throw new Error('Profil bulunamadı')
  const r = await dialog.showSaveDialog(win, { defaultPath: `${i.name.replace(/[^\w.\- ]+/g, '_')}.zip`, filters: [{ name: 'TankClient profili', extensions: ['zip'] }] })
  if (r.canceled || !r.filePath) return { canceled: true }
  return { canceled: false, ...(await pp.exportProfile(mctx(), i.id, r.filePath, withSaves === true)) }
})
h('prof:import', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'TankClient profili', extensions: ['zip'] }] })
  if (r.canceled || !r.filePaths[0]) return { canceled: true }
  const x = await pp.importProfile(mctx(), r.filePaths[0]); return { canceled: false, instance: x.instance }
})
const ck = (k: unknown) => { if (k !== 'shader' && k !== 'resourcepack' && k !== 'datapack') throw new Error('Geçersiz içerik türü'); return k }
const w = (x: unknown) => (x == null || x === '' ? undefined : String(x))
h('cont:install', (i: unknown, k: unknown, p: unknown, v: unknown, wd: unknown) => (free(i), withTask('mod', 'İçerik kuruluyor…', c => ct.installContent(c, String(i), ck(k), String(p), w(v), w(wd)), () => 'İçerik kuruldu')))
h('cont:remove', (i: unknown, k: unknown, p: unknown, wd: unknown) => (free(i), ct.removeContent(mctx(), String(i), ck(k), String(p), w(wd))))
h('cont:check', (i: unknown) => ct.checkContentUpdates(mctx(), String(i)))
h('cont:update', (i: unknown, k: unknown, p: unknown, wd: unknown) => (free(i), withTask('mod', 'İçerik güncelleniyor…', c => ct.updateContent(c, String(i), ck(k), String(p), w(wd)), () => 'İçerik güncellendi')))
h('pack:check', (i: unknown) => mi.packCheck(mctx(), String(i)))
h('pack:update', (i: unknown, v: unknown) => (free(i), withTask('pack', 'Paket güncelleniyor…', c => mi.updatePack(c, String(i), w(v)), r => `Paket güncellendi: ${r.instance.name}`)))
h('pack:identify', (i: unknown) => mi.identifyMods(mctx(), String(i)))
h('stats:get', () => ({ stats: stats.summarize(stats.loadSessions(data.dir)) }))
h('news:get', async () => { const items = (await news.latest()).map(x => ({ ...x, desc: x.text })); await trList(items); return { news: items.map(({ desc, ...x }) => ({ ...x, text: desc })) } })
h('mods:search', async (o: unknown) => providerFor((o as { provider?: unknown })?.provider, PROV).search(o as any)) // çeviri sonuçları bekletmez: arayüz ayrıca 'tr:many' ister
h('mods:project', async (id: unknown) => { const r = await mr.project(String(id)); await trList([r.project]); return r })
h('mods:instances', () => ({ instances: mi.loadAll(mctx()) }))
h('mods:create', (n: unknown, mc: unknown, ld: unknown, lv: unknown) => mi.createInstance(mctx(), String(n), String(mc), String(ld), lv ? String(lv) : undefined))
h('mods:delete', (id: unknown) => mi.deleteInstance(mctx(), String(id)))
h('mods:versions', (k: unknown, p: unknown, i: unknown) => mi.listVersions(mctx(), k === 'pack' ? 'pack' : 'mod', String(p), i == null ? undefined : String(i)))
h('mods:install', (i: unknown, p: unknown, v: unknown) => (free(i), withTask('mod', 'Mod kuruluyor…', c => mi.installMod(c, String(i), String(p), v == null ? undefined : String(v)), r => `Mod: ${r.installed.join(', ') || 'zaten kurulu'}`)))
h('mods:uninstall', (i: unknown, p: unknown, force: unknown) => (free(i), mi.removeMod(mctx(), String(i), String(p), force === true)))
h('mods:toggle', (i: unknown, p: unknown, force: unknown) => (free(i), mi.toggleMod(mctx(), String(i), String(p), force === true)))
h('mods:check', (i: unknown) => mi.checkUpdates(mctx(), String(i)))
h('mods:update', (i: unknown, p: unknown) => (free(i), withTask('mod', 'Mod güncelleniyor…', c => mi.updateMod(c, String(i), String(p)), () => 'Mod güncellendi')))
h('mods:check1', (i: unknown, p: unknown) => mi.checkOne(mctx(), String(i), String(p)))
h('mods:change', (i: unknown, p: unknown, v: unknown) => (free(i), withTask('mod', 'Mod sürümü değiştiriliyor…', c => mi.changeVersion(c, String(i), String(p), v ? String(v) : undefined), r => `Mod: ${r.from} → ${r.to}`)))
h('mods:fsize', (i: unknown, p: unknown) => ({ size: mi.modFileSize(mctx(), String(i), String(p)) }))
h('prof:folder', async (i: unknown) => { const err = await shell.openPath(mi.modsFolder(mctx(), String(i))); if (err) throw new Error('Klasör açılamadı') })
h('mods:backfill', (i: unknown) => mi.backfillNeeds(mctx(), String(i)))
h('mods:installPack', (p: unknown, v: unknown) => withTask('pack', 'Mod paketi kuruluyor…', c => mi.installModpack(c, String(p), v == null ? undefined : String(v)), r => `Mod paketi: ${r.instance.name}`))
// Hesaplar: çevrimdışı hesap eklemek için sahiplik kanıtı olan (Minecraft sahibi) bir Microsoft oturumu şarttır
const accSave = (a: accounts.Accounts) => { accounts.save(data.dir, a); return { accounts: a } }
h('acc:list', () => ({ accounts: accounts.load(data.dir) }))
h('acc:add', async (name: unknown) => { if (!(await auth.ensureSession())) throw new Error('Çevrimdışı hesap eklemek için önce Minecraft sahibi bir Microsoft hesabıyla giriş yapmalısın.'); return accSave(accounts.add(accounts.load(data.dir), String(name))) })
h('acc:remove', (id: unknown) => accSave(accounts.remove(accounts.load(data.dir), String(id))))
h('acc:select', (id: unknown) => accSave(accounts.select(accounts.load(data.dir), String(id))))
h('auth:skin', async () => ({ skin: await auth.getSkin() }))
// Harici bağlantılar: yalnızca https, kimlik bilgisi yok, geçerli alan adı (onay penceresi arayüzde gösterilir)
ipcMain.handle('app:open', (_e, u: unknown) => { try { const x = new URL(String(u)); if (x.protocol === 'https:' && !x.username && !x.password && x.hostname.includes('.') && String(u).length <= 2000) void shell.openExternal(x.href) } catch { /* geçersiz */ } })
// Açılış süreleri ve bellek (gerçek ölçüm kullanıcının makinesinde)
let bootDone = false
ipcMain.handle('perf:mark', (_e, name: unknown) => {
  if (name !== 'firstFrame' && name !== 'interactive') return
  marks[name] = performance.now()
  if (name === 'interactive') { const ct = (process as unknown as { getCreationTime?: () => number | null }).getCreationTime?.(); if (typeof ct === 'number' && ct > 0) marks.sinceCreate = Date.now() - ct } // süreç oluşturulduktan sonra geçen gerçek süre
  if (name === 'interactive' && !bootDone) {
    bootDone = true; const bm = Date.now() - os.uptime() * 1000, now = Date.now()
    const mode: perf.RunMode = !app.isPackaged ? 'dev' : process.env.PORTABLE_EXECUTABLE_FILE ? 'portable' : 'installed'
    if (mode === 'portable') { // çıkarma klasörünün oluşturulma zamanı (Windows birthtime) ile süreç oluşturma zamanından paketten çıkarma süresi
      let birth: number | null = null; try { birth = fs.statSync(path.dirname(process.execPath)).birthtimeMs } catch { birth = null }
      const ct = (process as unknown as { getCreationTime?: () => number | null }).getCreationTime?.() ?? null, t = perf.portableTimes(birth, typeof ct === 'number' ? ct : null, now)
      if (t) { marks.portableExtract = t.extract; marks.launchTotal = t.launchTotal }
    }
    perf.addBoot(data.dir, app.getVersion(), Number.isFinite(bm) ? bm : null, marks, now, mode)
  }
})
h('perf:get', () => {
  const boots = perf.loadBoots(data.dir), mem = (app.getAppMetrics() as { type: string; memory: { workingSetSize: number } }[]).map(m => ({ type: m.type, mb: Math.round(m.memory.workingSetSize / 1024) }))
  return { boots, summary: { ...perf.summarize(boots), modes: perf.modeSummary(boots), mode: boots[boots.length - 1]?.mode ?? 'unknown' }, mem, totalMb: mem.reduce((a, b) => a + b.mb, 0), ver: app.getVersion() }
})
const marks: Record<string, number> = {}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus() } })
ipcMain.handle('log:renderer', (_e, kind: unknown, msg: unknown, stack: unknown) => { rlog.append(path.join(app.getPath('userData'), 'logs'), kind, msg, stack) })
app.whenReady().then(() => {
  if (!single) return
  marks.ready = performance.now()
  if (data.migrationError) dialog.showErrorBox('TankClient', `Eski veriler (TANKmc) yeni klasöre kopyalanamadı. Eski klasörün yerinde duruyor, hiçbir veri silinmedi.\n\n${data.migrationError}`)
  applyLogin()
  Menu.setApplicationMenu(null) // Alt tuşuyla açılan varsayılan menü çubuğu kaldırıldı
  createWindow()
  try { fs.rmSync(path.join(data.dir, 'updates'), { recursive: true, force: true }) } catch { /* yok say */ } // önceki güncelleme dosyaları
  setTimeout(() => { if (UPDATE_REPO && settings.load(data.dir).autoUpdate) void checkUpdate() }, 8000)
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
