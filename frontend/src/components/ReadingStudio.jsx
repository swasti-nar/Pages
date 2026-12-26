import { useState } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  Maximize2,
  Minimize2,
  Plus,
} from 'lucide-react'

function countWords(text) {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

export function ReadingStudio({
  studioNotes,
  onAddStudioNote,
  onSendToExchange,
}) {
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [location, setLocation] = useState('')
  const [passage, setPassage] = useState('')
  const [note, setNote] = useState('')
  const [focusMode, setFocusMode] = useState(false)
  const [error, setError] = useState('')

  const passageWords = countWords(passage)
  const readMinutes = passageWords > 0 ? Math.max(1, Math.ceil(passageWords / 190)) : 0

  const handleSaveNote = (event) => {
    event.preventDefault()
    if (!passage.trim()) {
      setError('Transcribe or paste a passage before saving a margin annotation.')
      return
    }
    setError('')
    onAddStudioNote({
      id: `${Date.now()}`,
      title: title.trim() || 'Untitled Passage',
      author: author.trim(),
      location: location.trim(),
      passage: passage.trim(),
      note: note.trim(),
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    })
    setPassage('')
    setNote('')
    setLocation('')
  }

  return (
    <div className="book-stage">
      <div className="book-toolbar">
        <div className="book-toolbar__meta">
          <span>{passageWords} {passageWords === 1 ? 'word' : 'words'}</span>
          {readMinutes > 0 && <span>~{readMinutes} min reading</span>}
          <span>Session draft · SQLite pending</span>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setFocusMode((prev) => !prev)}
          aria-pressed={focusMode}
        >
          {focusMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          {focusMode ? 'Show Margins' : 'Single-Page Focus'}
        </button>
      </div>

      {/* Realistic Two-Page Open Book Spread */}
      <form
        className={`book-spread ${focusMode ? 'book-spread--focused' : ''}`}
        onSubmit={handleSaveNote}
      >
        {/* Left Page (Verso) — The Typeset Text */}
        <section className="book-page book-page--verso" aria-label="Book passage page">
          <div className="book-running-head">
            <span>{title.trim() || 'Untitled Work'}</span>
            <span>{author.trim() || 'Reading Edition'}</span>
          </div>

          <div className="book-meta-row">
            <div>
              <label className="field-label" htmlFor="studio-title">
                Book Title
              </label>
              <input
                id="studio-title"
                type="text"
                className="field-input field-input--ruled"
                placeholder="Title of the work"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="studio-author">
                Author
              </label>
              <input
                id="studio-author"
                type="text"
                className="field-input field-input--ruled"
                placeholder="Author name"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="studio-location">
                Page / Ch.
              </label>
              <input
                id="studio-location"
                type="text"
                className="field-input field-input--ruled"
                placeholder="p. 84"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          </div>

          <div className="book-passage-frame">
            <div className="book-ornament" aria-hidden="true">◇ ◇ ◇</div>
            <label className="field-label" htmlFor="studio-passage">
              Typeset Passage
            </label>
            <textarea
              id="studio-passage"
              className="book-textarea"
              placeholder="Transcribe or paste the passage that made you pause..."
              value={passage}
              onChange={(e) => setPassage(e.target.value)}
            />
          </div>

          {error && (
            <p className="inline-error" role="alert" style={{ marginTop: '0.75rem' }}>
              {error}
            </p>
          )}

          <footer className="book-folio-footer">
            <span>{location.trim() || 'Folio Leaf'}</span>
            <span>i</span>
          </footer>
        </section>

        {/* Right Page (Recto) — Marginal Annotations */}
        {!focusMode && (
          <section className="book-page book-page--recto" aria-label="Marginal annotations page">
            <div className="book-running-head">
              <span>Marginalia</span>
              <span>Reader Notes</span>
            </div>

            <div className="margin-ruled-area">
              <label className="field-label" htmlFor="studio-note">
                Marginal Annotation
              </label>
              <textarea
                id="studio-note"
                className="margin-ruled-input"
                placeholder="Jot down a quiet first reading, underline a tension, or pose a question for another reader..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <div className="margin-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  if (!passage.trim()) {
                    setError('Paste a passage to send it to Perspective Exchange.')
                    return
                  }
                  setError('')
                  onSendToExchange({
                    title: title.trim(),
                    author: author.trim(),
                    location: location.trim(),
                    passage: passage.trim(),
                    initialNote: note.trim(),
                  })
                }}
              >
                <ArrowUpRight size={14} />
                Send to Exchange
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={14} />
                Tuck into Margin Desk
              </button>
            </div>

            <footer className="book-folio-footer">
              <span>Annotations · Session</span>
              <span>ii</span>
            </footer>
          </section>
        )}
      </form>

      {/* Captured Bookmark Slips */}
      {studioNotes.length > 0 && (
        <section aria-label="Saved session leaves">
          <div className="chapter-divider chapter-divider--sage" style={{ marginBottom: '2rem' }}>
            <span className="chapter-divider__label">
              Bookmark Slips · {studioNotes.length} Captured
            </span>
          </div>

          <div className="slip-grid">
            {studioNotes.map((entry) => (
              <article key={entry.id} className="bookmark-slip">
                <p className="bookmark-slip__meta">
                  {[entry.author, entry.location, `Saved ${entry.createdAt}`]
                    .filter(Boolean)
                    .join(' · ') || 'Session leaf'}
                </p>
                <h3 className="bookmark-slip__title">{entry.title}</h3>
                <blockquote className="bookmark-slip__quote">
                  “{entry.passage}”
                </blockquote>
                {entry.note && <p className="bookmark-slip__note">{entry.note}</p>}
                <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
                  <button
                    type="button"
                    className="btn btn-sage btn-sm"
                    onClick={() =>
                      onSendToExchange({
                        title: entry.title === 'Untitled Passage' ? '' : entry.title,
                        author: entry.author,
                        location: entry.location,
                        passage: entry.passage,
                        initialNote: entry.note,
                      })
                    }
                  >
                    <BookOpen size={13} />
                    Compare in Exchange
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
