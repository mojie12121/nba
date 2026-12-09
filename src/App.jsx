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
import PlayerCardGame from './components/PlayerCardGame'
import PlayerModal from './components/PlayerModal'
import PlayerPortrait from './components/PlayerPortrait'
import { players, seasonLabel, sortOptions } from './data/players'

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
  { href: '#cards', route: 'cards', label: '球员卡', short: '球员卡', Icon: CardsIcon },
]

const tocItems = [
  {
    href: '#index',
    number: '01',
    title: '球员索引',
    description: `${players.length} 位球员的赛季数据、场上位置与完整个人档案。`,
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

function readFavorites() {
  try {
    const saved = window.localStorage.getItem(FAVORITES_KEY)
    return saved ? JSON.parse(saved) : []
  } catch {
    return []
  }
}

// 默认浅色主题，只有用户手动切到深色才记住。
function readTheme() {
  try {
    return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function showStat(player, key) {
  return player.stats.gp > 0 ? player.stats[key].toFixed(1) : '—'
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

export default function App() {
  const [query, setQuery] = useState('')
  const [position, setPosition] = useState('全部')
  const [sortBy, setSortBy] = useState('rating')
  const [favorites, setFavorites] = useState(readFavorites)
  const [theme, setTheme] = useState(readTheme)
  const [selectedPlayer, setSelectedPlayer] = useState(null)
  const [route, setRoute] = useState(() => {
    const hash = window.location.hash.replace('#', '')
    return hash === 'index' || hash === 'leaders' || hash === 'cards' ? hash : 'home'
  })
  const [focusPending, setFocusPending] = useState(false)
  const searchRef = useRef(null)

  const favoriteSet = useMemo(() => new Set(favorites), [favorites])
  const featuredPlayer = players[0]

  const filteredPlayers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    const result = players.filter((player) => {
      const matchesPosition =
        position === '全部' ||
        (position === '已收藏' && favoriteSet.has(player.id)) ||
        player.positionGroup === position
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

      return matchesPosition && (!normalizedQuery || haystack.includes(normalizedQuery))
    })

    return result.sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating
      return b.stats[sortBy] - a.stats[sortBy]
    })
  }, [favoriteSet, position, query, sortBy])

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
    [],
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
    const handleRouteChange = () => {
      const hash = window.location.hash.replace('#', '')
      setRoute(hash === 'index' || hash === 'leaders' || hash === 'cards' ? hash : 'home')
    }

    window.addEventListener('hashchange', handleRouteChange)
    return () => window.removeEventListener('hashchange', handleRouteChange)
  }, [])

  useEffect(() => {
    if (route === 'home' && window.location.hash === '#about') {
      window.setTimeout(() => {
        document.getElementById('about')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 0)
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [route])

  useEffect(() => {
    if (route === 'index' && focusPending) {
      window.setTimeout(() => {
        searchRef.current?.focus()
        setFocusPending(false)
      }, 100)
    }
  }, [route, focusPending])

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
    if (route !== 'index') {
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
    if (route !== 'index') {
      window.location.hash = 'index'
    }
  }

  function resetFilters() {
    setQuery('')
    setPosition('全部')
    setSortBy('rating')
  }

  // 已在当前栏目时再次点击导航：回到页面顶部。
  function handleNavClick(event, item) {
    if (item.route !== route) return
    event.preventDefault()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleAboutClick(event) {
    if (window.location.hash !== '#about') return
    event.preventDefault()
    document.getElementById('about')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="site">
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
                aria-current={route === item.route ? 'page' : undefined}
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
        {route === 'home' && (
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
                      <dd>30</dd>
                    </div>
                    <div>
                      <dt>数据维度</dt>
                      <dd>06</dd>
                    </div>
                  </dl>
                </div>

                <div
                  aria-label={`查看封面球员 ${featuredPlayer.name} 的档案`}
                  className="cover"
                  onClick={() => setSelectedPlayer(featuredPlayer)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setSelectedPlayer(featuredPlayer)
                    }
                  }}
                  role="button"
                  style={{ '--team': featuredPlayer.accent }}
                  tabIndex="0"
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
                  <PlayerPortrait className="cover__photo" eager player={featuredPlayer} />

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
                </div>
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
                    <button
                      className="leader-card"
                      key={category.key}
                      onClick={() => setSelectedPlayer(player)}
                      style={{ '--team': player.accent }}
                      type="button"
                    >
                      <span className="leader-card__photo">
                        <PlayerPortrait player={player} />
                      </span>
                      <span className="leader-card__body">
                        <span className="leader-card__label">{category.label}王</span>
                        <strong>{player.name}</strong>
                        <small>
                          {player.team} · {player.teamCode}
                        </small>
                      </span>
                      <span className="leader-card__value">
                        <b>{player.stats[category.key].toFixed(1)}</b>
                        <small>{category.unit}</small>
                      </span>
                    </button>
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

        {route === 'index' && (
          <section className="index page-view">
            <header className="page-head">
              <div>
                <span className="eyebrow">PLAYER INDEX</span>
                <h1>球员索引</h1>
              </div>
              <div className="page-head__aside">
                <p>
                  按综合评分收录全部球员。可用中文名、英文名、球队或昵称搜索，
                  点击任意一行打开完整球员档案。
                </p>
                <span className="page-head__count">
                  <b>{filteredPlayers.length}</b> / {players.length} 位
                </span>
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

            {(query || position !== '全部') && (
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
                    onOpen={setSelectedPlayer}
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

        {route === 'cards' && (
          <PlayerCardGame onOpenPlayer={setSelectedPlayer} players={players} />
        )}

        {route === 'leaders' && (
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

                    <button
                      className="board__top"
                      onClick={() => setSelectedPlayer(first)}
                      style={{ '--team': first.accent }}
                      type="button"
                    >
                      <span aria-hidden="true" className="board__rank">
                        01
                      </span>
                      <span className="board__photo">
                        <PlayerPortrait player={first} />
                      </span>
                      <span className="board__value">
                        <b>{first.stats[category.key].toFixed(1)}</b>
                        <small>{category.label}</small>
                      </span>
                      <span className="board__name">
                        <strong>{first.name}</strong>
                        <small>
                          {first.team} · {first.teamCode}
                        </small>
                      </span>
                    </button>

                    <ol className="board__list">
                      {rest.map((player, index) => (
                        <li key={player.id}>
                          <button
                            className="board__row"
                            onClick={() => setSelectedPlayer(player)}
                            style={{ '--team': player.accent }}
                            type="button"
                          >
                            <span className="board__row-rank">0{index + 2}</span>
                            <span className="board__row-photo">
                              <PlayerPortrait player={player} />
                            </span>
                            <span className="board__row-name">
                              <strong>{player.name}</strong>
                              <small>
                                {player.team} · {player.teamCode}
                              </small>
                            </span>
                            <strong className="board__row-value">
                              {player.stats[category.key].toFixed(1)}
                            </strong>
                          </button>
                        </li>
                      ))}
                    </ol>
                  </section>
                )
              })}
            </div>
          </section>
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
              <dd>虎扑 / 2026-12-08 抓取</dd>
            </div>
            <div>
              <dt>图片</dt>
              <dd>NBA.com 官方头像</dd>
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
              aria-current={route === item.route ? 'page' : undefined}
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

      <PlayerModal
        favorite={selectedPlayer ? favoriteSet.has(selectedPlayer.id) : false}
        onClose={() => setSelectedPlayer(null)}
        onFavorite={toggleFavorite}
        player={selectedPlayer}
      />
    </div>
  )
}
