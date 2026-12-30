import assert from 'assert'; import fs from 'fs'; import path from 'path'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
// v0.2.0 GitHub derlemesi TS2488 ile düştü: lib "DOM" tek başına NodeList'in yinelenebilir olduğunu söylemez (TypeScript 5.x). Bu tür kalıpları ve eksik lib'i yakalar.
const root = '@R/', walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [path.join(d, e.name)] : [])
const files = walk(root + 'src'), bad: string[] = []
const risky = [/\[\s*\.\.\.[\w.?!()]*(querySelectorAll|getElementsBy\w+|children|childNodes|classList|options|files|elements)\b/, /for\s*\(\s*(const|let)\s+\w+\s+of\s+[\w.?!()]*(querySelectorAll|getElementsBy\w+|\.children|\.childNodes)\b/, /\.\.\.\s*document\./, /new (Set|Map)\(\s*[\w.]*querySelectorAll/]
for (const f of files) fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (!l.trim().startsWith('//') && risky.some(r => risky && r.test(l))) bad.push(`${path.relative(root, f)}:${i + 1}`) })
assert.deepEqual(bad, [], 'DOM koleksiyonları Array.from() ile dönüştürülmeli: ' + bad.join(', '))
const ts = JSON.parse(fs.readFileSync(root + 'tsconfig.json', 'utf8')); assert(ts.compilerOptions.lib.includes('DOM.Iterable'), 'tsconfig lib: DOM.Iterable gerekli'); assert(ts.compilerOptions.strict === true)
ok('derleme güvenliği: DOM koleksiyonlarında yayma/for-of kalıbı yok (Array.from kullanılır) ve tsconfig lib içinde DOM.Iterable var')
const nl = [/\.at\(-?\d/, /\.replaceAll\(/, /Object\.hasOwn\(/, /structuredClone\(/, /\.findLast(Index)?\(/, /\.to(Sorted|Reversed|Spliced)\(/]
const lib: string[] = []; for (const f of [...files, ...fs.readdirSync(root + 'electron').filter(x => x.endsWith('.ts')).map(x => root + 'electron/' + x)]) fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (!l.trim().startsWith('//') && nl.some(r => r.test(l))) lib.push(`${path.relative(root, f)}:${i + 1}`) })
assert.deepEqual(lib, [], 'ES2020 hedefinde bulunmayan API kullanımı: ' + lib.join(', '))
ok('derleme güvenliği: ES2020 kitaplığında bulunmayan API (at, replaceAll, hasOwn, structuredClone, findLast, toSorted…) kullanılmıyor (arayüz + Electron)')
