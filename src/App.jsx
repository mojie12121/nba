import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BasketballIcon,
  HeartIcon,
  SearchIcon,
  XIcon,
} from './components/Icons'
import IndexRow from './components/IndexRow'
import PlayerCardGame from './components/PlayerCardGame'
import PlayerModal from './components/PlayerModal'
import PlayerPortrait from './components/PlayerPortrait'
import { players, seasonLabel, sortOptions } from './data/players'

const FAVORITES_KEY = 'hardwood-favorites'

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

const leaderCategories = [
  { key: 'ppg', label: '得分', unit: '场均' },
  { key: 'rpg', label: '篮板', unit: '场均' },
  { key: 'apg', label: '助攻', unit: '场均' },
]

function readFavorites() {
  try {
    const saved = window.localStorage.getItem(FAVORITES_KEY)
    return saved ? JSON.parse(saved) : []
  } catch {
    return []
  }
}

export default function App() {
  const [query, setQuery] = useState('')
  const [position, setPosition] = useState('全部')
  const [sortBy, setSortBy] = useState('rating')
  const [favorites, setFavorites] = useState(readFavorites)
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

  return (
    <div className="site">
      <header className="masthead">
        <div className="utility-bar">
          <span>第 01 卷 / 第 01 期</span>
          <span>独立篮球观察</span>
          <span>{seasonLabel} 常规赛</span>
        </div>

        <div className="masthead__inner">
          <a aria-label="HARDWOOD 首页" className="wordmark" href="#top">
            HARDWOOD<sup>®</sup>
            <span>篮球 / 文化 / 数据</span>
          </a>

          <nav aria-label="主导航" className="masthead__nav">
            <a aria-current={route === 'home' ? 'page' : undefined} href="#top">
              首页
            </a>
            <a aria-current={route === 'index' ? 'page' : undefined} href="#index">
              球员索引
            </a>
            <a aria-current={route === 'leaders' ? 'page' : undefined} href="#leaders">
              数据榜
            </a>
            <a aria-current={route === 'cards' ? 'page' : undefined} href="#cards">
              球员卡
            </a>
            <a href="#about">关于</a>
          </nav>

          <div className="masthead__actions">
            <button aria-label="搜索球员" className="masthead__search" onClick={focusSearch} type="button">
              <SearchIcon size={18} />
              <span>搜索</span>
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

        <nav aria-label="移动端导航" className="mobile-nav">
          <a aria-current={route === 'home' ? 'page' : undefined} href="#top">
            首页
          </a>
          <a aria-current={route === 'index' ? 'page' : undefined} href="#index">
            球员索引
          </a>
          <a aria-current={route === 'leaders' ? 'page' : undefined} href="#leaders">
            数据榜
          </a>
          <a aria-current={route === 'cards' ? 'page' : undefined} href="#cards">
            球员卡
          </a>
          <a href="#about">关于</a>
        </nav>
      </header>

      <main id="top">
        {route === 'home' && (
          <>
            <section className="home-hero">
              <div className="cover__meta">
                <span>硬木篮球志</span>
                <span>第 01 期 / {seasonLabel}</span>
                <span>独立篮球观察</span>
              </div>

              <div className="home-hero__grid">
                <div className="home-hero__copy">
                  <p className="red-label">从数据出发 / 回到比赛本身</p>
                  <h1>
                    记录比赛，
                    <br />
                    <span>不止于比分</span>
                    <em>。</em>
                  </h1>
                  <p className="home-hero__deck">
                    一份关于球员、球队与比赛方式的独立篮球档案。
                  </p>
                  <p className="home-hero__bio">
                    我们整理赛季数据、球员资料与联盟排名，也关注数字背后的比赛方式。
                    这里没有单一主角，只有值得被认真阅读的一整个赛季。
                  </p>

                  <div className="home-hero__actions">
                    <a className="button button--solid" href="#index">
                      进入球员索引
                      <ArrowUpRightIcon size={17} />
                    </a>
                    <a className="text-link" href="#leaders">
                      查看数据榜
                      <ArrowRightIcon size={16} />
                    </a>
                  </div>

                  <div className="home-hero__stats">
                    <div>
                      <strong>{players.length}</strong>
                      <span>球员档案</span>
                    </div>
                    <div>
                      <strong>30</strong>
                      <span>支球队</span>
                    </div>
                    <div>
                      <strong>06</strong>
                      <span>数据维度</span>
                    </div>
                    <div>
                      <strong>01</strong>
                      <span>个赛季</span>
                    </div>
                  </div>
                </div>

                <div
                  aria-label={`查看封面球员 ${featuredPlayer.name} 的档案`}
                  className="home-hero__visual"
                  onClick={() => setSelectedPlayer(featuredPlayer)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setSelectedPlayer(featuredPlayer)
                    }
                  }}
                  role="button"
                  style={{ '--cover-accent': featuredPlayer.accent }}
                  tabIndex="0"
                >
                  <div className="home-hero__visual-top">
                    <span>COVER / 01</span>
                    <span>{featuredPlayer.teamCode} · {featuredPlayer.position}</span>
                  </div>

                  <span aria-hidden="true" className="home-hero__number">
                    {String(featuredPlayer.jersey).padStart(2, '0')}
                  </span>
                  <BasketballIcon className="home-hero__ball" size={140} />
                  <PlayerPortrait className="home-hero__photo" eager player={featuredPlayer} />

                  <div className="home-hero__visual-label">
                    <span className="home-hero__visual-kicker">
                      封面球员 / {seasonLabel}
                    </span>
                    <strong>{featuredPlayer.name}</strong>
                    <span>{featuredPlayer.team} · {featuredPlayer.position}</span>
                    <div className="home-hero__visual-stat">
                      <span>
                        <b>{featuredPlayer.stats.ppg.toFixed(1)}</b>
                        <small>得分</small>
                      </span>
                      <span>
                        <b>{featuredPlayer.stats.rpg.toFixed(1)}</b>
                        <small>篮板</small>
                      </span>
                      <span>
                        <b>{featuredPlayer.stats.apg.toFixed(1)}</b>
                        <small>助攻</small>
                      </span>
                    </div>
                  </div>

                  <div className="home-hero__visual-bottom">
                    <span>HARDWOOD / 第 01 卷</span>
                    <span className="home-hero__visual-cta">
                      打开球员档案
                      <ArrowUpRightIcon size={14} />
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <section className="home-toc">
              <div className="section-rule">
                <span>本期内容</span>
                <span>04 个栏目</span>
              </div>
              <div className="home-toc__list">
                <a className="home-toc__row" href="#index">
                  <span className="home-toc__number">01</span>
                  <span className="home-toc__copy">
                    <strong>球员索引</strong>
                    <p>{players.length} 位球员的赛季数据、场上位置与完整个人档案。</p>
                  </span>
                  <ArrowUpRightIcon size={20} />
                </a>
                <a className="home-toc__row" href="#leaders">
                  <span className="home-toc__number">02</span>
                  <span className="home-toc__copy">
                    <strong>联盟数据榜</strong>
                    <p>得分、篮板与助攻三项核心数据的赛季领跑者。</p>
                  </span>
                  <ArrowUpRightIcon size={20} />
                </a>
                <a className="home-toc__row" href="#cards">
                  <span className="home-toc__number">03</span>
                  <span className="home-toc__copy">
                    <strong>球员卡自测</strong>
                    <p>只看头像，翻面核对资料，用 10 张卡测试你的球员知识。</p>
                  </span>
                  <ArrowUpRightIcon size={20} />
                </a>
                <a className="home-toc__row" href="#about">
                  <span className="home-toc__number">04</span>
                  <span className="home-toc__copy">
                    <strong>关于本刊</strong>
                    <p>项目定位、数据说明与图片来源。</p>
                  </span>
                  <ArrowUpRightIcon size={20} />
                </a>
              </div>
            </section>
          </>
        )}

        {route === 'index' && (
          <section className="index-section page-view" id="index">
          <div className="index-heading">
            <div>
              <p className="red-label">球员目录</p>
              <h2>球员索引</h2>
            </div>
            <div className="index-heading__aside">
              <p>
                {players.length} 位球员，按综合评分收录。可按中文名、英文名、球队或昵称搜索，
                点击即可打开完整球员档案。
              </p>
              <span>{String(filteredPlayers.length).padStart(2, '0')} / {players.length} 位</span>
            </div>
          </div>

          <div className="index-controls">
            <div aria-label="按位置筛选" className="index-filters" role="group">
              {filters.map((filter) => (
                <button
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
              <label className="index-search">
                <SearchIcon size={17} />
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

              <label className="index-sort">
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

          {(query || position !== '全部') && (
            <div className="active-filter-line">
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
              <button className="active-filter-line__reset" onClick={resetFilters} type="button">
                清除全部
              </button>
            </div>
          )}

          <div aria-hidden="true" className="index-table-head">
            <span>序号</span>
            <span />
            <span>球员</span>
            <span>球队</span>
            <span>得分</span>
            <span>篮板</span>
            <span>助攻</span>
            <span />
          </div>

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
                />
              ))}
            </div>
          ) : (
            <div className="index-empty">
              <span>没有结果</span>
              <h3>没有找到匹配的球员。</h3>
              <button onClick={resetFilters} type="button">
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
          <section className="leaders page-view" id="leaders">
          <div className="leaders__inner">
            <div className="leaders__heading">
              <div>
                <p>联盟数据榜</p>
                <h2>本赛季的<br />数据答案。</h2>
              </div>
              <span>{seasonLabel} / 常规赛</span>
            </div>

            <div className="leaders__grid">
              {leaderCategories.map((category) => (
                <div className="leader-column" key={category.key}>
                  <div className="leader-column__head">
                    <span>{category.label}</span>
                    <span>{category.unit}数据</span>
                  </div>
                  {leaders[category.key].map((player, index) => (
                    <button
                      className="leader-line"
                      key={player.id}
                      onClick={() => setSelectedPlayer(player)}
                      type="button"
                    >
                      <span className="leader-line__rank">0{index + 1}</span>
                      <span className="leader-line__name">
                        <strong>{player.name}</strong>
                        <small>{player.teamCode} · {player.team}</small>
                      </span>
                      <strong className="leader-line__value">
                        {player.stats[category.key].toFixed(1)}
                      </strong>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
          </section>
        )}
      </main>

      <footer className="footer" id="about">
        <div className="footer__top">
          <div>
            <span className="footer__label">关于 HARDWOOD</span>
            <p>
              一份独立的篮球观察，围绕球员、数据与比赛故事展开。
              我们记录的不只是结果，也是每一位球员如何创造结果。
            </p>
          </div>
          <div className="footer__links">
            <a href="#top">首页</a>
            <a href="#index">球员索引</a>
            <a href="#leaders">数据榜</a>
            <a href="#cards">球员卡</a>
          </div>
        </div>

        <div className="footer__wordmark">HARDWOOD</div>

        <div className="footer__bottom">
          <span>非官方球迷项目 / 与 NBA 无隶属关系</span>
          <span>球员图片来源 NBA.com</span>
          <span>© 2026 HARDWOOD</span>
        </div>
      </footer>

      <PlayerModal
        favorite={selectedPlayer ? favoriteSet.has(selectedPlayer.id) : false}
        onClose={() => setSelectedPlayer(null)}
        onFavorite={toggleFavorite}
        player={selectedPlayer}
      />
    </div>
  )
}
