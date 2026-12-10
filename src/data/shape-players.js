import { teamMeta } from './teams.js'

export const DISPLAY_SCHEMA_VERSION = 2
export const PHOTO_SIZES = [260, 640, 1040]
export const LARGE_PHOTO_MIN_RATING = 90

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const round1 = (value) => Math.round(value * 10) / 10
const num = (value) => (Number.isFinite(value) ? value : 0)

function normalizeName(name) {
  return String(name ?? '').replace(/-/g, '·')
}

function scorePlayer(player) {
  const s = player.stats
  if (!s || !s.gp) return null
  return (
    s.ppg * 1 +
    s.rpg * 0.8 +
    s.apg * 0.9 +
    s.spg * 1.5 +
    s.bpg * 1.5 -
    s.tov * 0.7 +
    (s.ts - 55) * 0.2 +
    s.min * 0.2
  )
}

function makeRating(score, scoreMean, scoreSd) {
  if (score == null) return 50
  return Math.round(clamp(65 + ((score - scoreMean) / scoreSd) * 9, 50, 99))
}

function makePer(player, effMean, effSd) {
  const s = player.stats
  if (!s || !s.gp) return 0
  const raw = s.ppg + s.rpg + s.apg + s.spg + s.bpg - s.tov
  return round1(clamp(15 + ((raw - effMean) / effSd) * 5, 1, 40))
}

function makeSkills(player) {
  const s = player.stats
  if (!s || !s.gp) {
    return [
      { label: '得分', value: 50 },
      { label: '组织', value: 50 },
      { label: '防守', value: 50 },
      { label: '运动能力', value: 50 },
      { label: '篮球智商', value: 50 },
    ]
  }
  return [
    { label: '得分', value: Math.round(clamp(30 + s.ppg * 1.8, 30, 99)) },
    { label: '组织', value: Math.round(clamp(30 + s.apg * 5, 30, 99)) },
    { label: '防守', value: Math.round(clamp(35 + s.spg * 8 + s.bpg * 8 + s.rpg * 1.2, 30, 99)) },
    {
      label: '运动能力',
      value: Math.round(clamp(40 + s.ppg * 0.8 + s.spg * 6 + s.bpg * 4, 30, 99)),
    },
    { label: '篮球智商', value: Math.round(clamp(45 + s.ts * 0.5 + s.apg * 1.5 - s.tov * 1.5, 30, 99)) },
  ]
}

function makeTagline(player) {
  const s = player.stats
  if (!s || !s.gp) return '等待下一次登场。'
  if (s.ppg >= 28) return '得分，是他最直接的语言。'
  if (s.apg >= 8) return '让每一次进攻，都找到正确的人。'
  if (s.bpg >= 2) return '禁区的高度，由他重新定义。'
  if (s.rpg >= 10) return '每一次卡位，都是第二次进攻。'
  if (s.three >= 38) return '从三分线外，改变比赛的形状。'
  return '把每一次上场，打成自己的位置。'
}

function makeBio(player, seasonLabel) {
  const s = player.stats
  const c = player.career
  if (!s || !s.gp) {
    const parts = [`${player.name}本赛季暂无出场记录。`]
    if (c) {
      parts.push(`生涯至今出战 ${c.gp ?? '—'} 场，场均 ${c.ppg} 分、${c.rpg} 篮板、${c.apg} 助攻。`)
    }
    return parts.join('')
  }

  const parts = [
    `${seasonLabel} 赛季为${player.team}出战 ${s.gp} 场，场均 ${s.min} 分钟，贡献 ${s.ppg} 分、${s.rpg} 篮板、${s.apg} 助攻。`,
    `投篮命中率 ${s.fg}%，三分命中率 ${s.three}%，真实命中率 ${s.ts}%。`,
  ]
  if (c && c.gp) {
    parts.push(`生涯至今 ${c.gp} 场，场均 ${c.ppg} 分、${c.rpg} 篮板、${c.apg} 助攻。`)
  }
  return parts.join('')
}

function makeCareerFacts(player) {
  const c = player.career
  const facts = []
  if (c?.gp) facts.push(`生涯 ${c.gp} 场`)
  if (c) facts.push(`生涯场均 ${c.ppg} 分 / ${c.rpg} 篮板 / ${c.apg} 助攻`)
  if (c?.ts) facts.push(`生涯真实命中率 ${c.ts}%`)
  return facts.length ? facts : ['暂无生涯数据']
}

function makeSeasonFacts(player, seasonLabel) {
  const s = player.stats
  if (!s || !s.gp) return ['本赛季暂无出场数据']
  return [
    `${seasonLabel} 赛季 ${s.gp} 场`,
    `场均 ${s.ppg} 分 / ${s.rpg} 篮板 / ${s.apg} 助攻`,
    `真实命中率 ${s.ts}%`,
  ]
}

const weightedMean = (rows, key) => {
  const values = rows.filter((row) => Number.isFinite(row[key]))
  if (!values.length) return null
  const games = values.reduce((sum, row) => sum + (row.gp || 0), 0)
  const weight = (row) => (games > 0 ? row.gp || 0 : 1)
  const total = games > 0 ? games : values.length
  const mean = values.reduce((sum, row) => sum + row[key] * weight(row), 0) / total
  return round1(mean)
}

function combineSeasonRows(rows) {
  const games = rows.reduce((sum, row) => sum + (row.gp || 0), 0)
  const starts = rows.reduce((sum, row) => sum + (row.gs || 0), 0)
  return {
    season: rows[0].season,
    team: '汇总',
    gp: games,
    gs: starts,
    min: weightedMean(rows, 'min'),
    ppg: weightedMean(rows, 'ppg'),
    rpg: weightedMean(rows, 'rpg'),
    apg: weightedMean(rows, 'apg'),
    fg: weightedMean(rows, 'fg'),
    three: weightedMean(rows, 'three'),
    ft: weightedMean(rows, 'ft'),
  }
}

/**
 * 上游逐赛季表在球员换队时可能同时给出分队行和“汇总”行，也可能只给分队行。
 * 统一收敛为每个赛季一行，避免表格重复或重复累计出场数。
 */
export function normalizeSeasonRows(rows = []) {
  const groups = new Map()
  for (const row of rows) {
    if (!row?.season) continue
    const key = String(row.season)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  }

  return [...groups.values()].map((group) => {
    if (group.length === 1) return group[0]
    return group.find((row) => row.team === '汇总') ?? combineSeasonRows(group)
  })
}

export function seasonYears(dataset) {
  const latestSeasonYear =
    Math.max(
      0,
      ...dataset.flatMap((player) =>
        (player.seasons ?? []).map((row) => Number(row.season) || 0)
      )
    ) || new Date().getFullYear()
  const nextSeasonYear = String((latestSeasonYear + 1) % 100).padStart(2, '0')
  return { latestSeasonYear, seasonLabel: `${latestSeasonYear}–${nextSeasonYear}` }
}

/**
 * 把抓取到的原始数据整理成展示数据。构建时运行一次，浏览器只读取结果。
 * 保留纯函数形式，便于测试与后续替换数据源。
 */
export function shapePlayers(dataset, editorialPlayers = []) {
  const editorialById = new Map(editorialPlayers.map((player) => [player.id, player]))
  const { latestSeasonYear, seasonLabel } = seasonYears(dataset)

  const active = dataset.filter((player) => player.stats && player.stats.gp)
  const scores = active.map(scorePlayer)
  const scoreMean = scores.reduce((sum, value) => sum + value, 0) / (scores.length || 1)
  const scoreSd =
    Math.sqrt(scores.reduce((sum, value) => sum + (value - scoreMean) ** 2, 0) / (scores.length || 1)) || 1

  const efficiency = active.map((player) => {
    const s = player.stats
    return s.ppg + s.rpg + s.apg + s.spg + s.bpg - s.tov
  })
  const effMean = efficiency.reduce((sum, value) => sum + value, 0) / (efficiency.length || 1)
  const effSd =
    Math.sqrt(efficiency.reduce((sum, value) => sum + (value - effMean) ** 2, 0) / (efficiency.length || 1)) || 1

  const players = dataset.map((raw) => {
    const editorial = editorialById.get(raw.id)
    const meta = teamMeta[raw.teamCode] ?? {}
    const s = raw.stats && raw.stats.gp ? raw.stats : null
    const seasons = normalizeSeasonRows(raw.seasons)
    const playoffSeasons = normalizeSeasonRows(raw.playoffSeasons)
    const seasonGames = seasons.reduce((sum, row) => sum + (row.gp || 0), 0)
    const playerLatestSeason = seasons.reduce(
      (latest, row) => Math.max(latest, Number(row.season) || 0),
      0
    )
    // 上游生涯表对部分现役球员停留在 2020-21，不能继续当作完整生涯使用。
    const careerStale = Boolean(s && playerLatestSeason && playerLatestSeason < latestSeasonYear - 1)
    const c = raw.career && !careerStale ? { ...raw.career, gp: raw.career.gp || seasonGames } : null
    const positionGroup = raw.positionGroup ?? '前锋'
    const rating = makeRating(scorePlayer(raw), scoreMean, scoreSd)
    const sample = !s ? 'none' : s.gp < 10 ? 'low' : 'ok'

    return {
      id: raw.id,
      nbaId: raw.nbaId,
      name: normalizeName(editorial?.name ?? raw.name),
      enName: editorial?.enName ?? raw.enName,
      nickname: editorial?.nickname ?? '',
      team: raw.team,
      teamEn: editorial?.teamEn ?? meta.en ?? raw.teamCode,
      teamCode: raw.teamCode,
      conference: raw.conference,
      position: raw.position,
      positionGroup,
      jersey: raw.jersey,
      height: raw.height,
      weight: raw.weight,
      born: raw.born,
      birthplace: editorial?.birthplace ?? null,
      country: editorial?.country ?? null,
      school: raw.school ?? null,
      draft: raw.draft?.label ?? '落选秀',
      experience: careerStale ? null : raw.experience ?? null,
      rating,
      ratingConfidence: sample,
      accent: meta.accent ?? '#111111',
      secondary: meta.secondary ?? '#8A8A8A',
      stats: {
        gp: s?.gp ?? 0,
        min: s?.min ?? 0,
        ppg: s?.ppg ?? 0,
        rpg: s?.rpg ?? 0,
        apg: s?.apg ?? 0,
        spg: s?.spg ?? 0,
        bpg: s?.bpg ?? 0,
        tov: s?.tov ?? 0,
        fg: s?.fg ?? 0,
        three: s?.three ?? 0,
        ft: s?.ft ?? 0,
        ts: s?.ts ?? 0,
        efg: s?.efg ?? 0,
        fga: s?.fga ?? 0,
        fta: s?.fta ?? 0,
        per: makePer(raw, effMean, effSd),
      },
      career: c,
      careerPlayoff: raw.careerPlayoff ?? null,
      seasons,
      playoffSeasons,
      skills: editorial?.skills ?? makeSkills(raw),
      awards: editorial?.awards?.length
        ? editorial.awards
        : careerStale
          ? makeSeasonFacts(raw, seasonLabel)
          : makeCareerFacts({ ...raw, career: c }),
      awardsTitle: editorial?.awards?.length ? '生涯荣誉' : careerStale ? '本赛季数据' : '生涯数据',
      tagline: editorial?.tagline ?? makeTagline(raw),
      bio: editorial?.bio ?? makeBio({ ...raw, name: normalizeName(raw.name), career: c }, seasonLabel),
      photo: raw.photo,
      photoLarge: rating >= LARGE_PHOTO_MIN_RATING || Boolean(editorial),
      sample,
    }
  })

  players.sort((a, b) => b.rating - a.rating || b.stats.ppg - a.stats.ppg || a.name.localeCompare(b.name, 'zh'))

  return { players, latestSeasonYear, seasonLabel }
}

export function toIndexEntry(player) {
  const { stats } = player
  return {
    id: player.id,
    nbaId: player.nbaId,
    name: player.name,
    enName: player.enName,
    nickname: player.nickname,
    team: player.team,
    teamEn: player.teamEn,
    teamCode: player.teamCode,
    conference: player.conference,
    position: player.position,
    positionGroup: player.positionGroup,
    jersey: player.jersey,
    rating: player.rating,
    ratingConfidence: player.ratingConfidence,
    accent: player.accent,
    secondary: player.secondary,
    photo: player.photo,
    photoLarge: player.photoLarge,
    sample: player.sample,
    stats: Object.fromEntries(Object.keys(stats).map((key) => [key, stats[key]])),
  }
}

export function toCardEntry(player) {
  return {
    id: player.id,
    nbaId: player.nbaId,
    name: player.name,
    enName: player.enName,
    nickname: player.nickname,
    team: player.team,
    teamEn: player.teamEn,
    teamCode: player.teamCode,
    position: player.position,
    positionGroup: player.positionGroup,
    jersey: player.jersey,
    height: player.height,
    weight: player.weight,
    born: player.born,
    school: player.school,
    draft: player.draft,
    experience: player.experience,
    rating: player.rating,
    accent: player.accent,
    photo: player.photo,
    photoLarge: player.photoLarge,
    stats: player.stats,
    awards: player.awards,
    awardsTitle: player.awardsTitle,
    tagline: player.tagline,
    bio: player.bio,
  }
}
