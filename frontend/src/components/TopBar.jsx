export function TopBar({
  eyebrow,
  title,
  subtitle,
  action,
}) {
  return (
    <header className="section-banner">
      <div className="section-banner__text">
        {eyebrow && <p className="section-banner__eyebrow">{eyebrow}</p>}
        <h1 className="section-banner__title">{title}</h1>
        {subtitle && <p className="section-banner__subtitle">{subtitle}</p>}
      </div>
      {action && <div className="section-banner__action">{action}</div>}
    </header>
  )
}
