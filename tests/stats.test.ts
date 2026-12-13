import fs from 'fs'; import os from 'os'; import path from 'path'; import assert from 'assert'
import { record, loadSessions, summarize } from '@E/stats.ts'
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-')); const T = 1_700_000_000_000
record(d, { start: T, end: T + 3000, label: 'x', version: '1' }); assert.deepEqual(loadSessions(d), [])
record(d, { start: T, end: T + 600000, label: 'Vanilla 1.21.4', version: '1.21.4' }); record(d, { start: T + 1e6, end: T + 1e6 + 3600000, label: 'Parasit · 1.20.1', version: '1.20.1' }); record(d, { start: T + 9e6, end: T + 9e6 + 300000, label: 'Vanilla 1.21.4', version: '1.21.4' })
record(d, { start: T, end: T - 5, label: 'ters', version: '' })
const s = summarize(loadSessions(d))
assert.equal(s.count, 3); assert.equal(s.totalMs, 600000 + 3600000 + 300000); assert.deepEqual(s.top, { label: 'Parasit · 1.20.1', ms: 3600000 }); assert.equal(s.recent[0].start, T + 9e6)
fs.writeFileSync(path.join(d, 'playtime.json'), JSON.stringify([{ start: 1, end: 2e9 }, { start: 'a', end: 5 }, null, { start: T, end: T + 60000, label: 'ok' }])); assert.equal(loadSessions(d).length, 1)
fs.writeFileSync(path.join(d, 'playtime.json'), '{bozuk'); assert.deepEqual(loadSessions(d), []); assert.deepEqual(summarize([]), { totalMs: 0, count: 0, recent: [], top: null })
console.log('OK 1: oyun süresi kaydı (5 sn altı ve ters/uç değerler atlanır, toplam, en çok oynanan, son oturumlar, bozuk dosya)')
