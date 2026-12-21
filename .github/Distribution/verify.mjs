import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { root } from './package.mjs'
import { codeRoot, webExample } from './files.mjs'

const temp = mkdtempSync(join(tmpdir(), 'jobsim-check-'))
const [part, archive] = process.argv.slice(2)
function run(cmd, args, cwd = root, env = {}) {
  return execFileSync(cmd, args, {cwd, env:{...process.env, ...env}, stdio:'inherit'})
}

function database(dir) {
  const build = join(temp,'cmake')
  run('cmake',['-S',join(dir,codeRoot),'-B',build,'-DCMAKE_BUILD_TYPE=Release','-DJMDB_TESTS=ON'])
  run('cmake',['--build',build,'--parallel','3'])
  const tests = JSON.parse(execFileSync('ctest',['--test-dir',build,'--show-only=json-v1'])).tests.map(t=>t.name)
  for (const name of ['Example','Contract']) assert.ok(tests.includes(name), name)
  run('ctest',['--test-dir',build,'--output-on-failure','--no-tests=error'])
  const report = JSON.parse(execFileSync(join(build,'Workload'),['10000'],{maxBuffer:16*1024*1024}))
  assert.equal(report.passed,true)
  assert.equal(report.initialRows,10000)
  assert.equal(report.rounds,100)
  const example = join(dir,webExample)
  run('npm',['ci','--no-audit','--no-fund'],example)
  run('npm',['run','build'],example)
  run(process.execPath,['--test','Tests/Browser.test.mjs'],example)
}

try {
  assert.equal(part, 'JobsMobileDB')
  run('tar',['-xzf',resolve(archive),'-C',temp])
  database(join(temp,part))
} finally {
  rmSync(temp, {recursive:true,force:true})
}
