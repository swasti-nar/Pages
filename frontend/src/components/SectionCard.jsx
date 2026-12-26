import './SectionCard.css'

export function SectionCard({
  eyebrow,
  title,
  subtitle,
  action,
  accent,
  subtle = false,
  className = '',
  children,
}) {
  const accentClass = accent ? `section-card--accent-${accent}` : ''
  const subtleClass = subtle ? 'section-card--subtle' : ''

  return (
    <section className={`section-card ${accentClass} ${subtleClass} ${className}`.trim()}>
      {(title || eyebrow || action) && (
        <header className="section-card__header">
          <div>
            {eyebrow && <p className="section-card__eyebrow">{eyebrow}</p>}
            {title && <h2 className="section-card__title">{title}</h2>}
            {subtitle && <p className="section-card__subtitle">{subtitle}</p>}
          </div>
          {action && <div className="section-card__action">{action}</div>}
        </header>
      )}
      {children}
    </section>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  tone = 'burgundy',
  actions,
}) {
  return (
    <div className="empty-state">
      {icon && (
        <div
          className={`empty-state__icon ${tone === 'sage' ? 'empty-state__icon--sage' : ''}`}
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <h3 className="empty-state__title">{title}</h3>
      <p className="empty-state__description">{description}</p>
      {actions && <div className="empty-state__actions">{actions}</div>}
    </div>
  )
}
