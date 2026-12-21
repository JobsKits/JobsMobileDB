import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { codeRoot, databaseFiles, webExample } from './files.mjs'

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const manifest = JSON.parse(readFileSync(new URL('assets.json', import.meta.url)))
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex')

function run(command, args, cwd = root, extra = {}) {
  return execFileSync(command, args, {
    cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, env: { ...process.env, ...extra }
  })
}

export function sources(base, files, stage) {
  assert.equal(files.length, new Set(files).size)
  for (const name of files) {
    assert.ok(!name.split('/').some(x => !x || x.startsWith('.')) && !/[\\\r\n]/.test(name), name)
    const input = join(base, name)
    const attrs = lstatSync(input)
    assert.ok(attrs.isFile() && attrs.size > 0 && realpathSync(input) === join(realpathSync(base), name), name)
    if (!/\.(wasm|ttf)$/.test(name)) {
      const text = readFileSync(input, 'utf8')
      assert.ok(!/-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:^|\s)\/Users\/[^/\s]+\//m.test(text), 'Private data in ' + name)
    }
    const dest = join(stage, name)
    mkdirSync(dirname(dest), {recursive: true})
    copyFileSync(input, dest, constants.COPYFILE_EXCL)
    chmodSync(dest, 0o644)
  }
}

function list(base) {
  return readdirSync(base, {recursive:true}).filter(file => {
    const s = lstatSync(join(base, file))
    assert.ok(s.isDirectory() || (s.isFile() && s.size > 0), file)
    return s.isFile()
  }).sort()
}

function archive(stage, output, name) {
  assert.ok(manifest.includes(name), name)
  const file = join(output, name)
  const top = basename(stage)
  const zip = name.endsWith('.zip')
  const opts = {COPYFILE_DISABLE:'1'}
  const children = list(stage)
  assert.ok(children.length)
  if (zip) run('zip', ['-qXr', file, top], dirname(stage), opts)
  else run('tar', ['-czf', file, top], dirname(stage), opts)
  const names = (zip ? run('unzip', ['-Z1', file]) : run('tar', ['-tzf', file]))
    .trimEnd().split('\n').filter(n => !n.endsWith('/')).sort()
  assert.deepEqual(names, children.map(n => top + '/' + n))
  console.log(name, children.length + ' files', sha(file))
}

function sdk(product, dir, out) {
  const stage = join(dir, product)
  const files = databaseFiles(root)
  sources(root, files, stage)
  const lock = JSON.parse(readFileSync(join(root, codeRoot, 'Packages/Checksums.json')))
  const prefix = codeRoot + '/Packages/'
  for (const item of files.filter(n => n.startsWith(prefix + 'Web/'))) {
    assert.equal(sha(join(stage, item)), lock.hashes[item.slice(prefix.length)], item)
  }
  writeFileSync(join(stage, 'Usage.txt'), [
    '本包包含 C++17 源码、Web 接入包和浏览器示例。请在解压后的 JobsMobileDB 目录执行。',
    'cmake -S ' + codeRoot + ' -B build -DJMDB_TESTS=ON',
    'cmake --build build --parallel 3',
    'ctest --test-dir build --output-on-failure',
    '首轮构建下载并核验固定依赖。浏览器用法见 ' + codeRoot + '/Packages/Web/README.md。',
    '部署示例前在 ' + webExample + ' 目录使用 Node.js 24 分别执行 npm ci 和 npm run build。',
  ].join('\n')+'\n')
  archive(stage, out, product + '-SDK.tar.gz')
}

export function build(product, destination) {
  assert.equal(product, 'JobsMobileDB')
  const output = resolve(destination)
  const dir = mkdtempSync(join(tmpdir(), 'jobsim-pack-'))
  try {
    mkdirSync(output, {recursive:true})
    assert.equal(readdirSync(output).length, 0, 'Use an empty output directory')
    const ready = join(dir, 'complete')
    mkdirSync(ready)
    sdk(product, dir, ready)
    const expected = manifest.filter(n => n.startsWith(product + '-')).sort()
    assert.deepEqual(list(ready), expected)
    for (const file of expected) copyFileSync(join(ready,file), join(output,file), constants.COPYFILE_EXCL)
  } finally {
    rmSync(dir, {recursive:true, force:true})
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assert.equal(process.argv.length, 4)
  build(process.argv[2], process.argv[3])
}
