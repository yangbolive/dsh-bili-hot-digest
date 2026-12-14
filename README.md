# dsh-bili-hot-digest

每日整理哔哩哔哩热门视频的 DeepSeek Harness（DSH）技能插件。采集 B 站官方热门 API，按 AI / 科技 / 游戏 / 知识 / 财经 / 生活或自定义关键词筛选，为每条视频生成中文总结报告并交付。

## 安装

在 DSH 的插件市场搜索 `dsh-bili-hot-digest` 并安装；安装后会话技能目录出现 `bili-hot-digest`。

也可在对话里让 DSH 安装：`请安装插件 dsh-bili-hot-digest`。

## 使用

说「B站热门总结」「每日整理B站热门」「AI 类热门视频总结」「看B站热门」即可触发；也可直接对用户说指定方向，例如「整理今天 B 站游戏热门」。

方向由 `assets/digest-config.json` 配置，默认 `AI`。自定义方向可用 `--keywords "词1,词2" --label "方向名"`。

每日定时由 DSH 的 schedule 承担：建一条 RRULE 规则，prompt 让 agent 加载 `bili-hot-digest` 技能并指定方向。

## 配置

无必填配置项。可选参数通过技能命令传入：`--category`、`--keywords`、`--label`、`--top`、`--pages`、`--ps`、`--out-dir`。

## 外部服务与文件访问

- 网络：调用 B 站官方接口 `https://api.bilibili.com/x/web-interface/popular` 获取热门列表，`https://api.bilibili.com/x/player/v2` 及字幕 URL 获取部分视频字幕。无需登录。
- 本地写入：采集结果（JSON + 素材 Markdown）默认写到插件自身的 `assets/out/`，传 `--out-dir` 可写到任意可写目录；报告由 agent 落到所选输出目录并交付。

## 许可

MIT
