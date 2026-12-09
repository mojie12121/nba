export default function PlayerPortrait({ player, className = '', eager = false }) {
  return (
    <img
      alt=""
      className={`player-portrait ${className}`}
      draggable="false"
      loading={eager ? 'eager' : 'lazy'}
      src={`${import.meta.env.BASE_URL}players/${player.nbaId}.png`}
    />
  )
}
