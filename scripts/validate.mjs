#!/usr/bin/env node
// 数据体检：扫描 scripts/.cache/players/*.json，报告字段缺失与异常值
//
// 用法：node scripts/validate.mjs

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(__dirname, '.cache/players');

const files = (await fs.readdir(DIR).catch(() => [])).filter((f) => f.endsWith('.json'));
if (!files.length) {
  console.error(`没有找到球员文件：${DIR}\n先运行 node scripts/fetch-players.mjs`);
  process.exit(1);
}

const issues = [];
const rows = [];
const REQUIRED = ['name', 'enName', 'teamCode', 'position', 'heightM', 'weightKg', 'born'];

for (const f of files) {
  const d = JSON.parse(await fs.readFile(path.join(DIR, f), 'utf8'));
  const miss = REQUIRED.filter((k) => d[k] == null || d[k] === '');
  if (miss.length) issues.push(`${d.name ?? f} 缺字段: ${miss.join(',')}`);

  if (d.born && !/^\d{4}-\d{2}-\d{2}$/.test(d.born)) issues.push(`${d.name} 生日格式异常: ${d.born}`);
  if (d.heightM && (d.heightM < 1.5 || d.heightM > 2.5)) issues.push(`${d.name} 身高异常: ${d.heightM}`);
  if (d.weightKg && (d.weightKg < 50 || d.weightKg > 180)) issues.push(`${d.name} 体重异常: ${d.weightKg}`);
  if (!d.stats?.seasonAvg) {
    // 伤停/未出场的新秀，上游本赛季表就是空的，不算错
    if (!d.stats?.careerAvg) issues.push(`${d.name} 本赛季与生涯数据都为空`);
  } else {
    const s = d.stats.seasonAvg;
    if (s.gp == null) issues.push(`${d.name} 缺场次`);
    if (s.pts != null && (s.pts < 0 || s.pts > 60)) issues.push(`${d.name} 场均得分异常: ${s.pts}`);
    if (s.fgPct != null && (s.fgPct < 0 || s.fgPct > 100)) issues.push(`${d.name} 命中率异常: ${s.fgPct}`);
  }
  if (d.stats?.careerGames != null && d.stats.bySeason && d.stats.careerGames !== d.stats.bySeason.reduce((a, r) => a + (r.gp || 0), 0))
    issues.push(`${d.name} careerGames 与逐赛季不符`);

  rows.push({
    name: d.name,
    team: d.teamName,
    gp: d.stats?.seasonAvg?.gp ?? 0,
    pts: d.stats?.seasonAvg?.pts ?? null,
    reb: d.stats?.seasonAvg?.reb ?? null,
    ast: d.stats?.seasonAvg?.ast ?? null,
    ts: d.stats?.seasonAvg?.tsPct ?? null,
    seasons: d.stats?.bySeason?.length ?? 0,
    games: d.stats?.monthly?.length ?? 0,
  });
}

rows.sort((a, b) => (b.pts ?? -1) - (a.pts ?? -1));

console.log(`文件数 ${files.length} 人 | 有出场数据 ${rows.filter((r) => r.gp > 0).length} 人\n`);
console.log('场均得分 Top 10');
console.table(rows.slice(0, 10));

const noData = rows.filter((r) => !r.gp);
if (noData.length) console.log(`\n无出场数据（伤停/未上场）: ${noData.map((r) => r.name).join('、')}`);

if (issues.length) {
  console.log(`\n⚠ 发现 ${issues.length} 条问题：`);
  for (const i of issues.slice(0, 40)) console.log('  - ' + i);
  if (issues.length > 40) console.log(`  ...另有 ${issues.length - 40} 条`);
  process.exitCode = 1;
} else {
  console.log('\n✓ 全部字段校验通过');
}
