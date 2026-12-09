import { ArrowUpRightIcon, HeartIcon } from './Icons'
import PlayerPortrait from './PlayerPortrait'

export default function IndexRow({
  player,
  rank,
  favorite,
  onFavorite,
  onOpen,
}) {
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpen(player)
    }
  }

  const showStat = (value) => (player.stats.gp > 0 ? value.toFixed(1) : '—')

  return (
    <article
      aria-label={`查看 ${player.name} 的球员档案`}
      className="index-row"
      onClick={() => onOpen(player)}
      onKeyDown={handleKeyDown}
      role="button"
      style={{ '--team-accent': player.accent }}
      tabIndex="0"
    >
      <span className="index-row__rank">{String(rank).padStart(2, '0')}</span>
      <span className="index-row__portrait">
        <PlayerPortrait player={player} />
      </span>
      <span className="index-row__player">
        <strong>{player.name}</strong>
        <small>{player.enName}</small>
        <span className="index-row__mobile-meta">
          {player.teamCode} ·{' '}
          {player.stats.gp > 0 ? `${player.stats.ppg.toFixed(1)} 分` : '暂无出场'}
        </span>
      </span>
      <span className="index-row__team">
        <i />
        <strong>{player.team}</strong>
        <small>{player.teamCode} / {player.position}</small>
      </span>
      <span className="index-row__stat">
        <strong>{showStat(player.stats.ppg)}</strong>
        <small>得分</small>
      </span>
      <span className="index-row__stat index-row__stat--secondary">
        <strong>{showStat(player.stats.rpg)}</strong>
        <small>篮板</small>
      </span>
      <span className="index-row__stat index-row__stat--secondary">
        <strong>{showStat(player.stats.apg)}</strong>
        <small>助攻</small>
      </span>
      <span className="index-row__actions">
        <button
          aria-label={favorite ? `取消收藏 ${player.name}` : `收藏 ${player.name}`}
          aria-pressed={favorite}
          className={`index-row__save ${favorite ? 'is-saved' : ''}`}
          onClick={(event) => {
            event.stopPropagation()
            onFavorite(player.id)
          }}
          type="button"
        >
          <HeartIcon filled={favorite} size={16} />
        </button>
        <ArrowUpRightIcon className="index-row__arrow" size={17} />
      </span>
    </article>
  )
}
