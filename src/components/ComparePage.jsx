import { useMemo } from 'react'
import { displayPercent, displayRating, displayStat } from '../data/format'
import { loadPlayer } from '../data/players'
import { useAsync } from '../data/useAsync'
import { ArrowUpRightIcon, ChevronLeftIcon } from './Icons'
import PlayerPortrait from './PlayerPortrait'

const percentKeys = new Set(['fg', 'three', 'ft', 'ts', 'efg'])

const statRows = [
  { key: 'rating', label: '综合评分', custom: displayRating },
  { key: 'ppg', label: '场均得分' },
  { key: 'rpg', label: '场均篮板' },
  { key: 'apg', label: '场均助攻' },
  { key: 'spg', label: '场均抢断' },
  { key: 'bpg', label: '场均盖帽' },
  { key: 'tov', label: '场均失误', lowerIsBetter: true },
  { key: 'fg', label: '投篮命中率', percent: true },
  { key: 'three', label: '三分命中率', percent: true },
  { key: 'ft', label: '罚球命中率', percent: true },
  { key: 'ts', label: '真实命中率', percent: true },
  { key: 'per', label: '效率指数' },
]

function formatValue(player, row) {
  if (row.custom) return row.custom(player)
  if (row.percent) return displayPercent(player, row.key)
  return displayStat(player, row.key)
}

function numericValue(player, row) {
  if (row.custom) {
    const value = Number(row.custom(player))
    return Number.isFinite(value) ? value : null
  }
  const text = formatValue(player, row)
  if (text === '—') return null
  const value = Number(player.stats?.[row.key])
  return Number.isFinite(value) ? value : null
}

function compareClass(a, b, row) {
  if (a == null || b == null || a === b) return ''
  const aWins = row.lowerIsBetter ? a < b : a > b
  return aWins ? 'is-better' : ''
}

function ComparePlayer({ player }) {
  return (
    <a className="compare-card" href={`#player/${player.id}`} style={{ '--team': player.accent }}>
      <span className="compare-card__media">
        <PlayerPortrait player={player} sizes="128px" />
      </span>
      <span className="compare-card__body">
        <span className="compare-card__meta">
          {player.teamCode} · {player.position}
        </span>
        <strong>{player.name}</strong>
        <small>
          {player.team} · {player.enName}
        </small>
        <span className="compare-card__foot">
          <b>{displayRating(player)}</b>
          <span>站内评分</span>
          {player.sample === 'low' && <em>小样本</em>}
        </span>
      </span>
      <ArrowUpRightIcon size={16} />
    </a>
  )
}

function CompareSkeleton() {
  return (
    <section aria-busy="true" className="compare-page page-view">
      <div className="compare-skeleton">
        <span />
        <span />
        <span />
        <span />
      </div>
    </section>
  )
}

export default function ComparePage({ ids = [], players }) {
  const fallbackA = players[0]?.id
  const requestedA = ids[0] && players.some((player) => player.id === ids[0]) ? ids[0] : null
  const requestedB = ids[1] && players.some((player) => player.id === ids[1]) ? ids[1] : null
  const idA = requestedA ?? fallbackA
  const fallbackB = players.find((player) => player.id !== idA)?.id
  const idB = requestedB && requestedB !== idA ? requestedB : fallbackB

  const { status, data, error, reload } = useAsync(
    () => Promise.all([loadPlayer(idA), loadPlayer(idB)]),
    [idA, idB]
  )

  const skillLabels = useMemo(() => {
    if (!data) return []
    return [...new Set([...data[0].skills, ...data[1].skills].map((skill) => skill.label))]
  }, [data])

  function changePlayer(side, nextId) {
    const nextA = side === 'a' ? nextId : idA
    const nextB = side === 'b' ? nextId : idB
    window.location.hash = `compare/${encodeURIComponent(nextA)}/${encodeURIComponent(nextB)}`
  }

  function swap() {
    window.location.hash = `compare/${encodeURIComponent(idB)}/${encodeURIComponent(idA)}`
  }

  if (!idA || !idB) {
    return (
      <section className="compare-page page-view">
        <div className="data-error" role="alert">
          <span>COMPARE UNAVAILABLE</span>
          <h1>至少需要两位球员才能对比。</h1>
          <a className="btn btn--ghost" href="#index">
            回到球员索引
          </a>
        </div>
      </section>
    )
  }

  if (status === 'loading' || status === 'refreshing') return <CompareSkeleton />

  if (status === 'error' || !data) {
    return (
      <section className="compare-page page-view">
        <div className="data-error" role="alert">
          <span>COMPARE UNAVAILABLE</span>
          <h1>球员对比数据没有加载成功。</h1>
          <p>{error?.message ?? '请检查网络后重试。'}</p>
          <div className="data-error__actions">
            <button className="btn btn--primary" onClick={reload} type="button">
              重新加载
            </button>
            <a className="btn btn--ghost" href="#index">
              回到球员索引
            </a>
          </div>
        </div>
      </section>
    )
  }

  const [playerA, playerB] = data
  const skillValue = (player, label) => player.skills.find((skill) => skill.label === label)?.value ?? 0

  return (
    <section className="compare-page page-view">
      <div className="profile-page__bar">
        <a className="profile-back" href="#index">
          <ChevronLeftIcon size={16} />
          返回球员索引
        </a>
      </div>

      <header className="page-head">
        <div>
          <span className="eyebrow">PLAYER COMPARE</span>
          <h1>球员对比</h1>
        </div>
        <div className="page-head__aside">
          <p>选择两位球员，对比本赛季数据与站内能力画像。链接会记录你的选择，可直接分享。</p>
        </div>
      </header>

      <div className="compare-picker">
        <label>
          <span>球员 A</span>
          <select value={idA} onChange={(event) => changePlayer('a', event.target.value)}>
            {players
              .filter((player) => player.id !== idB)
              .map((player) => (
                <option key={player.id} value={player.id}>
                  {player.name} · {player.teamCode}
                </option>
              ))}
          </select>
        </label>
        <button className="compare-swap" onClick={swap} type="button">
          交换
        </button>
        <label>
          <span>球员 B</span>
          <select value={idB} onChange={(event) => changePlayer('b', event.target.value)}>
            {players
              .filter((player) => player.id !== idA)
              .map((player) => (
                <option key={player.id} value={player.id}>
                  {player.name} · {player.teamCode}
                </option>
              ))}
          </select>
        </label>
      </div>

      <div className="compare-grid">
        <ComparePlayer player={playerA} />
        <ComparePlayer player={playerB} />
      </div>

      <section className="compare-section">
        <div className="section-head">
          <div>
            <span className="eyebrow">SEASON STATS</span>
            <h2>本赛季数据</h2>
          </div>
          <span className="section-head__note">高者高亮</span>
        </div>
        <div className="compare-table-wrap">
          <table className="compare-table">
            <caption className="sr-only">
              {playerA.name} 与 {playerB.name} 的本赛季数据对比
            </caption>
            <thead>
              <tr>
                <th scope="col">指标</th>
                <th scope="col">{playerA.name}</th>
                <th scope="col">{playerB.name}</th>
              </tr>
            </thead>
            <tbody>
              {statRows.map((row) => {
                const valueA = numericValue(playerA, row)
                const valueB = numericValue(playerB, row)
                return (
                  <tr key={row.key}>
                    <th scope="row">{row.label}</th>
                    <td className={compareClass(valueA, valueB, row)}>{formatValue(playerA, row)}</td>
                    <td className={compareClass(valueB, valueA, row)}>{formatValue(playerB, row)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {(playerA.sample === 'low' || playerB.sample === 'low') && (
          <p className="compare-note">标记为小样本的球员命中率与效率指标波动较大，对比时请留意出场数。</p>
        )}
      </section>

      <section className="compare-section">
        <div className="section-head">
          <div>
            <span className="eyebrow">SKILL PROFILE</span>
            <h2>能力画像</h2>
          </div>
          <span className="section-head__note">站内派生 / 非官方</span>
        </div>
        <div className="compare-skills">
          {skillLabels.map((label) => {
            const valueA = skillValue(playerA, label)
            const valueB = skillValue(playerB, label)
            return (
              <div className="compare-skill" key={label}>
                <span>{label}</span>
                <span className="compare-skill__bar">
                  <i style={{ width: `${valueA}%` }} />
                  <b>{valueA}</b>
                </span>
                <span className="compare-skill__bar compare-skill__bar--b">
                  <i style={{ width: `${valueB}%` }} />
                  <b>{valueB}</b>
                </span>
              </div>
            )
          })}
        </div>
        <div className="compare-legend">
          <span style={{ '--team': playerA.accent }}>{playerA.name}</span>
          <span style={{ '--team': playerB.accent }}>{playerB.name}</span>
        </div>
      </section>
    </section>
  )
}
