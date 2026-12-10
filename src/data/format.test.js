import { describe, expect, it } from 'vitest'
import {
  canShowPercent,
  displayPercent,
  displayRating,
  displayStat,
  formatSeasonLabel,
  isLowSample,
  sortPlayers,
} from './format'

const player = {
  rating: 88,
  ratingConfidence: 'ok',
  sample: 'ok',
  stats: { gp: 20, ppg: 24.5, rpg: 8, apg: 6, ts: 62.3, efg: 58, fg: 48, fga: 18, fta: 4 },
}

describe('format helpers', () => {
  it('shows one-decimal stats and hides empty players', () => {
    expect(displayStat(player, 'ppg')).toBe('24.5')
    expect(displayStat({ stats: { gp: 0, ppg: 0 } }, 'ppg')).toBe('—')
  })

  it('hides percentages that exceed 100 or have too few attempts', () => {
    expect(displayPercent(player, 'ts')).toBe('62.3%')
    expect(displayPercent({ ...player, stats: { ...player.stats, ts: 116.7 } }, 'ts')).toBe('—')
    expect(
      canShowPercent({ ...player, stats: { ...player.stats, fga: 1, fta: 0, ts: 100 } }, 'ts')
    ).toBe(false)
  })

  it('hides ratings for players without appearances', () => {
    expect(displayRating({ rating: 50, ratingConfidence: 'none', stats: { gp: 0 } })).toBe('—')
    expect(displayRating(player)).toBe('88')
  })

  it('marks low-sample players', () => {
    expect(isLowSample({ ...player, stats: { ...player.stats, gp: 4 } })).toBe(true)
    expect(isLowSample(player)).toBe(false)
  })

  it('formats season labels', () => {
    expect(formatSeasonLabel('2026')).toBe('2026–27')
    expect(formatSeasonLabel(2003)).toBe('2003–04')
    expect(formatSeasonLabel(null)).toBe('—')
  })

  it('sorts copies without mutating the input', () => {
    const list = [
      { rating: 80, stats: { ppg: 20 } },
      { rating: 90, stats: { ppg: 15 } },
    ]
    expect(sortPlayers(list, 'rating')[0].rating).toBe(90)
    expect(sortPlayers(list, 'ppg')[0].stats.ppg).toBe(20)
    expect(list[0].rating).toBe(80)
  })
})
