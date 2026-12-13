import assert from 'assert'
import { mdBlocks, inline, mdPreview, safeUrl, safeImg } from '@RU/src/lib/md.ts'
import { resolveTarget, isReady } from '@RU/src/lib/target.ts'
import { LruCache } from '@RU/src/lib/searchcache.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const J = (x: unknown) => JSON.stringify(x)
// Sodium açıklamasından gerçek örnekler: boş metinli bağlantılar, bağlantılı görsel
const sod = inline('[](https://caffeinemc.net/donate) [![Available on Quilt](https://cdn.modrinth.com/data/cached_images/a9ee492fd1a5fcbcc14d.png)](https://modrinth.com/mod/sodium/versions?l=fabric) **kalın** *eğik* ~~üstü~~ `kod` [bağ](https://example.com/x) https://example.org/y')
assert(!sod.some(x => x.t === 'link' && x.v === ''), 'boş bağlantı atılmalı'); const im = sod.find(x => x.t === 'img') as any; assert.equal(im.src, 'https://cdn.modrinth.com/data/cached_images/a9ee492fd1a5fcbcc14d.png'); assert.equal(im.href, 'https://modrinth.com/mod/sodium/versions?l=fabric')
assert.deepEqual(sod.filter(x => x.t !== 'text' && x.t !== 'img').map(x => x.t), ['b', 'i', 's', 'code', 'link', 'link'])
ok('Markdown: bağlantılar, bağlantılı görseller, kalın/italik/üstü çizili/kod, otomatik bağlantılar; boş metinli bağlantı atılır')
for (const bad of ['javascript:alert(1)', 'data:text/html;base64,AAAA', 'http://insecure.example/x', 'https://user:pw@evil.example/', 'file:///C:/x', '//evil.example', '/rel', 'https://localhost/x']) assert.equal(safeUrl(bad), null, bad)
assert.equal(safeImg('https://evil.example/a.png'), null); assert.equal(safeImg('https://cdn.modrinth.com/a.png'), 'https://cdn.modrinth.com/a.png')
const x = inline('<script>alert(1)</script>merhaba <img src="javascript:x" onerror="a()"> [t](javascript:alert(1)) ![r](https://evil.example/y.png) <iframe src="https://x.example"></iframe>')
assert(!JSON.stringify(x).includes('javascript'), 'javascript: kalmamalı'); assert(!x.some(i => i.t === 'img' || (i.t === 'link' && i.href.startsWith('javascript'))))
const ev = inline('![r](https://evil.example/y.png)'); assert.deepEqual(ev.filter(i => i.t === 'img'), [], 'güvenilmeyen görsel sunucusu')
assert.deepEqual(inline('<img src="https://cdn.modrinth.com/a.png" alt="A">').map(i => i.t), ['img'])
ok('Markdown güvenliği: javascript:/data:/file:/http:/kimlik bilgili adresler reddedilir, yalnızca güvenilir CDN görselleri, <script>/<iframe>/olay öznitelikleri atılır')
const b = mdBlocks('# Başlık\nilk satır\nikinci\n\n- madde 1\n  - alt madde\n1. sıralı\n> alıntı\n---\n| Ad | Değer |\n|---|---|\n| a | **b** |\n| c | d |\n```\nkod satırı\n  girinti\n```\nson [yazı](https://modrinth.com/x)')
assert.deepEqual(b.map(i => i.k), ['h', 'p', 'li', 'li', 'li', 'q', 'hr', 'table', 'code', 'p']); assert.equal((b[3] as any).depth, 1); assert.equal((b[4] as any).ord, 1)
const t = b[7] as any; assert.equal(t.head.length, 2); assert.equal(t.rows.length, 2); assert.equal(t.rows[0][1][0].t, 'b'); assert.equal((b[8] as any).v, 'kod satırı\n  girinti')
assert.equal(mdBlocks('x\n\n'.repeat(900)).length, 400); assert.deepEqual(mdBlocks(''), []); assert.equal(mdBlocks('```\nkapanmayan').length, 0)
const html = mdBlocks('<h2>Başlık</h2><p>Merhaba <a href="https://modrinth.com/a">bağ</a></p><img src="https://cdn.modrinth.com/b.png" alt="B"><br>satır')
assert(html.some(i => i.k === 'h') && JSON.stringify(html).includes('"t":"link"') && JSON.stringify(html).includes('"t":"img"'))
ok('Markdown: başlık, iç içe liste, sıralı liste, alıntı, ayırıcı, GFM tablo, kod bloğu, HTML başlık/bağlantı/görsel dönüşümü; blok sayısı sınırlı')
const long = mdBlocks(Array.from({ length: 30 }, (_, i) => `## Bölüm ${i}\n\nParagraf ${'x'.repeat(200)} ${i}\n`).join('\n')), pv = mdPreview(long, 1500)
assert(pv.cut && pv.blocks.length < long.length && pv.blocks.length >= 2); assert.deepEqual(pv.blocks, long.slice(0, pv.blocks.length)); assert.equal(mdPreview(long.slice(0, 2), 5000).cut, false)
assert.equal(mdPreview([long[1]], 10).blocks.length, 1, 'tek büyük blok kesilmez')
ok('önizleme: yalnızca blok sınırında kesilir (yarım bağlantı/tablo/kod bloğu olmaz); en az bir blok her zaman gösterilir')
// ---- başlatma hedefi
const I = (id: string, mc: string, loader = 'fabric') => ({ id, name: id, mc, loader, mods: [] }) as unknown as Inst
const ins = [I('a', '1.20.1', 'forge'), I('b', '1.21.4')]
assert.deepEqual([resolveTarget(ins, 'b', 'profile', '26.4').mc, resolveTarget(ins, 'b', 'profile', '26.4').kind], ['1.21.4', 'profile'])
assert.equal(resolveTarget(ins, null, 'profile', '26.4').inst!.id, 'a'); assert.equal(resolveTarget(ins, 'yok', 'profile', '26.4').inst!.id, 'a'); assert.deepEqual([resolveTarget(ins, 'b', 'ver', '26.4').kind, resolveTarget(ins, 'b', 'ver', '26.4').mc], ['vanilla', '26.4']); assert.equal(resolveTarget([], 'b', 'profile', '26.4').kind, 'vanilla'); assert.equal(resolveTarget(null, 'b', 'profile', '26.4').kind, 'vanilla')
ok('başlatma hedefi: profil seçiliyse alt çubuk/ana sayfa profilin sürümünü ve yükleyicisini gösterir; yalnızca açıkça Vanilla seçilince Vanilla sürümü')
assert.deepEqual(['26.4', '1.21.4'].map(v => isReady(['26.4', 'fabric-loader-0.16.9-1.21.4'], v, 'vanilla')), ['ready', 'download']); assert.equal(isReady(['1.21.4', 'fabric-loader-0.16.9-1.21.4'], '1.21.4', 'fabric'), 'ready'); assert.equal(isReady(['1.21.4'], '1.21.4', 'fabric'), 'download'); assert.equal(isReady(['1.20.1', '1.20.1-forge-47.2.0'], '1.20.1', 'forge'), 'ready'); assert.equal(isReady(['1.21.1'], '1.21.1', 'neoforge'), 'unknown'); assert.equal(isReady(null, '1.21.1', 'fabric'), 'unknown'); assert.equal(isReady(['1.21.4', 'fabric-loader-0.16.9-1.21.40'], '1.21.4', 'fabric'), 'download')
ok('hazır durumu: dosyalar yoksa “hazır” denmez; bilinemiyorsa “unknown”; benzer sürüm adları karışmaz (1.21.4 ≠ 1.21.40)')
const c = new LruCache<number>(3, 1000); c.set('a', 1, 0); c.set('b', 2, 0); c.set('c', 3, 0); c.get('a', 10); c.set('d', 4, 10)
assert.deepEqual([c.get('a', 10)?.v, c.get('b', 10), c.size], [1, null, 3]); assert.equal(c.get('a', 500)!.fresh, true); assert.equal(c.get('a', 1500)!.fresh, false); assert.equal(c.get('a', 9000), null)
ok('arama önbelleği: adet sınırı (en az kullanılan düşer), süre sonrası “bayat ama gösterilebilir”, çok eskiyse silinir')
import { latest } from '@RU/src/lib/latest.ts'
{ // arama yarış durumu: önce başlayan ama geç biten istek yeni sonucu ezemez
  const l = latest(), shown: string[] = []
  const search = (q: string, ms: number) => { const ok = l.begin(); return new Promise<void>(r => setTimeout(() => { if (ok()) shown.push(q); r() }, ms)) }
  await Promise.all([search('zo', 60), search('zoom', 10), search('zoomer', 30)]); assert.deepEqual(shown, ['zoomer'])
  const a = l.begin(); l.invalidate(); assert.equal(a(), false)
  ok('arama yarış durumu: yalnızca en son başlatılan arama sonucu gösterilir; geç gelen eski yanıtlar atılır')
}
import { listStatus, nextTab } from '@RU/src/lib/listState.ts'
{ // P0: aktif sekmeye tekrar tıklama sonuçları silmez; boş ekran yalnızca gerçekten boşken
  const k = 'modpack|||relevance|1.21.4|fabric', base = { err: false, loading: false, hitsKey: k, key: k, shown: 12 }
  assert.equal(nextTab('modpack', 'modpack'), 'modpack'); assert.equal(nextTab('modpack', 'shader'), 'shader')
  assert.equal(listStatus(base), 'list'); assert.equal(listStatus({ ...base, loading: true }), 'list', 'yenilerken eldeki sonuçlar silinmez')
  assert.equal(listStatus({ ...base, shown: 0, hitsKey: '' }), 'skeleton', 'bu anahtar için yanıt yokken “sonuç yok” denmez'); assert.equal(listStatus({ ...base, shown: 0, loading: true }), 'skeleton')
  assert.equal(listStatus({ ...base, shown: 0 }), 'empty'); assert.equal(listStatus({ ...base, shown: 0, err: true }), 'error'); assert.equal(listStatus({ ...base, err: true }), 'error')
  ok('mod kütüphanesi durumları: aktif sekmeye tekrar tıklama değişmez; yükleme/bayat/hata/gerçek-boş ayrı; yanıt gelmeden “Sonuç bulunamadı” gösterilmez')
}
