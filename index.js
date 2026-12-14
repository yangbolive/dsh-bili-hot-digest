import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import z from '@deepseek-ai/schemastery';
import { BUNDLED_SKILL_RANK } from '@deepseek-ai/dsh-skill';

const PROVIDER_NAME = 'bili-hot-digest';
const SKILL_BODY_URL = new URL('./assets/bili-hot-digest.md', import.meta.url);
const USER_CONFIG_URL = new URL('./assets/user-config.json', import.meta.url);
const RESOURCE_BASE = {
  kind: 'directory',
  path: fileURLToPath(new URL('./assets/', import.meta.url)),
};

const CANDIDATE = {
  name: 'bili-hot-digest',
  description:
    '每日整理哔哩哔哩热门视频：采集 B 站官方热门 API，按 AI/科技/游戏/知识/财经/生活或自定义关键词筛选，为每条视频生成中文总结报告并交付。用户说"B站热门总结/每日整理B站热门/AI类热门视频总结/看B站热门"时加载。',
  invocation: { modelInvocable: true, userInvocable: true },
  provider: PROVIDER_NAME,
  source: 'bundled',
  resourceBase: RESOURCE_BASE,
  rank: BUNDLED_SKILL_RANK,
  locator: SKILL_BODY_URL,
};

// Volatile config fields are stable references: their .get() result changes in place
// when the user edits settings, without re-running apply(). Ordinary fields hold plain
// values. Normalise both shapes so the skill text and the subprocess always see fresh data.
function fieldValue(field, fallback) {
  const raw = field === undefined || field === null ? undefined
    : (typeof field.get === 'function' ? field.get() : field);
  return raw === undefined || raw === null ? fallback : raw;
}

function readConfig(config = {}) {
  return {
    defaultCategory: fieldValue(config.defaultCategory, 'AI'),
    topN: fieldValue(config.topN, 12),
    pages: fieldValue(config.pages, 5),
    ps: fieldValue(config.ps, 50),
    timeoutMs: fieldValue(config.timeoutMs, 20000),
    delayMs: fieldValue(config.delayMs, 700),
    retries: fieldValue(config.retries, 2),
    withSubtitle: fieldValue(config.withSubtitle, true),
  };
}

let currentConfig = null;

function persistRuntime(c) {
  const runtime = {
    defaultCategory: c.defaultCategory,
    source: { pages: c.pages, ps: c.ps, topN: c.topN, withSubtitle: c.withSubtitle },
    request: { delayMs: c.delayMs, timeoutMs: c.timeoutMs, retries: c.retries },
  };
  try {
    writeFileSync(USER_CONFIG_URL, JSON.stringify(runtime, null, 2), 'utf8');
  } catch (e) {
    console.warn('[bili-hot-digest] cannot persist settings, using built-in defaults:', e.message);
  }
}

const provider = {
  name: PROVIDER_NAME,
  list: () => Promise.resolve([CANDIDATE]),
  async get() {
    const body = await readFile(SKILL_BODY_URL, 'utf8');
    const c = readConfig(currentConfig);
    persistRuntime(c);
    const flag = [
      `--category ${c.defaultCategory}`,
      `--top ${c.topN}`,
      `--pages ${c.pages}`,
      `--ps ${c.ps}`,
      `--retries ${c.retries}`,
      `--timeout ${c.timeoutMs}`,
      `--delay ${c.delayMs}`,
      c.withSubtitle === false ? '--no-subtitle' : '',
    ].filter(Boolean).join(' ');
    const injected = `${body.trimEnd()}\n\n## 本次生效配置（来自插件设置）\n\n除非用户另行指定，运行 collect.mjs 时请附加以下参数：\n\n\`\`\`bash\nnode collect.mjs ${flag}\n\`\`\`\n`;
    return {
      name: CANDIDATE.name,
      description: CANDIDATE.description,
      invocation: CANDIDATE.invocation,
      provider: CANDIDATE.provider,
      source: CANDIDATE.source,
      resourceBase: RESOURCE_BASE,
      content: injected,
    };
  },
};

export const name = 'bili-hot-digest-plugin';
export const inject = ['skills'];

// Volatile fields make the settings form editable in DSH > Plugins > B站热门整理:
// dsh-settings only projects fields marked .volatile() into the live form.
export const Config = z.object({
  defaultCategory: z.string().default('AI').volatile(),
  topN: z.number().min(1).max(50).step(1).default(12).volatile(),
  pages: z.number().min(1).max(10).step(1).default(5).volatile(),
  ps: z.number().min(1).max(50).step(1).default(50).volatile(),
  timeoutMs: z.number().min(1000).step(1).default(20000).volatile(),
  delayMs: z.number().min(0).step(1).default(700).volatile(),
  retries: z.number().min(0).max(10).step(1).default(2).volatile(),
  withSubtitle: z.boolean().default(true).volatile(),
});

export function apply(ctx, config) {
  currentConfig = config;
  persistRuntime(readConfig(config));
  return ctx.skills.registerProvider(() => provider);
}
