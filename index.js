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

const provider = {
  name: PROVIDER_NAME,
  list: () => Promise.resolve([CANDIDATE]),
  async get() {
    const body = await readFile(SKILL_BODY_URL, 'utf8');
    const c = currentConfig ?? {};
    const flag = [
      `--category ${c.defaultCategory ?? 'AI'}`,
      `--top ${c.topN ?? 12}`,
      `--pages ${c.pages ?? 2}`,
      `--ps ${c.ps ?? 50}`,
      `--retries ${c.retries ?? 2}`,
      `--timeout ${c.timeoutMs ?? 20000}`,
      `--delay ${c.delayMs ?? 700}`,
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

let currentConfig = null;

export const name = 'bili-hot-digest-plugin';
export const inject = ['skills'];

// Settings exposed in DSH > Plugins > B站热门整理. Values are persisted by cordis
// in the profile; apply() mirrors them into a resource file that collect.mjs (a
// standalone subprocess with no access to the cordis ctx) reads at run time.
export const Config = z.object({
  defaultCategory: z.string().default('AI'),
  topN: z.number().min(1).max(50).step(1).default(12),
  pages: z.number().min(1).max(10).step(1).default(2),
  ps: z.number().min(1).max(50).step(1).default(50),
  timeoutMs: z.number().min(1000).step(1).default(20000),
  delayMs: z.number().min(0).step(1).default(700),
  retries: z.number().min(0).max(10).step(1).default(2),
  withSubtitle: z.boolean().default(true),
});

export function apply(ctx, config) {
  currentConfig = config;
  const runtime = {
    defaultCategory: config.defaultCategory,
    source: {
      pages: config.pages,
      ps: config.ps,
      topN: config.topN,
      withSubtitle: config.withSubtitle,
    },
    request: {
      delayMs: config.delayMs,
      timeoutMs: config.timeoutMs,
      retries: config.retries,
    },
  };
  try {
    writeFileSync(USER_CONFIG_URL, JSON.stringify(runtime, null, 2), 'utf8');
  } catch (e) {
    console.warn('[bili-hot-digest] cannot persist settings, using built-in defaults:', e.message);
  }
  return ctx.skills.registerProvider(() => provider);
}
