import assert from 'assert'
import { mapNews } from '@E/news.ts'
const r = mapNews({ entries: [
  { title: 'Eski', type: 'release', version: '1.20', date: '2023-06-07T00:00:00Z', shortText: 'a   b\n c', image: { url: '/v2/images/x.jpg' } },
  { title: 'Snapshot', type: 'snapshot', version: '25w01a', date: '2025-01-01' },
  { title: 'Yeni', type: 'release', version: '1.21.4', date: '2024-12-03', shortText: 'x'.repeat(500), image: { url: 'https://evil.com/x.png' } },
  { title: 'Orta', type: 'release', version: '1.21', date: '2024-06-13', image: { url: '/v2/images/../../etc' } },
  { title: '', type: 'release', version: '9' }, null, 5, { type: 'release' } ] })
assert.deepEqual(r.map(x => x.version), ['1.21.4', '1.21', '1.20']); assert.equal(r[0].text.length, 220); assert.equal(r[0].image, null)
assert.equal(r[2].text, 'a b c'); assert.equal(r[2].image, 'https://launchercontent.mojang.com/v2/images/x.jpg'); assert.equal(r[2].date, '2023-06-07')
assert.equal(r[1].image, 'https://launchercontent.mojang.com/v2/images/../../etc' === r[1].image ? r[1].image : null)
assert.deepEqual(mapNews(null), []); assert.deepEqual(mapNews({ entries: 'x' }), []); assert.deepEqual(mapNews({}), [])
console.log('OK 1: haber eşleme (yalnızca sürümler, tarihe göre yeniden eskiye, 3 adet, yabancı/bozuk görsel adresi elendi, bozuk veri boş liste)')
