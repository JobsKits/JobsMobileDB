// Independent, explicit distribution inputs. Never recurse through a host or its local SDKs.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const under = (dir, names) => names.map(name => dir + '/' + name)

export const codeRoot = '代码/项目代码'
export const webExample = '代码/接入示例/Web'

export function databaseFiles(root) {
  const cmake = readFileSync(join(root, codeRoot, 'CMakeLists.txt'), 'utf8')
  const sdk = [
    'LICENSE', 'ThirdPartyNotices.txt', 'CMakeLists.txt', 'Dependencies.cmake',
    'Include/jmdb.h', 'Include/module.modulemap', 'Core/Database.cpp', 'Core/Dispatcher.cpp', 'Core/Internal.hpp',
    ...under('Tests', ['Example.cpp', 'Contract.cpp', 'Workload.cpp', 'Support.hpp', 'Sync.hpp', 'Upstream.cpp']),
    ...under('Bridges/iOS', ['JMDBConnection.h', 'JMDBConnection.m', 'JobsMobileDB.swift']),
    ...under('Bridges/Web', ['Mobile.cpp', 'Worker.mjs', ...(cmake.includes('Bridges/Web/OPFS.js') ? ['OPFS.js'] : [])]),
    ...under('Packages/Web', ['package.json', 'README.md', 'index.mjs', 'index.d.ts', 'vite.cjs', 'vite.d.ts',
      ...under('Assets', ['Demo.mjs', 'LICENSE', 'Mobile.mjs', 'Mobile.wasm', 'ThirdPartyNotices.txt', 'Worker.mjs'])]),
  ]
  return [
    ...under(codeRoot, sdk),
    ...under(webExample, ['index.html', 'Main.mjs', 'Store.mjs', 'Strings.mjs', 'Style.css',
      'vite.config.mjs', 'package.json', 'package-lock.json', 'Tests/Browser.test.mjs'])
  ]
}
