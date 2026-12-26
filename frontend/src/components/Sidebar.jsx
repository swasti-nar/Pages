import {
  BookMarked,
  Menu,
  RefreshCw,
  X,
} from 'lucide-react'
import './Sidebar.css'

const NAV_ITEMS = [
  { id: 'exchange', numeral: 'I', label: 'Perspective Exchange', signature: true },
  { id: 'studio', numeral: 'II', label: 'Reading Studio', signature: false },
  { id: 'circles', numeral: 'III', label: 'Reading Circles', signature: false },
  { id: 'vault', numeral: 'IV', label: 'Memory Vault', signature: false },
]

export function Sidebar({
  activeView,
  onSelectView,
  isOpen,
  onOpen,
  onClose,
  health,
  onRefreshHealth,
}) {
  const handleSelect = (id) => {
    onSelectView(id)
    onClose()
  }

  const dotClass = health.checking
    ? 'status-chip__dot--checking'
    : health.ok
      ? 'status-chip__dot--connected'
      : 'status-chip__dot--offline'

  const statusText = health.checking
    ? 'Checking API'
    : health.ok
      ? 'Backend Live'
      : 'API Offline'

  return (
    <>
      <header className="masthead">
        <div className="masthead__inner">
          <button
            type="button"
            className="masthead__brand"
            onClick={() => handleSelect('exchange')}
          >
            <span className="masthead__mark" aria-hidden="true">
              <BookMarked size={17} strokeWidth={1.7} />
            </span>
            <span>
              <span className="masthead__wordmark">PAGES</span>
              <span className="masthead__issue">Literary Journal · Vol. I</span>
            </span>
          </button>

          <nav className="masthead__nav" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`masthead__tab ${isActive ? 'masthead__tab--active' : ''}`}
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {item.signature && <span className="masthead__dot" aria-hidden="true" />}
                  {item.label}
                </button>
              )
            })}
          </nav>

          <div className="masthead__right">
            <div className="status-chip" title={`FastAPI · Sarvam 105B: ${statusText}`}>
              <span className={`status-chip__dot ${dotClass}`} aria-hidden="true" />
              <span className="status-chip__label">{statusText}</span>
              <button
                type="button"
                className="status-chip__retry"
                onClick={onRefreshHealth}
                disabled={health.checking}
                aria-label="Re-check FastAPI backend"
                title="Re-check FastAPI backend"
              >
                <RefreshCw size={12} />
              </button>
            </div>

            <button
              type="button"
              className="masthead__menu-btn"
              onClick={() => (isOpen ? onClose() : onOpen())}
              aria-label="Open index menu"
            >
              <Menu size={19} />
            </button>
          </div>
        </div>
      </header>

      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`index-drawer ${isOpen ? 'index-drawer--open' : ''}`}
        aria-label="Issue index navigation"
      >
        <div className="index-drawer__header">
          <span className="index-drawer__title">INDEX</span>
          <button
            type="button"
            className="index-drawer__close"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="index-drawer__nav">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id
            return (
              <button
                key={item.id}
                type="button"
                className={`index-drawer__item ${isActive ? 'index-drawer__item--active' : ''}`}
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="index-drawer__num">{item.numeral}.</span>
                <span className="index-drawer__label">{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="index-drawer__footer">
          <p className="index-drawer__tagline">
            “Where perspectives become understanding.”
          </p>
          <p>
            FastAPI: <strong>{health.checking ? 'Checking' : health.ok ? 'Connected' : 'Not connected'}</strong>
          </p>
          <p>
            Sarvam 105B: <strong>{health.ok && health.modelStatus ? health.modelStatus : 'Pending API'}</strong>
          </p>
          <p>
            Storage: <strong>{health.ok && health.storageStatus ? health.storageStatus : 'Session only'}</strong>
          </p>
        </div>
      </aside>
    </>
  )
}
