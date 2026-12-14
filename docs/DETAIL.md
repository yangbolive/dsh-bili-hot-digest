# B站热门整理

把"每日整理 B 站热门视频按方向总结"打包成可安装的 DSH 插件。

- 安装后会话技能目录出现 `bili-hot-digest`：用户说"B站热门总结/每日整理B站热门/看B站热门"，或任务描述匹配时，模型加载该技能。
- 技能随插件携带采集脚本 `collect.mjs` 与关键词配置 `digest-config.json`；采集走 B 站官方热门 API，不消耗模型 token。
- 模型按素材逐条写中文总结，落盘为 Markdown 并用 present 交付。
- 每日定时由 DSH 的 schedule 承担：在自动化任务里建立一条 RRULE 规则，prompt 让 agent 加载 `bili-hot-digest` 技能并指定方向。

支持方向：AI（默认）、科技、游戏、知识、财经、生活，以及 `--keywords`/`--label` 自定义方向。
