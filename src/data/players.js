import meta from '../../data/meta.json'

export const dataMeta = meta
export const seasonLabel = meta.seasonLabel

export const sortOptions = [
  { id: 'rating', label: '综合评分' },
  { id: 'ppg', label: '场均得分' },
  { id: 'rpg', label: '场均篮板' },
  { id: 'apg', label: '场均助攻' },
]

const cache = new Map()

function dataUrl(path) {
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`
  return `${base}data/${path}`
}

async function loadJson(path) {
  if (!cache.has(path)) {
    const request = fetch(dataUrl(path)).then((response) => {
      if (!response.ok) throw new Error(`数据加载失败 (${response.status})：${path}`)
      return response.json()
    })
    cache.set(path, request)
    request.catch(() => cache.delete(path))
  }
  return cache.get(path)
}

export function loadIndex() {
  return loadJson('index.json')
}

export function loadCards() {
  return loadJson('cards.json')
}

export function loadTeams() {
  return loadJson('teams.json')
}

export function loadPlayer(id) {
  return loadJson(`players/${encodeURIComponent(id)}.json`)
}

export function clearDataCache() {
  cache.clear()
}
