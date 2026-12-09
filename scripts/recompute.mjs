#!/usr/bin/env node
// 本地重算派生字段（不联网）：tsPct / eFgPct / careerGames
// 改了计算公式后跑这个，比重新抓 500 页快得多
//
// 用法：node scripts/recompute.mjs

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, '.cache/players');

const r1 = (n) => (n == null || Number.isNaN(n) ? null : +n.toFixed(1));

function enrich(line) {
  if (!line) return line;
  line.tsPct = line.fgAtt && line.pts != null ? r1((line.pts / (2 * (line.fgAtt + 0.44 * (line.ftAtt || 0)))) * 100) : null;
  line.eFgPct = line.fgAtt ? r1(((line.fgMade || 0) + 0.5 * (line.threeMade || 0)) / line.fgAtt * 100) : null;
  return line;
}

const files = (await fs.readdir(DIR).catch(() => [])).filter((f) => f.endsWith('.json'));
let n = 0;
for (const f of files) {
  const p = path.join(DIR, f);
  const d = JSON.parse(await fs.readFile(p, 'utf8'));
  const s = d.stats;
  if (!s) continue;
  for (const k of ['seasonAvg', 'seasonPlayoffAvg', 'careerAvg', 'careerPlayoffAvg']) enrich(s[k]);
  if (Array.isArray(s.bySeason) && s.bySeason.length) s.careerGames = s.bySeason.reduce((a, r) => a + (r.gp || 0), 0);
  if (Array.isArray(s.bySeasonPlayoff) && s.bySeasonPlayoff.length) s.playoffGames = s.bySeasonPlayoff.reduce((a, r) => a + (r.gp || 0), 0);
  await fs.writeFile(p, JSON.stringify(d, null, 2) + '\n', 'utf8');
  n++;
}
console.log(`重算完成：${n} 个文件`);
