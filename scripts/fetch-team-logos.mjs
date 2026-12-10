#!/usr/bin/env node
// 下载 NBA 官方球队标志（SVG）→ public/logos/{code}.svg
//
// 用法：node scripts/fetch-team-logos.mjs [--force]

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'public/logos');
const FORCE = process.argv.includes('--force');

const TEAM_IDS = {
  ATL: 1610612737,
  BOS: 1610612738,
  BKN: 1610612751,
  CHA: 1610612766,
  CHI: 1610612741,
  CLE: 1610612739,
  DAL: 1610612742,
  DEN: 1610612743,
  DET: 1610612765,
  GSW: 1610612744,
  HOU: 1610612745,
  IND: 1610612754,
  LAC: 1610612746,
  LAL: 1610612747,
  MEM: 1610612763,
  MIA: 1610612748,
  MIL: 1610612749,
  MIN: 1610612750,
  NOP: 1610612740,
  NYK: 1610612752,
  OKC: 1610612760,
  ORL: 1610612753,
  PHI: 1610612755,
  PHX: 1610612756,
  POR: 1610612757,
  SAC: 1610612758,
  SAS: 1610612759,
  TOR: 1610612761,
  UTA: 1610612762,
  WAS: 1610612764,
};

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const url = (id) => `https://cdn.nba.com/logos/nba/${id}/primary/L/logo.svg`;

await fs.mkdir(OUT, { recursive: true });

let written = 0;
let skipped = 0;
const failed = [];

for (const [code, id] of Object.entries(TEAM_IDS)) {
  const file = path.join(OUT, `${code}.svg`);
  if (!FORCE && (await fs.access(file).then(() => true, () => false))) {
    skipped += 1;
    continue;
  }

  let svg = null;
  for (let attempt = 0; attempt < 3 && !svg; attempt += 1) {
    try {
      const res = await fetch(url(id), {
        headers: { 'User-Agent': UA, Referer: 'https://www.nba.com/' },
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!/<svg[\s>]/i.test(text)) throw new Error('不是 SVG');
      svg = text;
    } catch {
      if (attempt < 2) await sleep(1000 * (attempt + 1));
    }
  }

  if (!svg) {
    failed.push(code);
  } else {
    await fs.writeFile(file, svg);
    written += 1;
    console.log(`  ${code} ✓`);
  }
  await sleep(120);
}

console.log(`\n完成：新下载 ${written}，已存在 ${skipped}，失败 ${failed.length}`);
if (failed.length) {
  console.error(`失败：${failed.join(', ')}`);
  process.exitCode = 1;
}
