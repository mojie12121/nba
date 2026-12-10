import { useEffect, useMemo, useState } from 'react'
import { displayPercent, displayStat, isLowSample } from '../data/format'
import { seasonLabel } from '../data/players'
import { ArrowRightIcon, CheckIcon, XIcon } from './Icons'
import PlayerPortrait from './PlayerPortrait'

const ROUND_SIZE = 10
const MIN_STAR_RATING = 74
const BEST_KEY = 'hardwood-card-best'

function readBest() {
  try {
    return JSON.parse(window.localStorage.getItem(BEST_KEY)) ?? {}
  } catch {
    return {}
  }
}

function shuffle(list) {
  const result = [...list]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swapIndex]] = [result[swapIndex], result[index]]
  }
  return result
}

function buildDeck(list, size = ROUND_SIZE) {
  return shuffle(list).slice(0, Math.min(size, list.length))
}

function Fact({ label, value }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value || '—'}</strong>
    </div>
  )
}

export default function PlayerCardGame({ players, onOpenPlayer }) {
  const pools = useMemo(
    () => ({
      stars: {
        label: '球星',
        players: players.filter((player) => player.rating >= MIN_STAR_RATING),
      },
      all: { label: '全联盟', players },
    }),
    [players],
  )

  const [pool, setPool] = useState('stars')
  const [round, setRound] = useState(1)
  const [deck, setDeck] = useState(() => buildDeck(pools.stars.players))
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [hints, setHints] = useState({ team: false, position: false })
  const [hintedCards, setHintedCards] = useState(0)
  const [known, setKnown] = useState([])
  const [review, setReview] = useState([])
  const [best, setBest] = useState(readBest)

  const current = deck[index]
  const total = deck.length
  const done = Math.min(index, total)
  const finished = done >= total
  const accuracy = done ? Math.round((known.length / done) * 100) : 0
  const missedPlayers = review
    .map((id) => players.find((player) => player.id === id))
    .filter(Boolean)

  function startRound(nextPool = pool, cards = null) {
    const source = cards ?? pools[nextPool].players
    setPool(nextPool)
    setDeck(cards ? shuffle(cards) : buildDeck(source))
    setRound((value) => value + 1)
    setIndex(0)
    setFlipped(false)
    setHints({ team: false, position: false })
    setHintedCards(0)
    setKnown([])
    setReview([])
  }

  function judge(remembered) {
    if (!current || finished) return

    if (remembered) {
      setKnown((list) => [...list, current.id])
    } else {
      setReview((list) => [...list, current.id])
    }

    setIndex((value) => value + 1)
    setFlipped(false)
    setHints({ team: false, position: false })
  }

  function revealHint(key, event) {
    event.stopPropagation()
    if (hints[key]) return
    if (!hints.team && !hints.position) setHintedCards((value) => value + 1)
    setHints((value) => ({ ...value, [key]: true }))
  }

  useEffect(() => {
    if (!finished || !total) return
    setBest((currentBest) => {
      const next = { ...currentBest, [pool]: Math.max(currentBest[pool] ?? 0, accuracy) }
      try {
        window.localStorage.setItem(BEST_KEY, JSON.stringify(next))
      } catch {
        // Storage can be unavailable in private contexts.
      }
      return next
    })
  }, [accuracy, finished, pool, total])

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const tagName = event.target?.tagName
      if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return

      if (event.key === ' ' || event.key === 'Enter') {
        if (event.target?.closest?.('button, a')) return
        if (finished) return
        event.preventDefault()
        setFlipped((value) => !value)
        return
      }

      if (finished || !flipped) return
      if (event.key === '1') {
        event.preventDefault()
        judge(true)
      }
      if (event.key === '2') {
        event.preventDefault()
        judge(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [finished, flipped, current])

  return (
    <section className="cards-page page-view">
      <div className="cards-head">
        <div>
          <p className="eyebrow">球员卡 / PLAYER CARDS</p>
          <h2>你认识他吗？</h2>
        </div>
        <p className="cards-head__desc">
          正面只看头像，先说出姓名、球队与位置，再翻面核对资料。
          每轮 10 位球员，用「认识 / 还不熟」完成自评。
        </p>
      </div>

      <div className="cards-toolbar">
        <div className="cards-progress">
          <div className="cards-progress__label">
            <span>ROUND {String(round).padStart(2, '0')}</span>
            <strong>
              {String(done).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </strong>
          </div>
          <div
            aria-label="本轮进度"
            aria-valuemax={total}
            aria-valuemin={0}
            aria-valuenow={done}
            className="cards-progress__bar"
            role="progressbar"
            style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
          >
            {deck.map((card, position) => (
              <i
                className={
                  position < done ? 'is-done' : position === index ? 'is-current' : ''
                }
                key={card.id}
              />
            ))}
          </div>
        </div>

        <dl className="cards-score">
          <div>
            <dt>认识</dt>
            <dd>{known.length}</dd>
          </div>
          <div>
            <dt>待复习</dt>
            <dd>{review.length}</dd>
          </div>
          <div>
            <dt>正确率</dt>
            <dd>{done ? `${accuracy}%` : '—'}</dd>
          </div>
          <div>
            <dt>最佳</dt>
            <dd>{best[pool] != null ? `${best[pool]}%` : '—'}</dd>
          </div>
        </dl>

        <div aria-label="题库范围" className="cards-pools" role="group">
          {Object.entries(pools).map(([key, value]) => (
            <button
              className={pool === key ? 'is-active' : ''}
              key={key}
              onClick={() => startRound(key)}
              type="button"
            >
              {value.label}
              <span>{value.players.length}</span>
            </button>
          ))}
        </div>

        <button className="cards-shuffle" onClick={() => startRound()} type="button">
          重新洗牌
        </button>
      </div>

      <div className="cards-stage">
        {finished ? (
          <div className="cards-summary">
            <div className="cards-summary__head">
              <span className="eyebrow">本轮完成 / ROUND {String(round).padStart(2, '0')}</span>
              <h3>
                {accuracy >= 80
                  ? '记得很牢。'
                  : accuracy >= 50
                    ? '还不错，再练一轮。'
                    : '这轮有点难。'}
              </h3>
            </div>

            <div className="cards-summary__score">
              <strong>{accuracy}%</strong>
              <span>
                认识 {known.length} / {total}
                {hintedCards > 0 && ` · ${hintedCards} 张使用提示`}
              </span>
            </div>

            <p className="cards-summary__perfect">
              {missedPlayers.length > 0
                ? `还有 ${missedPlayers.length} 位需要复习。点击卡片查看完整档案。`
                : '全部认识。可以换到「全联盟」题库继续挑战。'}
            </p>

            <div className="cards-summary__deck">
              <span>本轮卡组 / ROUND DECK</span>
              <div className="cards-summary__deck-grid">
                {deck.map((player) => {
                  const missed = review.includes(player.id)
                  return (
                    <button
                      className={missed ? 'is-missed' : ''}
                      key={player.id}
                      onClick={() => onOpenPlayer?.(player)}
                      style={{ '--team': player.accent }}
                      type="button"
                    >
                      <span className="cards-summary__portrait">
                        <PlayerPortrait player={player} sizes="80px" />
                      </span>
                      <strong>{player.name}</strong>
                      <small>{missed ? '待复习' : '认识'}</small>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="cards-summary__actions">
              <button
                className="cards-btn cards-btn--solid"
                onClick={() => startRound()}
                type="button"
              >
                再来一轮
              </button>
              {missedPlayers.length > 0 && (
                <button
                  className="cards-btn cards-btn--ghost"
                  onClick={() => startRound(pool, missedPlayers)}
                  type="button"
                >
                  复习错题
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div
              aria-label={
                flipped ? `${current.name} 的球员资料` : '球员卡正面，点击翻面查看资料'
              }
              className={`flashcard ${flipped ? 'is-flipped' : ''}`}
              key={current.id}
              onClick={() => {
                if (!flipped) setFlipped(true)
              }}
              role="button"
              style={{ '--team': current.accent }}
              tabIndex="0"
            >
              <div className="flashcard__inner">
                <article className="flashcard__face flashcard__face--front">
                  <div className="flashcard__top">
                    <span>PLAYER CARD / {String(index + 1).padStart(3, '0')}</span>
                    <span>{seasonLabel}</span>
                  </div>

                  <span aria-hidden="true" className="flashcard__mark">?</span>
                  <PlayerPortrait
                    className="flashcard__photo"
                    eager
                    player={current}
                    sizes="(max-width: 820px) 70vw, 420px"
                  />

                  <div className="flashcard__front-copy">
                    <div className="flashcard__front-head">
                      <span className="flashcard__kicker">GUESS THE PLAYER</span>
                      <strong>他是谁？</strong>
                    </div>
                    <p>先说出姓名、球队与位置，再翻面核对。</p>

                    <div className="flashcard__hints">
                      <button
                        aria-pressed={hints.team}
                        className={hints.team ? 'is-used' : ''}
                        onClick={(event) => revealHint('team', event)}
                        type="button"
                      >
                        提示 / 球队
                      </button>
                      <button
                        aria-pressed={hints.position}
                        className={hints.position ? 'is-used' : ''}
                        onClick={(event) => revealHint('position', event)}
                        type="button"
                      >
                        提示 / 位置
                      </button>
                    </div>

                    {(hints.team || hints.position) && (
                      <div className="flashcard__hint-line">
                        {hints.team && <span>{current.team}</span>}
                        {hints.position && (
                          <span>{current.positionGroup} · {current.position}</span>
                        )}
                      </div>
                    )}

                  </div>
                </article>

                <article className="flashcard__face flashcard__face--back">
                  <div className="flashcard__back-top">
                    <span>球员档案 / {current.teamCode}</span>
                    <span>{current.jersey} 号</span>
                  </div>

                  <div className="flashcard__back-head">
                    <span className="flashcard__back-photo">
                      <PlayerPortrait player={current} sizes="120px" />
                    </span>
                    <div className="flashcard__back-title">
                      <span className="flashcard__kicker">ANSWER</span>
                      <h3>{current.name}</h3>
                      <p>{current.enName}</p>
                    </div>
                    <div className="flashcard__back-team">
                      <i style={{ background: current.accent }} />
                      <span>{current.team}</span>
                      <small>{current.positionGroup} · {current.position}</small>
                    </div>
                  </div>

                  <div className="flashcard__back-body">
                    <div className="flashcard__stats">
                      <div>
                        <span>得分</span>
                        <strong>{displayStat(current, 'ppg')}</strong>
                      </div>
                      <div>
                        <span>篮板</span>
                        <strong>{displayStat(current, 'rpg')}</strong>
                      </div>
                      <div>
                        <span>助攻</span>
                        <strong>{displayStat(current, 'apg')}</strong>
                      </div>
                      <div>
                        <span>效率指数</span>
                        <strong>{displayStat(current, 'per')}</strong>
                      </div>
                      <div>
                        <span>真实命中</span>
                        <strong>{displayPercent(current, 'ts')}</strong>
                      </div>
                    </div>
                    {isLowSample(current) && (
                      <p className="flashcard__sample">本赛季出场较少，效率与命中率仅供参考。</p>
                    )}

                    <div className="flashcard__facts">
                      <Fact label="身高" value={current.height} />
                      <Fact label="体重" value={current.weight} />
                      <Fact label="生日" value={current.born} />
                      <Fact label="选秀" value={current.draft} />
                      <Fact label="球龄" value={current.experience} />
                      <Fact label="学校" value={current.school} />
                    </div>

                    <div className="flashcard__awards">
                      <span>{current.awardsTitle}</span>
                      <ul>
                        {current.awards.slice(0, 4).map((award) => (
                          <li key={award}>{award}</li>
                        ))}
                      </ul>
                    </div>

                    <p className="flashcard__bio">{current.bio}</p>
                  </div>

                  <div className="flashcard__back-bottom">
                    <button
                      onClick={(event) => {
                        event.stopPropagation()
                        setFlipped(false)
                      }}
                      type="button"
                    >
                      翻回正面
                    </button>
                    <span>图片来源 / NBA.com</span>
                  </div>
                </article>
              </div>
            </div>

            <div className="cards-actions">
              {flipped ? (
                <>
                  <button
                    className="cards-btn cards-btn--solid"
                    onClick={() => judge(true)}
                    type="button"
                  >
                    <CheckIcon size={15} />
                    认识
                  </button>
                  <button
                    className="cards-btn cards-btn--ghost"
                    onClick={() => judge(false)}
                    type="button"
                  >
                    <XIcon size={14} />
                    还不熟
                  </button>
                </>
              ) : (
                <button
                  className="cards-btn cards-btn--solid"
                  onClick={() => setFlipped(true)}
                  type="button"
                >
                  翻面看资料
                  <ArrowRightIcon size={15} />
                </button>
              )}
            </div>

            <p className="cards-tip">
              快捷键：空格翻面 · 1 认识 · 2 还不熟
            </p>
          </>
        )}
      </div>
    </section>
  )
}
