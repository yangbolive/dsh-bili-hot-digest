import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { BUNDLED_SKILL_RANK } from '@deepseek-ai/dsh-skill';

const PROVIDER_NAME = 'bili-hot-digest';
const SKILL_BODY_URL = new URL('../assets/bili-hot-digest.md', import.meta.url);
const RESOURCE_BASE = {
  kind: 'directory',
  path: fileURLToPath(new URL('../assets/', import.meta.url)),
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
    return {
      name: CANDIDATE.name,
      description: CANDIDATE.description,
      invocation: CANDIDATE.invocation,
      provider: CANDIDATE.provider,
      source: CANDIDATE.source,
      resourceBase: RESOURCE_BASE,
      content: await readFile(SKILL_BODY_URL, 'utf8'),
    };
  },
};

export const name = 'bili-hot-digest-plugin';
export const inject = ['skills'];

export function apply(ctx) {
  return ctx.skills.registerProvider(() => provider);
}
