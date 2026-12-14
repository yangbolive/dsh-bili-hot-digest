# 发布手册：dsh-bili-hot-digest

本目录是独立发布副本，已安装插件（`E:\AI工作区\dsh-bili-hot-digest-bundle`）未改动，不影响指向本会话的每日定时任务。

## 已完成的可移植性修复

- `assets/bili-hot-digest.md` 与 `assets/collect.mjs`：去掉硬编码的 `E:\AI工作区\bili-hot-digest\out`，默认输出到插件自身 `assets/out/`。
- `package.json`：`@local/dsh-bili-hot-digest` → `dsh-bili-hot-digest`，去掉 `private`；补 `repository`/`homepage`/`bugs`/`author`/`license`/`keywords`；`engines.dsh` 从 `^0.3.0-rc.1` 放宽为 `>=0.3.0-rc.1`，peerDependencies 同步放宽。
- 补 `README.md`（安装/配置/外部服务）、`LICENSE`（MIT）、`awesome-dsh-plugin/yangbolive__dsh-bili-hot-digest.yml`。

跨版本兼容范围 `>=0.3.0-rc.1` / `>=4.2.0` 是发布策略上的放宽，尚未在多个 DSH 版本实测；若收到兼容反馈再收紧。

## 待办 1：建 GitHub 仓库并推送

用户名已确认：`yangbolive`（`185079277@qq.com` 的 GitHub 登录名，来源：该邮箱 9 条 commit 的 author.login）。

在 GitHub 新建公开仓库 `yangbolive/dsh-bili-hot-digest`，然后把本目录内容作为仓库根目录推送：

```
cd E:\AI工作区\dsh-bili-hot-digest-publish
git init
git add .
git commit -m "dsh-bili-hot-digest v1.0.0"
git branch -M main
git remote add origin https://github.com/yangbolive/dsh-bili-hot-digest.git
git push -u origin main
```

推送后在仓库 Settings 里加 topic：`dsh-plugin`。

## 待办 2：发布到 npm

当前机器 node v24.22.0 / npm 11.19.1 / registry https://registry.npmjs.org/。`dsh-bili-hot-digest` 包名查询为 404（未被占用）。

先确认 npm 已登录（未登录会报 `ENEEDAUTH`）：`npm whoami`。若报未登录，先 `npm login`，按提示输入 npmjs.com 账号密码与邮箱验证码。

```
cd E:\AI工作区\dsh-bili-hot-digest-publish
npm pack --dry-run
npm publish --access public
```

国内网络若发布失败，可临时用镜像中转：`npm publish --access public --registry=https://registry.npmmirror.com`（包会同步到官方源，但同步有延迟）。

`npm pack --dry-run` 输出必须包含：`index.js`、`cordis.patch.yml`、`assets/bili-hot-digest.md`、`assets/collect.mjs`、`assets/digest-config.json`、`locale/en.json`、`locale/zh.json`、`icon.svg`、`README.md`、`LICENSE`。

新包有约 24 小时 release-age 等待期（pnpm 默认），说明见 https://dshmarket.com/guides/release-age-wait/ 。

## 待办 3：提 awesome-dsh-plugin PR

1. fork `awesome-dsh-plugin/awesome-dsh-plugin`。
2. 把本目录的 `awesome-dsh-plugin/yangbolive__dsh-bili-hot-digest.yml` 复制到 fork 的 `data/plugins/` 下（文件名保持不变）。不要手改 README，CI 会重新生成。
3. 开 PR，等自动检查通过。

合并后条目同时进入 awesome-dsh-plugin.com、dsh-market 和 format-1 Discover 索引。

## 待办 4：验证上架

- https://dshmarket.com/browse/ 搜 `dsh-bili-hot-digest`。
- https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json 查包记录。
- DSH 0.2.1+ 可把上面这个索引 URL 加为 format-1 源。

## 可选：截图

市场详情会展示 `screenshots.json`（1–8 张，放包根目录，相对路径或 HTTPS URL）。当前没有真实截图，故未创建该文件。补图时新建：

```
[
  "docs/screenshot-1.png"
]
```

并把图片放进 `docs/`，重新 `npm publish` 升版本即可。

## 回滚

本次未改动已安装插件与 profile。若发布后需撤回：npm `npm unpublish dsh-bili-hot-digest@1.0.0`（仅在宽限期内），并 revert 对应 PR。
