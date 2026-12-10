import { useMemo } from 'react'
import { displayStat } from '../data/format'
import { loadTeams } from '../data/players'
import { useAsync } from '../data/useAsync'
import { ArrowUpRightIcon, ChevronLeftIcon } from './Icons'
import IndexRow from './IndexRow'
import PlayerPortrait from './PlayerPortrait'

const LOGO_BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`

function groupTeams(teams) {
  return ['东部', '西部']
    .map((conference) => ({
      conference,
      teams: teams
        .filter((team) => team.conference === conference)
        .sort((a, b) => a.name.localeCompare(b.name, 'zh')),
    }))
    .filter((group) => group.teams.length)
}

function TeamCard({ team, players }) {
  const roster = players.filter((player) => player.teamCode === team.code)
  const top = roster.slice().sort((a, b) => b.rating - a.rating)[0]
  return (
    <a className="team-card" href={`#team/${team.code}`} style={{ '--team': team.accent }}>
      <span className="team-card__head">
        <span className="team-card__ident">
          <span className="team-card__code">{team.code}</span>
          <span className="team-card__conference">{team.conference}</span>
        </span>
        <span className="team-card__logo">
          <img alt="" height="80" loading="lazy" src={`${LOGO_BASE}logos/${team.code}.svg`} width="80" />
        </span>
      </span>
      <span className="team-card__name">
        <strong>{team.name}</strong>
        <small>{team.nameEn}</small>
      </span>
      <span className="team-card__meta">
        {roster.length} 位球员
        {top ? ` · ${top.name}` : ''}
        <ArrowUpRightIcon size={15} />
      </span>
    </a>
  )
}

export default function TeamsPage({ players }) {
  const { status, data: teams, error, reload } = useAsync(loadTeams, [])
  const groups = useMemo(() => groupTeams(teams ?? []), [teams])

  if (status === 'loading' || status === 'refreshing') {
    return (
      <section aria-busy="true" className="teams-page page-view">
        <div className="page-head">
          <div>
            <span className="eyebrow">TEAMS</span>
            <h1>球队</h1>
          </div>
        </div>
        <div className="data-state__skeleton">
          <span />
          <span />
          <span />
          <span />
        </div>
      </section>
    )
  }

  if (status === 'error' || !teams) {
    return (
      <section className="teams-page page-view">
        <div className="data-error" role="alert">
          <span>TEAMS UNAVAILABLE</span>
          <h1>球队数据没有加载成功。</h1>
          <p>{error?.message ?? '请检查网络后重试。'}</p>
          <button className="btn btn--primary" onClick={reload} type="button">
            重新加载
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="teams-page page-view">
      <header className="page-head">
        <div>
          <span className="eyebrow">TEAMS / 30</span>
          <h1>球队</h1>
        </div>
        <div className="page-head__aside">
          <p>按分区浏览 30 支球队的阵容与队内数据领先者。点击球队进入阵容页。</p>
          <span className="page-head__count">
            <b>{teams.length}</b> 支球队
          </span>
        </div>
      </header>

      {groups.map((group) => (
        <section className="teams-group" key={group.conference}>
          <div className="section-head">
            <div>
              <span className="eyebrow">{group.conference} CONFERENCE</span>
              <h2>{group.conference}</h2>
            </div>
            <span className="section-head__note">{group.teams.length} 支</span>
          </div>
          <div className="teams-grid">
            {group.teams.map((team) => (
              <TeamCard key={team.code} players={players} team={team} />
            ))}
          </div>
        </section>
      ))}
    </section>
  )
}

export function TeamPage({ code, players, favoriteSet, onFavorite }) {
  const { status, data: teams, error, reload } = useAsync(loadTeams, [])
  const team = teams?.find((item) => item.code === code)
  const roster = useMemo(
    () =>
      players
        .filter((player) => player.teamCode === code)
        .slice()
        .sort((a, b) => b.rating - a.rating || b.stats.ppg - a.stats.ppg),
    [code, players]
  )
  const leaders = useMemo(
    () =>
      ['ppg', 'rpg', 'apg'].map((key) => ({
        key,
        label: key === 'ppg' ? '得分' : key === 'rpg' ? '篮板' : '助攻',
        player: roster.filter((player) => player.stats.gp > 0).sort((a, b) => b.stats[key] - a.stats[key])[0],
      })),
    [roster]
  )

  if (status === 'loading' || status === 'refreshing') {
    return (
      <section aria-busy="true" className="team-page page-view">
        <div className="profile-page__bar">
          <a className="profile-back" href="#teams">
            <ChevronLeftIcon size={16} />
            所有球队
          </a>
        </div>
        <div className="data-state__skeleton">
          <span />
          <span />
          <span />
        </div>
      </section>
    )
  }

  if (status === 'error' || !team) {
    return (
      <section className="team-page page-view">
        <div className="profile-page__bar">
          <a className="profile-back" href="#teams">
            <ChevronLeftIcon size={16} />
            所有球队
          </a>
        </div>
        <div className="data-error" role="alert">
          <span>TEAM NOT FOUND</span>
          <h1>没有找到这支球队。</h1>
          <p>{error?.message ?? '球队代码可能已经失效。'}</p>
          <div className="data-error__actions">
            <button className="btn btn--primary" onClick={reload} type="button">
              重新加载
            </button>
            <a className="btn btn--ghost" href="#teams">
              回到球队列表
            </a>
          </div>
        </div>
      </section>
    )
  }

  const topRating = roster[0]?.rating

  return (
    <section className="team-page page-view" style={{ '--team': team.accent }}>
      <div className="profile-page__bar">
        <a className="profile-back" href="#teams">
          <ChevronLeftIcon size={16} />
          所有球队
        </a>
        <span className="team-page__conference">{team.conference}</span>
      </div>

      <header className="team-hero">
        <span aria-hidden="true" className="team-hero__ghost">
          {team.code}
        </span>
        <div className="team-hero__identity">
          <span className="eyebrow">TEAM PROFILE</span>
          <span className="team-hero__code">{team.code}</span>
          <h1>{team.name}</h1>
          <p>{team.nameEn}</p>
        </div>
        <dl className="team-hero__stats">
          <div>
            <dt>阵容</dt>
            <dd>{roster.length}</dd>
          </div>
          <div>
            <dt>最高评分</dt>
            <dd>{topRating ?? '—'}</dd>
          </div>
          <div>
            <dt>分区</dt>
            <dd>{team.conference}</dd>
          </div>
        </dl>
      </header>

      <section className="team-leaders">
        {leaders.map((leader) =>
          leader.player ? (
            <a
              className="team-leader"
              href={`#player/${leader.player.id}`}
              key={leader.key}
              style={{ '--team': leader.player.accent }}
            >
              <span className="team-leader__photo">
                <PlayerPortrait player={leader.player} sizes="64px" />
              </span>
              <span className="team-leader__body">
                <span>{leader.label}领先</span>
                <strong>{leader.player.name}</strong>
                <small>{leader.player.positionGroup} · {leader.player.jersey} 号</small>
              </span>
              <strong className="team-leader__value">{displayStat(leader.player, leader.key)}</strong>
            </a>
          ) : null
        )}
      </section>

      <div className="section-head">
        <div>
          <span className="eyebrow">ROSTER</span>
          <h2>阵容</h2>
        </div>
        <span className="section-head__note">{roster.length} 位球员</span>
      </div>

      {roster.length ? (
        <div className="index-list">
          {roster.map((player, index) => (
            <IndexRow
              favorite={favoriteSet.has(player.id)}
              key={player.id}
              onFavorite={onFavorite}
              player={player}
              rank={index + 1}
              sortBy="rating"
            />
          ))}
        </div>
      ) : (
        <p className="profile-section__note">这支球队暂时没有收录球员。</p>
      )}
    </section>
  )
}
