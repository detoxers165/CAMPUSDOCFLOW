import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  FileText,
  ScanSearch,
  Flag,
  Trash2,
  Check,
  UploadCloud,
  AlertTriangle,
  ArrowRight,
  History,
  UserCheck,
} from 'lucide-react'
import Badge from '../components/Badge'
import DocumentScannerLoader from '../components/DocumentScannerLoader'
import ThoughtLine from '../components/ThoughtLine'
import HoldButton from '../components/HoldButton'
import { useApp } from '../context/AppContext'
import { VERIFICATION_STEPS } from '../services/api'

export default function Verification() {
  const {
    mode,
    queueApplications,
    selectedQueueId,
    setSelectedQueueId,
    completeAiVerification,
    updateApplicationStatus,
    togglePriority,
    deleteDocument,
    addDocumentsToApplication,
    initialLoading,
  } = useApp()

  const activeApp = useMemo(
    () => queueApplications.find(a => a.id === selectedQueueId) || queueApplications[0] || null,
    [queueApplications, selectedQueueId]
  )

  const [docIndex, setDocIndex] = useState(0)
  const [fieldIndex, setFieldIndex] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [rot, setRot] = useState(0)
  const [running, setRunning] = useState(false)
  const [stepIdx, setStepIdx] = useState(VERIFICATION_STEPS.length)
  const [progress, setProgress] = useState(100)
  const [justVerified, setJustVerified] = useState(false)
  const [confirmAction, setConfirmAction] = useState(null)
  const [autoAdvance, setAutoAdvance] = useState(true)
  const [toast, setToast] = useState('')
  const [draggingDoc, setDraggingDoc] = useState(false)
  const [dupError, setDupError] = useState(null)
  const [shakeKey, setShakeKey] = useState(0)
  const [manualMode, setManualMode] = useState(false)
  const timerRef = useRef(0)
  const fileInputRef = useRef(null)

  useEffect(() => {
    window.clearInterval(timerRef.current)
    setRunning(false)
    setJustVerified(false)
    setDocIndex(0)
    setFieldIndex(0)
    setZoom(1)
    setRot(0)
    setDupError(null)
    if (activeApp) {
      setStepIdx(activeApp.aiVerified ? VERIFICATION_STEPS.length : 1)
      setProgress(activeApp.aiVerified ? 100 : 18)
    }
  }, [activeApp?.id])

  useEffect(() => () => window.clearInterval(timerRef.current), [])

  if (initialLoading) {
    return (
      <div className="space-y-4">
        <div className="docorg-skeleton h-16 w-full" />
        <div className="docorg-skeleton h-20 w-full" />
        <div className="grid gap-4 xl:grid-cols-[240px_1fr_360px]">
          <div className="docorg-skeleton h-96 w-full" />
          <div className="docorg-skeleton h-96 w-full" />
          <div className="docorg-skeleton h-96 w-full" />
        </div>
      </div>
    )
  }

  if (!activeApp) {
    return (
      <div className="card py-12 text-center">
        <p className="font-semibold">Verification Queue is empty</p>
        <p className="mt-1 text-sm text-[var(--doc-muted)]">Upload a new application to begin verification.</p>
      </div>
    )
  }

  const docs = activeApp.docs
  const currentDoc = docs[Math.min(docIndex, Math.max(0, docs.length - 1))] || null

  const runVerification = async () => {
    if (running || !docs.length) return
    window.clearInterval(timerRef.current)
    setManualMode(false)
    setJustVerified(false)
    setRunning(true)
    setStepIdx(0)
    setProgress(12)

    if (mode === 'api') {
      let current = 0
      timerRef.current = window.setInterval(() => {
        current = Math.min(VERIFICATION_STEPS.length - 1, current + 1)
        setStepIdx(current)
        setProgress(Math.min(90, Math.round(((current + 0.5) / VERIFICATION_STEPS.length) * 100)))
      }, 420)
      try {
        await completeAiVerification(activeApp.id)
        window.clearInterval(timerRef.current)
        setStepIdx(VERIFICATION_STEPS.length)
        setProgress(100)
        setRunning(false)
        setJustVerified(true)
        setToast(`AI verification completed for ${activeApp.name}.`)
      } catch (err) {
        window.clearInterval(timerRef.current)
        setRunning(false)
        setToast(err.message || 'Verification failed.')
      }
      return
    }

    let current = 0
    timerRef.current = window.setInterval(() => {
      current += 1
      const pct = Math.min(100, Math.round(((current + 0.5) / VERIFICATION_STEPS.length) * 100))
      setStepIdx(current)
      setProgress(pct)
      if (current >= VERIFICATION_STEPS.length) {
        window.clearInterval(timerRef.current)
        completeAiVerification(activeApp.id)
        setRunning(false)
        setProgress(100)
        setJustVerified(true)
        setToast(`AI verification completed for ${activeApp.name} (${activeApp.displayId || activeApp.id}).`)
      }
    }, 550)
  }

  const advanceToNextInQueue = currentId => {
    const idx = queueApplications.findIndex(a => a.id === currentId)
    const next = queueApplications.find((a, i) => i > idx && a.status !== 'Approved' && a.status !== 'Rejected')
      || queueApplications.find(a => a.id !== currentId)
    if (next) setSelectedQueueId(next.id)
  }

  const applyHumanDecision = async (status, note) => {
    try {
      await updateApplicationStatus(activeApp.id, status, note)
      setToast(`${activeApp.name} (${activeApp.displayId || activeApp.id}) marked as ${status}.`)
      setConfirmAction(null)
      if (autoAdvance && (status === 'Approved' || status === 'Rejected' || status === 'Needs Information')) {
        window.setTimeout(() => advanceToNextInQueue(activeApp.id), 380)
      }
    } catch (err) {
      setConfirmAction(null)
      setToast(err.message || 'Could not record decision.')
    }
  }

  const handleExtraFiles = async incoming => {
    const list = Array.from(incoming || [])
    if (!list.length) return
    const res = await addDocumentsToApplication(activeApp.id, list)
    if (!res.ok) {
      if (res.duplicate) {
        setDupError(res.duplicate)
      } else {
        setToast(res.error || 'Upload failed.')
      }
      setShakeKey(k => k + 1)
      return
    }
    setDupError(null)
    setToast(`Added ${list.length} document(s) to ${activeApp.displayId || activeApp.id}.`)
  }

  return (
    <div className="space-y-4">
      {/* Live Waiting-List Queue Strip with smooth reordering */}
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Verification Queue</h1>
            <p className="text-xs text-[var(--doc-muted)]">
              Select an application to inspect documents, run automated checks, or record a final decision.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-1.5 text-xs font-medium">
            <input
              type="checkbox"
              className="accent-blue-600"
              checked={autoAdvance}
              onChange={e => setAutoAdvance(e.target.checked)}
            />
            <span>Auto-advance after verdict</span>
          </label>
        </div>

        <div className="flex snap-x gap-2 overflow-x-auto pb-1.5">
          {queueApplications.map(app => {
            const selected = app.id === activeApp.id
            return (
              <motion.button
                key={app.id}
                layout
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                type="button"
                onClick={() => setSelectedQueueId(app.id)}
                className={`docorg-interactive flex min-w-[196px] shrink-0 snap-start flex-col gap-1 rounded-[var(--inner-radius)] border p-2.5 text-left transition-colors ${
                  selected
                    ? 'border-blue-600 bg-blue-50/90 dark:border-blue-500 dark:bg-blue-950/45'
                    : 'border-[var(--doc-border)] bg-[var(--doc-surface-soft)] hover:border-blue-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold">{app.name}</span>
                  {app.priority === 'High' ? <Badge s="High" /> : null}
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--doc-muted)] tabular-nums">
                  <span>
                    {app.displayId || app.id} · {app.type}
                  </span>
                </div>
                <div className="pt-0.5">
                  <Badge s={app.status} />
                </div>
              </motion.button>
            )
          })}
        </div>
      </div>

      {/* Active Applicant Header & Controls */}
      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-xl font-semibold tracking-tight">{activeApp.name}</h2>
          <span className="rounded-[var(--inner-radius)] bg-[var(--doc-tint)] px-2 py-0.5 text-xs font-medium text-blue-700 tabular-nums dark:text-blue-300">
            {activeApp.displayId || activeApp.id}
          </span>
          <span className="text-xs text-[var(--doc-muted)]">{activeApp.type}</span>
          <Badge s={activeApp.status} animateOutcome />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn !text-xs"
            onClick={() => togglePriority(activeApp.id)}
            title="Toggle High Priority in live queue"
          >
            <Flag size={14} className={activeApp.priority === 'High' ? 'text-blue-600' : 'text-[var(--doc-muted)]'} />
            <span>{activeApp.priority === 'High' ? 'High Priority' : 'Mark Priority'}</span>
          </button>

          <button
            type="button"
            className={`btn !text-xs ${manualMode ? '!border-blue-500 !bg-blue-50 !text-blue-700 dark:!bg-blue-950/60 dark:!text-blue-300' : ''}`}
            onClick={() => {
              setManualMode(v => !v)
              setToast(manualMode ? 'Switched to standard view.' : 'Manual verification mode enabled.')
            }}
          >
            <UserCheck size={14} />
            <span>{manualMode ? 'Manual Mode On' : 'Verify Manually'}</span>
          </button>

          <button
            type="button"
            disabled={!activeApp.aiVerified && mode === 'api'}
            className="btn !text-xs"
            onClick={() => applyHumanDecision('Needs Information', 'Requested missing or corrected documents')}
          >
            Request Info
          </button>

          <button type="button" className="btn primary !text-xs" onClick={runVerification} disabled={running || !docs.length}>
            <ScanSearch size={14} />
            <span>{running ? 'Verifying…' : 'Run verification'}</span>
          </button>
        </div>
      </div>

      {/* Nawsome Book Loader + Horizontal Progressive Running Line + Border Beam ONLY while AI is running */}
      <div className={`card transition-all ${running ? 'docorg-active-beam' : ''}`}>
        <DocumentScannerLoader running={running} progress={progress}>
          <ThoughtLine
            working={running}
            label="Running verification checks…"
            doneLabel={activeApp.aiVerified ? (justVerified ? 'Verification completed in' : 'Verification completed') : 'Ready for verification'}
            steps={VERIFICATION_STEPS}
            currentStepIndex={running ? stepIdx : activeApp.aiVerified ? VERIFICATION_STEPS.length : 1}
            showTimer={running || justVerified}
            collapsible
            collapseOnSettle={false}
          />
        </DocumentScannerLoader>
      </div>

      {/* 3-Pane Spatial Evidence Workspace */}
      <div className="grid gap-4 xl:grid-cols-[248px_1fr_356px] xl:items-start">
        {/* Left Pane: Documents List + Drag-and-drop + Hold-to-Delete */}
        <div key={shakeKey} className={`card flex flex-col gap-3 ${dupError ? 'docorg-shake' : ''}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Documents ({docs.length})</h3>
            <span className="text-[11px] text-[var(--doc-muted)]">Click to preview</span>
          </div>

          <div className="flex gap-2 overflow-x-auto xl:flex-col">
            {docs.map((doc, idx) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  setDocIndex(idx)
                  setFieldIndex(0)
                }}
                className={`docorg-interactive flex shrink-0 items-center gap-2.5 rounded-[var(--inner-radius)] border p-2.5 text-left transition-colors ${
                  idx === docIndex
                    ? 'border-blue-600 bg-blue-50/90 dark:border-blue-500 dark:bg-blue-950/50'
                    : 'border-[var(--doc-border)] bg-[var(--doc-surface-soft)] hover:border-blue-300'
                }`}
              >
                <FileText size={22} className="shrink-0 text-blue-600 dark:text-blue-400" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">{doc.name}</p>
                  <p className="truncate text-[11px] text-[var(--doc-muted)]">{doc.file}</p>
                  <p className="text-[10px] font-medium text-blue-600 dark:text-blue-400">{doc.format}</p>
                </div>
              </button>
            ))}
          </div>

          {/* Drag-and-drop additional doc zone (active border/scale shift ONLY while dragging over) */}
          <div
            onDragOver={e => {
              e.preventDefault()
              setDraggingDoc(true)
            }}
            onDragLeave={() => setDraggingDoc(false)}
            onDrop={e => {
              e.preventDefault()
              setDraggingDoc(false)
              handleExtraFiles(e.dataTransfer.files)
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-[var(--inner-radius)] border border-dashed p-3 text-center text-xs transition-all duration-150 ${
              draggingDoc
                ? 'scale-[1.01] border-blue-500 bg-blue-50 dark:bg-blue-950/40'
                : 'border-[var(--doc-border-strong)] bg-[var(--doc-surface-soft)] hover:border-blue-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={mode === 'api' ? '.pdf,.png,.jpg,.jpeg' : '.pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx'}
              className="hidden"
              onChange={e => handleExtraFiles(e.target.files)}
            />
            <UploadCloud size={17} className="mx-auto mb-1 text-blue-600 dark:text-blue-400" />
            <p className="font-medium">Add document</p>
            <p className="text-[11px] text-[var(--doc-muted)]">
              {mode === 'api' ? 'PDF, JPG, PNG' : 'PDF, DOCX, XLSX, JPG'}
            </p>
          </div>

          {dupError ? (
            <div className="flex items-start gap-2 rounded-[var(--inner-radius)] border border-red-200 bg-red-50 p-2.5 text-[11px] text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>
                Duplicate blocked: <strong>{dupError.fileName}</strong> already exists on {dupError.matchedAppId}.
              </span>
            </div>
          ) : null}

          {currentDoc && (docs.length > 1 || mode === 'api') ? (
            <div className="mt-auto border-t border-[var(--doc-border)] pt-3">
              <HoldButton
                className="w-full"
                size="sm"
                holdTime={1200}
                resetAfter={900}
                icon={<Trash2 size={13} />}
                doneIcon={<Check size={13} />}
                doneLabel="Removed"
                onHold={async () => {
                  try {
                    await deleteDocument(activeApp.id, currentDoc.id)
                    setDocIndex(0)
                    setToast(`Removed ${currentDoc.file}.`)
                  } catch (err) {
                    setToast(err.message || 'Could not remove file.')
                  }
                }}
              >
                Hold to remove file
              </HoldButton>
            </div>
          ) : null}
        </div>

        {/* Center Pane: Document Preview + Laser Scan overlay while Gemini is running */}
        <div className="card flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn !p-1.5"
                aria-label="Zoom out"
                onClick={() => setZoom(z => Math.max(0.7, +(z - 0.15).toFixed(2)))}
              >
                <ZoomOut size={15} />
              </button>
              <button
                type="button"
                className="btn !p-1.5"
                aria-label="Zoom in"
                onClick={() => setZoom(z => Math.min(1.5, +(z + 0.15).toFixed(2)))}
              >
                <ZoomIn size={15} />
              </button>
              <button
                type="button"
                className="btn !p-1.5"
                aria-label="Rotate document"
                onClick={() => setRot(r => (r + 90) % 360)}
              >
                <RotateCw size={15} />
              </button>
              <span className="text-xs text-[var(--doc-muted)] tabular-nums">{Math.round(zoom * 100)}%</span>
            </div>

            {currentDoc ? (
              <div className="flex items-center gap-2">
                {currentDoc.fileUrl ? (
                  <a
                    href={currentDoc.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn !px-2.5 !py-1 !text-[11px]"
                  >
                    Open Original
                  </a>
                ) : null}
                <span className="rounded-full border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--doc-muted)]">
                  {currentDoc.file} · {currentDoc.size}
                </span>
              </div>
            ) : null}
          </div>

          <div
            style={{ '--sub-padding': '24px', '--sub-border': '1px', '--sub-default-radius': '8px' }}
            className="concentric-sub relative h-[28rem] overflow-auto border border-[var(--doc-border)] bg-[var(--doc-bg)] p-6"
          >
            {currentDoc ? (
              currentDoc.fileUrl ? (
                <div
                  className="concentric-scope relative mx-auto h-full w-full overflow-hidden border border-[var(--doc-border)] bg-[var(--doc-surface)] shadow-xs"
                  style={{
                    '--outer-radius': 'var(--sub-radius)',
                    '--container-padding': '0px',
                    '--border-width': '1px',
                    borderRadius: 'var(--sub-radius)',
                    transform: `scale(${zoom}) rotate(${rot}deg)`,
                    transformOrigin: 'center center',
                  }}
                >
                  {running ? <div className="docorg-laser-beam" aria-hidden="true" /> : null}
                  {currentDoc.mimeType?.startsWith('image/') ? (
                    <img src={currentDoc.fileUrl} alt={currentDoc.file} className="h-full w-full object-contain" />
                  ) : (
                    <iframe title={currentDoc.file} src={currentDoc.fileUrl} className="h-full w-full border-0" />
                  )}
                </div>
              ) : (
                <div
                  className="concentric-scope relative mx-auto min-h-[22rem] w-full max-w-xs space-y-3 border border-[var(--doc-border)] bg-[var(--doc-surface)] p-5 shadow-xs transition-transform duration-150"
                  style={{
                    '--outer-radius': 'var(--sub-radius)',
                    '--container-padding': '20px',
                    '--border-width': '1px',
                    '--inner-default-radius': '6px',
                    borderRadius: 'var(--sub-radius)',
                    transform: `scale(${zoom}) rotate(${rot}deg)`,
                    transformOrigin: 'top center',
                  }}
                >
                  {/* Laser scan sweeps ONLY while AI verification is running */}
                  {running ? <div className="docorg-laser-beam" aria-hidden="true" /> : null}

                  <div className="border-b border-[var(--doc-border)] pb-2 text-center">
                    <p className="text-sm font-semibold">{currentDoc.name}</p>
                    <p className="text-[11px] text-blue-600 dark:text-blue-400">{currentDoc.format}</p>
                  </div>

                  <div className="space-y-2">
                    {currentDoc.fields.map((f, i) => (
                      <button
                        key={f.label}
                        type="button"
                        onClick={() => setFieldIndex(i)}
                        className={`docorg-interactive block w-full rounded-[var(--inner-radius)] border p-2.5 text-left text-xs transition-colors ${
                          i === fieldIndex
                            ? 'border-blue-600 bg-blue-50/90 dark:border-blue-500 dark:bg-blue-950/50'
                            : 'border-[var(--doc-border)] bg-[var(--doc-surface-soft)] hover:border-blue-300'
                        }`}
                      >
                        <span className="block text-[11px] text-[var(--doc-muted)]">{f.label}</span>
                        <span className="font-semibold">{f.value}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )
            ) : (
              <p className="py-12 text-center text-sm text-[var(--doc-muted)]">No document selected.</p>
            )}
          </div>
        </div>

        {/* Right Pane: Extracted Fields, Checks, History & Human Final Decision */}
        <div className="card flex flex-col gap-3.5">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Extracted fields</h3>
            {running ? (
              <div className="space-y-2">
                <div className="docorg-skeleton h-12 w-full" />
                <div className="docorg-skeleton h-12 w-full" />
              </div>
            ) : currentDoc ? (
              <div className="space-y-2">
                {currentDoc.summary ? (
                  <p className="rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-2 text-xs text-[var(--doc-muted)]">
                    {currentDoc.summary}
                  </p>
                ) : null}
                {currentDoc.aiError ? (
                  <p className="rounded-[var(--inner-radius)] border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    {currentDoc.aiError}
                  </p>
                ) : null}
                <div className="space-y-1.5">
                  {currentDoc.fields.map((f, i) => (
                    <button
                      key={`${f.label}-${i}`}
                      type="button"
                      onClick={() => setFieldIndex(i)}
                      className={`docorg-interactive block w-full rounded-[var(--inner-radius)] border px-3 py-2 text-left text-xs transition-colors ${
                        i === fieldIndex
                          ? 'border-blue-600 bg-blue-50/80 dark:border-blue-500 dark:bg-blue-950/45'
                          : 'border-[var(--doc-border)] bg-[var(--doc-surface-soft)] hover:border-blue-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-[var(--doc-muted)]">
                        <span>{f.label}</span>
                        <span className="tabular-nums">{f.confidence}% · p.{f.page}</span>
                      </div>
                      <p className="mt-0.5 text-sm font-medium">{f.value}</p>
                    </button>
                  ))}
                </div>
                {currentDoc.subjects?.length > 0 ? (
                  <div className="rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] p-2.5 text-xs">
                    <p className="mb-1 text-[11px] font-medium text-[var(--doc-muted)]">Subject marks</p>
                    <div className="space-y-0.5">
                      {currentDoc.subjects.map((x, i) => (
                        <p key={i} className="flex justify-between text-[11px]">
                          <span>{x.name}</span>
                          <span className="font-medium tabular-nums">
                            {x.obtained}/{x.maximum}
                          </span>
                        </p>
                      ))}
                    </div>
                  </div>
                ) : null}
                {currentDoc.allFields?.length > 0 ? (
                  <details className="rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] p-2.5 text-[11px]">
                    <summary className="cursor-pointer font-medium">
                      Everything read from this document ({currentDoc.allFields.length})
                    </summary>
                    <div className="mt-2 max-h-48 space-y-1 overflow-y-auto pr-1">
                      {currentDoc.allFields.map((x, i) => (
                        <p key={i} className="break-words">
                          <span className="font-medium">{x.label}:</span> {x.value}{' '}
                          <span className="text-[var(--doc-muted)]">(page {x.page})</span>
                        </p>
                      ))}
                    </div>
                  </details>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="space-y-2 border-t border-[var(--doc-border)] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Verification checks</h3>
              {mode === 'api' && activeApp.aiVerified ? (
                <a className="btn !px-2.5 !py-1 !text-xs" href={`/api/applications/${activeApp.id}/report.pdf`} download>
                  Download PDF report
                </a>
              ) : null}
            </div>
            {running ? (
              <div className="space-y-2">
                <div className="docorg-skeleton h-10 w-full" />
                <div className="docorg-skeleton h-10 w-full" />
              </div>
            ) : (
              <div className="space-y-2">
                {activeApp.checks.map(c => (
                  <div key={c.id} className="rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{c.name}</span>
                      <Badge s={c.status} animateOutcome={justVerified} />
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--doc-muted)]">{c.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-[var(--doc-border)] pt-3">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-[var(--doc-muted)]">
              <History size={13} />
              <span>Audit log</span>
            </h3>
            <ul className="space-y-1.5 text-[11px]">
              {activeApp.history.slice(-3).map((item, i) => (
                <li key={i} className="flex items-start justify-between gap-2 text-[var(--doc-muted)]">
                  <span>
                    <strong className="font-medium text-[var(--doc-ink)]">{item.actor}:</strong> {item.action}
                  </span>
                  <span className="shrink-0 tabular-nums">{item.at.slice(11)}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Human Final Verdict */}
          <div className="mt-auto space-y-2 border-t border-[var(--doc-border)] pt-3">
            <div className="flex gap-2">
              <button
                type="button"
                disabled={running || (mode === 'api' && !activeApp.aiVerified)}
                onClick={() => setConfirmAction('Rejected')}
                className="btn flex-1 !border-red-200 !text-red-600 hover:!bg-red-50 dark:!border-red-900/60 dark:!text-red-400 dark:hover:!bg-red-950/40"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={running || (mode === 'api' && !activeApp.aiVerified)}
                onClick={() => setConfirmAction('Approved')}
                className="btn primary flex-1"
              >
                Approve
              </button>
            </div>
            <button
              type="button"
              onClick={() => advanceToNextInQueue(activeApp.id)}
              className="btn w-full !text-xs"
            >
              <span>Skip to next in queue</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* Final Human Verdict Confirmation Modal */}
      {confirmAction ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onKeyDown={e => e.key === 'Escape' && setConfirmAction(null)}
        >
          <div
            style={{ '--outer-radius': '18px', '--container-padding': '20px', '--inner-default-radius': '10px' }}
            className="card w-full max-w-sm space-y-3 shadow-xl"
          >
            <h3 className="text-base font-semibold">
              {confirmAction === 'Approved' ? 'Approve' : 'Reject'} {activeApp.name}?
            </h3>
            <p className="text-xs text-[var(--doc-muted)]">
              {activeApp.checks.some(c => c.status === 'Uncertain' || c.status === 'Not Verified')
                ? 'Note: Some issuer/verification checks are still marked Uncertain or Not Verified.'
                : 'This decision will be recorded in the verification audit log.'}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" autoFocus className="btn" onClick={() => setConfirmAction(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${confirmAction === 'Approved' ? 'primary' : '!border-red-600 !bg-red-600 !text-white'}`}
                onClick={() => applyHumanDecision(confirmAction, `Final human decision: ${confirmAction}`)}
              >
                Confirm {confirmAction === 'Approved' ? 'Approval' : 'Rejection'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Non-blocking Confirmation Toast */}
      {toast ? (
        <button
          type="button"
          role="status"
          onClick={() => setToast('')}
          className="fixed right-5 bottom-5 z-40 flex items-center gap-2 rounded-xl border border-blue-500/40 bg-[var(--doc-surface)] px-4 py-2.5 text-xs font-medium shadow-lg"
        >
          <span className="h-2 w-2 rounded-full bg-blue-600" />
          <span>{toast}</span>
          <span className="text-[var(--doc-muted)]">(dismiss)</span>
        </button>
      ) : null}
    </div>
  )
}
