import { contextBridge, ipcRenderer } from 'electron'
function sub<T>(ch: string, cb: (v: T) => void) {
  const h = (_: unknown, v: T) => cb(v)
  ipcRenderer.on(ch, h)
  return () => { ipcRenderer.removeListener(ch, h) }
}
contextBridge.exposeInMainWorld('tank', {
  platform: process.platform,
  mods: {
    search: (o: unknown) => ipcRenderer.invoke('mods:search', o),
    project: (id: string) => ipcRenderer.invoke('mods:project', id),
    versions: (kind: string, p: string, i?: string) => ipcRenderer.invoke('mods:versions', kind, p, i),
    instances: () => ipcRenderer.invoke('mods:instances'),
    create: (n: string, mc: string, ld: string, lv?: string) => ipcRenderer.invoke('mods:create', n, mc, ld, lv),
    detail: (id: string, provider?: string) => ipcRenderer.invoke('mods:detail', id, provider),
    compat: (pid: string, kind: string, instId: string) => ipcRenderer.invoke('mods:compat', pid, kind, instId),
    changelog: (id: string) => ipcRenderer.invoke('mods:changelog', id),
    categories: (kind: string) => ipcRenderer.invoke('mods:categories', kind),
    remove: (id: string) => ipcRenderer.invoke('mods:delete', id),
    install: (i: string, p: string, v?: string) => ipcRenderer.invoke('mods:install', i, p, v),
    uninstall: (i: string, p: string, force?: boolean) => ipcRenderer.invoke('mods:uninstall', i, p, force === true),
    toggle: (i: string, p: string, force?: boolean) => ipcRenderer.invoke('mods:toggle', i, p, force === true),
    check1: (i: string, p: string) => ipcRenderer.invoke('mods:check1', i, p), change: (i: string, p: string, v?: string) => ipcRenderer.invoke('mods:change', i, p, v), backfill: (i: string) => ipcRenderer.invoke('mods:backfill', i), fsize: (i: string, p: string) => ipcRenderer.invoke('mods:fsize', i, p),
    check: (i: string) => ipcRenderer.invoke('mods:check', i),
    update: (i: string, p: string) => ipcRenderer.invoke('mods:update', i, p),
    installPack: (p: string, v?: string) => ipcRenderer.invoke('mods:installPack', p, v),
    open: (u: string) => ipcRenderer.invoke('app:open', u),
  },
  loaders: { games: (k: string) => ipcRenderer.invoke('loaders:games', k), versions: (k: string, mc: string) => ipcRenderer.invoke('loaders:versions', k, mc) },
  prof: {
    update: (id: string, patch: unknown) => ipcRenderer.invoke('prof:update', id, patch), openFolder: (id: string) => ipcRenderer.invoke('prof:folder', id), duplicate: (id: string) => ipcRenderer.invoke('prof:duplicate', id),
    worlds: (id: string) => ipcRenderer.invoke('prof:worlds', id), exportTo: (id: string, saves: boolean) => ipcRenderer.invoke('prof:export', id, saves), importFrom: () => ipcRenderer.invoke('prof:import'),
  },
  cont: {
    install: (i: string, k: string, p: string, v?: string, w?: string) => ipcRenderer.invoke('cont:install', i, k, p, v, w), remove: (i: string, k: string, p: string, w?: string) => ipcRenderer.invoke('cont:remove', i, k, p, w),
    check: (i: string) => ipcRenderer.invoke('cont:check', i), update: (i: string, k: string, p: string, w?: string) => ipcRenderer.invoke('cont:update', i, k, p, w),
  },
  pack: { check: (i: string) => ipcRenderer.invoke('pack:check', i), update: (i: string, v?: string) => ipcRenderer.invoke('pack:update', i, v), identify: (i: string) => ipcRenderer.invoke('pack:identify', i) },
  tr: { many: (list: string[]) => ipcRenderer.invoke('tr:many', list) },
  img: { get: (urls: string[], fetchMissing: boolean) => ipcRenderer.invoke('img:get', urls, fetchMissing) },
  featured: { get: () => ipcRenderer.invoke('featured:get'), onUpdate: (cb: (p: unknown) => void) => { const f = (_e: unknown, p: unknown) => cb(p); ipcRenderer.on('featured:update', f); return () => { ipcRenderer.removeListener('featured:update', f) } } },
  log: (kind: string, msg: string, stack?: string) => ipcRenderer.invoke('log:renderer', kind, msg, stack),
  perf: { mark: (n: string) => ipcRenderer.invoke('perf:mark', n), get: () => ipcRenderer.invoke('perf:get') },
  vers: { info: () => ipcRenderer.invoke('versions:info'), plan: (id: string) => ipcRenderer.invoke('versions:plan', id), remove: (id: string) => ipcRenderer.invoke('versions:remove', id) },
  launch: { check: (profileId: string | null, version: string) => ipcRenderer.invoke('launch:check', profileId, version) },
  sys: { info: () => ipcRenderer.invoke('sys:info') },
  java: { detect: (force?: boolean) => ipcRenderer.invoke('java:detect', force), validate: (p: string) => ipcRenderer.invoke('java:validate', p), required: (mc: string) => ipcRenderer.invoke('java:required', mc) },
  installed: () => ipcRenderer.invoke('game:installed'),
  prov: { list: () => ipcRenderer.invoke('prov:list') },
  win: { min: () => ipcRenderer.invoke('win:min'), max: () => ipcRenderer.invoke('win:max'), close: () => ipcRenderer.invoke('win:close') },
  acc: {
    list: () => ipcRenderer.invoke('acc:list'), add: (n: string) => ipcRenderer.invoke('acc:add', n),
    remove: (id: string) => ipcRenderer.invoke('acc:remove', id), select: (id: string) => ipcRenderer.invoke('acc:select', id),
  },
  update: {
    state: () => ipcRenderer.invoke('update:state'),
    check: () => ipcRenderer.invoke('update:check'),
    download: () => ipcRenderer.invoke('update:download'),
    apply: () => ipcRenderer.invoke('update:apply'),
    notes: () => ipcRenderer.invoke('update:notes'),
    onState: (cb: (s: unknown) => void) => sub('update:state', cb),
  },
  downloads: {
    list: () => ipcRenderer.invoke('downloads:list'),
    cancel: (id: string) => ipcRenderer.invoke('downloads:cancel', id),
    clear: () => ipcRenderer.invoke('downloads:clear'),
    onUpdate: (cb: (t: unknown[]) => void) => sub('downloads:update', cb),
  },
  stats: { get: () => ipcRenderer.invoke('stats:get') },
  news: { get: () => ipcRenderer.invoke('news:get') },
  servers: {
    list: () => ipcRenderer.invoke('servers:list'),
    save: (l: unknown) => ipcRenderer.invoke('servers:save', l),
    ping: (address: string) => ipcRenderer.invoke('servers:ping', address),
    icons: () => ipcRenderer.invoke('servers:icons'),
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (s: unknown) => ipcRenderer.invoke('settings:set', s),
    pick: (kind: 'java' | 'folder') => ipcRenderer.invoke('settings:pick', kind),
  },
  game: {
    versions: () => ipcRenderer.invoke('game:versions'),
    play: (id: string, address?: string, profileId?: string) => ipcRenderer.invoke('game:play', id, address, profileId),
    onProgress: (cb: (p: { text: string; pct: number }) => void) => sub('game:progress', cb),
    onState: (cb: (s: { state: string; message?: string }) => void) => sub('game:state', cb),
  },
  auth: {
    restore: () => ipcRenderer.invoke('auth:restore'),
    login: () => ipcRenderer.invoke('auth:login'),
    cancel: () => ipcRenderer.invoke('auth:cancel'),
    logout: () => ipcRenderer.invoke('auth:logout'),
    skin: () => ipcRenderer.invoke('auth:skin'),
    onStep: (cb: (t: string) => void) => sub('auth:step', cb),
    onCode: (cb: (c: { userCode: string; url: string }) => void) => {
      const h = (_: unknown, c: { userCode: string; url: string }) => cb(c)
      ipcRenderer.on('auth:code', h)
      return () => { ipcRenderer.removeListener('auth:code', h) }
    },
  },
})
