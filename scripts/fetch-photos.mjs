#!/usr/bin/env node
// 下载 NBA 官方高清球员头像 → data/photos/{nbaId}.png
//
// 用法：
//   node scripts/fetch-photos.mjs                 # 1040×760（约 175KB/张）
//   node scripts/fetch-photos.mjs --size=260x190  # 小图（约 15KB）
//   node scripts/fetch-photos.mjs --force         # 覆盖已存在

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MAP = path.join(__dirname, '.cache/nba-ids.json');
const OUT = path.join(ROOT, 'data/photos');

const argv = process.argv.slice(2);
const sizeArg = (argv.find((a) => a.startsWith('--size=')) || '--size=1040x760').slice(7);
const FORCE = argv.includes('--force');
const DELAY = 120;

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const url = (id) => `https://cdn.nba.com/headshots/nba/latest/${sizeArg}/${id}.png`;

const raw = JSON.parse(await fs.readFile(MAP, 'utf8').catch(() => {
  console.error(`缺少映射表 ${MAP}\n先运行 node scripts/player-ids.mjs`);
  process.exit(1);
}));
const entries = Object.entries(raw.map);
await fs.mkdir(OUT, { recursive: true });

let ok = 0;
let skip = 0;
let fail = 0;
const failed = [];
const t0 = Date.now();

for (let i = 0; i < entries.length; i++) {
  const [playerId, m] = entries[i];
  const file = path.join(OUT, `${m.nbaId}.png`);
  if (!FORCE && (await fs.access(file).then(() => true, () => false))) {
    skip++;
    continue;
  }
  let buf = null;
  for (let attempt = 0; attempt < 3 && !buf; attempt++) {
    try {
      const res = await fetch(url(m.nbaId), {
        headers: { 'User-Agent': UA, Referer: 'https://www.nba.com/' },
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      buf = Buffer.from(await res.arrayBuffer());
    } catch {
      if (attempt < 2) await sleep(1500 * (attempt + 1));
    }
  }
  // PNG 魔数校验，避免把错误页存成 .png
  if (!buf || buf.length < 3000 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
    fail++;
    failed.push({ nbaId: m.nbaId, name: m.name });
  } else {
    await fs.writeFile(file, buf);
    ok++;
  }
  if ((i + 1) % 50 === 0) {
    const el = (Date.now() - t0) / 1000;
    console.log(`  [${i + 1}/${entries.length}] 新下载 ${ok}，跳过 ${skip}，失败 ${fail}，剩 ${Math.round((el / (i + 1)) * (entries.length - i - 1))}s`);
  }
  await sleep(DELAY);
}

console.log(`\n完成：新下载 ${ok}，已存在 ${skip}，失败 ${fail}，耗时 ${Math.round((Date.now() - t0) / 1000)}s`);
if (failed.length) {
  console.log('失败名单：');
  for (const f of failed) console.log(`  - ${f.name} (nbaId ${f.nbaId})`);
  process.exitCode = 1;
}
