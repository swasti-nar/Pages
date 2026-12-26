import { useCallback, useEffect, useRef, useState } from 'react'
import { MemoryVault } from './components/MemoryVault'
import { PerspectiveExchange } from './components/PerspectiveExchange'
import { ReadingCircles } from './components/ReadingCircles'
import { ReadingStudio } from './components/ReadingStudio'
import { Sidebar } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import { checkHealth } from './services/api'
import './App.css'

const VIEW_META = {
  studio: {
    eyebrow: 'Folio II · Private Reading Desk',
    title: 'Reading Studio',
    subtitle: 'A typeset space for close reading, quiet excerpts, and marginal annotations.',
  },
  circles: {
    eyebrow: 'Folio III · Shared Salon',
    title: 'Reading Circles',
    subtitle: 'Gather around a single chapter and preserve authentic first readings.',
  },
  vault: {
    eyebrow: 'Folio IV · Personal Library',
    title: 'Memory Vault',
    subtitle: 'A curated archive of excerpts, reflections, and revision folios.',
  },
}

const READER_ACCENTS = ['burgundy', 'sage', 'ochre', 'slate']

function createInitialDraft() {
  return {
    title: '',
    author: '',
    location: '',
    passage: '',
    perspectives: [
      {
        id: 'reader-1',
        reader: '',
        lens: 'Literary',
        interpretation: '',
        accent: 'burgundy',
      },
      {
        id: 'reader-2',
        reader: '',
        lens: 'Personal',
        interpretation: '',
        accent: 'sage',
      },
    ],
    reflection: {
      stance: '',
      note: '',
    },
  }
}

function App() {
  const [activeView, setActiveView] = useState('exchange')
  const [menuOpen, setMenuOpen] = useState(false)
  const [draft, setDraft] = useState(createInitialDraft)
  const [studioNotes, setStudioNotes] = useState([])
  const nextReaderIdRef = useRef(3)
  const [health, setHealth] = useState({
    checking: true,
    ok: false,
    statusText: 'Checking',
    modelStatus: '',
    storageStatus: '',
  })

  const refreshHealth = useCallback(async () => {
    setHealth((prev) => ({ ...prev, checking: true }))
    const result = await checkHealth()
    setHealth({
      checking: false,
      ok: result.ok,
      statusText: result.statusText,
      modelStatus: result.modelStatus || '',
      storageStatus: result.storageStatus || '',
    })
  }, [])

  useEffect(() => {
    let active = true

    checkHealth().then((result) => {
      if (!active) return
      setHealth({
        checking: false,
        ok: result.ok,
        statusText: result.statusText,
        modelStatus: result.modelStatus || '',
        storageStatus: result.storageStatus || '',
      })
    })

    return () => {
      active = false
    }
  }, [])

  const handleUpdateDraft = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }))
  }

  const handleAddPerspective = () => {
    const nextNumber = nextReaderIdRef.current
    nextReaderIdRef.current += 1
    setDraft((prev) => {
      const usedAccents = new Set(prev.perspectives.map((item) => item.accent))
      const availableAccent =
        READER_ACCENTS.find((accent) => !usedAccents.has(accent)) ||
        READER_ACCENTS[(nextNumber - 1) % READER_ACCENTS.length]

      return {
        ...prev,
        perspectives: [
          ...prev.perspectives,
          {
            id: `reader-${nextNumber}`,
            reader: '',
            lens: 'Philosophical',
            interpretation: '',
            accent: availableAccent,
          },
        ],
      }
    })
  }

  const handleUpdatePerspective = (id, field, value) => {
    setDraft((prev) => ({
      ...prev,
      perspectives: prev.perspectives.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    }))
  }

  const handleRemovePerspective = (id) => {
    setDraft((prev) => {
      if (prev.perspectives.length <= 2) return prev
      return {
        ...prev,
        perspectives: prev.perspectives.filter((item) => item.id !== id),
      }
    })
  }

  const handleUpdateReflection = (field, value) => {
    setDraft((prev) => ({
      ...prev,
      reflection: {
        ...prev.reflection,
        [field]: value,
      },
    }))
  }

  const handleResetDraft = () => {
    nextReaderIdRef.current = 3
    setDraft(createInitialDraft())
  }

  const handleAddStudioNote = (entry) => {
    setStudioNotes((prev) => [entry, ...prev])
  }

  const handleSendToExchange = ({ title, author, location, passage, initialNote }) => {
    setDraft((prev) => ({
      ...prev,
      title,
      author,
      location,
      passage,
      perspectives: prev.perspectives.map((item, idx) =>
        idx === 0 && initialNote
          ? { ...item, interpretation: initialNote }
          : item,
      ),
    }))
    setActiveView('exchange')
  }

  const currentMeta = VIEW_META[activeView]

  return (
    <div className="app-shell">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        isOpen={menuOpen}
        onOpen={() => setMenuOpen(true)}
        onClose={() => setMenuOpen(false)}
        health={health}
        onRefreshHealth={refreshHealth}
      />

      <main className="app-main">
        {activeView === 'exchange' ? (
          <PerspectiveExchange
            draft={draft}
            onUpdateDraft={handleUpdateDraft}
            onUpdateReflection={handleUpdateReflection}
            onAddPerspective={handleAddPerspective}
            onUpdatePerspective={handleUpdatePerspective}
            onRemovePerspective={handleRemovePerspective}
            onResetDraft={handleResetDraft}
            onNavigate={setActiveView}
            health={health}
            studioNoteCount={studioNotes.length}
          />
        ) : (
          <div className="page-container">
            <TopBar
              eyebrow={currentMeta.eyebrow}
              title={currentMeta.title}
              subtitle={currentMeta.subtitle}
              action={
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActiveView('exchange')}
                >
                  Return to Exchange
                </button>
              }
            />

            {activeView === 'studio' && (
              <ReadingStudio
                studioNotes={studioNotes}
                onAddStudioNote={handleAddStudioNote}
                onSendToExchange={handleSendToExchange}
              />
            )}

            {activeView === 'circles' && (
              <ReadingCircles onNavigate={setActiveView} />
            )}

            {activeView === 'vault' && (
              <MemoryVault
                studioNotes={studioNotes}
                reflection={draft.reflection}
                onNavigate={setActiveView}
              />
            )}
          </div>
        )}
      </main>

      <footer className="colophon">
        <div className="colophon__inner">
          <span className="colophon__brand">PAGES</span>
          <span className="colophon__tagline">“Where perspectives become understanding.”</span>
          <span className="colophon__meta">
            FastAPI · Sarvam 105B · SQLite · Built for Sarvam Year-End Hackathon
          </span>
        </div>
      </footer>
    </div>
  )
}

export default App
