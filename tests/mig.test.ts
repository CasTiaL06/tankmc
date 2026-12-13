import fs from 'fs'
import os from 'os'
import path from 'path'
import assert from 'assert'
import { resolveDataDir } from '@E/paths.ts'

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tc-'))
const seed = (d: string) => { fs.mkdirSync(path.join(d, 'sub'), { recursive: true }); fs.writeFileSync(path.join(d, 'session.bin'), 'GİZLİ'); fs.writeFileSync(path.join(d, 'sub', 'a.txt'), 'A') }
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)

// 1) portable: TANKmc-Data -> TankClient-Data (kopya, eskisi durur)
let exe = tmp(); seed(path.join(exe, 'TANKmc-Data'))
let r = resolveDataDir({ portableDir: exe, appData: tmp() })
assert.equal(r.mode, 'portable'); assert.equal(r.migratedFrom, path.join(exe, 'TANKmc-Data')); assert.equal(r.migrationError, undefined)
assert.equal(fs.readFileSync(path.join(exe, 'TankClient-Data', 'session.bin'), 'utf8'), 'GİZLİ')
assert.equal(fs.readFileSync(path.join(exe, 'TankClient-Data', 'sub', 'a.txt'), 'utf8'), 'A')
assert.equal(fs.readFileSync(path.join(exe, 'TANKmc-Data', 'session.bin'), 'utf8'), 'GİZLİ')
assert(!fs.existsSync(path.join(exe, 'TankClient-Data.migrating')))
ok('portable taşıma: veri kopyalandı, eski klasör sağlam, geçici klasör kalmadı')

// 2) ikinci açılış: yeniden taşıma yok, yeni veri ezilmez
fs.writeFileSync(path.join(exe, 'TankClient-Data', 'session.bin'), 'YENİ')
r = resolveDataDir({ portableDir: exe, appData: tmp() })
assert.equal(r.migratedFrom, undefined); assert.equal(fs.readFileSync(path.join(exe, 'TankClient-Data', 'session.bin'), 'utf8'), 'YENİ')
ok('ikinci açılış: yeni veri ezilmedi')

// 3) taze kurulum: eski yok -> boş klasör, taşıma yok
exe = tmp(); r = resolveDataDir({ portableDir: exe, appData: tmp() })
assert.equal(r.migratedFrom, undefined); assert(fs.statSync(path.join(exe, 'TankClient-Data')).isDirectory())
ok('taze portable: boş TankClient-Data oluştu')

// 4) kurulumlu: %APPDATA%\TANKmc -> %APPDATA%\TankClient
let ad = tmp(); seed(path.join(ad, 'TANKmc'))
r = resolveDataDir({ appData: ad })
assert.equal(r.mode, 'installed'); assert.equal(r.dir, path.join(ad, 'TankClient')); assert.equal(fs.readFileSync(path.join(ad, 'TankClient', 'session.bin'), 'utf8'), 'GİZLİ'); assert(fs.existsSync(path.join(ad, 'TANKmc', 'session.bin')))
ok('kurulumlu taşıma: AppData\\TANKmc kopyalandı, eski duruyor')

// 5) kopyalama hatası: eski veri sağlam, hedef oluşmaz, hata bildirilir, sonra yeniden denenir
exe = tmp(); seed(path.join(exe, 'TANKmc-Data')); const orig = fs.cpSync
;(fs as any).cpSync = () => { throw new Error('disk dolu (test)') }
r = resolveDataDir({ portableDir: exe, appData: tmp() })
;(fs as any).cpSync = orig
assert.equal(r.migrationError, 'disk dolu (test)'); assert.equal(fs.readFileSync(path.join(exe, 'TANKmc-Data', 'session.bin'), 'utf8'), 'GİZLİ')
ok('kopya hatası: eski veri sağlam, hata bildirildi')
fs.mkdirSync(path.join(exe, 'TankClient-Data.migrating'), { recursive: true }); fs.writeFileSync(path.join(exe, 'TankClient-Data.migrating', 'yarim.txt'), 'x')
fs.rmSync(path.join(exe, 'TankClient-Data'), { recursive: true, force: true })
r = resolveDataDir({ portableDir: exe, appData: tmp() })
assert.equal(r.migratedFrom, path.join(exe, 'TANKmc-Data')); assert(!fs.existsSync(path.join(exe, 'TankClient-Data', 'yarim.txt')))
ok('yarım kalan geçici klasör temizlenip taşıma yeniden başarıyla tamamlandı')
