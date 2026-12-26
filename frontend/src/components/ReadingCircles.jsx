import { GitCompareArrows } from 'lucide-react'

const CIRCLE_PILLARS = [
  {
    numeral: 'I',
    title: 'Focused Chapters',
    description:
      'Pin a single weekly passage so every member reads and annotates the exact same excerpt before gathering.',
  },
  {
    numeral: 'II',
    title: 'Blind First Reads',
    description:
      'Commit your own interpretation to paper before revealing fellow readers’ margins—preserving honest first impressions.',
  },
  {
    numeral: 'III',
    title: 'Circle Synthesis',
    description:
      'Carry every member’s reading straight into Perspective Exchange for transparent Sarvam 105B comparative reasoning.',
  },
]

export function ReadingCircles({ onNavigate }) {
  return (
    <div>
      <section className="salon-spread" aria-label="Reading Circles overview">
        <p className="salon-quote">
          A book read alone is a <span>thought</span>. A passage read together becomes a{' '}
          <span>conversation.</span>
        </p>

        <div className="salon-status-panel">
          <span className="badge badge-amber" style={{ alignSelf: 'flex-start' }}>
            SQLite Sync Pending
          </span>
          <p>
            Creating reading rooms, inviting friends, and synchronizing shared passage
            threads will unlock once the Python + FastAPI backend and SQLite database are
            connected.
          </p>
          <p>
            Until then, draft multi-reader conversations inside Perspective Exchange.
          </p>
          <div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('exchange')}
            >
              <GitCompareArrows size={15} />
              Open Perspective Exchange
            </button>
          </div>
        </div>
      </section>

      <section className="salon-columns" aria-label="Planned circle format">
        {CIRCLE_PILLARS.map((pillar) => (
          <article key={pillar.numeral} className="salon-col">
            <span className="salon-col__numeral" aria-hidden="true">
              {pillar.numeral}
            </span>
            <h2 className="salon-col__title">{pillar.title}</h2>
            <p className="salon-col__desc">{pillar.description}</p>
          </article>
        ))}
      </section>
    </div>
  )
}
