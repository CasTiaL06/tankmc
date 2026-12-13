import assert from 'assert'
import { ruleOk, buildArgs, safeJoin } from '@E/launchargs.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
assert.equal(ruleOk(undefined), true)
assert.equal(ruleOk([{ action: 'allow' }, { action: 'disallow', os: { name: 'osx' } }]), true)
assert.equal(ruleOk([{ action: 'allow', os: { name: 'osx' } }]), false)
assert.equal(ruleOk([{ action: 'allow', os: { name: 'windows' } }]), true)
assert.equal(ruleOk([{ action: 'allow', os: { name: 'windows', arch: 'x86' } }], 'x64'), false)
assert.equal(ruleOk([{ action: 'allow', os: { name: 'windows', arch: 'x86' } }], 'ia32'), true)
assert.equal(ruleOk([{ action: 'allow', features: { is_demo_user: true } }]), false)
ok('kural değerlendirme (os, arch, features)')
const V = { auth_player_name: 'Steve', version_name: '1.21.4', natives_directory: 'N', classpath: 'a.jar;b.jar', clientid: '', user_properties: '{}' }
const modern = { id: '1.21.4', type: 'release', mainClass: 'net.minecraft.client.main.Main', arguments: {
  jvm: [{ rules: [{ action: 'allow', os: { name: 'osx' } }], value: ['-XstartOnFirstThread'] }, { rules: [{ action: 'allow', os: { name: 'windows' } }], value: '-XX:HeapDumpPath=x' }, '-Djava.library.path=${natives_directory}', '-cp', '${classpath}'],
  game: ['--username', '${auth_player_name}', { rules: [{ action: 'allow', features: { is_demo_user: true } }], value: '--demo' }, '--clientId', '${clientid}', '--version', '${version_name}'] } }
const a = buildArgs(modern as any, V)
assert(!a.includes('-XstartOnFirstThread') && !a.includes('--demo') && a.includes('-XX:HeapDumpPath=x'))
assert.equal(a[a.indexOf('-cp') + 1], 'a.jar;b.jar'); assert.equal(a[a.indexOf('--username') + 1], 'Steve')
assert(a.indexOf('net.minecraft.client.main.Main') > a.indexOf('-cp') && a.indexOf('net.minecraft.client.main.Main') < a.indexOf('--username'))
assert.equal(a[a.indexOf('--clientId') + 1], '')
ok('modern sürüm argümanları (osx/demo elendi, ana sınıf JVM ile oyun argümanları arasında)')
const old = { id: '1.8.9', type: 'release', mainClass: 'net.minecraft.client.main.Main', minecraftArguments: '--username ${auth_player_name} --version ${version_name} --userProperties ${user_properties}' }
const b = buildArgs(old as any, V)
assert.deepEqual(b, ['-Djava.library.path=N', '-cp', 'a.jar;b.jar', 'net.minecraft.client.main.Main', '--username', 'Steve', '--version', '1.21.4', '--userProperties', '{}'])
ok('eski sürüm (1.8.9 tarzı minecraftArguments) tam argüman listesi')
assert.throws(() => safeJoin('/r/libs', '../../etc/x')); assert.throws(() => safeJoin('/r/libs', '/etc/x'))
assert.equal(safeJoin('/r/libs', 'org/a/b.jar'), '/r/libs/org/a/b.jar')
ok('safeJoin: dizin dışına çıkan yollar reddedildi')
