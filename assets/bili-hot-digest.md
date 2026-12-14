# B站热门视频每日整理

采集 B 站官方热门 API，按方向筛选，为每条热门视频写中文总结描述。素材与结果默认写入插件自带的 `assets/out/`（可用 `--out-dir` 覆盖）；脚本 `collect.mjs` 与配置 `digest-config.json` 都在本技能的资源目录里。

## 可用方向

配置在 `digest-config.json`：
- `AI`（默认）— AI 技术向：大模型 / LLM / AI 工具 / 开源 / 发布 / 评测 / 教程 / 算力等；自动排除短剧类视频，命中不足时不用娱乐视频补足
- `科技`、`游戏`、`知识`、`财经`、`生活`
- 自定义关键词：`--keywords "词1,词2" --label "方向名"`

## 流程

1. 确定方向：用户没说就用默认 `AI`；用户说了方向或关键词就对应传入。
2. 采集素材（脚本只抓数据，不调用模型，不花 token）。`collect.mjs` 位于本技能资源目录，用下面命令（相对本技能基目录执行）：

```bash
node collect.mjs --category AI
```

自定义方向示例：

```bash
node collect.mjs --keywords "AI,大模型,智能体" --label "AI 定制" --top 10
```

3. 脚本 stdout 返回 JSON，含 `material` 路径（在 `--out-dir` 指定目录下）。用 read 工具读取该 markdown 素材文件。
4. 为素材里每条视频写一段 150-250 字中文总结：讲清讲了什么、核心观点/看点、适合谁看；口语化、有信息量、不复述标题、不编造字幕里没有的事实。有字幕节选时以字幕为准，没有时只依据标题+简介，并注明"（依据标题与简介）"。
5. 汇总成一份带日期和方向标记的中文报告。开头写一行：`B站热门 · <方向> · <日期> · 扫描N条/命中M条`。每条格式：

```
### N. 视频标题
链接：https://www.bilibili.com/video/BVxxx
UP主：xxx ｜ 分区：xxx ｜ 播放：xxx
总结：<150-250字>
```

6. 把报告写入 `<out-dir>/digest-<方向>-<日期>.md`，并用 present 交付给用户。

## 说明

- 热门接口 `https://api.bilibili.com/x/web-interface/popular` 无需登录；偶发 `-352` 风控脚本会自动重试退避。
- 字幕走 `player/v2` + `subtitle_url`，只有部分视频有字幕；没有字幕不影响总结。
- `--out-dir` 可指向任意可写目录；不传时写到脚本自身所在 `out/`。
