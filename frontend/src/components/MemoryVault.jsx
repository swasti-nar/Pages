import { useState } from 'react'
import { BookOpen, GitCompareArrows } from 'lucide-react'

const FILTERS = [
  { id: 'all', label: 'All Volumes' },
  { id: 'exchanges', label: 'Exchanges' },
  { id: 'excerpts', label: 'Excerpts' },
  { id: 'notes', label: 'Margin Notes' },
  { id: 'revision', label: 'Revision Cards' },
]

const STANCE_LABELS = {
  shifted: 'Shifted my reading',
  deepened: 'Deepened nuance',
  reinforced: 'Reinforced my view',
  pondering: 'Still thinking',
}

export function MemoryVault({ studioNotes, reflection, onNavigate }) {
  const [activeFilter, setActiveFilter] = useState('all')

  const hasReflection = Boolean(
    reflection && (reflection.note?.trim() || reflection.stance),
  )

  const showSessionNotes =
    (activeFilter === 'all' ||
      activeFilter === 'notes' ||
      activeFilter === 'excerpts' ||
      activeFilter === 'revision') &&
    studioNotes.length > 0

  const showReflection =
    (activeFilter === 'all' ||
      activeFilter === 'notes' ||
      activeFilter === 'revision') &&
    hasReflection

  const visibleCount =
    (showSessionNotes ? studioNotes.length : 0) + (showReflection ? 1 : 0)
  const ghostCount = Math.max(0, 4 - visibleCount)

  return (
    <div>
      <section className="library-stats" aria-label="Library overview">
        <div className="library-stat">
          <span className="library-stat__num">{studioNotes.length}</span>
          <span className="library-stat__label">Session Excerpts</span>
        </div>
        <div className="library-stat">
          <span className="library-stat__num">{hasReflection ? 1 : 0}</span>
          <span className="library-stat__label">Personal Reflections</span>
        </div>
        <div className="library-stat">
          <span className="library-stat__num">0</span>
          <span className="library-stat__label">Archived in SQLite</span>
        </div>
      </section>

      <div className="library-tabs" role="tablist" aria-label="Filter library shelf">
        {FILTERS.map((filter) => (
          <button
            key={filter.id}
            type="button"
            role="tab"
            aria-selected={activeFilter === filter.id}
            className={`library-tab ${activeFilter === filter.id ? 'library-tab--active' : ''}`}
            onClick={() => setActiveFilter(filter.id)}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {/* Physical Bookshelf Display */}
      <section className="shelf-unit" aria-label="Curated library shelf">
        <div className="shelf-row">
          {showReflection && (
            <article className="folio-volume folio-volume--sage">
              <span className="folio-volume__kicker">Reflection · Session</span>
              <h2 className="folio-volume__title">Closing Reflection</h2>
              <p className="folio-volume__excerpt">
                {reflection.note?.trim() ||
                  'Reading stance recorded without written note yet.'}
              </p>
              <span className="folio-volume__meta">
                {reflection.stance
                  ? STANCE_LABELS[reflection.stance] || reflection.stance
                  : 'Unsaved preview'}
              </span>
            </article>
          )}

          {showSessionNotes &&
            studioNotes.map((entry) => (
              <article key={entry.id} className="folio-volume">
                <span className="folio-volume__kicker">
                  {activeFilter === 'revision' ? 'Revision Preview' : 'Excerpt · Session'}
                </span>
                <h2 className="folio-volume__title">{entry.title}</h2>
                <p className="folio-volume__excerpt">“{entry.passage}”</p>
                <span className="folio-volume__meta">
                  {[entry.author, entry.location].filter(Boolean).join(' · ') ||
                    `Captured ${entry.createdAt}`}
                </span>
              </article>
            ))}

          {Array.from({ length: ghostCount }).map((_, idx) => (
            <div key={`ghost-${idx}`} className="folio-volume folio-volume--ghost" aria-hidden="true">
              <span className="folio-volume__kicker">Unbound Space</span>
              <p className="folio-volume__excerpt">
                {activeFilter === 'exchanges'
                  ? 'Completed Perspective Exchanges will rest here once SQLite persistence is active.'
                  : 'Awaiting your next saved passage, reflection, or revision volume.'}
              </p>
              <span className="folio-volume__meta">SQLite pending</span>
            </div>
          ))}
        </div>
      </section>

      <p className="shelf-caption">
        {visibleCount > 0
          ? 'Showing unsaved session leaves. Connect FastAPI + SQLite to archive volumes permanently.'
          : 'Your library shelves are currently empty. Capture a passage in Reading Studio or reflect on an exchange to preview volumes here.'}
      </p>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '0.85rem',
          marginTop: '1.75rem',
        }}
      >
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => onNavigate('exchange')}
        >
          <GitCompareArrows size={15} />
          Perspective Exchange
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onNavigate('studio')}
        >
          <BookOpen size={15} />
          Open Reading Studio
        </button>
      </div>
    </div>
  )
}
