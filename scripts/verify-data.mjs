#!/usr/bin/env node
// 校验真正发布到站点的 data/*.json 与多尺寸头像。
// 抓取缓存校验见 validate.mjs；这里检查的是构建产物输入。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'data');
const PHOTOS = path.join(DATA, 'photos/opt');

const errors = [];
const warnings = [];
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8'));
const fail = (message) => errors.push(message);

const meta = readJson('meta.json');
const index = readJson('index.json');
const cards = readJson('cards.json');
const teams = readJson('teams.json');
const raw = readJson('players.json');

if (meta.schemaVersion !== 2) fail(`meta.schemaVersion 应为 2，实际 ${meta.schemaVersion}`);
if (!meta.generatedAt || Number.isNaN(Date.parse(meta.generatedAt))) fail('meta.generatedAt 无效');
if (!meta.seasonLabel || !/^\d{4}–\d{2}$/.test(meta.seasonLabel)) fail(`meta.seasonLabel 无效：${meta.seasonLabel}`);
if (meta.players !== index.length) fail(`meta.players ${meta.players} 与 index ${index.length} 不一致`);
if (meta.players !== cards.length) fail(`meta.players ${meta.players} 与 cards ${cards.length} 不一致`);
if (meta.players !== raw.length) fail(`meta.players ${meta.players} 与 players.json ${raw.length} 不一致`);
if (teams.length !== 30) fail(`球队数应为 30，实际 ${teams.length}`);

const ids = new Set();
const nbaIds = new Set();
const teamCodes = new Set();
for (const player of index) {
  for (const key of ['id', 'nbaId', 'name', 'teamCode', 'rating', 'accent', 'photo', 'stats']) {
    if (player[key] == null || player[key] === '') fail(`index ${player.id ?? '(未知)'} 缺少 ${key}`);
  }
  if (ids.has(player.id)) fail(`index 重复 id：${player.id}`);
  ids.add(player.id);
  if (nbaIds.has(player.nbaId)) fail(`index 重复 nbaId：${player.nbaId}`);
  nbaIds.add(player.nbaId);
  if (player.teamCode) teamCodes.add(player.teamCode);
  if (!['none', 'low', 'ok'].includes(player.sample)) fail(`${player.name} sample 字段无效`);
  if (!Number.isFinite(player.rating) || player.rating < 0 || player.rating > 100) {
    fail(`${player.name} 评分越界：${player.rating}`);
  }
  for (const key of ['ppg', 'rpg', 'apg', 'fg', 'three', 'ft', 'ts', 'efg', 'per']) {
    if (!Number.isFinite(player.stats[key])) fail(`${player.name} 统计 ${key} 不是数字`);
  }
  if (player.stats.gp > 0) {
    for (const key of ['ts', 'efg']) {
      const value = player.stats[key];
      if (value > 100) {
        warnings.push(`${player.name} ${key.toUpperCase()} 为 ${value}（小样本，页面会隐藏）`);
      }
    }
  }
}

if (teamCodes.size !== 30) fail(`球队代码应为 30 个，实际 ${teamCodes.size}`);

const playerDir = path.join(DATA, 'players');
const playerFiles = fs.readdirSync(playerDir).filter((file) => file.endsWith('.json'));
const fileIds = new Set(playerFiles.map((file) => file.replace(/\.json$/, '')));
for (const id of ids) {
  if (!fileIds.has(id)) fail(`缺少球员详情文件：players/${id}.json`);
}
for (const id of fileIds) {
  if (!ids.has(id)) fail(`多余的球员详情文件：players/${id}.json`);
}

for (const player of index) {
  for (const size of meta.photoSizes ?? []) {
    if (size === 1040 && !player.photoLarge) continue;
    const file = path.join(PHOTOS, String(size), `${player.nbaId}.webp`);
    if (!fs.existsSync(file)) fail(`缺少头像 ${size}/${player.nbaId}.webp（${player.name}）`);
  }
}

for (const card of cards) {
  for (const key of ['id', 'name', 'team', 'stats', 'awards', 'bio']) {
    if (card[key] == null) fail(`cards ${card.id ?? '(未知)'} 缺少 ${key}`);
  }
}

const indexBytes = fs.statSync(path.join(DATA, 'index.json')).size;
const cardsBytes = fs.statSync(path.join(DATA, 'cards.json')).size;
if (indexBytes > 400 * 1024) warnings.push(`index.json 偏大：${(indexBytes / 1024).toFixed(0)}KB`);
if (cardsBytes > 600 * 1024) warnings.push(`cards.json 偏大：${(cardsBytes / 1024).toFixed(0)}KB`);

if (warnings.length) {
  console.log(`⚠ ${warnings.length} 条提醒：`);
  for (const warning of warnings.slice(0, 20)) console.log('  - ' + warning);
  if (warnings.length > 20) console.log(`  ...另有 ${warnings.length - 20} 条`);
}

if (errors.length) {
  console.error(`✗ 数据校验失败，共 ${errors.length} 条：`);
  for (const error of errors.slice(0, 40)) console.error('  - ' + error);
  if (errors.length > 40) console.error(`  ...另有 ${errors.length - 40} 条`);
  process.exit(1);
}

console.log(
  `✓ 数据校验通过：${index.length} 位球员，${teams.length} 支球队，` +
    `${playerFiles.length} 个详情文件，${meta.noStats} 位暂无出场`
);
