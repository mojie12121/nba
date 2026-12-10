import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BasketballIcon,
  CardsIcon,
  ChartIcon,
  GridIcon,
  HeartIcon,
  HomeIcon,
  MoonIcon,
  SearchIcon,
  SunIcon,
  TrophyIcon,
  XIcon,
} from './components/Icons'
import IndexRow from './components/IndexRow'
import ComparePage from './components/ComparePage'
import PlayerCardGame from './components/PlayerCardGame'
import PlayerPage from './components/PlayerPage'
import PlayerPortrait from './components/PlayerPortrait'
import TeamsPage, { TeamPage } from './components/TeamsPage'
import { displayStat, sortPlayers } from './data/format'
import { dataMeta, loadCards, loadIndex, seasonLabel, sortOptions } from './data/players'
import { useAsync } from './data/useAsync'

const FAVORITES_KEY = 'hardwood-favorites'
const THEME_KEY = 'hardwood-theme'

const filters = [
  { id: '全部', label: '全部球员' },
  { id: '后卫', label: '后卫' },
  { id: '前锋', label: '前锋' },
  { id: '中锋', label: '中锋' },
  { id: '已收藏', label: '已收藏' },
]

const sortLabels = {
  rating: '综合评分',
  ppg: '场均得分',
  rpg: '场均篮板',
  apg: '场均助攻',
}

const statColumns = [
  { id: 'rating', label: '评分' },
  { id: 'ppg', label: '得分' },
  { id: 'rpg', label: '篮板' },
  { id: 'apg', label: '助攻' },
]

const leaderCategories = [
  { key: 'ppg', label: '得分', unit: '场均' },
  { key: 'rpg', label: '篮板', unit: '场均' },
  { key: 'apg', label: '助攻', unit: '场均' },
]

const navItems = [
  { href: '#top', route: 'home', label: '首页', short: '首页', Icon: HomeIcon },
  { href: '#index', route: 'index', label: '球员索引', short: '索引', Icon: GridIcon },
  { href: '#leaders', route: 'leaders', label: '数据榜', short: '数据榜', Icon: ChartIcon },
  { href: '#teams', route: 'teams', label: '球队', short: '球队', Icon: BasketballIcon },
  { href: '#cards', route: 'cards', label: '球员卡', short: '球员卡', Icon: CardsIcon },
]

function makeTocItems(playerCount) {
  return [
    {
      href: '#index',
      number: '01',
      title: '球员索引',
      description: `${playerCount} 位球员的赛季数据、场上位置与完整个人档案。`,
      Icon: GridIcon,
    },
    {
      href: '#leaders',
      number: '02',
      title: '联盟数据榜',
      description: '得分、篮板与助攻三项核心数据的赛季领跑者。',
      Icon: TrophyIcon,
    },
    {
      href: '#cards',
      number: '03',
      title: '球员卡自测',
      description: '只看头像，翻面核对资料，用 10 张卡测试你的球员知识。',
      Icon: CardsIcon,
    },
    {
      href: '#about',
      number: '04',
      title: '关于本刊',
      description: '项目定位、数据说明与图片来源。',
      Icon: BasketballIcon,
    },
  ]
}

const routeTitles = {
  home: 'HARDWOOD — NBA 球员资料库',
  index: '球员索引 | HARDWOOD',
  leaders: '联盟数据榜 | HARDWOOD',
  teams: '球队档案 | HARDWOOD',
  team: '球队档案 | HARDWOOD',
  compare: '球员对比 | HARDWOOD',
  cards: '球员卡自测 | HARDWOOD',
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

function parseRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '')
  const [head, ...rest] = raw.split('/')
  if (head === 'player' && rest.length) {
    return { name: 'player', id: decodeURIComponent(rest.join('/')) }
  }
  if (head === 'team' && rest.length) {
    return { name: 'team', code: decodeURIComponent(rest.join('/')).toUpperCase() }
  }
  if (head === 'compare') {
    return { name: 'compare', ids: rest.filter(Boolean).map((id) => decodeURIComponent(id)) }
  }
  if (head === 'index' || head === 'leaders' || head === 'cards' || head === 'teams') {
    return { name: head }
  }
  if (head === 'about') return { name: 'home', anchor: 'about' }
  return { name: 'home' }
}

function readFavorites() {
  try {
    const saved = window.localStorage.getItem(FAVORITES_KEY)
    return saved ? JSON.parse(saved) : []
  } catch {
    return []
  }
}

// 有手动选择时以选择为准，否则跟随系统主题。
function readTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // Storage can be unavailable in private contexts.
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function showStat(player, key) {
  return displayStat(player, key)
}

function CourtLines() {
  return (
    <svg aria-hidden="true" className="hero__court" viewBox="0 0 500 470" fill="none">
      <rect x="1" y="1" width="498" height="468" />
      <circle cx="250" cy="470" r="60" />
      <path d="M30 1v139a220 220 0 0 0 440 0V1" />
      <rect x="170" y="1" width="160" height="190" />
      <circle cx="250" cy="191" r="60" />
      <path d="M210 1v40a40 40 0 0 0 80 0V1" />
      <path d="M220 15h60" />
      <circle cx="250" cy="24" r="8" />
    </svg>
  )
}

function DataLoading({ label = '正在加载球员数据' }) {
  return (
    <section aria-busy="true" className="data-state page-view">
      <div className="data-state__head">
        <span className="eyebrow">LOADING</span>
        <h1>{label}</h1>
      </div>
      <div className="data-state__skeleton">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
    </section>
  )
}

function DataError({ error, onRetry }) {
  return (
    <section className="data-state page-view">
      <div className="data-error" role="alert">
        <span>DATA UNAVAILABLE</span>
        <h1>数据没有加载成功。</h1>
        <p>{error?.message ?? '请检查网络后重试。'}</p>
        <div className="data-error__actions">
          <button className="btn btn--primary" onClick={onRetry} type="button">
            重新加载
          </button>
        </div>
      </div>
    </section>
  )
}

function CardsRoute({ onOpenPlayer }) {
  const { status, data, error, reload } = useAsync(loadCards, [])
  if (status === 'loading' || status === 'refreshing') return <DataLoading label="正在加载球员卡" />
  if (status === 'error' || !data) return <DataError error={error} onRetry={reload} />
  return <PlayerCardGame onOpenPlayer={onOpenPlayer} players={data} />
}

export default function App() {
  const [query, setQuery] = useState('')
  const [position, setPosition] = useState('全部')
  const [teamFilter, setTeamFilter] = useState('全部')
  const [conference, setConference] = useState('全部')
  const [minGames, setMinGames] = useState('全部')
  const [sortBy, setSortBy] = useState('rating')
  const [favorites, setFavorites] = useState(readFavorites)
  const [theme, setTheme] = useState(readTheme)
  const [route, setRoute] = useState(parseRoute)
  const [focusPending, setFocusPending] = useState(false)
  const searchRef = useRef(null)
  const { status, data: playerIndex, error, reload } = useAsync(loadIndex, [])

  const players = playerIndex ?? []
  const favoriteSet = useMemo(() => new Set(favorites), [favorites])
  const featuredPlayer = players[0] ?? null
  const activeRoute =
    route.name === 'player' || route.name === 'compare'
      ? 'index'
      : route.name === 'team'
        ? 'teams'
        : route.name

  const teamOptions = useMemo(() => {
    const map = new Map()
    for (const player of players) {
      if (player.teamCode) map.set(player.teamCode, { code: player.teamCode, name: player.team })
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh'))
  }, [players])

  const tocItems = useMemo(() => makeTocItems(players.length), [players.length])

  const filteredPlayers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const result = players.filter((player) => {
      const matchesPosition =
        position === '全部' ||
        (position === '已收藏' && favoriteSet.has(player.id)) ||
        player.positionGroup === position
      const matchesTeam = teamFilter === '全部' || player.teamCode === teamFilter
      const matchesConference = conference === '全部' || player.conference === conference
      const matchesGames = minGames === '全部' || player.stats.gp >= Number(minGames)
      const haystack = [
        player.name,
        player.enName,
        player.team,
        player.teamEn,
        player.teamCode,
        player.nickname,
        player.jersey,
      ]
        .join(' ')
        .toLowerCase()

      return (
        matchesPosition &&
        matchesTeam &&
        matchesConference &&
        matchesGames &&
        (!normalizedQuery || haystack.includes(normalizedQuery))
      )
    })

    return sortPlayers(result, sortBy)
  }, [conference, favoriteSet, minGames, players, position, query, sortBy, teamFilter])

  const leaders = useMemo(
    () =>
      Object.fromEntries(
        leaderCategories.map((category) => [
          category.key,
          [...players]
            .filter((player) => player.stats.gp > 0)
            .sort((a, b) => b.stats[category.key] - a.stats[category.key])
            .slice(0, 5),
        ]),
      ),
    [players],
  )

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
    } catch {
      // Storage can be unavailable in private contexts.
    }
  }, [favorites])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#090a0c' : '#f4f2ec')

    try {
      window.localStorage.setItem(THEME_KEY, theme)
    } catch {
      // Storage can be unavailable in private contexts.
    }
  }, [theme])

  useEffect(() => {
    const handleRouteChange = () => setRoute(parseRoute())

    window.addEventListener('hashchange', handleRouteChange)
    return () => window.removeEventListener('hashchange', handleRouteChange)
  }, [])

  useEffect(() => {
    if (route.name === 'home' && route.anchor === 'about') {
      window.setTimeout(() => {
        document.getElementById('about')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 0)
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }

    if (route.name !== 'player') {
      document.title = routeTitles[route.name] ?? routeTitles.home
      document
        .querySelector('meta[name="description"]')
        ?.setAttribute(
          'content',
          route.name === 'index'
            ? `${players.length} 位球员的赛季数据、球队、位置与完整球员档案。`
            : 'HARDWOOD NBA 球员资料库 — 探索球星档案、赛季数据与高光时刻。'
        )
    }
  }, [players.length, route])

  useEffect(() => {
    if (route.name === 'index' && focusPending) {
      window.setTimeout(() => {
        searchRef.current?.focus()
        setFocusPending(false)
      }, 100)
    }
  }, [route.name, focusPending])

  useEffect(() => {
    const handleShortcut = (event) => {
      const tagName = event.target?.tagName
      const isTyping =
        tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT'

      if (event.key === '/' && !isTyping) {
        event.preventDefault()
        focusSearch()
      }
    }

    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  function focusSearch() {
    if (route.name !== 'index') {
      setFocusPending(true)
      window.location.hash = 'index'
      return
    }

    searchRef.current?.focus()
  }

  function toggleFavorite(id) {
    setFavorites((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }

  function showSaved() {
    setQuery('')
    setPosition('已收藏')
    setTeamFilter('全部')
    setConference('全部')
    setMinGames('全部')
    if (route.name !== 'index') {
      window.location.hash = 'index'
    }
  }

  function resetFilters() {
    setQuery('')
    setPosition('全部')
    setTeamFilter('全部')
    setConference('全部')
    setMinGames('全部')
    setSortBy('rating')
  }

  function openPlayer(player) {
    if (!player) return
    window.location.hash = `player/${player.id}`
  }

  // 已在当前栏目时再次点击导航：回到页面顶部。
  function handleNavClick(event, item) {
    if (route.name !== item.route) return
    event.preventDefault()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleAboutClick(event) {
    if (route.name !== 'home' || route.anchor !== 'about') return
    event.preventDefault()
    document.getElementById('about')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="site">
      <a className="skip-link" href="#index">
        跳到球员索引
      </a>
      <header className="masthead">
        <div className="masthead__inner">
          <a aria-label="HARDWOOD 首页" className="brand" href="#top">
            <span className="brand__mark">
              <BasketballIcon size={22} />
            </span>
            <span className="brand__text">
              <strong>HARDWOOD</strong>
              <small>篮球 / 文化 / 数据</small>
            </span>
          </a>

          <nav aria-label="主导航" className="masthead__nav">
            {navItems.map((item) => (
              <a
                aria-current={activeRoute === item.route ? 'page' : undefined}
                href={item.href}
                key={item.route}
                onClick={(event) => handleNavClick(event, item)}
              >
                {item.label}
              </a>
            ))}
            <a href="#about" onClick={handleAboutClick}>
              关于
            </a>
          </nav>

          <div className="masthead__actions">
            <button
              aria-label={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
              className="masthead__theme"
              onClick={() => setTheme((value) => (value === 'dark' ? 'light' : 'dark'))}
              type="button"
            >
              {theme === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={18} />}
            </button>
            <button
              aria-label="搜索球员"
              className="masthead__search"
              onClick={focusSearch}
              type="button"
            >
              <SearchIcon size={17} />
              <span>搜索</span>
              <kbd>/</kbd>
            </button>
            <button
              aria-label={`查看收藏，共 ${favorites.length} 位球员`}
              className="masthead__saved"
              onClick={showSaved}
              type="button"
            >
              <HeartIcon filled={favorites.length > 0} size={16} />
              <span>收藏</span>
              <b>{favorites.length}</b>
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {route.name !== 'player' && status === 'loading' && !players.length ? (
          <DataLoading />
        ) : route.name !== 'player' && status === 'error' ? (
          <DataError error={error} onRetry={reload} />
        ) : (
          <>
        {route.name === 'home' && (
          <>
            <section className="hero">
              <CourtLines />

              <div className="hero__grid">
                <div className="hero__copy">
                  <div className="hero__kicker">
                    <span className="pill">
                      <i />
                      {seasonLabel} 常规赛
                    </span>
                    <span>独立篮球观察 · 第 01 期</span>
                  </div>

                  <h1 className="hero__title">
                    记录比赛，
                    <br />
                    <span>不止于比分</span>
                    <em>。</em>
                  </h1>

                  <p className="hero__deck">
                    一份关于球员、球队与比赛方式的独立篮球档案。
                  </p>
                  <p className="hero__bio">
                    我们整理赛季数据、球员资料与联盟排名，也关注数字背后的比赛方式。
                    这里没有单一主角，只有值得被认真阅读的一整个赛季。
                  </p>

                  <div className="hero__actions">
                    <a className="btn btn--primary" href="#index">
                      进入球员索引
                      <ArrowUpRightIcon size={18} />
                    </a>
                    <a className="btn btn--ghost" href="#leaders">
                      查看数据榜
                      <ArrowRightIcon size={17} />
                    </a>
                  </div>

                  <dl className="hero__stats">
                    <div>
                      <dt>球员档案</dt>
                      <dd>{players.length}</dd>
                    </div>
                    <div>
                      <dt>支球队</dt>
                      <dd>
                        <a href="#teams">
                          {new Set(players.map((player) => player.teamCode)).size}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt>数据维度</dt>
                      <dd>06</dd>
                    </div>
                  </dl>
                </div>

                <a
                  aria-label={`查看封面球员 ${featuredPlayer.name} 的档案`}
                  className="cover"
                  href={`#player/${featuredPlayer.id}`}
                  style={{ '--team': featuredPlayer.accent }}
                >
                  <div className="cover__top">
                    <span>COVER / 01</span>
                    <span className="cover__cta">
                      打开球员档案
                      <ArrowUpRightIcon size={15} />
                    </span>
                  </div>

                  <span aria-hidden="true" className="cover__number">
                    {String(featuredPlayer.jersey).padStart(2, '0')}
                  </span>
                  <PlayerPortrait
                    className="cover__photo"
                    eager
                    player={featuredPlayer}
                    sizes="(max-width: 980px) 82vw, 520px"
                  />

                  <div className="cover__info">
                    <span className="cover__kicker">封面球员 / {seasonLabel}</span>
                    <strong className="cover__name">{featuredPlayer.name}</strong>
                    <span className="cover__team">
                      {featuredPlayer.team} · {featuredPlayer.position}
                    </span>

                    <dl className="cover__stats">
                      <div>
                        <dt>得分</dt>
                        <dd>{showStat(featuredPlayer, 'ppg')}</dd>
                      </div>
                      <div>
                        <dt>篮板</dt>
                        <dd>{showStat(featuredPlayer, 'rpg')}</dd>
                      </div>
                      <div>
                        <dt>助攻</dt>
                        <dd>{showStat(featuredPlayer, 'apg')}</dd>
                      </div>
                    </dl>
                  </div>
                </a>
              </div>
            </section>

            <section className="strip">
              <div className="section-head">
                <div>
                  <span className="eyebrow">SEASON LEADERS</span>
                  <h2>赛季领跑者</h2>
                </div>
                <a className="section-head__link" href="#leaders">
                  完整数据榜
                  <ArrowRightIcon size={16} />
                </a>
              </div>

              <div className="strip__grid">
                {leaderCategories.map((category) => {
                  const player = leaders[category.key][0]
                  return (
                    <a
                      className="leader-card"
                      href={`#player/${player.id}`}
                      key={category.key}
                      style={{ '--team': player.accent }}
                    >
                      <span className="leader-card__photo">
                        <PlayerPortrait player={player} sizes="64px" />
                      </span>
                      <span className="leader-card__body">
                        <span className="leader-card__label">{category.label}王</span>
                        <strong>{player.name}</strong>
                        <small>
                          {player.team} · {player.teamCode}
                        </small>
                      </span>
                      <span className="leader-card__value">
                        <b>{displayStat(player, category.key)}</b>
                        <small>{category.unit}</small>
                      </span>
                    </a>
                  )
                })}
              </div>
            </section>

            <section className="toc">
              <div className="section-head">
                <div>
                  <span className="eyebrow">IN THIS ISSUE</span>
                  <h2>本期内容</h2>
                </div>
                <span className="section-head__note">04 个栏目</span>
              </div>

              <div className="toc__grid">
                {tocItems.map((item) => {
                  const { Icon } = item
                  return (
                    <a className="toc__card" href={item.href} key={item.number}>
                      <span className="toc__icon">
                        <Icon size={22} />
                      </span>
                      <span aria-hidden="true" className="toc__num">
                        {item.number}
                      </span>
                      <strong className="toc__title">{item.title}</strong>
                      <p className="toc__desc">{item.description}</p>
                      <span className="toc__more">
                        进入栏目
                        <ArrowUpRightIcon size={16} />
                      </span>
                    </a>
                  )
                })}
              </div>
            </section>
          </>
        )}

        {route.name === 'index' && (
          <section className="index page-view">
            <header className="page-head">
              <div>
                <span className="eyebrow">PLAYER INDEX</span>
                <h1>球员索引</h1>
              </div>
              <div className="page-head__aside">
                <p>
                  按综合评分收录全部球员。可用中文名、英文名、球队或昵称搜索，
                  点击任意一行打开完整球员档案。综合评分为站内派生指标，不是官方评级。
                </p>
                <span className="page-head__count">
                  <b>{filteredPlayers.length}</b> / {players.length} 位
                </span>
                <a className="section-head__link" href="#compare">
                  球员对比
                  <ArrowUpRightIcon size={16} />
                </a>
              </div>
            </header>

            <div className="index__sticky">
              <div className="index-controls">
                <div aria-label="按位置筛选" className="seg" role="group">
                  {filters.map((filter) => (
                    <button
                      aria-pressed={position === filter.id}
                      className={position === filter.id ? 'is-active' : ''}
                      key={filter.id}
                      onClick={() => setPosition(filter.id)}
                      type="button"
                    >
                      {filter.label}
                      {filter.id === '已收藏' && <span>{favorites.length}</span>}
                    </button>
                  ))}
                </div>

                <div className="index-tools">
                  <label className="search">
                    <SearchIcon size={18} />
                    <input
                      aria-label="搜索球员、球队或昵称"
                      id="player-search"
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="搜索球员、球队或昵称"
                      ref={searchRef}
                      type="search"
                      value={query}
                    />
                    {query ? (
                      <button aria-label="清空搜索" onClick={() => setQuery('')} type="button">
                        <XIcon size={14} />
                      </button>
                    ) : (
                      <kbd>/</kbd>
                    )}
                  </label>

                  <label className="sort">
                    <span>球队</span>
                    <select
                      aria-label="按球队筛选"
                      onChange={(event) => setTeamFilter(event.target.value)}
                      value={teamFilter}
                    >
                      <option value="全部">全部球队</option>
                      {teamOptions.map((team) => (
                        <option key={team.code} value={team.code}>
                          {team.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="sort">
                    <span>分区</span>
                    <select
                      aria-label="按分区筛选"
                      onChange={(event) => setConference(event.target.value)}
                      value={conference}
                    >
                      <option value="全部">东 / 西部</option>
                      <option value="东部">东部</option>
                      <option value="西部">西部</option>
                    </select>
                  </label>

                  <label className="sort">
                    <span>出场</span>
                    <select
                      aria-label="按最低出场数筛选"
                      onChange={(event) => setMinGames(event.target.value)}
                      value={minGames}
                    >
                      <option value="全部">全部出场</option>
                      <option value="5">至少 5 场</option>
                      <option value="10">至少 10 场</option>
                      <option value="20">至少 20 场</option>
                    </select>
                  </label>

                  <label className="sort">
                    <span>排序</span>
                    <select
                      aria-label="球员排序方式"
                      onChange={(event) => setSortBy(event.target.value)}
                      value={sortBy}
                    >
                      {sortOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {sortLabels[option.id]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div className="index-head">
                <span>序号</span>
                <span />
                <span>球员</span>
                <span>球队</span>
                {statColumns.map((column) => (
                  <button
                    aria-pressed={sortBy === column.id}
                    className={sortBy === column.id ? 'is-active' : ''}
                    key={column.id}
                    onClick={() => setSortBy(column.id)}
                    type="button"
                  >
                    {column.label}
                    <i aria-hidden="true" />
                  </button>
                ))}
                <span />
              </div>
            </div>

            {(query || position !== '全部' || teamFilter !== '全部' || conference !== '全部' || minGames !== '全部') && (
              <div className="active-filters">
                <span>当前筛选</span>
                {query && (
                  <button onClick={() => setQuery('')} type="button">
                    “{query}”
                    <XIcon size={12} />
                  </button>
                )}
                {position !== '全部' && (
                  <button onClick={() => setPosition('全部')} type="button">
                    {filters.find((filter) => filter.id === position)?.label}
                    <XIcon size={12} />
                  </button>
                )}
                {teamFilter !== '全部' && (
                  <button onClick={() => setTeamFilter('全部')} type="button">
                    {teamOptions.find((team) => team.code === teamFilter)?.name ?? teamFilter}
                    <XIcon size={12} />
                  </button>
                )}
                {conference !== '全部' && (
                  <button onClick={() => setConference('全部')} type="button">
                    {conference}
                    <XIcon size={12} />
                  </button>
                )}
                {minGames !== '全部' && (
                  <button onClick={() => setMinGames('全部')} type="button">
                    至少 {minGames} 场
                    <XIcon size={12} />
                  </button>
                )}
                <button className="active-filters__reset" onClick={resetFilters} type="button">
                  清除全部
                </button>
              </div>
            )}

            <div aria-live="polite" className="sr-only">
              当前显示 {filteredPlayers.length} 位球员
            </div>

            {filteredPlayers.length > 0 ? (
              <div className="index-list">
                {filteredPlayers.map((player, index) => (
                  <IndexRow
                    favorite={favoriteSet.has(player.id)}
                    key={player.id}
                    onFavorite={toggleFavorite}
                    player={player}
                    rank={index + 1}
                    sortBy={sortBy}
                  />
                ))}
              </div>
            ) : (
              <div className="index-empty">
                <span>NO RESULTS</span>
                <h3>没有找到匹配的球员。</h3>
                <p>换个关键词，或者清除筛选条件再看一次。</p>
                <button className="btn btn--ghost" onClick={resetFilters} type="button">
                  重置筛选
                  <ArrowRightIcon size={16} />
                </button>
              </div>
            )}
          </section>
        )}

        {route.name === 'player' && (
          <PlayerPage
            favorite={favoriteSet.has(route.id)}
            id={route.id}
            onFavorite={toggleFavorite}
          />
        )}

        {route.name === 'teams' && <TeamsPage players={players} />}

        {route.name === 'team' && (
          <TeamPage
            code={route.code}
            favoriteSet={favoriteSet}
            onFavorite={toggleFavorite}
            players={players}
          />
        )}

        {route.name === 'cards' && <CardsRoute onOpenPlayer={openPlayer} />}

        {route.name === 'compare' && <ComparePage ids={route.ids} players={players} />}

        {route.name === 'leaders' && (
          <section className="leaders page-view">
            <header className="page-head">
              <div>
                <span className="eyebrow">LEAGUE LEADERS</span>
                <h1>联盟数据榜</h1>
              </div>
              <div className="page-head__aside">
                <p>得分、篮板与助攻三项核心数据的赛季领跑者，点击球员查看完整档案。</p>
                <span className="page-head__count">
                  <b>{seasonLabel}</b> / 常规赛
                </span>
              </div>
            </header>

            <div className="leaders__grid">
              {leaderCategories.map((category) => {
                const [first, ...rest] = leaders[category.key]
                return (
                  <section className="board" key={category.key}>
                    <header className="board__head">
                      <h2>{category.label}</h2>
                      <span>{category.unit}数据</span>
                    </header>

                    <a
                      className="board__top"
                      href={`#player/${first.id}`}
                      style={{ '--team': first.accent }}
                    >
                      <span aria-hidden="true" className="board__rank">
                        01
                      </span>
                      <span className="board__photo">
                        <PlayerPortrait player={first} sizes="96px" />
                      </span>
                      <span className="board__value">
                        <b>{displayStat(first, category.key)}</b>
                        <small>{category.label}</small>
                      </span>
                      <span className="board__name">
                        <strong>{first.name}</strong>
                        <small>
                          {first.team} · {first.teamCode}
                        </small>
                      </span>
                    </a>

                    <ol className="board__list">
                      {rest.map((player, index) => (
                        <li key={player.id}>
                          <a
                            className="board__row"
                            href={`#player/${player.id}`}
                            style={{ '--team': player.accent }}
                          >
                            <span className="board__row-rank">0{index + 2}</span>
                            <span className="board__row-photo">
                              <PlayerPortrait player={player} sizes="48px" />
                            </span>
                            <span className="board__row-name">
                              <strong>{player.name}</strong>
                              <small>
                                {player.team} · {player.teamCode}
                              </small>
                            </span>
                            <strong className="board__row-value">
                              {displayStat(player, category.key)}
                            </strong>
                          </a>
                        </li>
                      ))}
                    </ol>
                  </section>
                )
              })}
            </div>
          </section>
        )}
          </>
        )}
      </main>

      <footer className="footer" id="about">
        <div className="footer__inner">
          <div className="footer__about">
            <span className="eyebrow">ABOUT HARDWOOD</span>
            <p>
              一份独立的篮球观察，围绕球员、数据与比赛故事展开。
              我们记录的不只是结果，也是每一位球员如何创造结果。
            </p>
          </div>

          <dl className="footer__colophon">
            <div>
              <dt>数据</dt>
              <dd>
                虎扑 / {formatDate(dataMeta.sourceUpdatedAt ?? dataMeta.generatedAt)} 抓取 ·{' '}
                {dataMeta.players} 人
              </dd>
            </div>
            <div>
              <dt>生成</dt>
              <dd>{formatDate(dataMeta.generatedAt)} · {seasonLabel}</dd>
            </div>
            <div>
              <dt>图片</dt>
              <dd>NBA.com 官方头像 / WebP 多尺寸</dd>
            </div>
            <div>
              <dt>声明</dt>
              <dd>非官方球迷项目，与 NBA 无隶属关系</dd>
            </div>
          </dl>

          <nav aria-label="页脚导航" className="footer__links">
            {navItems.map((item) => (
              <a href={item.href} key={item.route} onClick={(event) => handleNavClick(event, item)}>
                {item.label}
              </a>
            ))}
            <a href="#about" onClick={handleAboutClick}>
              关于
            </a>
          </nav>
        </div>

        <div aria-hidden="true" className="footer__wordmark">
          HARDWOOD
        </div>

        <div className="footer__bottom">
          <span>HARDWOOD · 第 01 卷 / 第 01 期</span>
          <span>© 2026 HARDWOOD</span>
        </div>
      </footer>

      <nav aria-label="移动端导航" className="tabbar">
        {navItems.map((item) => {
          const { Icon } = item
          return (
            <a
              aria-current={activeRoute === item.route ? 'page' : undefined}
              href={item.href}
              key={item.route}
              onClick={(event) => handleNavClick(event, item)}
            >
              <Icon size={21} />
              <span>{item.short}</span>
            </a>
          )
        })}
      </nav>

    </div>
  )
}
