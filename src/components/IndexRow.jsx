import { ArrowUpRightIcon, HeartIcon } from './Icons'
import PlayerPortrait from './PlayerPortrait'

export default function IndexRow({
  player,
  rank,
  favorite,
  onFavorite,
  onOpen,
  sortBy,
}) {
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpen(player)
    }
  }

  const showStat = (value) => (player.stats.gp > 0 ? value.toFixed(1) : '—')

  const statCell = (key, label, secondary = false) => (
    <span
      className={[
        'index-row__stat',
        secondary ? 'index-row__stat--secondary' : '',
        sortBy === key ? 'is-active' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <strong>{showStat(player.stats[key])}</strong>
      <small>{label}</small>
    </span>
  )

  return (
    <article
      aria-label={`查看 ${player.name} 的球员档案`}
      className="index-row"
      onClick={() => onOpen(player)}
      onKeyDown={handleKeyDown}
      role="button"
      style={{ '--team': player.accent }}
      tabIndex="0"
    >
      <span className="index-row__rank">{String(rank).padStart(2, '0')}</span>
      <span className="index-row__portrait">
        <PlayerPortrait player={player} />
      </span>
      <span className="index-row__player">
        <strong>{player.name}</strong>
        <small>
          {player.enName}
          <span className="index-row__code"> · {player.teamCode}</span>
        </small>
        <span className="index-row__mobile-meta">
          {player.teamCode} ·{' '}
          {player.stats.gp > 0
            ? `${player.stats.ppg.toFixed(1)} 分 · ${player.stats.rpg.toFixed(1)} 篮板 · ${player.stats.apg.toFixed(1)} 助攻`
            : '暂无出场'}
        </span>
      </span>
      <span className="index-row__team">
        <i />
        <strong>{player.team}</strong>
        <small>
          {player.teamCode} · {player.position}
        </small>
      </span>
      <span className={`index-row__rating ${sortBy === 'rating' ? 'is-active' : ''}`}>
        <b>{player.rating}</b>
        <small>评分</small>
      </span>
      {statCell('ppg', '得分')}
      {statCell('rpg', '篮板', true)}
      {statCell('apg', '助攻', true)}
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
          <HeartIcon filled={favorite} size={17} />
        </button>
        <ArrowUpRightIcon className="index-row__arrow" size={17} />
      </span>
    </article>
  )
}
