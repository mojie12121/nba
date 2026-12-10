#!/usr/bin/env node
// 把抓取缓存清洗成站点直接可用的数据
//   输入：scripts/.cache/{players,teams.json,nba-ids.json}
//   输出：data/players.json、data/index.json、data/teams.json
//
// 用法：node scripts/build-data.mjs

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeSeasonRow } from './lib.mjs';
import { teamMeta } from '../src/data/teams.js';
import {
  DISPLAY_SCHEMA_VERSION,
  PHOTO_SIZES,
  shapePlayers,
  toCardEntry,
  toIndexEntry,
} from '../src/data/shape-players.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE = path.join(__dirname, '.cache');
const OUT = path.join(ROOT, 'data');

const ABBR = {
  spurs: 'SAS', rockets: 'HOU', grizzlies: 'MEM', mavericks: 'DAL', pelicans: 'NOP',
  lakers: 'LAL', warriors: 'GSW', suns: 'PHX', clippers: 'LAC', kings: 'SAC',
  timberwolves: 'MIN', blazers: 'POR', nuggets: 'DEN', thunder: 'OKC', jazz: 'UTA',
  '76ers': 'PHI', celtics: 'BOS', knicks: 'NYK', raptors: 'TOR', nets: 'BKN',
  heat: 'MIA', hawks: 'ATL', magic: 'ORL', wizards: 'WAS', hornets: 'CHA',
  pistons: 'DET', cavaliers: 'CLE', pacers: 'IND', bulls: 'CHI', bucks: 'MIL',
};

const EAST = new Set(['BOS', 'BKN', 'NYK', 'PHI', 'TOR', 'CHI', 'CLE', 'DET', 'IND', 'MIL', 'ATL', 'CHA', 'MIA', 'ORL', 'WAS']);

const POS = { G: '后卫', F: '前锋', C: '中锋' };
const posGroup = (p) => (p ? POS[p[0]] ?? null : null);
const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10);

// ---------- 读入 ----------

const ids = JSON.parse(await fs.readFile(path.join(CACHE, 'nba-ids.json'), 'utf8')).map;
const teamsRaw = JSON.parse(await fs.readFile(path.join(CACHE, 'teams.json'), 'utf8')).teams;
const files = (await fs.readdir(path.join(CACHE, 'players'))).filter((f) => f.endsWith('.json'));

const players = [];
let sourceUpdatedAt = 0;
for (const f of files) {
  const d = JSON.parse(await fs.readFile(path.join(CACHE, 'players', f), 'utf8'));
  const fetchedAt = Date.parse(d.fetchedAt ?? '');
  if (Number.isFinite(fetchedAt) && fetchedAt > sourceUpdatedAt) sourceUpdatedAt = fetchedAt;
  const pid = d.playerId;
  const m = ids[pid];
  if (!m) continue;
  const teamCode = ABBR[d.teamCode] ?? null;
  const s = d.stats?.seasonAvg ?? null;
  const c = d.stats?.careerAvg ?? null;
  const cp = d.stats?.careerPlayoffAvg ?? null;
  const normalizeRows = (rows) =>
    (Array.isArray(rows) ? rows : []).map((r) => (r && '赛季' in r ? normalizeSeasonRow(r) : r));
  const seasons = normalizeRows(d.stats?.bySeason);
  const playoffSeasons = normalizeRows(d.stats?.bySeasonPlayoff);

  players.push({
    id: m.slug.replace(/-(jr|sr|ii|iii|iv)$/, ''),
    nbaSlug: m.slug,
    nbaId: m.nbaId,
    name: d.name,
    enName: d.enName ?? m.enName ?? null,
    team: d.teamName ?? d.team ?? null,
    teamCode,
    conference: teamCode ? (EAST.has(teamCode) ? '东部' : '西部') : null,
    position: d.position ?? null,
    positionGroup: posGroup(d.position),
    jersey: d.jersey ?? null,
    height: d.heightM != null ? `${d.heightM.toFixed(2)} m` : null,
    weight: d.weightKg != null ? `${d.weightKg} kg` : null,
    born: d.born ?? null,
    school: d.school ?? null,
    draft: d.draft
      ? {
          year: d.draft.year,
          round: d.draft.round,
          pick: d.draft.pick ?? null,
          label: `${d.draft.year} / 第 ${d.draft.round} 轮${d.draft.pick ? `第 ${d.draft.pick} 顺位` : ''}`,
        }
      : null,
    experience: seasons.length ? `${new Set(seasons.map((r) => r.season)).size} 个赛季` : null,
    stats: s
      ? {
          gp: s.gp,
          min: r1(s.min),
          ppg: r1(s.pts),
          rpg: r1(s.reb),
          apg: r1(s.ast),
          spg: r1(s.stl),
          bpg: r1(s.blk),
          tov: r1(s.tov),
          fg: r1(s.fgPct),
          three: r1(s.threePct),
          ft: r1(s.ftPct),
          ts: r1(s.tsPct),
          efg: r1(s.eFgPct),
          fga: r1(s.fgAtt),
          fta: r1(s.ftAtt),
        }
      : null,
    career: c
      ? {
          gp: d.stats?.careerGames ?? null,
          ppg: r1(c.pts),
          rpg: r1(c.reb),
          apg: r1(c.ast),
          fg: r1(c.fgPct),
          three: r1(c.threePct),
          ft: r1(c.ftPct),
          ts: r1(c.tsPct),
          fga: r1(c.fgAtt),
          fta: r1(c.ftAtt),
        }
      : null,
    careerPlayoff: cp
      ? {
          gp: d.stats?.playoffGames ?? null,
          ppg: r1(cp.pts),
          rpg: r1(cp.reb),
          apg: r1(cp.ast),
          fg: r1(cp.fgPct),
          three: r1(cp.threePct),
          ft: r1(cp.ftPct),
          ts: r1(cp.tsPct),
        }
      : null,
    seasons: seasons.map((r) => ({
      season: r.season,
      team: r.team,
      gp: r.gp,
      gs: r.gs,
      min: r1(r.min),
      ppg: r1(r.pts),
      rpg: r1(r.reb),
      apg: r1(r.ast),
      fg: r1(r.fgPct),
      three: r1(r.threePct),
      ft: r1(r.ftPct),
    })),
    playoffSeasons: playoffSeasons.map((r) => ({
      season: r.season,
      team: r.team,
      gp: r.gp,
      gs: r.gs,
      min: r1(r.min),
      ppg: r1(r.pts),
      rpg: r1(r.reb),
      apg: r1(r.ast),
      fg: r1(r.fgPct),
      three: r1(r.threePct),
      ft: r1(r.ftPct),
    })),
    photo: `photos/${m.nbaId}.png`,
  });
}

players.sort((a, b) => (b.stats?.ppg ?? -1) - (a.stats?.ppg ?? -1) || a.name.localeCompare(b.name, 'zh'));

// ---------- 输出 ----------

const editorial = JSON.parse(await fs.readFile(new URL('../src/data/editorial.json', import.meta.url), 'utf8'));
const { players: displayPlayers, seasonLabel, latestSeasonYear } = shapePlayers(players, editorial);
const index = displayPlayers.map(toIndexEntry);
const cards = displayPlayers.map(toCardEntry);

await fs.mkdir(OUT, { recursive: true });
await fs.writeFile(path.join(OUT, 'players.json'), JSON.stringify(players, null, 1) + '\n', 'utf8');
await fs.writeFile(path.join(OUT, 'index.json'), JSON.stringify(index) + '\n', 'utf8');
await fs.writeFile(path.join(OUT, 'cards.json'), JSON.stringify(cards) + '\n', 'utf8');

const playersDir = path.join(OUT, 'players');
await fs.rm(playersDir, { recursive: true, force: true });
await fs.mkdir(playersDir, { recursive: true });
for (const player of displayPlayers) {
  await fs.writeFile(path.join(playersDir, `${player.id}.json`), JSON.stringify(player) + '\n', 'utf8');
}

const teams = teamsRaw.map((t) => {
  const code = ABBR[t.code] ?? null;
  const roster = displayPlayers.filter((p) => p.teamCode === code);
  const meta = teamMeta[code] ?? {};
  return {
    code,
    name: t.name,
    nameEn: meta.en ?? null,
    conference: code ? (EAST.has(code) ? '东部' : '西部') : null,
    accent: meta.accent ?? '#111111',
    secondary: meta.secondary ?? '#8A8A8A',
    count: roster.length,
    players: roster.map((p) => p.id),
  };
});
await fs.writeFile(path.join(OUT, 'teams.json'), JSON.stringify(teams) + '\n', 'utf8');

const noStats = displayPlayers.filter((p) => !p.stats.gp);
const staleCareer = displayPlayers.filter((p) => p.stats.gp > 0 && p.experience === null);
const lowSample = displayPlayers.filter((p) => p.sample === 'low');
const meta = {
  schemaVersion: DISPLAY_SCHEMA_VERSION,
  generatedAt: new Date().toISOString(),
  sourceUpdatedAt: sourceUpdatedAt ? new Date(sourceUpdatedAt).toISOString() : null,
  seasonLabel,
  latestSeasonYear,
  players: displayPlayers.length,
  teams: teams.length,
  noStats: noStats.length,
  staleCareer: staleCareer.length,
  lowSample: lowSample.length,
  photoSizes: PHOTO_SIZES,
  sources: ['虎扑球员资料与统计', 'NBA.com 球员 ID 与头像'],
};
await fs.writeFile(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');

// ---------- 体检 ----------

const noPhoto = displayPlayers.filter((p) => !p.photo);
console.log(`players.json  ${players.length} 人  ${(JSON.stringify(players).length / 1024 / 1024).toFixed(2)}MB`);
console.log(`index.json    ${index.length} 条  ${(JSON.stringify(index).length / 1024).toFixed(0)}KB`);
console.log(`cards.json    ${cards.length} 条  ${(JSON.stringify(cards).length / 1024).toFixed(0)}KB`);
console.log(`players/*.json ${displayPlayers.length} 个`);
console.log(`teams.json    ${teams.length} 队`);
console.log(`无头像 ${noPhoto.length} | 无本赛季数据 ${noStats.length} | 生涯过期 ${staleCareer.length} | 小样本 ${lowSample.length}`);
console.log(`字段缺失统计：${['born', 'draft', 'school', 'jersey', 'height', 'weight', 'conference']
  .map((k) => `${k} ${players.filter((p) => !p[k]).length}`)
  .join(' | ')}`);
