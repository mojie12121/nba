import { displayRating, displayStat } from '../data/format'
import { HeartIcon, ArrowUpRightIcon } from './Icons'
import PlayerPortrait from './PlayerPortrait'

export default function IndexRow({ player, rank, favorite, onFavorite, sortBy }) {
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
      <strong>{displayStat(player, key)}</strong>
      <small>{label}</small>
    </span>
  )

  return (
    <article className="index-row" style={{ '--team': player.accent }}>
      <a
        aria-label={`查看 ${player.name} 的球员档案`}
        className="index-row__open"
        href={`#player/${player.id}`}
      />
      <span className="index-row__rank">{String(rank).padStart(2, '0')}</span>
      <span className="index-row__portrait">
        <PlayerPortrait player={player} sizes="56px" />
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
            ? `${displayStat(player, 'ppg')} 分 · ${displayStat(player, 'rpg')} 篮板 · ${displayStat(player, 'apg')} 助攻`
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
        <b title={player.sample === 'low' ? '出场样本较少，评分仅供参考' : '站内综合评分'}>
          {displayRating(player)}
        </b>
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
          onClick={() => onFavorite(player.id)}
          type="button"
        >
          <HeartIcon filled={favorite} size={17} />
        </button>
        <ArrowUpRightIcon className="index-row__arrow" size={17} />
      </span>
    </article>
  )
}
