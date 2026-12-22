import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import test from 'node:test'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { build, root, sources } from './package.mjs'
import { databaseFiles } from './files.mjs'

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(),'jobsim-contract-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}

test('the SDK allowlist excludes local tools, credentials and test hosts', () => {
  const files = databaseFiles(root)
  assert.ok(files.includes('代码/项目代码/Packages/Web/Assets/Mobile.wasm'))
  const example = '代码/接入示例/Web/package.json'
  assert.ok(files.includes(example))
  const pkg = JSON.parse(readFileSync(join(root, example)))
  assert.equal(pkg.dependencies['@jobs/mobile-db'], 'file:../../项目代码/Packages/Web')
  assert.ok(files.every(name => name.startsWith('代码/项目代码/') || name.startsWith('代码/接入示例/Web/')))
  for (const file of files) assert.doesNotMatch(file,/node_modules|\.pem$|\.key$|\.env|Pods\/|SmokeHost|项目相关报告/)
})

test('copy only selected files, reject missing, empty, linked, private or escaping inputs', t => {
  const dir = scratch(t)
  const out = join(dir,'out')
  writeFileSync(join(dir,'public.txt'),'fixture')
  writeFileSync(join(dir,'secret.key'),'local')
  writeFileSync(join(dir,'empty'),'')
  writeFileSync(join(dir,'bad.txt'),'-----BEGIN PRIVATE KEY-----')
  symlinkSync('public.txt',join(dir,'link'))
  mkdirSync(join(dir,'folder'))
  symlinkSync('folder',join(dir,'alias'))
  writeFileSync(join(dir,'folder/data'),'fixture')
  for (const name of ['missing','empty','link','alias/data','bad.txt','../public.txt','/absolute','.env']) {
    assert.throws(()=>sources(dir,[name],out))
  }
  sources(dir,['public.txt'],out)
  assert.deepEqual(readdirSync(out),['public.txt'])
  assert.equal(readFileSync(join(out,'public.txt'),'utf8'),'fixture')
  assert.throws(()=>build('JobsMobileDB',out),/empty output/)
})

test('prepare an isolated HarmonyOS host with a local library outside the original tree', t => {
  const tmp = scratch(t)
  const folder = execFileSync(process.execPath, [join(root, '代码/接入示例/HarmonyOS/prepare.mjs')], {
    cwd: tmp, encoding: 'utf8', env: { ...process.env, TMPDIR: tmp, TEMP: tmp, TMP: tmp }
  }).trim()
  const json = file => JSON.parse(readFileSync(join(folder, file)))
  assert.equal(json('build-profile.json5').modules.find(m => m.name === 'jobs_mobile_db').srcPath, './library')
  assert.equal(json('entry/oh-package.json5').dependencies.jobs_mobile_db, 'file:../library')
  assert.equal(json('library/oh-package.json5').name, 'jobs_mobile_db')
  assert.ok(!readdirSync(folder).some(name => ['oh_modules', 'build', '.项目相关报告', '项目相关报告'].includes(name)))
  for (const abi of ['arm64-v8a', 'x86_64']) {
    const name = 'libs/' + abi + '/libjmdb_demo.so'
    assert.deepEqual(readFileSync(join(folder, 'library', name)), readFileSync(join(root, '代码/项目代码/Packages/HarmonyOS', name)))
  }
})

test('rebuild the native demo source archive without changing any input in the shipping bundle', t => {
  const tmp = scratch(t)
  const archive = join(tmp, 'Source.tar.gz')
  execFileSync('cmake', ['-DOUT=' + archive, '-P', join(root, '代码/接入示例/Cpp/Package.cmake')], { cwd: tmp })
  const baseline = join(root, '代码/项目代码/Packages/Android/Native/Source.tar.gz')
  const names = file => execFileSync('tar', ['-tzf', file], { encoding: 'utf8' }).trimEnd().split('\n')
  const contents = (file, name) => execFileSync('tar', ['-xOzf', file, '--', name])
  const inputs = names(baseline)
  assert.ok(inputs.includes('Demo/Demo.cpp') && inputs.includes('Core/Database.cpp'))
  assert.deepEqual(names(archive), inputs)
  for (const name of inputs) assert.deepEqual(contents(archive, name), contents(baseline, name), name)
})
