#!/usr/bin/env node
// 建立 NBA 官方球员 ID 映射表
//   来源：https://www.nba.com/sitemap_players.xml（11145 条 /player/{id}/{slug}）
//   匹配：英文名归一化后比对，重名用生日消歧
//
// 用法：node scripts/player-ids.mjs [--force]

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE = path.join(ROOT, 'scripts/.cache');
const SRC_DIR = path.join(CACHE, 'players');
const OUT = path.join(CACHE, 'nba-ids.json');

const SITEMAP = 'https://www.nba.com/sitemap_players.xml';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const FORCE = process.argv.includes('--force');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** "T.J. McConnell" / "De'Aaron Fox" / "Bobby Portis Jr." -> "tjmcconnell" / "deaaronfox" / "bobbyportis" */
const key = (s = '') =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/(jr|sr|ii|iii|iv)$/, '');

async function text(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(40000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(2500 * (i + 1));
    }
  }
}

// ---------- 1. sitemap ----------

await fs.mkdir(CACHE, { recursive: true });
const xmlPath = path.join(CACHE, 'sitemap_players.xml');
let xml;
if (!FORCE && (await fs.access(xmlPath).then(() => true, () => false))) {
  xml = await fs.readFile(xmlPath, 'utf8');
  console.log('sitemap：复用缓存');
} else {
  xml = await text(SITEMAP);
  await fs.writeFile(xmlPath, xml, 'utf8');
  console.log(`sitemap：已下载 ${(xml.length / 1024 / 1024).toFixed(2)}MB`);
}

const byName = new Map();
let entries = 0;
for (const m of xml.matchAll(/<loc>https:\/\/www\.nba\.com\/player\/(\d+)\/([a-z0-9-]+)<\/loc>/g)) {
  const id = +m[1];
  const slug = m[2];
  entries++;
  const k = key(slug.replace(/-/g, ' '));
  if (!k) continue;
  if (!byName.has(k)) byName.set(k, []);
  const arr = byName.get(k);
  if (!arr.some((e) => e.id === id)) arr.push({ id, slug });
}
console.log(`sitemap：${entries} 条 URL，${byName.size} 个姓名键`);

// ---------- 2. 本地球员 ----------

const files = (await fs.readdir(SRC_DIR).catch(() => [])).filter((f) => f.endsWith('.json'));
if (!files.length) {
  console.error(`没有本地球员数据：${SRC_DIR}\n先运行 node scripts/fetch-players.mjs`);
  process.exit(1);
}
const local = [];
for (const f of files) local.push(JSON.parse(await fs.readFile(path.join(SRC_DIR, f), 'utf8')));
console.log(`本地球员：${local.length} 人`);

// ---------- 3. 匹配 ----------

const exact = [];
const ambiguous = [];
const missing = [];

for (const p of local) {
  const k = key(p.enName || p.espnName || '');
  const cands = byName.get(k) || [];
  if (cands.length === 1) exact.push({ p, nbaId: cands[0].id, slug: cands[0].slug });
  else if (cands.length > 1) ambiguous.push({ p, cands });
  else missing.push(p);
}
console.log(`\n唯一命中 ${exact.length} | 重名待消歧 ${ambiguous.length} | 未命中 ${missing.length}`);

// ---------- 4. 生日消歧 ----------

const resolved = [...exact];
for (const { p, cands } of ambiguous) {
  // 先按 ID 大者优先（现役更可能是大 ID），再用生日确认
  const sorted = [...cands].sort((a, b) => b.id - a.id);
  let pick = null;
  for (const c of sorted.slice(0, 3)) {
    try {
      const html = await text(`https://www.nba.com/player/${c.id}/${c.slug}`);
      const bd = (html.match(/"BIRTHDATE"\s*:\s*"?(\d{4}-\d{2}-\d{2})/) || [])[1];
      if (bd && p.born && bd === p.born) {
        pick = c;
        break;
      }
    } catch {}
    await sleep(1500);
  }
  if (!pick) {
    pick = sorted[0];
    console.log(`  ⚠ ${p.name} 生日未验证，取最大 ID ${pick.id}`);
  } else {
    console.log(`  ✓ ${p.name} → ${pick.id}（生日 ${p.born} 核对通过）`);
  }
  resolved.push({ p, nbaId: pick.id, slug: pick.slug });
}

// ---------- 5. 输出 ----------

const map = {};
for (const { p, nbaId, slug } of resolved) {
  map[p.playerId] = {
    nbaId,
    slug,
    name: p.name,
    enName: p.enName,
    espnId: p.espnId ?? null,
    teamCode: p.teamCode,
    photo: `photos/${nbaId}.png`,
  };
}
await fs.writeFile(OUT, JSON.stringify({ updatedAt: new Date().toISOString(), source: SITEMAP, count: resolved.length, missing: missing.map((m) => m.name), map }, null, 2) + '\n', 'utf8');

console.log(`\n映射表：${OUT}（${resolved.length} 人）`);
if (missing.length) console.log(`未命中 ${missing.length} 人：${missing.map((m) => `${m.name}(${m.enName})`).join('、')}`);
