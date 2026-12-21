# JobsMobileDB · 构建与发行

![Jobs出品，必属精品](https://picsum.photos/1500/400)

<!-- jobs-toc:start -->
<!-- jobs-toc:source {"v":2,"token":"[toc]"} -->
<details>
<summary>📚 目录（点击展开 / 收起）</summary>

- [🔥 前言](#%E5%89%8D%E8%A8%80)
- [一、开发包](#matrix)
- [二、构建与验收](#gates)
- [三、发布草稿与故障处理](#draft)
- [四、本地复验](#local)

</details>
<!-- jobs-toc:end -->

---

## 🔥 <span id="前言">前言</span>

> 当前总行数：23（有效行，不计空行、以 # 开头的行和代码围栏行，代码正文计入）

[CI 工作流](../workflows/CI.yml) · [发布工作流](../workflows/Release.yml) · [压缩包清单](./assets.json) · [打包规则](./files.mjs) · [项目说明](../../README.md)

## 一、<span id="matrix">开发包</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

JobsMobileDB 独立构建和发布。将该项目根目录作为仓库根即可使用本工作流。无需检出 JobsIM 或其他同级产品。宿主项目内的依赖副本由宿主单独验证，发布新版本不会自动覆盖副本。

压缩包 `JobsMobileDB-SDK.tar.gz` 通过[白名单](./files.mjs)和[打包脚本](./package.mjs)选取文件，版本号看标签。下载后先对照同一版本的 `SHA256SUMS` 核验压缩包，解压后查看 `Usage.txt`。内核位于 `代码/项目代码/`，浏览器示例位于 `代码/接入示例/Web/`，请保留相对位置。完整示例、官网及报告见同一标签下的源码。

包含 C++17 核心与测试、iOS 和 Web 桥接源码、可导入的 Web 包与浏览器示例。首次编译需要联网下载锁定的依赖。当前开发版本使用明文库，只可写入隔离测试数据。

## 二、<span id="gates">构建与验收</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

每次分支推送、拉取请求或手动运行 CI 都会构建并验收这个独立开发包。只有发布流程调用 CI 并显式传入 `release: true` 时，才暂存本次构建的压缩包，保留 3 天。

独立工程还会校验组件文件、官网与 Web 桥接，逐项比对重建的 Demo 源码归档与预置归档，核对鸿蒙暂存构建所用的两种原生库。**JobsMobileDB** 从待交付包解压，编译并运行 CTest，用 10,000 行数据执行 100 轮负载测试。Web 使用仓库中已有的 WASM 文件，逐项对照摘要，再构建示例并验证 OPFS 写入、刷新、重读和重复写入。

[验收脚本](./verify.mjs)直接解包并验证。解包示例使用示例项目的锁文件，官网与 Web 桥接使用 `官网/package-lock.json`。WASM 校验范围是现有二进制与仓库摘要的一致性和示例功能。该任务没有重新编译 WASM，也未在移动真机上执行。

## 三、<span id="draft">发布草稿与故障处理</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

推送版本标签（如 `v0.1.0` 或 `v0.1.0-rc.1`），或在 Release 工作流中填写已有标签。手动选中的分支或标签须指向同一提交。[发布脚本](./release.mjs)复核标签和提交，复用当前提交的 CI，核验该开发包的名称、数量、可读性和摘要，生成 `SHA256SUMS`。仅草稿任务有写权限。

同名草稿或版本已存在时会停止。上传后还要核对远端附件状态、大小和摘要。中途失败可能留下不完整草稿，重试前请人工核实。工作流不会创建标签、覆盖既有版本或自动公开发布。

## 四、<span id="local">本地复验</span> <a href="#前言" style="font-size:17px; color:green;"><b>🔼</b></a> <a href="#🔚" style="font-size:17px; color:green;"><b>🔽</b></a>

`发布包/` 保留本机产物，整个目录由 Git 忽略。请在独立、干净的仓库副本根目录执行，准备 [**Node.js**](https://nodejs.org/) 24、Chrome、tar、CMake 3.21 及以上和 C++17 工具链。首次运行需要联网下载依赖。Chrome 位于非常规位置时，可设置 `CHROME_BIN` 指向浏览器程序。

```sh
(
  set -eu
  output="$(mktemp -d)"
  node --test .github/Distribution/package.test.mjs .github/Distribution/release.test.mjs
  node .github/Distribution/package.mjs JobsMobileDB "$output"
  node .github/Distribution/verify.mjs JobsMobileDB "$output/JobsMobileDB-SDK.tar.gz"
  printf '%s\n' "$output"
)
```

<a id="🔚" href="#前言" style="font-size:17px; color:green; font-weight:bold;">我是有底线的➤点我回到首页</a>
