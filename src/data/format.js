const PERCENT_KEYS = new Set(['fg', 'three', 'ft', 'ts', 'efg'])

export function hasStats(player) {
  return Boolean(player?.stats?.gp)
}

export function isLowSample(player) {
  return player?.sample === 'low' || (hasStats(player) && player.stats.gp < 10)
}

/**
 * 小样本和越界百分比不直接展示。真实命中率/有效命中率在极少出手时
 * 数学上可能超过 100%，展示成正常命中率会误导。
 */
export function canShowPercent(player, key) {
  if (!hasStats(player)) return false
  const value = player.stats[key]
  if (!Number.isFinite(value) || value < 0 || value > 100) return false
  if (key === 'ts' || key === 'efg') {
    const attempts = (player.stats.fga ?? 0) + 0.44 * (player.stats.fta ?? 0)
    if (attempts < 2) return false
  }
  return true
}

export function displayStat(player, key, decimals = 1) {
  if (!hasStats(player)) return '—'
  const value = player.stats[key]
  if (!Number.isFinite(value)) return '—'
  if (PERCENT_KEYS.has(key) && !canShowPercent(player, key)) return '—'
  return value.toFixed(decimals)
}

export function displayPercent(player, key, decimals = 1) {
  const value = displayStat(player, key, decimals)
  return value === '—' ? value : `${value}%`
}

export function displayRating(player) {
  if (!player) return '—'
  if (player.ratingConfidence === 'none' || !hasStats(player)) return '—'
  return String(player.rating)
}

export function formatSeasonLabel(startYear) {
  const start = Number(startYear)
  if (!Number.isFinite(start) || start <= 0) return '—'
  return `${start}–${String((start + 1) % 100).padStart(2, '0')}`
}

export function sortPlayers(list, sortBy) {
  const result = [...list]
  return result.sort((a, b) => {
    if (sortBy === 'rating') return b.rating - a.rating
    return (b.stats?.[sortBy] ?? 0) - (a.stats?.[sortBy] ?? 0)
  })
}
