import { describe, expect, it } from 'vitest'
import { normalizeSeasonRows, shapePlayers, toCardEntry, toIndexEntry } from './shape-players'

function rawPlayer(overrides = {}) {
  return {
    id: 'test-player',
    nbaId: 1,
    name: '测试-球员',
    enName: 'Test Player',
    team: '金州勇士',
    teamCode: 'GSW',
    conference: '西部',
    position: 'G',
    positionGroup: '后卫',
    jersey: '30',
    height: '1.91 m',
    weight: '84 kg',
    born: '1990-01-01',
    school: 'Test University',
    draft: { label: '2010 / 第 1 轮第 1 顺位' },
    experience: '10 个赛季',
    stats: {
      gp: 20,
      min: 32,
      ppg: 25,
      rpg: 5,
      apg: 6,
      spg: 1.2,
      bpg: 0.3,
      tov: 2.5,
      fg: 48,
      three: 38,
      ft: 85,
      ts: 62,
      efg: 56,
      fga: 18,
      fta: 4,
    },
    career: { gp: 500, ppg: 22, rpg: 4.5, apg: 5, fg: 47, three: 37, ft: 84, ts: 60 },
    careerPlayoff: null,
    seasons: [
      {
        season: '2026',
        team: '勇士',
        gp: 20,
        gs: 20,
        min: 32,
        ppg: 25,
        rpg: 5,
        apg: 6,
        fg: 48,
        three: 38,
        ft: 85,
      },
    ],
    playoffSeasons: [],
    photo: 'photos/1.png',
    ...overrides,
  }
}

describe('normalizeSeasonRows', () => {
  it('prefers the source summary row when a traded season has one', () => {
    const rows = normalizeSeasonRows([
      { season: '2020', team: '勇士', gp: 30, ppg: 20 },
      { season: '2020', team: '汇总', gp: 30, ppg: 19.5 },
    ])
    expect(rows).toEqual([{ season: '2020', team: '汇总', gp: 30, ppg: 19.5 }])
  })

  it('combines split team rows into one game-weighted season', () => {
    const rows = normalizeSeasonRows([
      { season: '2020', team: '魔术', gp: 30, gs: 30, min: 30, ppg: 20, rpg: 5, apg: 4, fg: 40, three: 30, ft: 70 },
      { season: '2020', team: '掘金', gp: 10, gs: 0, min: 20, ppg: 10, rpg: 2, apg: 2, fg: 50, three: null, ft: 80 },
      { season: '2019', team: '魔术', gp: 82, ppg: 18 },
    ])
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      season: '2020',
      team: '汇总',
      gp: 40,
      gs: 30,
      min: 27.5,
      ppg: 17.5,
      rpg: 4.3,
      fg: 42.5,
      three: 30,
    })
    expect(rows[1]).toMatchObject({ season: '2019', team: '魔术' })
  })
})

describe('shapePlayers', () => {
  it('derives a season label, rating and display fields', () => {
    const { players, seasonLabel } = shapePlayers([rawPlayer()])
    expect(seasonLabel).toBe('2026–27')
    expect(players).toHaveLength(1)
    expect(players[0].rating).toBeGreaterThan(60)
    expect(players[0].name).toBe('测试·球员')
    expect(players[0].stats.fga).toBe(18)
  })

  it('deduplicates traded seasons in shaped player records', () => {
    const traded = rawPlayer({
      seasons: [
        { season: '2026', team: '勇士', gp: 10, ppg: 20 },
        { season: '2026', team: '汇总', gp: 10, ppg: 19 },
        { season: '2025', team: '勇士', gp: 60, ppg: 18 },
      ],
    })
    const { players } = shapePlayers([traded])
    expect(players[0].seasons).toHaveLength(2)
    expect(players[0].seasons.filter((row) => row.season === '2026')).toHaveLength(1)
  })

  it('marks stale career data instead of showing it as complete', () => {
    const stale = rawPlayer({
      seasons: [
        {
          season: '2024',
          team: '勇士',
          gp: 20,
          gs: 20,
          min: 32,
          ppg: 25,
          rpg: 5,
          apg: 6,
          fg: 48,
          three: 38,
          ft: 85,
        },
      ],
    })
    const { players } = shapePlayers([stale, rawPlayer({ id: 'current-player', nbaId: 2 })])
    const stalePlayer = players.find((player) => player.id === 'test-player')
    expect(stalePlayer.experience).toBeNull()
    expect(stalePlayer.career).toBeNull()
    expect(stalePlayer.awardsTitle).toBe('本赛季数据')
  })

  it('uses editorial overrides and marks large portraits', () => {
    const { players } = shapePlayers(
      [rawPlayer()],
      [
        {
          id: 'test-player',
          nickname: 'TEST',
          tagline: '测试文案',
          bio: '测试简介',
          awards: ['测试荣誉'],
          skills: [{ label: '得分', value: 90 }],
        },
      ]
    )
    expect(players[0].nickname).toBe('TEST')
    expect(players[0].awardsTitle).toBe('生涯荣誉')
    expect(players[0].photoLarge).toBe(true)
  })

  it('builds compact index and card entries', () => {
    const { players } = shapePlayers([rawPlayer()])
    const index = toIndexEntry(players[0])
    const card = toCardEntry(players[0])
    expect(index.stats.ppg).toBe(25)
    expect(index).not.toHaveProperty('bio')
    expect(card.bio).toBeTruthy()
    expect(card).not.toHaveProperty('seasons')
  })
})
