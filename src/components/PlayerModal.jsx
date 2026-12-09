import { useEffect } from 'react'
import { seasonLabel } from '../data/players'
import { HeartIcon, XIcon } from './Icons'
import PlayerPortrait from './PlayerPortrait'

function ShootingRow({ label, value }) {
  const hasValue = Number.isFinite(value) && value > 0
  return (
    <div className="shooting-line">
      <div>
        <span>{label}</span>
        <strong>{hasValue ? `${value.toFixed(1)}%` : '—'}</strong>
      </div>
      <i>
        <span style={{ width: `${hasValue ? Math.max(value, 3) : 0}%` }} />
      </i>
    </div>
  )
}

function StatValue({ gp, value }) {
  return <strong>{gp > 0 ? value.toFixed(1) : '—'}</strong>
}

export default function PlayerModal({ player, favorite, onFavorite, onClose }) {
  useEffect(() => {
    if (!player) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [player, onClose])

  if (!player) return null

  const nameParts = player.name.split('·')
  const longName = player.name.length > 8

  return (
    <div
      aria-labelledby="profile-title"
      aria-modal="true"
      className="profile-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      role="dialog"
    >
      <article className="profile-modal" style={{ '--team': player.accent }}>
        <button
          aria-label="关闭球员档案"
          className="profile-close"
          onClick={onClose}
          type="button"
        >
          <XIcon size={18} />
        </button>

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
          <PlayerPortrait className="profile-media__photo" eager player={player} />
          <div className="profile-media__footer">
            <span>{player.team}</span>
            <span>图片来源 / NBA.com</span>
          </div>
        </aside>

        <div className="profile-content">
          <div className="profile-content__top">
            <span className="eyebrow">
              {player.teamCode} · {player.position} · {player.jersey} 号
            </span>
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

          <h2 className="profile-title" id="profile-title">
            {longName ? (
              <>
                {nameParts[0]}·<br />
                {nameParts.slice(1).join('·')}
              </>
            ) : (
              player.name
            )}
          </h2>
          <p className="profile-cn-name">
            <span className="profile-cn-name__en">{player.enName}</span>
            <span>{player.team}</span>
            <span>{player.teamEn}</span>
            <span>{player.position}</span>
          </p>

          <blockquote className="profile-quote">{player.tagline}</blockquote>
          <p className="profile-bio">{player.bio}</p>

          <div className="profile-stats">
            <div>
              <span>场均得分</span>
              <StatValue gp={player.stats.gp} value={player.stats.ppg} />
            </div>
            <div>
              <span>场均篮板</span>
              <StatValue gp={player.stats.gp} value={player.stats.rpg} />
            </div>
            <div>
              <span>场均助攻</span>
              <StatValue gp={player.stats.gp} value={player.stats.apg} />
            </div>
            <div>
              <span>效率值</span>
              <StatValue gp={player.stats.gp} value={player.stats.per} />
            </div>
            <div>
              <span>真实命中率</span>
              <StatValue gp={player.stats.gp} value={player.stats.ts} />
            </div>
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
                <ShootingRow label="投篮命中率" value={player.stats.fg} />
                <ShootingRow label="三分命中率" value={player.stats.three} />
                <ShootingRow label="罚球命中率" value={player.stats.ft} />
              </div>
            </section>
          </div>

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

          <p className="profile-footnote">
            数据为 {seasonLabel} NBA 常规赛统计，球员图片来源 NBA.com。
          </p>
        </div>
      </article>
    </div>
  )
}
