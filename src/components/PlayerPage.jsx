import { useEffect, useMemo, useRef, useState } from 'react'
import { displayPercent, displayStat, formatSeasonLabel } from '../data/format'
import { dataMeta, loadPlayer, seasonLabel } from '../data/players'
import { useAsync } from '../data/useAsync'
import { ChevronLeftIcon, HeartIcon, SparkIcon } from './Icons'
import PlayerPortrait from './PlayerPortrait'
import useProfileStage from './useProfileStage'

function StatValue({ player, statKey, label, percent = false }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{percent ? displayPercent(player, statKey) : displayStat(player, statKey)}</strong>
    </div>
  )
}

function ShootingRow({ label, value, player, statKey }) {
  const shown = displayPercent(player, statKey)
  const percent = value > 0 && value <= 100 ? Math.max(value, 3) : 0
  return (
    <div className="shooting-line">
      <div>
        <span>{label}</span>
        <strong>{shown}</strong>
      </div>
      <i>
        <span style={{ width: `${percent}%` }} />
      </i>
    </div>
  )
}

function Skills({ skills }) {
  return (
    <section className="profile-section profile-section--skills">
      <div className="profile-section__head">
        <span>04</span>
        <h3>能力画像</h3>
      </div>
      <div className="skill-lines">
        {skills.map((skill) => (
          <div className="skill-line" key={skill.label}>
            <span>{skill.label}</span>
            <i>
              <span style={{ width: `${skill.value}%` }} />
            </i>
            <strong>{skill.value}</strong>
          </div>
        ))}
      </div>
      <p className="profile-section__note">站内根据场均数据派生，仅用于快速比较，不是官方评级。</p>
    </section>
  )
}

function aggregateSeasons(rows) {
  const grouped = new Map()
  for (const row of rows) {
    const key = String(row.season)
    const current = grouped.get(key) ?? { season: row.season, gp: 0, points: 0, minutes: 0 }
    const gp = Number(row.gp) || 0
    current.gp += gp
    current.points += (Number(row.ppg) || 0) * gp
    current.minutes += (Number(row.min) || 0) * gp
    grouped.set(key, current)
  }
  return [...grouped.values()]
    .filter((row) => row.gp > 0)
    .map((row) => ({
      season: row.season,
      gp: row.gp,
      ppg: row.points / row.gp,
      min: row.minutes / row.gp,
    }))
    .sort((a, b) => Number(a.season) - Number(b.season))
}

function SeasonChart({ rows }) {
  const points = useMemo(() => aggregateSeasons(rows).slice(-12), [rows])
  if (points.length < 2) return null

  const width = 640
  const height = 150
  const padX = 18
  const padY = 20
  const max = Math.max(...points.map((point) => point.ppg), 1)
  const step = (width - padX * 2) / Math.max(points.length - 1, 1)
  const x = (index) => padX + step * index
  const y = (value) => height - padY - (value / max) * (height - padY * 2)
  const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(index)} ${y(point.ppg)}`).join(' ')

  return (
    <div className="season-chart" aria-hidden="true">
      <svg viewBox={`0 0 ${width} ${height}`} role="presentation">
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line
            className="season-chart__grid"
            key={ratio}
            x1={padX}
            x2={width - padX}
            y1={height - padY - ratio * (height - padY * 2)}
            y2={height - padY - ratio * (height - padY * 2)}
          />
        ))}
        <path className="season-chart__line" d={path} />
        {points.map((point, index) => (
          <g key={point.season}>
            <circle className="season-chart__dot" cx={x(index)} cy={y(point.ppg)} r="4" />
            <text className="season-chart__label" x={x(index)} y={height - 3} textAnchor="middle">
              {String(point.season).slice(2)}
            </text>
          </g>
        ))}
        <text className="season-chart__value" x={x(points.length - 1)} y={y(points.at(-1).ppg) - 10} textAnchor="end">
          {points.at(-1).ppg.toFixed(1)}
        </text>
      </svg>
      <span>近 {points.length} 个赛季场均得分</span>
    </div>
  )
}

function formatTablePercent(value) {
  return Number.isFinite(value) && value >= 0 && value <= 100 ? `${value.toFixed(1)}%` : '—'
}

function SeasonTable({ player }) {
  const [mode, setMode] = useState('regular')
  const regular = player.seasons ?? []
  const playoff = player.playoffSeasons ?? []
  const rows = (mode === 'playoff' ? playoff : regular)
    .slice()
    .sort((a, b) => Number(b.season) - Number(a.season) || (b.gp ?? 0) - (a.gp ?? 0))

  return (
    <section className="profile-section profile-section--seasons">
      <div className="profile-section__head profile-section__head--split">
        <span>05</span>
        <h3>逐赛季数据</h3>
        <div className="season-tabs" role="group" aria-label="选择常规赛或季后赛">
          <button
            aria-pressed={mode === 'regular'}
            className={mode === 'regular' ? 'is-active' : ''}
            onClick={() => setMode('regular')}
            type="button"
          >
            常规赛
            <small>{regular.length}</small>
          </button>
          <button
            aria-pressed={mode === 'playoff'}
            className={mode === 'playoff' ? 'is-active' : ''}
            disabled={!playoff.length}
            onClick={() => setMode('playoff')}
            type="button"
          >
            季后赛
            <small>{playoff.length}</small>
          </button>
        </div>
      </div>

      {rows.length ? (
        <div className="season-table-scroll">
          <table className="season-table">
            <caption className="sr-only">
              {player.name} {mode === 'playoff' ? '季后赛' : '常规赛'}逐赛季数据
            </caption>
            <thead>
              <tr>
                <th scope="col">赛季</th>
                <th scope="col">球队</th>
                <th scope="col">场次</th>
                <th scope="col">时间</th>
                <th scope="col">得分</th>
                <th scope="col">篮板</th>
                <th scope="col">助攻</th>
                <th scope="col">投篮</th>
                <th scope="col">三分</th>
                <th scope="col">罚球</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${row.season}-${row.team}-${index}`}>
                  <th scope="row">{formatSeasonLabel(row.season)}</th>
                  <td>{row.team ?? '—'}</td>
                  <td>{row.gp ?? '—'}</td>
                  <td>{row.min != null ? row.min.toFixed(1) : '—'}</td>
                  <td>{row.ppg != null ? row.ppg.toFixed(1) : '—'}</td>
                  <td>{row.rpg != null ? row.rpg.toFixed(1) : '—'}</td>
                  <td>{row.apg != null ? row.apg.toFixed(1) : '—'}</td>
                  <td>{formatTablePercent(row.fg)}</td>
                  <td>{formatTablePercent(row.three)}</td>
                  <td>{formatTablePercent(row.ft)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="profile-section__note">暂无{mode === 'playoff' ? '季后赛' : '常规赛'}逐赛季数据。</p>
      )}

      {mode === 'regular' && <SeasonChart rows={regular} />}

      {mode === 'playoff' && player.careerPlayoff && (
        <p className="profile-section__note">
          季后赛生涯 {player.careerPlayoff.gp ?? '—'} 场，场均 {displayStat({ stats: player.careerPlayoff, sample: 'ok' }, 'ppg')} 分、
          {displayStat({ stats: player.careerPlayoff, sample: 'ok' }, 'rpg')} 篮板、
          {displayStat({ stats: player.careerPlayoff, sample: 'ok' }, 'apg')} 助攻。
        </p>
      )}
    </section>
  )
}

function ProfileSkeleton() {
  return (
    <section className="profile-page page-view" aria-busy="true">
      <div className="profile-page__bar">
        <a className="profile-back" href="#index">
          <ChevronLeftIcon size={16} />
          返回球员索引
        </a>
      </div>
      <div className="profile-skeleton">
        <span />
        <span />
        <span />
        <span />
      </div>
    </section>
  )
}

export default function PlayerPage({ id, favorite, onFavorite }) {
  const { status, data: player, error, reload } = useAsync(() => loadPlayer(id), [id])
  const [shareState, setShareState] = useState('')
  const stageRef = useRef(null)
  const modalRef = useRef(null)
  const contentRef = useRef(null)

  useEffect(() => {
    if (!player) return
    document.title = `${player.name} · ${player.team} | HARDWOOD`
    const description = `${player.name}（${player.enName}）球员档案，${seasonLabel} 赛季场均 ${displayStat(player, 'ppg')} 分、${displayStat(player, 'rpg')} 篮板、${displayStat(player, 'apg')} 助攻。`
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', `${player.name} | HARDWOOD`)
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description)
    return () => {
      document.title = 'HARDWOOD — NBA 球员资料库'
    }
  }, [player])

  useProfileStage(stageRef, modalRef, contentRef, status === 'success' && Boolean(player))

  async function share() {
    const url = window.location.href
    const payload = {
      title: `${player.name} | HARDWOOD`,
      text: `${player.name} · ${player.team} · ${seasonLabel}`,
      url,
    }
    try {
      if (navigator.share) {
        await navigator.share(payload)
        return
      }
      await navigator.clipboard.writeText(url)
      setShareState('已复制链接')
      window.setTimeout(() => setShareState(''), 1800)
    } catch {
      setShareState('复制失败')
      window.setTimeout(() => setShareState(''), 1800)
    }
  }

  if (status === 'loading' || status === 'refreshing') return <ProfileSkeleton />

  if (status === 'error' || !player) {
    return (
      <section className="profile-page page-view">
        <div className="profile-page__bar">
          <a className="profile-back" href="#index">
            <ChevronLeftIcon size={16} />
            返回球员索引
          </a>
        </div>
        <div className="data-error" role="alert">
          <span>PLAYER NOT FOUND</span>
          <h2>没有找到这位球员。</h2>
          <p>{error?.message ?? '链接可能已经失效，或者球员 ID 不存在。'}</p>
          <div className="data-error__actions">
            <button className="btn btn--primary" onClick={reload} type="button">
              重新加载
            </button>
            <a className="btn btn--ghost" href="#index">
              回到索引
            </a>
          </div>
        </div>
      </section>
    )
  }

  const nameParts = player.name.split('·')
  const longName = player.name.length > 8
  const seasons = player.seasons ?? []

  return (
    <section className="profile-page page-view">
      <div className="profile-stage" ref={stageRef}>
        <div className="profile-stage__group">
          <div className="profile-page__bar">
            <a className="profile-back" href="#index">
              <ChevronLeftIcon size={16} />
              返回球员索引
            </a>
            <div className="profile-page__actions">
              <a className="profile-share" href={`#compare/${encodeURIComponent(player.id)}`}>
                对比球员
              </a>
              <button className="profile-share" onClick={share} type="button">
                {shareState || '分享球员页'}
              </button>
              <button
                aria-pressed={favorite}
                className={`profile-save ${favorite ? 'is-saved' : ''}`}
                onClick={() => onFavorite(player.id)}
                type="button"
              >
                <HeartIcon filled={favorite} size={15} />
                {favorite ? '已收藏' : '收藏球员'}
              </button>
            </div>
          </div>

          <article
            className="profile-modal"
            ref={modalRef}
            style={{ '--team': player.accent }}
          >
            <aside className="profile-media">
              <div className="profile-media__top">
                <span>PLAYER PROFILE</span>
                <span>
                  {player.teamCode} / {player.jersey} 号
                </span>
              </div>
              <span aria-hidden="true" className="profile-media__number">
                {String(player.jersey).padStart(2, '0')}
              </span>
              {/* 桌面海报会按高度裁切，sizes 指向 1040 档源图，避免浏览器选到 640 */}
              <PlayerPortrait
                className="profile-media__photo"
                eager
                player={player}
                sizes="(max-width: 980px) 360px, 1080px"
              />
              <div className="profile-media__footer">
                <span>{player.team}</span>
                <span>图片来源 / NBA.com</span>
              </div>
            </aside>

            <div className="profile-content" ref={contentRef}>
              <div className="profile-content__top">
                <span className="eyebrow">
                  {player.teamCode} · {player.position} · {player.jersey} 号
                </span>
                {player.sample === 'low' && <span className="sample-note">小样本 / 评分仅供参考</span>}
              </div>

              <h1 className="profile-title">
                {longName ? (
                  <>
                    {nameParts[0]}·<br />
                    {nameParts.slice(1).join('·')}
                  </>
                ) : (
                  player.name
                )}
              </h1>
              <p className="profile-cn-name">
                <span className="profile-cn-name__en">{player.enName}</span>
                <span>
                  <a className="profile-team-link" href={`#team/${player.teamCode}`}>
                    {player.team}
                  </a>
                </span>
                <span>{player.teamEn}</span>
                <span>{player.position}</span>
              </p>

              <blockquote className="profile-quote">{player.tagline}</blockquote>
              <p className="profile-bio">{player.bio}</p>

              <div className="profile-stats">
                <StatValue label="场均得分" player={player} statKey="ppg" />
                <StatValue label="场均篮板" player={player} statKey="rpg" />
                <StatValue label="场均助攻" player={player} statKey="apg" />
                <StatValue label="效率指数" player={player} statKey="per" />
                <StatValue label="真实命中率" percent player={player} statKey="ts" />
              </div>

              <div className="profile-detail-grid">
                <section className="profile-section">
                  <div className="profile-section__head">
                    <span>01</span>
                    <h3>球员资料</h3>
                  </div>
                  <dl className="profile-facts">
                    <div>
                      <dt>身高</dt>
                      <dd>{player.height}</dd>
                    </div>
                    <div>
                      <dt>体重</dt>
                      <dd>{player.weight}</dd>
                    </div>
                    <div>
                      <dt>生日</dt>
                      <dd>{player.born}</dd>
                    </div>
                    {player.birthplace && (
                      <div>
                        <dt>出生地</dt>
                        <dd>{player.birthplace}</dd>
                      </div>
                    )}
                    {player.school && (
                      <div>
                        <dt>学校</dt>
                        <dd>{player.school}</dd>
                      </div>
                    )}
                    <div>
                      <dt>选秀</dt>
                      <dd>{player.draft}</dd>
                    </div>
                    <div>
                      <dt>球龄</dt>
                      <dd>{player.experience || '—'}</dd>
                    </div>
                  </dl>
                </section>

                <section className="profile-section">
                  <div className="profile-section__head">
                    <span>02</span>
                    <h3>投篮表现</h3>
                  </div>
                  <div className="shooting-lines">
                    <ShootingRow label="投篮命中率" player={player} statKey="fg" value={player.stats.fg} />
                    <ShootingRow label="三分命中率" player={player} statKey="three" value={player.stats.three} />
                    <ShootingRow label="罚球命中率" player={player} statKey="ft" value={player.stats.ft} />
                  </div>
                  {player.sample === 'low' && (
                    <p className="profile-section__note">本赛季出场较少，命中率与效率指标波动较大。</p>
                  )}
                </section>
              </div>

              <Skills skills={player.skills} />

              <section className="profile-section profile-section--awards">
                <div className="profile-section__head">
                  <span>03</span>
                  <h3>{player.awardsTitle}</h3>
                </div>
                <ol className="profile-awards">
                  {player.awards.map((award) => (
                    <li key={award}>{award}</li>
                  ))}
                </ol>
              </section>

              <SeasonTable player={player} />

              <p className="profile-footnote">
                数据为 {seasonLabel} NBA 常规赛统计，生涯数据来自同一数据源；共 {seasons.length} 个赛季记录。
                「效率指数」为站内派生指标，不是 NBA 官方 PER。球员图片来源 NBA.com，数据生成于{' '}
                {new Date(dataMeta.generatedAt).toLocaleDateString('zh-CN')}。
              </p>
            </div>
          </article>
        </div>
        <div aria-hidden="true" className="profile-stage__range" />
      </div>

      <a className="profile-next" href="#index">
        <span>继续浏览</span>
        <strong>球员索引</strong>
        <SparkIcon size={17} />
      </a>
    </section>
  )
}
