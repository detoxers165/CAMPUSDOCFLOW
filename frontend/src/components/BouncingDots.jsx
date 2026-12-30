import './BouncingDots.css'

/**
 * Full-width animated bouncing-dot progress row styled in CampusDocFlow blues.
 */
export default function BouncingDots({
  count = 24,
  duration = 1.4,
  className = '',
  label = 'Loading',
}) {
  return (
    <div
      className={`docorg-bouncing-dots${className ? ` ${className}` : ''}`}
      role="status"
      aria-label={label}
      style={{ '--bd-duration': `${duration}s` }}
    >
      {Array.from({ length: count }, (_, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className="docorg-bouncing-dot"
          style={{
            animationDelay: `${((idx / count) * duration * 0.9).toFixed(3)}s`,
          }}
        />
      ))}
    </div>
  )
}
