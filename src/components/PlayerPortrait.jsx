const BASE = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`

export default function PlayerPortrait({ player, className = '', eager = false, sizes = '160px' }) {
  const src = `${BASE}players/640/${player.nbaId}.webp`
  const srcSet = [
    `${BASE}players/260/${player.nbaId}.webp 260w`,
    `${BASE}players/640/${player.nbaId}.webp 640w`,
    ...(player.photoLarge ? [`${BASE}players/1040/${player.nbaId}.webp 1040w`] : []),
  ].join(', ')

  return (
    <img
      alt=""
      className={`player-portrait ${className}`}
      draggable="false"
      height="760"
      loading={eager ? 'eager' : 'lazy'}
      sizes={sizes}
      src={src}
      srcSet={srcSet}
      width="1040"
    />
  )
}
