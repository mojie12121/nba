#!/usr/bin/env node
// 球员资料抓取器（写入 scripts/.cache，再由 build-data 清洗成 data/）
//
// 用法：
//   node scripts/fetch-players.mjs                 # 全量（30 队 ≈ 500 人）
//   node scripts/fetch-players.mjs --teams=spurs    # 只抓马刺（验证用）
//   node scripts/fetch-players.mjs --delay=5000     # 自定义间隔
//   node scripts/fetch-players.mjs --force          # 忽略已存在，全部重抓
//   node scripts/fetch-players.mjs --limit=5        # 只抓 5 个球员（调试）
//
// 输出：scripts/.cache/{teams.json, rosters/*.json, players/*.json, index.json, meta.json, fetch.log}

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, fetchText, parseTeamDirectory, parseRoster, parsePlayer } from './lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// ---------- 参数 ----------

const argv = process.argv.slice(2);
const arg = (name, dflt) => {
  const hit = argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const flag = (name) => argv.includes(`--${name}`);

const OUT = path.resolve(ROOT, arg('out', 'scripts/.cache'));
const DELAY = Math.max(300, parseInt(arg('delay', '2000'), 10));
const LIMIT = parseInt(arg('limit', '0'), 10) || Infinity;
const FORCE = flag('force');
const KEEP_RAW = flag('keep-raw');
const TEAMS = (arg('teams', 'all') || 'all').split(',').map((s) => s.trim()).filter(Boolean);

// ---------- 日志 ----------

const t0 = Date.now();
const stamp = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
let logFile = null;

async function log(msg) {
  const line = `[${stamp()}] ${msg}`;
  console.log(line);
  if (logFile) await fs.appendFile(logFile, line + '\n').catch(() => {});
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hms = (ms) => {
  const s = Math.round(ms / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s` : `${s}s`;
};

// ---------- 工具 ----------

async function writeJson(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  await fs.rename(tmp, file);
}

const exists = async (f) => fs.access(f).then(() => true, () => false);

// ---------- 主流程 ----------

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  await fs.mkdir(path.join(OUT, 'players'), { recursive: true });
  await fs.mkdir(path.join(OUT, 'rosters'), { recursive: true });
  logFile = path.join(OUT, 'fetch.log');
  await fs.writeFile(logFile, '');

  await log(`球员库抓取开始 | 输出 ${OUT} | 间隔 ${DELAY}ms${FORCE ? ' | 强制刷新' : ''}`);

  // 1) 球队目录
  let teams;
  const teamsFile = path.join(OUT, 'teams.json');
  if (!FORCE && (await exists(teamsFile))) {
    teams = JSON.parse(await fs.readFile(teamsFile, 'utf8')).teams;
    await log(`球队目录：复用本地 ${teams.length} 队`);
  } else {
    const html = await fetchText(`${BASE}/players`, { log });
    teams = parseTeamDirectory(html);
    await writeJson(teamsFile, { fetchedAt: new Date().toISOString(), source: `${BASE}/players`, teams });
    await log(`球队目录：解析到 ${teams.length} 队`);
    await sleep(DELAY);
  }

  const wanted = TEAMS.includes('all') ? teams : teams.filter((t) => TEAMS.includes(t.code));
  if (!wanted.length) throw new Error(`没有匹配的球队：${TEAMS.join(',')}（可选：${teams.map((t) => t.code).join(',')}）`);

  // 2) 阵容
  const rosterAll = [];
  let fetched = 0;
  for (const team of wanted) {
    const f = path.join(OUT, 'rosters', `${team.code}.json`);
    if (!FORCE && (await exists(f))) {
      const cached = JSON.parse(await fs.readFile(f, 'utf8'));
      rosterAll.push(...cached.players);
      await log(`阵容 ${team.code.padEnd(13)} 复用 ${cached.players.length} 人`);
      continue;
    }
    try {
      const html = await fetchText(team.rosterUrl, { log });
      const players = parseRoster(html, team.code).map((p) => ({ ...p, teamName: team.name }));
      await writeJson(f, { team, fetchedAt: new Date().toISOString(), source: team.rosterUrl, players });
      rosterAll.push(...players);
      await log(`阵容 ${team.code.padEnd(13)} ${players.length} 人`);
    } catch (e) {
      await log(`阵容 ${team.code.padEnd(13)} 失败：${e.message}`);
    }
    fetched++;
    await sleep(DELAY);
  }

  // 去重 + 排序
  const uniq = new Map();
  for (const p of rosterAll) if (!uniq.has(p.playerId)) uniq.set(p.playerId, p);
  const players = [...uniq.values()].sort((a, b) => (a.teamCode + a.name).localeCompare(b.teamCode + b.name, 'zh'));
  await log(`阵容合计：${players.length} 人（${wanted.length} 队）`);

  // 3) 球员详情
  const todo = [];
  for (const p of players) {
    const f = path.join(OUT, 'players', `${p.playerId}.json`);
    if (!FORCE && (await exists(f))) continue;
    todo.push(p);
    if (todo.length >= LIMIT) break;
  }
  await log(`待抓详情：${todo.length} 人（已存在 ${players.length - todo.length} 人）`);

  const failures = [];
  const started = Date.now();
  for (let i = 0; i < todo.length; i++) {
    const p = todo[i];
    const tag = `[${i + 1}/${todo.length}]`;
    try {
      const html = await fetchText(p.url, { log });
      const detail = parsePlayer(html, { playerId: p.playerId, teamCode: p.teamCode });
      // 阵容里的字段更完整（含球衣号/位置/英文名），详情页做补充
      const merged = {
        ...detail,
        playerId: p.playerId,
        slug: p.slug,
        url: p.url,
        teamCode: p.teamCode,
        teamName: p.teamName ?? detail.team,
        name: detail.name || p.name,
        enName: detail.enName || p.enName,
        jersey: detail.jersey || p.jersey,
        position: detail.position || p.position,
        born: detail.born || p.born,
        heightM: detail.heightM ?? null,
        weightKg: detail.weightKg ?? null,
        fetchedAt: new Date().toISOString(),
        source: p.url,
      };
      await writeJson(path.join(OUT, 'players', `${p.playerId}.json`), merged);
      if (KEEP_RAW) {
        await fs.mkdir(path.join(OUT, 'raw'), { recursive: true });
        await fs.writeFile(path.join(OUT, 'raw', `${p.playerId}.html`), html, 'utf8');
      }
      const el = Date.now() - started;
      const eta = (el / (i + 1)) * (todo.length - i - 1);
      await log(`${tag} ${merged.name.padEnd(12)} ${String(merged.teamName ?? '').padEnd(10)} 剩 ${hms(eta)}`);
    } catch (e) {
      failures.push({ playerId: p.playerId, name: p.name, url: p.url, error: e.message });
      await log(`${tag} 失败 ${p.name} ${p.url} -> ${e.message}`);
    }
    if (i < todo.length - 1) await sleep(DELAY);
  }

  // 4) 索引
  const files = (await fs.readdir(path.join(OUT, 'players'))).filter((f) => f.endsWith('.json'));
  const index = [];
  for (const f of files) {
    try {
      const d = JSON.parse(await fs.readFile(path.join(OUT, 'players', f), 'utf8'));
      index.push({
        playerId: d.playerId,
        name: d.name,
        enName: d.enName,
        teamCode: d.teamCode,
        teamName: d.teamName,
        position: d.position,
        jersey: d.jersey,
        born: d.born,
        file: `players/${f}`,
        pts: d.stats?.seasonAvg?.pts ?? null,
        reb: d.stats?.seasonAvg?.reb ?? null,
        ast: d.stats?.seasonAvg?.ast ?? null,
      });
    } catch {}
  }
  index.sort((a, b) => (b.pts ?? -1) - (a.pts ?? -1));
  await writeJson(path.join(OUT, 'index.json'), {
    updatedAt: new Date().toISOString(),
    count: index.length,
    source: BASE,
    players: index,
  });

  await writeJson(path.join(OUT, 'meta.json'), {
    source: BASE,
    finishedAt: new Date().toISOString(),
    elapsedSec: Math.round((Date.now() - t0) / 1000),
    delayMs: DELAY,
    teams: wanted.length,
    rosterPlayers: players.length,
    playerFiles: files.length,
    fetchedThisRun: todo.length - failures.length,
    failures,
  });

  await log(`完成：${files.length} 个球员文件，耗时 ${hms(Date.now() - t0)}，失败 ${failures.length}`);
  if (failures.length) process.exitCode = 1;
}

main().catch(async (e) => {
  console.error(`\n致命错误：${e.stack || e.message}`);
  if (logFile) await fs.appendFile(logFile, `FATAL ${e.message}\n`).catch(() => {});
  process.exit(1);
});
