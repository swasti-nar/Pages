import { useState } from 'react'
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Feather,
  GitCompareArrows,
  HelpCircle,
  Lightbulb,
  Loader2,
  Plus,
  Quote,
  Scale,
  Sparkles,
  Trash2,
} from 'lucide-react'
import heroArtwork from '../assets/pages-editorial-hero.jpg'
import { API_BASE_URL, comparePerspectives } from '../services/api'
import './PerspectiveExchange.css'

const LENS_OPTIONS = [
  { value: 'Literary', hint: 'Language, metaphor, pacing, and narrative craft' },
  { value: 'Personal', hint: 'Lived resonance, memory, and emotional response' },
  { value: 'Historical', hint: 'Period context, social norms, and cultural echoes' },
  { value: 'Philosophical', hint: 'Ethics, agency, truth, and human dilemmas' },
  { value: 'Psychological', hint: 'Motives, unspoken tension, and interiority' },
  { value: 'Critical', hint: 'Subtext, power dynamics, and counter-readings' },
]

const LENS_HINT_MAP = Object.fromEntries(
  LENS_OPTIONS.map((option) => [option.value, option.hint]),
)

const REFLECTION_STANCES = [
  { id: 'shifted', label: 'Shifted my reading' },
  { id: 'deepened', label: 'Deepened nuance' },
  { id: 'reinforced', label: 'Reinforced my view' },
  { id: 'pondering', label: 'Still thinking' },
]

function countWords(text) {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

function getReaderInitials(name, fallbackIndex) {
  const cleaned = name.trim()
  if (!cleaned) return `R${fallbackIndex + 1}`
  const parts = cleaned.split(/\s+/).filter(Boolean)
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function renderStageContent(value, placeholder, listClass = 'ai-stage-list', bodyClass = 'ai-trio__body') {
  if (!value) {
    return <p className={bodyClass}>{placeholder}</p>
  }
  if (Array.isArray(value)) {
    return (
      <ul className={listClass}>
        {value.map((entry, idx) => (
          <li key={idx}>{typeof entry === 'string' ? entry : JSON.stringify(entry)}</li>
        ))}
      </ul>
    )
  }
  return <p className={bodyClass}>{value}</p>
}

function validateExchangeDraft(draft) {
  const passageError = draft.passage.trim()
    ? ''
    : 'Enter a passage before requesting a Perspective Exchange.'

  const readerErrors = {}
  const missingSummary = []

  draft.perspectives.forEach((item, index) => {
    const label = item.reader.trim() || `Reader ${index + 1}`
    const nameError = item.reader.trim()
      ? ''
      : `Add a name for Reader ${index + 1}.`
    const interpretationError = item.interpretation.trim()
      ? ''
      : `Add ${label}'s interpretation before comparing.`

    if (nameError || interpretationError) {
      readerErrors[item.id] = {
        name: nameError,
        interpretation: interpretationError,
      }
      if (nameError && interpretationError) {
        missingSummary.push(`Reader ${index + 1} needs a name and interpretation.`)
      } else if (nameError) {
        missingSummary.push(`Reader ${index + 1} needs a name.`)
      } else {
        missingSummary.push(`${label} is missing an interpretation.`)
      }
    }
  })

  const countError =
    draft.perspectives.length < 2
      ? 'Keep at least two readers to run a Perspective Exchange.'
      : ''

  return {
    hasErrors: Boolean(
      passageError || countError || Object.keys(readerErrors).length > 0,
    ),
    passageError,
    countError,
    readerErrors,
    missingSummary,
  }
}

export function PerspectiveExchange({
  draft,
  onUpdateDraft,
  onUpdateReflection,
  onAddPerspective,
  onUpdatePerspective,
  onRemovePerspective,
  onResetDraft,
  onNavigate,
  health,
  studioNoteCount,
}) {
  const [submitting, setSubmitting] = useState(false)
  const [validation, setValidation] = useState({
    passageError: '',
    countError: '',
    readerErrors: {},
    missingSummary: [],
  })
  const [apiError, setApiError] = useState('')
  const [comparisonResult, setComparisonResult] = useState(null)

  const readyReadersCount = draft.perspectives.filter(
    (item) => item.reader.trim().length > 0 && item.interpretation.trim().length > 0,
  ).length
  const passageWords = countWords(draft.passage)
  const reflection = draft.reflection || { stance: '', note: '' }
  const reflectionWords = countWords(reflection.note)

  // Real backend fields only (never fabricated)
  const aiSynthesis = comparisonResult?.synthesis || ''
  const aiCommonGround = comparisonResult?.common_ground || comparisonResult?.convergence || ''
  const aiDifferences = comparisonResult?.differences || comparisonResult?.divergence || ''
  const aiAssumptions = comparisonResult?.hidden_assumptions || ''
  const aiEvidence = comparisonResult?.supporting_evidence || ''
  const aiQuestions = comparisonResult?.discussion_questions || comparisonResult?.questions || ''

  const handlePassageChange = (value) => {
    onUpdateDraft('passage', value)
    if (validation.passageError && value.trim()) {
      setValidation((prev) => ({ ...prev, passageError: '' }))
    }
  }

  const handleReaderFieldChange = (id, field, value) => {
    onUpdatePerspective(id, field, value)

    if (!validation.readerErrors[id]) return
    const errorKey =
      field === 'reader' ? 'name' : field === 'interpretation' ? 'interpretation' : null
    if (!errorKey || !value.trim()) return

    setValidation((prev) => {
      const current = prev.readerErrors[id]
      if (!current || !current[errorKey]) return prev

      const nextCardError = { ...current, [errorKey]: '' }
      const nextReaderErrors = { ...prev.readerErrors }
      if (!nextCardError.name && !nextCardError.interpretation) {
        delete nextReaderErrors[id]
      } else {
        nextReaderErrors[id] = nextCardError
      }

      const nextSummary = draft.perspectives.reduce((acc, item, index) => {
        const cardErr = nextReaderErrors[item.id]
        if (!cardErr) return acc
        const updatedName =
          item.id === id && field === 'reader' ? value.trim() : item.reader.trim()
        const label = updatedName || `Reader ${index + 1}`
        if (cardErr.name && cardErr.interpretation) {
          acc.push(`Reader ${index + 1} needs a name and interpretation.`)
        } else if (cardErr.name) {
          acc.push(`Reader ${index + 1} needs a name.`)
        } else if (cardErr.interpretation) {
          acc.push(`${label} is missing an interpretation.`)
        }
        return acc
      }, [])

      return {
        ...prev,
        readerErrors: nextReaderErrors,
        missingSummary: nextSummary,
      }
    })
  }

  const handleRemoveReader = (id) => {
    onRemovePerspective(id)
    if (validation.readerErrors[id]) {
      setValidation((prev) => {
        const nextReaderErrors = { ...prev.readerErrors }
        delete nextReaderErrors[id]
        const remaining = draft.perspectives.filter((item) => item.id !== id)
        const nextSummary = remaining.reduce((acc, item, index) => {
          const cardErr = nextReaderErrors[item.id]
          if (!cardErr) return acc
          const label = item.reader.trim() || `Reader ${index + 1}`
          if (cardErr.name && cardErr.interpretation) {
            acc.push(`Reader ${index + 1} needs a name and interpretation.`)
          } else if (cardErr.name) {
            acc.push(`Reader ${index + 1} needs a name.`)
          } else if (cardErr.interpretation) {
            acc.push(`${label} is missing an interpretation.`)
          }
          return acc
        }, [])
        return {
          ...prev,
          readerErrors: nextReaderErrors,
          missingSummary: nextSummary,
        }
      })
    }
  }

  const handleClearDraft = () => {
    onResetDraft()
    setValidation({
      passageError: '',
      countError: '',
      readerErrors: {},
      missingSummary: [],
    })
    setApiError('')
    setComparisonResult(null)
  }

  const handleCompare = async () => {
    setApiError('')
    setComparisonResult(null)

    const resultValidation = validateExchangeDraft(draft)
    setValidation({
      passageError: resultValidation.passageError,
      countError: resultValidation.countError,
      readerErrors: resultValidation.readerErrors,
      missingSummary: resultValidation.missingSummary,
    })

    if (resultValidation.hasErrors) {
      return
    }

    setSubmitting(true)
    try {
      const result = await comparePerspectives({
        title: draft.title.trim(),
        author: draft.author.trim(),
        location: draft.location.trim(),
        passage: draft.passage.trim(),
        perspectives: draft.perspectives.map((item) => ({
          reader: item.reader.trim(),
          lens: item.lens,
          interpretation: item.interpretation.trim(),
        })),
      })
      setComparisonResult(result)
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to reach the FastAPI backend.'
      setApiError(message)
    } finally {
      setSubmitting(false)
    }
  }

  const hasValidationIssues = Boolean(
    validation.passageError ||
    validation.countError ||
    validation.missingSummary.length > 0,
  )

  const renderReaderPanel = (item, index) => {
    const accent = item.accent || (index % 2 === 0 ? 'burgundy' : 'sage')
    const cardErrors = validation.readerErrors[item.id]
    const hasNameError = Boolean(cardErrors?.name)
    const hasNoteError = Boolean(cardErrors?.interpretation)
    const hasCardError = hasNameError || hasNoteError
    const isCardComplete =
      item.reader.trim().length > 0 && item.interpretation.trim().length > 0
    const displayName = item.reader.trim() || `Reader ${index + 1}`
    const initials = getReaderInitials(item.reader, index)
    const wordCount = countWords(item.interpretation)
    const numberLabel = String(index + 1).padStart(2, '0')
    const canRemove = draft.perspectives.length > 2

    return (
      <article
        key={item.id}
        className={[
          'reader-panel',
          `reader-panel--${accent}`,
          hasCardError ? 'reader-panel--invalid' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label={`${displayName} interpretation`}
      >
        <span className="reader-panel__watermark" aria-hidden="true">
          {numberLabel}
        </span>

        <header className="reader-panel__header">
          <div className="reader-panel__identity">
            <span className="reader-panel__avatar" aria-hidden="true">
              {initials}
            </span>
            <div style={{ minWidth: 0 }}>
              <span className="reader-panel__eyebrow">Voice {numberLabel}</span>
              <h3 className="reader-panel__name">
                {item.reader.trim() || 'Unnamed Reader'}
              </h3>
            </div>
          </div>

          <div className="reader-panel__header-actions">
            <span className="reader-panel__lens-tag">{item.lens}</span>

            {hasCardError ? (
              <span className="reader-panel__status reader-panel__status--error">
                <AlertCircle size={12} />
                Incomplete
              </span>
            ) : isCardComplete ? (
              <span className="reader-panel__status reader-panel__status--ready">
                <CheckCircle2 size={12} />
                Ready
              </span>
            ) : (
              <span className="reader-panel__status">Draft</span>
            )}

            <button
              type="button"
              className="reader-panel__remove"
              onClick={() => handleRemoveReader(item.id)}
              disabled={!canRemove}
              title={
                canRemove
                  ? `Remove ${displayName}`
                  : 'At least two readers are required for comparison'
              }
              aria-label={`Remove ${displayName}`}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </header>

        <div className="reader-panel__body">
          <div className="reader-panel__controls">
            <div>
              <label className="field-label" htmlFor={`reader-name-${item.id}`}>
                Reader Name <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id={`reader-name-${item.id}`}
                type="text"
                className={`field-input field-input--ruled ${hasNameError ? 'field-control--invalid' : ''}`}
                placeholder="e.g., Ananya, Kabir"
                value={item.reader}
                aria-invalid={hasNameError}
                aria-describedby={hasNameError ? `reader-name-error-${item.id}` : undefined}
                onChange={(e) =>
                  handleReaderFieldChange(item.id, 'reader', e.target.value)
                }
              />
              {hasNameError && (
                <p id={`reader-name-error-${item.id}`} className="field-error" role="alert">
                  <AlertCircle size={12} />
                  {cardErrors.name}
                </p>
              )}
            </div>

            <div>
              <label className="field-label" htmlFor={`reader-lens-${item.id}`}>
                Reading Lens
              </label>
              <select
                id={`reader-lens-${item.id}`}
                className="field-select field-select--ruled"
                value={item.lens}
                onChange={(e) =>
                  handleReaderFieldChange(item.id, 'lens', e.target.value)
                }
              >
                {LENS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.value}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="field-label" htmlFor={`reader-note-${item.id}`}>
            Interpretation <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <textarea
            id={`reader-note-${item.id}`}
            className={`reader-panel__textarea ${hasNoteError ? 'field-control--invalid' : ''}`}
            rows={4}
            placeholder="Write how this reader hears the passage's tone, tension, or meaning..."
            value={item.interpretation}
            aria-invalid={hasNoteError}
            aria-describedby={hasNoteError ? `reader-note-error-${item.id}` : undefined}
            onChange={(e) =>
              handleReaderFieldChange(item.id, 'interpretation', e.target.value)
            }
          />
          {hasNoteError && (
            <p id={`reader-note-error-${item.id}`} className="field-error" role="alert">
              <AlertCircle size={12} />
              {cardErrors.interpretation}
            </p>
          )}

          <footer className="reader-panel__footer">
            <span className="reader-panel__lens-hint">{LENS_HINT_MAP[item.lens]}</span>
            <span>
              {wordCount} {wordCount === 1 ? 'word' : 'words'}
            </span>
          </footer>
        </div>
      </article>
    )
  }

  const primaryLeft = draft.perspectives[0]
  const primaryRight = draft.perspectives[1]
  const extraReaders = draft.perspectives.slice(2)

  return (
    <div className="exchange">
      {/* 0. OVERSIZED ASYMMETRICAL EDITORIAL HERO */}
      <section className="hero-spread" aria-label="PAGES editorial masthead">
        <div className="band-inner">
          <div className="hero-spread__grid">
            <div>
              <p className="hero-spread__kicker">
                Perspective Exchange · Signature Feature
              </p>
              <h1 className="hero-spread__headline">
                One passage,
                <em>many readings.</em>
              </h1>
              <p className="hero-spread__tagline">
                “Where perspectives become understanding.”
              </p>
              <p className="hero-spread__lead">
                An editorial reading salon where distinct interpretations meet on the
                same page—revealing common ground, quiet contradictions, and the
                assumptions beneath how we read.
              </p>

              <div className="hero-spread__actions">
                <a href="#passage-folio" className="btn btn-primary">
                  Begin an Exchange
                  <ArrowDown size={14} />
                </a>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onNavigate('studio')}
                >
                  Open Reading Studio
                </button>
              </div>
            </div>

            <figure className="hero-plate">
              <img
                src={heroArtwork}
                alt="Editorial ink and watercolor illustration of an open burgundy hardcover book with a silk ribbon bookmark and a pressed sage sprig"
                className="hero-plate__img"
              />
              <figcaption className="hero-plate__caption">
                <span>An open folio, read from two angles</span>
                <span className="hero-plate__fig">Fig. 01</span>
              </figcaption>
            </figure>
          </div>

          <div className="hero-index-strip" aria-label="Exchange sequence">
            <div className="hero-index-item">
              <span className="hero-index-item__num">I.</span>
              <span>
                <span className="hero-index-item__title">The Passage</span>
                <span className="hero-index-item__desc">Anchor an exact literary excerpt</span>
              </span>
            </div>
            <div className="hero-index-item">
              <span className="hero-index-item__num">II.</span>
              <span>
                <span className="hero-index-item__title">Voices in Dialogue</span>
                <span className="hero-index-item__desc">Place distinct human readings side by side</span>
              </span>
            </div>
            <div className="hero-index-item">
              <span className="hero-index-item__num">III.</span>
              <span>
                <span className="hero-index-item__title">Sarvam 105B Synthesis</span>
                <span className="hero-index-item__desc">
                  {health.ok ? 'Backend connected & ready' : 'Transparent · awaits FastAPI backend'}
                </span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 01. ORIGINAL PASSAGE — Open Folio Manuscript */}
      <section id="passage-folio" className="passage-band" aria-label="Original passage">
        <div className="band-inner">
          <div className="passage-folio">
            <div className="passage-margin-col">
              <span className="section-numeral" aria-hidden="true">01</span>
              <h2 className="passage-margin-col__heading">The Source Passage</h2>

              <div className="passage-margin-col__meta">
                <div>
                  <label className="field-label" htmlFor="exchange-book-title">
                    Book or Essay
                  </label>
                  <input
                    id="exchange-book-title"
                    type="text"
                    className="field-input field-input--ruled"
                    placeholder="The Remains of the Day"
                    value={draft.title}
                    onChange={(e) => onUpdateDraft('title', e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="exchange-author">
                    Author
                  </label>
                  <input
                    id="exchange-author"
                    type="text"
                    className="field-input field-input--ruled"
                    placeholder="Kazuo Ishiguro"
                    value={draft.author}
                    onChange={(e) => onUpdateDraft('author', e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="exchange-location">
                    Chapter / Page
                  </label>
                  <input
                    id="exchange-location"
                    type="text"
                    className="field-input field-input--ruled"
                    placeholder="Ch. 4, p. 112"
                    value={draft.location}
                    onChange={(e) => onUpdateDraft('location', e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="passage-sheet">
              <span className="passage-sheet__glyph" aria-hidden="true">“</span>
              <label className="field-label" htmlFor="exchange-passage">
                Original Passage <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <textarea
                id="exchange-passage"
                className={`passage-sheet__textarea ${validation.passageError ? 'field-control--invalid' : ''}`}
                rows={6}
                placeholder="Paste the exact passage readers are interpreting..."
                value={draft.passage}
                aria-invalid={Boolean(validation.passageError)}
                aria-describedby={validation.passageError ? 'exchange-passage-error' : undefined}
                onChange={(e) => handlePassageChange(e.target.value)}
              />
              {validation.passageError && (
                <p id="exchange-passage-error" className="field-error" role="alert">
                  <AlertCircle size={13} />
                  {validation.passageError}
                </p>
              )}

              <div className="passage-sheet__footer">
                <span>
                  {passageWords} {passageWords === 1 ? 'word' : 'words'} · Preserved across sections
                </span>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onNavigate('studio')}
                  >
                    <BookOpen size={13} />
                    Studio
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleClearDraft}
                  >
                    Clear Draft
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 02. DRAMATIC SIDE-BY-SIDE READER INTERPRETATIONS */}
      <section className="voices-band" aria-label="Reader interpretations">
        <div className="band-inner">
          <header className="voices-head">
            <div>
              <p className="voices-head__eyebrow">02 · Human Reader Contributions</p>
              <h2 className="voices-head__title">Perspectives Side by Side</h2>
            </div>

            <div className="voices-head__meta" aria-live="polite">
              <span className="voices-count">
                {readyReadersCount} of {draft.perspectives.length} readers ready
              </span>
              <button
                type="button"
                className="btn btn-sage btn-sm"
                onClick={onAddPerspective}
              >
                <Plus size={14} />
                Add Reader
              </button>
            </div>
          </header>

          {/* Primary Split Spread with Central Visual Connection */}
          <div className="exchange-duel">
            {primaryLeft && renderReaderPanel(primaryLeft, 0)}

            <div className="exchange-axis" aria-hidden="true">
              <span className="exchange-axis__node exchange-axis__node--burgundy" />
              <span className="exchange-axis__bridge">
                <GitCompareArrows size={20} strokeWidth={1.7} />
              </span>
              <span className="exchange-axis__node exchange-axis__node--sage" />
            </div>

            {primaryRight && renderReaderPanel(primaryRight, 1)}
          </div>

          {extraReaders.length > 0 && (
            <div className="voices-extra-wrap">
              <div className="voices-extra-grid">
                {extraReaders.map((item, idx) => renderReaderPanel(item, idx + 2))}
              </div>
            </div>
          )}

          <div className="voices-toolbar">
            <span>
              {draft.perspectives.length <= 2
                ? 'Two voices minimum for a Perspective Exchange.'
                : `${draft.perspectives.length} distinct voices prepared for comparative synthesis.`}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onAddPerspective}
            >
              <Plus size={14} />
              Add Another Voice
            </button>
          </div>
        </div>
      </section>

      {/* 03–08. FULL-BLEED LITERARY INK AI SYNTHESIS STAGE */}
      <section className="ai-stage" aria-label="AI comparative synthesis">
        <div className="band-inner">
          <header className="ai-stage__header">
            <div>
              <p className="ai-stage__eyebrow">
                <Sparkles size={13} />
                AI Comparative Analysis · Sarvam 105B
              </p>
              <h2 className="ai-stage__title">The Synthesis Stage</h2>
              <p className="ai-stage__subtitle">
                Clearly separated from human voices above. Every insight below renders
                strictly from your live FastAPI + Sarvam 105B backend.
              </p>
            </div>

            <div className="ai-stage__controls">
              <span className={`ai-status-pill ${health.ok ? 'ai-status-pill--live' : ''}`}>
                {health.ok ? 'Backend Connected' : 'Backend Not Connected'}
              </span>
              <button
                type="button"
                className="btn btn-ivory"
                onClick={handleCompare}
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 size={15} className="spin" />
                    Comparing...
                  </>
                ) : (
                  <>
                    <Sparkles size={15} />
                    Compare Perspectives
                  </>
                )}
              </button>
            </div>
          </header>

          {hasValidationIssues && (
            <div className="ai-notice ai-notice--error" role="alert">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '0.15rem' }} />
              <div>
                <strong>Complete all required inputs before comparing:</strong>
                <ul className="ai-notice__list">
                  {validation.passageError && <li>{validation.passageError}</li>}
                  {validation.countError && <li>{validation.countError}</li>}
                  {validation.missingSummary.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {apiError && (
            <div className="ai-notice" role="alert">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: '0.15rem' }} />
              <div>
                <strong>FastAPI backend is not reachable.</strong> Request to{' '}
                <code>{API_BASE_URL}/api/exchanges/compare</code> failed ({apiError}). No
                AI analysis has been fabricated.
              </div>
            </div>
          )}

          {/* 03. Prominent AI Synthesis */}
          <article
            className={`synthesis-feature ${aiSynthesis ? 'synthesis-feature--filled' : ''}`}
          >
            <div className="synthesis-feature__head">
              <span className="synthesis-feature__label">
                <Sparkles size={14} />
                03 · AI Synthesis
              </span>
              <span className="ai-status-pill">Sarvam 105B</span>
            </div>
            <p className="synthesis-feature__body">
              {aiSynthesis ||
                'A unified synthesis drawing together the tensions, echoes, and emotional core across every reader’s note will appear here once connected to Sarvam 105B.'}
            </p>
          </article>

          {/* 04 & 05. Color-Blocked Sage Common Ground vs Burgundy Differences */}
          <div className="contrast-pair">
            <article
              className={`contrast-panel contrast-panel--sage ${aiCommonGround ? 'contrast-panel--filled' : ''}`}
            >
              <header className="contrast-panel__head">
                <h3 className="contrast-panel__title">
                  <Scale size={20} strokeWidth={1.7} />
                  Common Ground
                </h3>
                <span className="contrast-panel__index">04 · Convergence</span>
              </header>
              {renderStageContent(
                aiCommonGround,
                'Themes, imagery, and intuitive readings where the voices quietly align will be illuminated here in muted sage.',
                'ai-stage-list',
                'contrast-panel__body',
              )}
            </article>

            <article
              className={`contrast-panel contrast-panel--burgundy ${aiDifferences ? 'contrast-panel--filled' : ''}`}
            >
              <header className="contrast-panel__head">
                <h3 className="contrast-panel__title">
                  <GitCompareArrows size={20} strokeWidth={1.7} />
                  Differences
                </h3>
                <span className="contrast-panel__index">05 · Contradictions</span>
              </header>
              {renderStageContent(
                aiDifferences,
                'Where interpretations pull apart or contradict one another—and why that friction illuminates the text—will appear here in burgundy.',
                'ai-stage-list',
                'contrast-panel__body',
              )}
            </article>
          </div>

          {/* 06–08. Open-Rule Analytical Columns */}
          <div className="ai-trio">
            <article className={`ai-trio__col ${aiAssumptions ? 'ai-trio__col--filled' : ''}`}>
              <span className="ai-trio__kicker">
                <Lightbulb size={13} />
                06 · Beneath the Reading
              </span>
              <h3 className="ai-trio__title">Hidden Assumptions</h3>
              {renderStageContent(
                aiAssumptions,
                'Unstated values, historical premises, or personal lenses shaping each interpretation.',
              )}
            </article>

            <article className={`ai-trio__col ${aiEvidence ? 'ai-trio__col--filled' : ''}`}>
              <span className="ai-trio__kicker">
                <Quote size={13} />
                07 · From the Passage
              </span>
              <h3 className="ai-trio__title">Supporting Evidence</h3>
              {renderStageContent(
                aiEvidence,
                'Direct phrases and textual cues from the original excerpt grounding each perspective.',
              )}
            </article>

            <article className={`ai-trio__col ${aiQuestions ? 'ai-trio__col--filled' : ''}`}>
              <span className="ai-trio__kicker">
                <HelpCircle size={13} />
                08 · Revisit the Page
              </span>
              <h3 className="ai-trio__title">Discussion Questions</h3>
              {renderStageContent(
                aiQuestions,
                'Fresh questions designed to draw readers back into dialogue around the passage.',
              )}
            </article>
          </div>

          <p className="ai-stage__footnote">
            Honesty note: PAGES never fabricates literary analysis. Every section on this
            stage stays empty until your FastAPI backend returns a live response from
            Sarvam 105B.
          </p>
        </div>
      </section>

      {/* 09. PERSONAL REFLECTION — Open Ruled Journal */}
      <section className="reflection-band" aria-label="Personal reflection">
        <div className="band-inner">
          <div className="reflection-spread">
            <div>
              <span className="section-numeral" aria-hidden="true">09</span>
              <h2 className="reflection-prompt__title">
                Did another perspective change your reading?
              </h2>
              <p className="reflection-prompt__desc">
                Pause before closing the page. Note whether a fellow reader shifted,
                deepened, or challenged your first impression.
              </p>
            </div>

            <div>
              <div
                className="reflection-stance-row"
                role="group"
                aria-label="How another perspective affected your understanding"
              >
                {REFLECTION_STANCES.map((option) => {
                  const isActive = reflection.stance === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className={`stance-link ${isActive ? 'stance-link--active' : ''}`}
                      aria-pressed={isActive}
                      onClick={() =>
                        onUpdateReflection('stance', isActive ? '' : option.id)
                      }
                    >
                      <Feather size={13} />
                      {option.label}
                    </button>
                  )
                })}
              </div>

              <label className="field-label" htmlFor="personal-reflection-note">
                Marginal Reflection
              </label>
              <textarea
                id="personal-reflection-note"
                className="reflection-ruled"
                rows={4}
                placeholder="Write a closing note on what lingered with you after hearing another view..."
                value={reflection.note}
                onChange={(e) => onUpdateReflection('note', e.target.value)}
              />

              <div className="reflection-meta">
                <span>Saved in this session and previewed in your Memory Vault</span>
                <span>
                  {reflectionWords} {reflectionWords === 1 ? 'word' : 'words'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Navigation Strip to Companion Spaces */}
      <section className="next-spaces" aria-label="Explore other PAGES spaces">
        <div className="band-inner">
          <div className="next-spaces__grid">
            <button
              type="button"
              className="next-space-link"
              onClick={() => onNavigate('studio')}
            >
              <span className="next-space-link__kicker">
                Folio II · {studioNoteCount} {studioNoteCount === 1 ? 'leaf' : 'leaves'}
              </span>
              <span className="next-space-link__title">Reading Studio</span>
              <span className="next-space-link__desc">
                A typeset two-page digital book for close reading and ruled marginalia.
              </span>
              <span className="next-space-link__cta">
                Enter Studio <ArrowRight size={13} />
              </span>
            </button>

            <button
              type="button"
              className="next-space-link"
              onClick={() => onNavigate('circles')}
            >
              <span className="next-space-link__kicker">Folio III · SQLite Pending</span>
              <span className="next-space-link__title">Reading Circles</span>
              <span className="next-space-link__desc">
                A shared salon for group chapters and blind first interpretations.
              </span>
              <span className="next-space-link__cta">
                Visit Salon <ArrowRight size={13} />
              </span>
            </button>

            <button
              type="button"
              className="next-space-link"
              onClick={() => onNavigate('vault')}
            >
              <span className="next-space-link__kicker">Folio IV · Personal Library</span>
              <span className="next-space-link__title">Memory Vault</span>
              <span className="next-space-link__desc">
                A curated bookshelf of excerpts, reflections, and future revision volumes.
              </span>
              <span className="next-space-link__cta">
                Browse Library <ArrowRight size={13} />
              </span>
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
