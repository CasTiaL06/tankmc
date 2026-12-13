import assert from 'assert'; import { execSync } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import crypto from 'crypto'
import { parseVer, cmpVer, mapRelease, pickRelease, pickAsset, expectedHash, verifySha256, checkForUpdate } from '@E/updater.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const rejects = async (p: Promise<unknown>, re: RegExp) => { try { await p } catch (e) { assert(re.test((e as Error).message), (e as Error).message); return } assert.fail('hata bekleniyordu') }
// --- sürüm karşılaştırma
const order = ['0.0.2', '0.0.9', '0.0.10', '0.1.0', '1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-alpha.beta', '1.0.0-beta', '1.0.0-beta.2', '1.0.0-beta.11', '1.0.0-rc.1', '1.0.0', '1.0.1', '2.0.0']
for (let i = 0; i < order.length; i++) for (let j = 0; j < order.length; j++) assert.equal(cmpVer(order[i], order[j]), Math.sign(i - j), `${order[i]} ? ${order[j]}`)
assert.equal(cmpVer('v0.0.9', '0.0.9'), 0); assert.equal(parseVer('abc'), null); assert.equal(parseVer('1.2'), null); assert.equal(cmpVer('x', '1.0.0'), 0)
ok('SemVer sıralaması (0.0.9 < 0.0.10, beta < sürüm, beta.2 < beta.11, v öneki) ve geçersiz sürüm')
// --- sürüm seçimi
const REPO = 'kul/depo', B = `https://github.com/${REPO}/releases/download/`
const rel = (tag: string, o: any = {}) => ({ tag_name: tag, draft: false, prerelease: false, body: 'notlar', html_url: `https://github.com/${REPO}/releases/tag/${tag}`, assets: [
  { name: `TankClient-Setup-${tag.slice(1)}.exe`, browser_download_url: `${B}${tag}/TankClient-Setup-${tag.slice(1)}.exe`, size: 100 },
  { name: `TankClient-Portable-${tag.slice(1)}.exe`, browser_download_url: `${B}${tag}/TankClient-Portable-${tag.slice(1)}.exe`, size: 120, digest: 'sha256:' + 'a'.repeat(64) },
  { name: 'TankClient-SHA256.txt', browser_download_url: `${B}${tag}/TankClient-SHA256.txt`, size: 200 }], ...o })
const list = [rel('v0.0.8'), rel('v0.0.10', { prerelease: true }), rel('v0.0.9'), rel('v0.0.11', { draft: true }), rel('deneme'), null, rel('v0.0.12', { prerelease: true, assets: [{ name: 'x.exe', browser_download_url: 'https://evil.com/x.exe', size: 1 }, { name: '../kotu.exe', browser_download_url: B + 'v0.0.12/kotu.exe', size: 1 }] })]
assert.equal(pickRelease(list, REPO, '0.0.8', true)!.version, '0.0.12'); assert.equal(pickRelease(list, REPO, '0.0.8', false)!.version, '0.0.9')
assert.equal(pickRelease(list, REPO, '0.0.12', true), null); assert.equal(pickRelease(list, REPO, '0.0.9', false), null); assert.equal(pickRelease('x', REPO, '0.0.1', true), null)
assert.deepEqual(mapRelease(list[6], REPO)!.assets, []); assert.equal(mapRelease(rel('v1.0.0', { html_url: 'https://evil.com/x' }), REPO)!.page, `https://github.com/${REPO}/releases`)
ok('sürüm seçimi: taslak/geçersiz etiket atlanır, beta ayara bağlı, en yüksek sürüm; başka depo/zararlı dosya adı/yabancı sayfa adresi elenir')
const r9 = pickRelease(list, REPO, '0.0.8', false)!
assert.match(pickAsset(r9, 'portable')!.name, /Portable/); assert.match(pickAsset(r9, 'installed')!.name, /Setup/); assert.equal(pickAsset({ ...r9, assets: [] }, 'installed'), null)
ok('mod seçimine göre dosya: portable → Portable EXE, kurulumlu → Setup EXE')
// --- özet doğrulama (CI'deki gerçek sha256sum komutuyla)
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'up-')); const a = Buffer.from('kurulum'), b = Buffer.from('portable'); fs.writeFileSync(path.join(d, 'TankClient-Setup-0.0.9.exe'), a); fs.writeFileSync(path.join(d, 'TankClient-Portable-0.0.9.exe'), b)
execSync('sha256sum TankClient-Setup-*.exe TankClient-Portable-*.exe > TankClient-SHA256.txt', { cwd: d, shell: '/bin/bash' }); const sums = fs.readFileSync(path.join(d, 'TankClient-SHA256.txt'), 'utf8')
const sh = (x: Buffer) => crypto.createHash('sha256').update(x).digest('hex'); const get = async () => sums
assert.equal(await expectedHash(r9, pickAsset(r9, 'installed')!, get), sh(a)); assert.equal(await expectedHash(r9, pickAsset(r9, 'portable')!, get), sh(b))
assert.equal(await expectedHash(r9, pickAsset(r9, 'installed')!, async () => `${sh(a)} *TankClient-Setup-0.0.9.exe\r\n`), sh(a))
const noSums = { ...r9, assets: r9.assets.filter(x => x.name !== 'TankClient-SHA256.txt') }
assert.equal(await expectedHash(noSums, pickAsset(noSums, 'portable')!, get), 'a'.repeat(64)) // yalnızca asset özeti (digest)
await rejects(expectedHash(noSums, pickAsset(noSums, 'installed')!, get), /doğrulama özeti/)
await rejects(expectedHash(r9, pickAsset(r9, 'installed')!, async () => 'bozuk satır\nabc  TankClient-Setup-0.0.9.exe'), /doğrulama özeti/)
verifySha256(a, sh(a)); verifySha256(a, sh(a).toUpperCase()); assert.throws(() => verifySha256(Buffer.from('değişmiş'), sh(a)), /doğrulanamadı/)
ok('SHA-256: CI’deki sha256sum çıktısı ayrıştırılır (CRLF ve * önekli biçim dahil); özet dosyası yoksa asset özeti; hiçbiri yoksa kurulum reddedilir; bozuk dosya reddedilir')
// --- kontrol akışı
await rejects(checkForUpdate({ repo: '', current: '0.0.1', beta: true, mode: 'installed' }, { getJson: async () => [] }), /tanımlı değil/)
await rejects(checkForUpdate({ repo: 'a/b/c', current: '0.0.1', beta: true, mode: 'installed' }, { getJson: async () => [] }), /tanımlı değil/)
let url = ''; const res = await checkForUpdate({ repo: REPO, current: '0.0.8', beta: false, mode: 'portable' }, { getJson: async u => { url = u; return list } })
assert.equal(url, `https://api.github.com/repos/${REPO}/releases?per_page=15`); assert.equal(res!.release.version, '0.0.9'); assert.match(res!.asset!.name, /Portable/)
assert.equal(await checkForUpdate({ repo: REPO, current: '0.0.9', beta: false, mode: 'portable' }, { getJson: async () => list }), null)
ok('güncelleme kontrolü: geçersiz depo reddi, doğru API adresi, güncelse null')
