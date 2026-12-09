// 上游 NBA 资料站解析库 —— 零依赖（原生 fetch + 正则）
// 数据源：https://nba.hupu.com

export const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export const BASE = 'https://nba.hupu.com';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- 抓取 ----------

export async function fetchText(url, { retries = 3, timeout = 30000, log = () => {} } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      const wait = 5000 * attempt * attempt;
      log(`  重试 ${attempt}/${retries} (${wait / 1000}s 后) ${url}`);
      await sleep(wait);
    }
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeout);
    try {
      const res = await fetch(url, {
        signal: ac.signal,
        redirect: 'follow',
        headers: {
          'User-Agent': UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
          Referer: BASE + '/players',
        },
      });
      const buf = Buffer.from(await res.arrayBuffer());
      const html = new TextDecoder('utf-8').decode(buf);
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status} ${url}`);
        err.status = res.status;
        // 4xx 除 429 外不重试
        if (res.status !== 429 && res.status < 500) throw Object.assign(err, { fatal: true });
        throw err;
      }
      return html;
    } catch (e) {
      lastErr = e;
      if (e.fatal) throw e;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

// ---------- 文本工具 ----------

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ' };

export function decodeEntities(s = '') {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&[a-z#0-9]+;/gi, (m) => ENTITIES[m.toLowerCase()] ?? m);
}

export function stripTags(html = '') {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const num = (s) => {
  const m = String(s ?? '').match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
};

// ---------- 解析：球队目录 ----------

/** /players 页侧栏含全部 30 队：/players/{code} -> 中文全名 */
export function parseTeamDirectory(html) {
  const seen = new Map();
  for (const m of html.matchAll(/href="(?:https?:\/\/nba\.hupu\.com)?\/players\/([a-z0-9]+)"[^>]*>([^<]{1,24})<\/a>/g)) {
    const code = m[1];
    const name = decodeEntities(m[2]).trim();
    if (!name || name.length > 12) continue;
    if (!seen.has(code)) seen.set(code, name);
  }
  return [...seen].map(([code, name]) => ({
    code,
    name,
    rosterUrl: `${BASE}/players/${code}`,
    url: `${BASE}/teams/${code}`,
  }));
}

// ---------- 解析：球队阵容 ----------

export function parseRoster(html, teamCode) {
  const players = [];
  const rows = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  for (const row of rows) {
    const link = row.match(/href="(?:https?:\/\/nba\.hupu\.com)?\/players\/([a-z0-9]+)-(\d+)\.html"[^>]*>([^<]{1,40})<\/a>/i);
    if (!link) continue;
    const [, slug, id, cnName] = link;
    const enName = stripTags((row.match(/<p>\s*\(([\s\S]*?)\)\s*<\/p>/i) || [, ''])[1]).replace(/^\(|\)$/g, '').trim();
    const photo = (row.match(/<img[^>]+src="([^"]+)"/i) || [, null])[1];

    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => stripTags(m[1]));
    const jersey = (cells.find((c) => /^\d{1,2}$/.test(c)) || '').trim() || null;
    const position = (cells.find((c) => /^[A-Z]{1,2}(-[A-Z]{1,2})?$/.test(c)) || '').trim() || null;
    const heightRaw = (cells.find((c) => /\d米\/\d尺/.test(c)) || '').trim() || null;
    const weightRaw = (cells.find((c) => /公斤\/\d+磅/.test(c)) || '').trim() || null;
    const born = (cells.find((c) => /^\d{4}-\d{2}-\d{2}$/.test(c)) || '').trim() || null;

    players.push({
      playerId: id,
      slug,
      url: `${BASE}/players/${slug}-${id}.html`,
      name: decodeEntities(cnName).trim(),
      enName: enName || null,
      jersey,
      position,
      heightRaw,
      weightRaw,
      born,
      photo: photo || null,
      teamCode,
    });
  }
  // 去重（同一人可能出现在多行）
  const uniq = new Map();
  for (const p of players) if (!uniq.has(p.playerId)) uniq.set(p.playerId, p);
  return [...uniq.values()];
}

// ---------- 解析：球员页 ----------

function dedupeHeader(cells) {
  const count = new Map();
  return cells.map((h, i) => {
    const key = h || `col${i}`;
    const n = (count.get(key) || 0) + 1;
    count.set(key, n);
    return n === 1 ? key : `${key}#${n}`;
  });
}

function parseStatsTables(html) {
  const tables = [];
  for (const m of html.matchAll(/<table[\s\S]*?<\/table>/gi)) {
    const t = m[0];
    if (/itinerary_table/i.test(t)) continue; // 侧栏「联盟排行」小表，不是本人数据
    const titleRaw = (t.match(/<td[^>]*colspan="\d+"[^>]*>([\s\S]*?)<\/td>/i) || [, ''])[1];
    const title = stripTags(titleRaw);
    const trs = t.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    let header = null;
    const rows = [];
    for (const tr of trs) {
      if (/colspan/i.test(tr)) continue; // 标题行
      const cells = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => stripTags(c[1]));
      if (cells.length < 3) continue;
      if (!header) {
        header = dedupeHeader(cells);
        continue;
      }
      if (cells.length !== header.length) continue;
      const obj = {};
      header.forEach((h, i) => (obj[h] = cells[i]));
      rows.push(obj);
    }
    if (header) tables.push({ title, header, rows });
  }
  return tables;
}

const TABLE_KEYS = [
  [/本赛季常规赛平均/, 'seasonAvg'],
  [/本赛季季后赛平均/, 'seasonPlayoffAvg'],
  [/职业生涯常规赛平均/, 'careerAvg'],
  [/职业生涯季后赛平均/, 'careerPlayoffAvg'],
];

/**
 * 表格 -> 字段名。无标题的表靠表头/列序判定：
 *   赛季+首发 → 逐赛季（第一张常规赛、第二张季后赛）
 *   日期+对手 → 逐场
 */
function tableKey(title, header, seen) {
  for (const [re, key] of TABLE_KEYS) if (re.test(title)) return key;
  const has = (k) => header.some((h) => h.startsWith(k));
  if (has('赛季') && has('首发')) {
    seen.bySeason = (seen.bySeason || 0) + 1;
    return seen.bySeason === 1 ? 'bySeason' : 'bySeasonPlayoff';
  }
  if (has('日期') && has('对手')) return 'monthly';
  if (/^\d+月/.test(title) || /月\s*数据$/.test(title)) return 'monthly';
  return null;
}

/** 把「投篮 1.4-3.9」这类拆成 made/att */
function splitMakeAtt(v) {
  const m = String(v ?? '').match(/([\d.]+)\s*-\s*([\d.]+)/);
  return m ? { made: parseFloat(m[1]), att: parseFloat(m[2]) } : null;
}

/** 命中率：上游逐赛季表里常年是 0.0%，用命中数/出手数反推 */
function pct(made, att, raw) {
  if (raw != null && raw !== '') {
    const v = num(raw);
    if (v != null && v > 0) return v;
  }
  if (made != null && att) return +((made / att) * 100).toFixed(1);
  return null;
}

/** 逐赛季行 -> 强类型 */
export function normalizeSeasonRow(r) {
  const fg = splitMakeAtt(r['投篮']);
  const tp = splitMakeAtt(r['三分']);
  const ft = splitMakeAtt(r['罚球']);
  return {
    season: r['赛季'] ?? null,
    team: r['球队'] ?? null,
    gp: num(r['场次']),
    gs: num(r['首发']),
    min: num(r['时间']),
    pts: num(r['得分']),
    reb: num(r['篮板']),
    ast: num(r['助攻']),
    stl: num(r['抢断']),
    blk: num(r['盖帽']),
    tov: num(r['失误']),
    pf: num(r['犯规']),
    fgMade: fg?.made ?? null,
    fgAtt: fg?.att ?? null,
    fgPct: pct(fg?.made, fg?.att, r['命中率']),
    threeMade: tp?.made ?? null,
    threeAtt: tp?.att ?? null,
    threePct: pct(tp?.made, tp?.att, r['命中率#2']),
    ftMade: ft?.made ?? null,
    ftAtt: ft?.att ?? null,
    ftPct: pct(ft?.made, ft?.att, r['命中率#3']),
  };
}

/** 逐场行 -> 强类型 */
export function normalizeGameRow(r) {
  const fg = splitMakeAtt(r['投篮']);
  const tp = splitMakeAtt(r['三分']);
  const ft = splitMakeAtt(r['罚球']);
  return {
    month: r['月'] ?? null,
    date: r['日期'] ?? null,
    opponent: r['对手'] ?? null,
    score: r['比分'] ?? null,
    min: num(r['时间']),
    pts: num(r['得分']),
    reb: num(r['篮板']),
    ast: num(r['助攻']),
    stl: num(r['抢断']),
    blk: num(r['盖帽']),
    tov: num(r['失误']),
    pf: num(r['犯规']),
    fgMade: fg?.made ?? null,
    fgAtt: fg?.att ?? null,
    threeMade: tp?.made ?? null,
    threeAtt: tp?.att ?? null,
    ftMade: ft?.made ?? null,
    ftAtt: ft?.att ?? null,
  };
}

/** 一行原始表格数据 -> 规整的场均数据（三个「命中率」按列序 = 投篮/三分/罚球） */
export function buildLine(row) {
  if (!row) return null;
  const fg = splitMakeAtt(row['投篮']);
  const tp = splitMakeAtt(row['三分']);
  const ft = splitMakeAtt(row['罚球']);
  const g = (k) => (row[k] != null && row[k] !== '' ? num(row[k]) : null);
  return {
    gp: g('场次'),
    min: g('时间'),
    pts: g('得分'),
    reb: g('篮板'),
    ast: g('助攻'),
    stl: g('抢断'),
    blk: g('盖帽'),
    tov: g('失误'),
    pf: g('犯规'),
    fgMade: fg?.made ?? null,
    fgAtt: fg?.att ?? null,
    fgPct: g('命中率'),
    threeMade: tp?.made ?? null,
    threeAtt: tp?.att ?? null,
    threePct: g('命中率#2'),
    ftMade: ft?.made ?? null,
    ftAtt: ft?.att ?? null,
    ftPct: g('命中率#3'),
    tsPct: null, // 下面计算
  };
}

export function parsePlayer(html, { playerId, teamCode } = {}) {
  const head = html.match(/<h2>\s*([\s\S]*?)<\/h2>/i);
  const headText = stripTags(head ? head[1] : '');
  const nm = headText.match(/^(.+?)\s*[（(]([^）)]*)[）)]/);
  const name = (nm ? nm[1] : headText.split('根据')[0]).trim();
  const enName = nm && nm[2] ? nm[2].trim() : null;

  const field = (label) => {
    const re = new RegExp(label + '\\s*[：:]\\s*([^<\\n]{0,40})', 'i');
    const m = html.match(re);
    return m ? decodeEntities(m[1]).trim() : null;
  };

  const posM = (html.match(/位置\s*[：:]\s*([A-Z-]{1,5})\s*(?:[（(]\s*(\d{0,3})\s*号\s*[）)])?/i) || []);
  const heightM = html.match(/身高\s*[：:]\s*([\d.]+)\s*米\s*\/\s*([\d尺]+)/i);
  const weightM = html.match(/体重\s*[：:]\s*(\d+)\s*公斤\s*\/\s*(\d+)\s*磅/i);
  const bornM = html.match(/生日\s*[：:]\s*(\d{4}-\d{2}-\d{2})/i);
  const draftM = html.match(/选秀\s*[：:]\s*(\d{4})\s*年第\s*(\d+)\s*轮第\s*(\d+)?\s*顺位/i);
  const teamM = html.match(/球队\s*[：:]\s*<a[^>]*title="([^"]+)"[^>]*href="[^"]*\/teams\/([a-z0-9]+)"/i);
  const school = field('学校');
  const photo = (html.match(/<div class="img">\s*<img[^>]+src="([^"]+)"/i) || [, null])[1];

  // 技术统计（含联盟排名）
  const rankBox = {};
  for (const m of html.matchAll(/<span class="a">([^<]+)<\/span>\s*<span class="b">([\s\S]*?)<\/span>\s*<span class="c">([\s\S]*?)<\/span>/gi)) {
    rankBox[stripTags(m[1])] = { value: stripTags(m[2]), rank: stripTags(m[3]) };
  }

  // 数据表
  const tables = parseStatsTables(html);
  const stats = {};
  const seen = {};
  for (const t of tables) {
    const key = tableKey(t.title, t.header, seen);
    if (!key) continue;
    if (key === 'bySeason' || key === 'bySeasonPlayoff') {
      stats[key] = t.rows.map(normalizeSeasonRow);
    } else if (key === 'monthly') {
      const month = (t.title.match(/^(\d+月)/) || [])[1] ?? null;
      (stats.monthly ||= []).push(...t.rows.map((r) => normalizeGameRow({ 月: month, ...r })));
    } else if (t.rows[0]) {
      stats[key] = buildLine(t.rows[0]);
    }
  }
  for (const k of ['seasonAvg', 'careerAvg']) {
    const l = stats[k];
    if (!l) continue;
    if (l.fgAtt && l.pts != null) l.tsPct = +((l.pts / (2 * (l.fgAtt + 0.44 * (l.ftAtt || 0)))) * 100).toFixed(1);
    if (l.fgMade && l.fgAtt) l.eFgPct = +(((l.fgMade + 0.5 * (l.threeMade || 0)) / l.fgAtt) * 100).toFixed(1);
  }
  // 上游生涯表的「场次」字段是错的（如 50.75），用逐赛季求和代替
  if (Array.isArray(stats.bySeason) && stats.bySeason.length) {
    stats.careerGames = stats.bySeason.reduce((s, r) => s + (r.gp || 0), 0);
  }

  return {
    playerId: playerId ?? null,
    teamCode: teamM ? teamM[2] : teamCode ?? null,
    name,
    enName,
    position: posM[1] ? posM[1].toUpperCase() : null,
    jersey: posM[2] ? posM[2] : null,
    heightRaw: heightM ? `${heightM[1]}米/${heightM[2]}` : null,
    heightM: heightM ? parseFloat(heightM[1]) : null,
    weightRaw: weightM ? `${weightM[1]}公斤/${weightM[2]}磅` : null,
    weightKg: weightM ? parseInt(weightM[1], 10) : null,
    born: bornM ? bornM[1] : null,
    team: teamM ? decodeEntities(teamM[1]) : null,
    school,
    draft: draftM
      ? { year: +draftM[1], round: +draftM[2], pick: draftM[3] ? +draftM[3] : null, raw: stripTags(draftM[0]) }
      : null,
    photo: photo || null,
    stats,
    tables: tables.map((t) => ({ title: t.title, rows: t.rows.length })),
  };
}
