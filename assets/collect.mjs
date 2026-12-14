#!/usr/bin/env node
// 采集 B 站热门并按方向打分排序，输出结构化 JSON + 供模型总结的素材文本。
// 用法:
//   node collect.mjs --category AI
//   node collect.mjs --category 游戏 --top 10
//   node collect.mjs --keywords "AI,大模型,智能体" --label "AI 定制"
//   node collect.mjs --category AI --out-dir /path/to/output
//   node collect.mjs --category AI --top 10 --pages 3 --timeout 30000 --no-subtitle
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const a = {};
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith('--')) continue;
    const next = argv[i + 1];
    // Bare flags such as --no-subtitle take no value; do not consume the next flag.
    if (next === undefined || next.startsWith('--')) {
      a[k.slice(2)] = true;
    } else {
      a[k.slice(2)] = next;
      i++;
    }
  }
  return a;
}
const args = parseArgs(process.argv);

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Referer: 'https://www.bilibili.com/',
  Accept: 'application/json, text/plain, */*',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, cfg) {
  const n = cfg.retries ?? 2;
  let lastErr;
  for (let i = 0; i <= n; i++) {
    try {
      const res = await fetch(url, {
        headers: HEADERS,
        signal: AbortSignal.timeout(cfg.timeoutMs ?? 20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j = await res.json();
      if (j && j.code && j.code !== 0) {
        if (j.code === -352) {
          lastErr = new Error(`风控 -352`);
          await sleep(1500 * (i + 1));
          continue;
        }
        throw new Error(`B站 code=${j.code} ${j.message ?? ''}`);
      }
      return j;
    } catch (e) {
      lastErr = e;
      if (i < n) await sleep(800 * (i + 1));
    }
  }
  throw lastErr;
}

async function fetchSubtitle(bvid, cid, cfg) {
  try {
    const p = await getJSON(`https://api.bilibili.com/x/player/v2?bvid=${bvid}&cid=${cid}`, cfg);
    const subs = p?.data?.subtitle?.subtitles ?? [];
    if (!subs.length) return null;
    const url = subs[0].subtitle_url?.startsWith('//')
      ? 'https:' + subs[0].subtitle_url
      : subs[0].subtitle_url;
    if (!url) return null;
    const s = await getJSON(url, cfg);
    const body = Array.isArray(s?.body) ? s.body : [];
    return body.map((x) => x.content).filter(Boolean).join(' ').slice(0, 4000);
  } catch {
    return null;
  }
}

function pickCategory(config, args) {
  if (args.keywords) {
    return {
      key: args.label || 'CUSTOM',
      label: args.label || '自定义方向',
       keywords: String(args.keywords).split(/[,，]/).map((s) => s.trim()).filter(Boolean),
       exclude: [],
       techBoost: [],
     };
   }
   const key = args.category || config.defaultCategory || 'AI';
   const c = config.categories[key];
   if (!c) {
     const keys = Object.keys(config.categories);
     throw new Error(`未知方向 ${key}，可选：${keys.join(' / ')}`);
   }
   return { key, label: c.label || key, keywords: c.keywords, exclude: c.exclude || [], techBoost: c.techBoost || [], strictTech: c.strictTech === true };
 }

function kwHit(text, kw) {
  const s = String(kw);
  if (/^[\x00-\x7F]+$/.test(s)) {
    // 纯 ASCII 关键词用词边界，避免 Aiobahn / Air 这类把 "AI" 子串误命中
    const esc = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^A-Za-z0-9])${esc}([^A-Za-z0-9]|$)`, 'i').test(text);
  }
  return text.toLowerCase().includes(s.toLowerCase());
}

function videoText(v) {
  return `${v.title} ${v.desc ?? ''} ${v.tname ?? ''} ${v.tname2 ?? ''} ${v.owner?.name ?? ''}`;
}

function score(v, keywords, techBoost) {
  const text = videoText(v);
  const hits = [];
  for (const kw of keywords) {
    if (kwHit(text, kw)) hits.push(kw);
  }
  const titleHits = hits.filter((kw) => kwHit(v.title, kw)).length;
  const techHits = (techBoost || []).filter((kw) => kwHit(text, kw)).length;
  const st = v.stat ?? {};
  const view = st.view || 0;
  const engage = view > 0 ? ((st.like || 0) + (st.coin || 0) * 2 + (st.favorite || 0) * 2 + (st.reply || 0)) / view : 0;
  const hot = Math.min(engage, 1) * 40 + Math.log10(view + 1) * 8;
  return { hits, tech: techHits, score: hits.length * 100 + titleHits * 30 + techHits * 45 + hot, hot: +hot.toFixed(2) };
}

async function main() {
  const base = JSON.parse(await fs.readFile(path.join(__dirname, 'digest-config.json'), 'utf8'));
  let config = base;
  try {
    const user = JSON.parse(await fs.readFile(path.join(__dirname, 'user-config.json'), 'utf8'));
    config = {
      ...base,
      defaultCategory: user.defaultCategory ?? base.defaultCategory,
      source: { ...base.source, ...(user.source ?? {}) },
      request: { ...base.request, ...(user.request ?? {}) },
    };
  } catch {
    // No settings saved yet (fresh install or read-only plugin dir): use built-ins.
  }
  const cat = pickCategory(config, args);
  const pages = Number(args.pages ?? config.source.pages ?? 2);
  const ps = Number(args.ps ?? config.source.ps ?? 50);
  const topN = Number(args.top ?? config.source.topN ?? 12);
  const cfgReq = {
    ...config.request,
    retries: Number(args.retries ?? config.request.retries),
    timeoutMs: Number(args.timeout ?? config.request.timeoutMs ?? 20000),
    delayMs: Number(args.delay ?? config.request.delayMs ?? 700),
  };
  const withSubtitle = args['no-subtitle'] ? false : (config.source.withSubtitle !== false);

  const raw = [];
  for (let pn = 1; pn <= pages; pn++) {
    try {
      const j = await getJSON(`https://api.bilibili.com/x/web-interface/popular?ps=${ps}&pn=${pn}`, cfgReq);
      for (const v of j?.data?.list ?? []) raw.push(v);
      console.error(`[collect] popular page ${pn}/${pages}: +${(j?.data?.list ?? []).length}`);
    } catch (e) {
      console.error(`[collect] popular page ${pn} failed: ${e.message}`);
    }
    await sleep(cfgReq.delayMs ?? 700);
  }

  const uniq = new Map();
  for (const v of raw) if (v.bvid && !uniq.has(v.bvid)) uniq.set(v.bvid, v);

  const isExcluded = (v) => (cat.exclude || []).some((w) => kwHit(videoText(v), w));
  const scored = [...uniq.values()].filter((v) => !isExcluded(v)).map((v) => {
    const s = score(v, cat.keywords, cat.techBoost);
    return {
      bvid: v.bvid,
      title: v.title,
      author: v.owner?.name ?? '',
      tname: v.tname ?? '',
      pubdate: v.pubdate ? new Date(v.pubdate * 1000).toISOString() : '',
      view: v.stat?.view ?? 0,
      like: v.stat?.like ?? 0,
      coin: v.stat?.coin ?? 0,
      favorite: v.stat?.favorite ?? 0,
      reply: v.stat?.reply ?? 0,
      duration: v.duration ?? 0,
      url: `https://www.bilibili.com/video/${v.bvid}`,
      desc: String(v.desc ?? '').slice(0, 1200),
      cid: v.cid,
      pic: v.pic,
      ...s,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  // strictTech: only videos hitting a real technical term count as a match, so
  // entertainment clips that merely mention a model name never crowd out tools.
  const matched = scored.filter((x) => cat.strictTech ? (x.tech >= 1 && x.hits.length > 0) : x.hits.length > 0);
  let picked = matched.slice(0, topN);
  const strict = (cat.exclude || []).length > 0;
  if (picked.length < topN && !strict) {
    const others = scored.filter((x) => x.hits.length === 0).slice(0, topN - picked.length)
      .map((x) => ({ ...x, filler: true }));
    picked = picked.concat(others);
  }

  if (withSubtitle) {
    for (const v of picked) {
      if (!v.cid) continue;
      const sub = await fetchSubtitle(v.bvid, v.cid, cfgReq);
      v.subtitle = sub;
      if (sub) console.error(`[collect] subtitle ok: ${v.bvid} (${sub.length} chars)`);
      await sleep(cfgReq.delayMs ?? 700);
    }
  }

  const outDir = args['out-dir'] ? path.resolve(String(args['out-dir'])) : path.join(__dirname, 'out');
  await fs.mkdir(outDir, { recursive: true });
  const day = new Date().toISOString().slice(0, 10);
  const safeKey = cat.key.replace(/[^\w\u4e00-\u9fa5-]/g, '_');
  const jsonPath = path.join(outDir, `${safeKey}-${day}.json`);
  const mdPath = path.join(outDir, `${safeKey}-${day}-material.md`);

  const payload = {
    generatedAt: new Date().toISOString(),
    category: cat,
    source: { api: 'popular', pages, ps, scanned: uniq.size },
    items: picked.map((v, i) => ({ rank: i + 1, ...v })),
  };
  await fs.writeFile(jsonPath, JSON.stringify(payload, null, 2), 'utf8');

  const lines = [
    `# B站热门素材 · ${cat.label} · ${day}`,
    '',
    `扫描 ${uniq.size} 条热门，命中方向 ${matched.length} 条，精选 ${picked.length} 条。`,
    '以下为原始素材。请据此为每条写一段 150-250 字的中文总结描述：讲清视频讲了什么、核心看点/观点、适合谁看，语言口语化、有信息量，不要复述标题。',
    '',
  ];
  for (const v of payload.items) {
    lines.push(`## ${v.rank}. ${v.title}`);
    lines.push(`- 链接：${v.url}`);
    lines.push(`- UP：${v.author}　分区：${v.tname}　播放：${v.view.toLocaleString()}　点赞：${v.like.toLocaleString()}`);
    lines.push(`- 命中方向：${v.hits.join('、') || '（未命中，按热度补足）'}${v.tech ? ` ｜ 技术权重：${v.tech}` : ''}`);
    if (v.desc) lines.push(`- 简介：${v.desc.replace(/\s+/g, ' ').slice(0, 800)}`);
    if (v.subtitle) lines.push(`- 字幕节选：${v.subtitle.replace(/\s+/g, ' ').slice(0, 2000)}`);
    lines.push('');
  }
  await fs.writeFile(mdPath, lines.join('\n'), 'utf8');

  console.log(JSON.stringify({ category: cat.label, scanned: uniq.size, excluded: uniq.size - scored.length, matched: matched.length, picked: picked.length, strict, json: jsonPath, material: mdPath }, null, 2));
}

main().catch((e) => {
  console.error('[collect] fatal:', e.message);
  process.exit(1);
});
