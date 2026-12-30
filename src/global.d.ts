type AuthResult = { ok: true; user: { name: string; uuid: string } } | { ok: false; error: string }
interface AppSettings { homeNews: boolean; homeUpdates: boolean; ramMb: number; resolution: string; fullscreen: boolean; javaAuto: boolean; javaPath: string; gameDir: string; minimizeOnLaunch: boolean; autoUpdate: boolean; betaUpdates: boolean; renderDistance: number; uiScale: number; translate: boolean; startWithWindows: boolean }
interface PingRes { online: boolean; players?: number; max?: number; version?: string; motd?: string; favicon?: string; latency?: number; error?: string }
interface SrvEntry { id: string; name: string; address: string; desc: string; fav: boolean }
interface ModHit { id: string; slug: string; title: string; desc: string; icon: string | null; author: string; downloads: number; follows: number; cats: string[]; loaders: string[]; cover: string | null; updated: string; type: string }
interface ProjVersion { id: string; number: string; name: string; type: 'release' | 'beta' | 'alpha'; date: string; downloads: number; changelog: string; mc: string[]; loaders: string[]; hasPack: boolean; deps: { projectId: string; type: string }[] }
interface ModProject { author: string; id: string; slug: string; type: string; title: string; desc: string; body: string; gallery: { url: string; title: string }[]; links: { label: string; url: string }[]; license: string; downloads: number; follows: number; client: string; server: string; loaders: string[]; categories: string[]; gameVersions: string[]; versions: ProjVersion[]; depNames: Record<string, string> }
type VKind = 'release' | 'snapshot' | 'pre' | 'rc' | 'old'
interface GameVer { id: string; kind: VKind; time: string }
interface LoaderVer { id: string; tag: string }
interface ContentRec { kind: 'shader' | 'resourcepack' | 'datapack'; projectId: string; versionId: string; title: string; version: string; file: string; icon: string | null; world?: string }
type OneCheck = { status: 'current' | 'update' | 'none' | 'unverified' | 'error'; local?: boolean; message?: string; kind?: string; latest?: { id: string; number: string; type: string; date: string }; missingDeps?: { projectId: string; title: string }[] }
type BootType = 'first' | 'after-update' | 'after-reboot' | 'normal' | 'unknown'
interface BootRec { at: number; ver: string; type: BootType; mode?: 'portable' | 'installed' | 'dev' | 'unknown'; stages: Record<string, number>; total: number }
interface InstalledVer { id: string; kind: 'vanilla' | 'loader'; mc: string; loader?: string; size: number; usedBy: string[] }
interface VerPlan { id: string; dirs: string[]; blockedBy: string[]; size: number; files: string[]; error?: string }
interface PerfSum { n: number; min: number; avg: number; max: number }
interface JavaInfo { path: string; major: number; version: string; vendor: string }
interface ProviderInfo { id: string; name: string; available: boolean; reason?: string }
interface PackCheck { current: { id: string; number: string }; latest: ModVersion | null; versions: ModVersion[] }
interface ModRec { projectId: string; versionId: string; title: string; version: string; file: string; icon: string | null; enabled: boolean; dep: boolean; pack?: boolean; needs?: string[] }
interface Inst { id: string; name: string; mc: string; loader: string; biome?: string; loaderVersion?: string; ramMb?: number; javaPath?: string; mods: ModRec[]; content?: ContentRec[]; packFiles?: string[]; icon?: string | null; forMc?: string; pack?: { projectId: string; versionId: string } }
interface PlayStats { totalMs: number; count: number; recent: { start: number; end: number; label: string; version: string }[]; top: { label: string; ms: number } | null }
interface DlTask { id: string; kind: 'game' | 'mod' | 'pack' | 'update'; title: string; state: 'active' | 'done' | 'error' | 'cancelled'; done: number; total: number; files: number; filesDone: number; speed: number; eta: number | null; startedAt: number; endedAt: number | null; error: string | null }
interface UpdateState { phase: 'idle' | 'checking' | 'uptodate' | 'available' | 'downloading' | 'ready' | 'error'; current: string; mode: 'portable' | 'installed'; repoSet: boolean; version?: string; notes?: string; prerelease?: boolean; canAuto?: boolean; page?: string; error?: string; file?: string }
interface NewsItem { title: string; version: string; type: string; text: string; image: string | null; date: string | null }
interface ModVersion { id: string; number: string; type: 'release' | 'beta' | 'alpha'; date: string; mc: string[]; loaders: string[] }
interface AccountsState { offline: { id: string; name: string; uuid: string }[]; active: string }
interface SkinData { dataUrl: string; slim: boolean }
interface ModUpdate { projectId: string; from: string; to: string }
type Rr<T = object> = ({ ok: true } & T) | { ok: false; error: string; kind?: 'network' | 'ratelimit' | 'notfound' | 'api' | 'dependents'; list?: string[] }
interface ModsApi {
  search(o: { query: string; type: string; mc?: string; loader?: string; category?: string; sort?: string; offset?: number; provider?: string }): Promise<Rr<{ total: number; hits: ModHit[] }>>
  detail(id: string, provider?: string): Promise<Rr<{ project: ModProject }>>
  compat(pid: string, kind: string, instId: string): Promise<Rr<{ versions: ProjVersion[]; total: number; recommended: string | null }>>
  changelog(id: string): Promise<Rr<{ changelog: string }>>
  categories(kind: string): Promise<Rr<{ categories: string[] }>>
  project(id: string): Promise<Rr<{ project: ModProject }>>
  instances(): Promise<Rr<{ instances: Inst[] }>>
  create(n: string, mc: string, ld: string, lv?: string): Promise<Rr<{ instance: Inst }>>
  remove(id: string): Promise<Rr>
  versions(kind: 'mod' | 'pack', p: string, i?: string): Promise<Rr<{ versions: ModVersion[]; recommended: string | null }>>
  install(i: string, p: string, v?: string): Promise<Rr<{ installed: string[]; instance: Inst }>>
  uninstall(i: string, p: string, force?: boolean): Promise<Rr<{ instance: Inst }>>
  toggle(i: string, p: string, force?: boolean): Promise<Rr<{ instance: Inst }>>
  check1(i: string, p: string): Promise<Rr<OneCheck>>
  change(i: string, p: string, v?: string): Promise<Rr<{ instance: Inst; installedDeps: string[]; from: string; to: string }>>
  backfill(i: string): Promise<Rr<{ instance: Inst; filled: number; failed: number; unknown: number }>>
  fsize(i: string, p: string): Promise<Rr<{ size: number | null }>>
  check(i: string): Promise<Rr<{ updates: ModUpdate[]; failed: number; unverified: number }>>
  update(i: string, p: string): Promise<Rr<{ instance: Inst }>>
  installPack(p: string, v?: string): Promise<Rr<{ instance: Inst }>>
  open(u: string): Promise<void>
}
interface Window { tank?: { platform: string; loaders: { games(k: string): Promise<Rr<{ games: string[] }>>; versions(k: string, mc: string): Promise<Rr<{ versions: LoaderVer[] }>> }; prof: { openFolder(id: string): Promise<Rr<object>>; update(id: string, patch: { name?: string; ramMb?: number | null; javaPath?: string; loaderVersion?: string; biome?: string }): Promise<Rr<{ instance: Inst }>>; duplicate(id: string): Promise<Rr<{ instance: Inst }>>; worlds(id: string): Promise<Rr<{ worlds: string[] }>>; exportTo(id: string, saves: boolean): Promise<Rr<{ canceled: boolean; files?: number; bytes?: number }>>; importFrom(): Promise<Rr<{ canceled: boolean; instance?: Inst }>> }; cont: { install(i: string, k: string, p: string, v?: string, w?: string): Promise<Rr<{ instance: Inst; warnings: string[] }>>; remove(i: string, k: string, p: string, w?: string): Promise<Rr<{ instance: Inst }>>; check(i: string): Promise<Rr<{ updates: { kind: string; projectId: string; world?: string; from: string; to: string }[]; failed: number }>>; update(i: string, k: string, p: string, w?: string): Promise<Rr<{ instance: Inst }>> }; pack: { check(i: string): Promise<Rr<PackCheck>>; update(i: string, v?: string): Promise<Rr<{ instance: Inst; updated: boolean }>>; identify(i: string): Promise<Rr<{ instance: Inst }>> }; tr: { many(list: string[]): Promise<Rr<{ map: Record<string, string> }>> }; img: { get(urls: string[], fetchMissing: boolean): Promise<Rr<{ map: Record<string, string> }>> }; featured: { get(): Promise<Rr<{ hits: ModHit[]; at: number }>>; onUpdate(cb: (p: { hits: ModHit[]; at: number }) => void): () => void }; log(kind: string, msg: string, stack?: string): Promise<void>; perf: { mark(name: string): Promise<void>; get(): Promise<Rr<{ boots: BootRec[]; summary: { last: BootRec | null; first: BootRec | null; lastAfterUpdate: BootRec | null; lastNormal: BootRec | null; lastAfterReboot: BootRec | null; modes: { portableN: number; extractAvg: number | null; launchTotalAvg: number | null; launchTotalMax: number | null }; mode: string; normal: PerfSum | null; afterReboot: PerfSum | null; count: number }; mem: { type: string; mb: number }[]; totalMb: number; ver: string }>> }; vers: { info(): Promise<Rr<{ list: InstalledVer[] }>>; plan(id: string): Promise<Rr<{ plan: VerPlan }>>; remove(id: string): Promise<Rr<{ freed: number; removed: string[] }>> }; launch: { check(profileId: string | null, version: string): Promise<Rr<{ check: { ok: true; warn?: string } | { ok: false; code: string; message: string } }>> }; sys: { info(): Promise<Rr<{ totalMb: number; freeMb: number; cores: number; maxRamMb: number }>> }; java: { detect(force?: boolean): Promise<Rr<{ list: JavaInfo[] }>>; validate(p: string): Promise<Rr<{ info: JavaInfo }>>; required(mc: string): Promise<Rr<{ req: { major: number; component: string } | null }>> }; installed(): Promise<Rr<{ ids: string[] }>>; prov: { list(): Promise<Rr<{ providers: ProviderInfo[] }>> }; win: { min(): Promise<void>; max(): Promise<void>; close(): Promise<void> }; acc: { list(): Promise<Rr<{ accounts: AccountsState }>>; add(name: string): Promise<Rr<{ accounts: AccountsState }>>; remove(id: string): Promise<Rr<{ accounts: AccountsState }>>; select(id: string): Promise<Rr<{ accounts: AccountsState }>> }; update: { state(): Promise<Rr<{ state: UpdateState }>>; check(): Promise<Rr<{ state: UpdateState }>>; download(): Promise<Rr<{ state: UpdateState }>>; apply(): Promise<Rr>; notes(): Promise<Rr>; onState(cb: (s: UpdateState) => void): () => void }; downloads: { list(): Promise<Rr<{ tasks: DlTask[] }>>; cancel(id: string): Promise<Rr<{ cancelled: boolean }>>; clear(): Promise<Rr>; onUpdate(cb: (t: DlTask[]) => void): () => void }; stats: { get(): Promise<Rr<{ stats: PlayStats }>> }; news: { get(): Promise<Rr<{ news: NewsItem[] }>> }; mods: ModsApi; servers: {
  list(): Promise<SrvEntry[]>; save(l: SrvEntry[]): Promise<SrvEntry[]>; ping(address: string): Promise<PingRes>; icons(): Promise<Record<string, string>> }; settings: {
  get(): Promise<{ settings: AppSettings; maxRamMb: number; defaultGameDir: string }>
  set(s: AppSettings): Promise<AppSettings>
  pick(kind: 'java' | 'folder'): Promise<string | null> }; game: {
  versions(): Promise<{ ok: true; versions: GameVer[] } | { ok: false; error: string }>
  play(id: string, address?: string, profileId?: string): Promise<{ ok: boolean; error?: string }>
  onProgress(cb: (p: { text: string; pct: number }) => void): () => void
  onState(cb: (s: { state: string; message?: string }) => void): () => void }; auth: {
  restore(): Promise<AuthResult>; login(): Promise<AuthResult>; cancel(): Promise<void>; logout(): Promise<void>
  onCode(cb: (c: { userCode: string; url: string }) => void): () => void
  skin(): Promise<Rr<{ skin: SkinData | null }>>
  onStep(cb: (t: string) => void): () => void } } }
