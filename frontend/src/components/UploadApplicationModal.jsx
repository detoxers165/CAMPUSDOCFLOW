import { useEffect, useRef, useState } from 'react'
import { X, UploadCloud, FileText, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import BouncingDots from './BouncingDots'

export default function UploadApplicationModal({ open, onClose, onCreated }) {
  const { addApplication, mode } = useApp()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [referenceNumber, setReferenceNumber] = useState('')
  const [type, setType] = useState('Scholarship')
  const [files, setFiles] = useState([])
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState(0)
  const [parsing, setParsing] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [duplicateAlert, setDuplicateAlert] = useState(null)
  const [shakeKey, setShakeKey] = useState(0)
  const fileInputRef = useRef(null)

  useEffect(() => {
    if (!open) {
      setDuplicateAlert(null)
      setErrorMsg('')
      setParsing(false)
      setProgress(0)
    }
  }, [open])

  useEffect(() => {
    if (!parsing || mode !== 'api') return undefined
    const timer = window.setInterval(() => {
      setProgress(prev => {
        if (prev >= 92) return prev
        return Math.min(92, prev + Math.max(1, Math.round((94 - prev) * 0.14)))
      })
    }, 450)
    return () => window.clearInterval(timer)
  }, [parsing, mode])

  if (!open) return null

  const handleFiles = incoming => {
    const list = Array.from(incoming || [])
    if (!list.length) return
    setDuplicateAlert(null)
    setErrorMsg('')
    setFiles(prev => [...prev, ...list])
  }

  const addDemoFiles = testKind => {
    setDuplicateAlert(null)
    setErrorMsg('')
    if (testKind === 'duplicate') {
      setName(n => n || 'Karan Malhotra')
      setEmail(em => em || 'karan.m@example.edu')
      setFiles([
        { name: 'income.pdf', size: 412000 },
        { name: 'marksheet_karan.pdf', size: 518000 },
      ])
    } else {
      setName(n => n || 'Aarav Verma')
      setEmail(em => em || 'aarav.verma@example.edu')
      setFiles([
        { name: 'aarav_income_cert.pdf', size: 445000 },
        { name: 'aarav_scores.xlsx', size: 112000 },
        { name: 'aarav_statement.docx', size: 96000 },
      ])
    }
  }

  const submit = async e => {
    e.preventDefault()
    if (!name.trim() || (!files.length && mode === 'demo') || parsing) return

    setDuplicateAlert(null)
    setErrorMsg('')
    setParsing(true)
    setProgress(25)

    if (mode === 'api') {
      setProgress(35)
      const result = await addApplication({
        name,
        email: email || `${name.trim().toLowerCase().replace(/\s+/g, '.')}@example.edu`,
        referenceNumber,
        type,
        files,
      })
      setParsing(false)
      setProgress(100)
      if (!result.ok) {
        setErrorMsg(result.error || 'Upload failed.')
        setShakeKey(k => k + 1)
        return
      }
      setName('')
      setEmail('')
      setReferenceNumber('')
      setFiles([])
      onCreated?.(result.application)
      onClose()
      return
    }

    const ticks = [45, 78, 100]
    ticks.forEach((pct, idx) => {
      window.setTimeout(async () => {
        setProgress(pct)
        if (idx === ticks.length - 1) {
          const result = await addApplication({
            name,
            email: email || `${name.trim().toLowerCase().replace(/\s+/g, '.')}@example.edu`,
            referenceNumber,
            type,
            files,
          })
          setParsing(false)
          if (!result.ok) {
            setDuplicateAlert(result.duplicate)
            setShakeKey(k => k + 1)
            return
          }
          setName('')
          setEmail('')
          setReferenceNumber('')
          setFiles([])
          onCreated?.(result.application)
          onClose()
        }
      }, (idx + 1) * 240)
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Upload new application"
      onKeyDown={e => e.key === 'Escape' && onClose()}
    >
      <div
        key={shakeKey}
        style={{ '--outer-radius': '18px', '--container-padding': '20px', '--inner-default-radius': '10px' }}
        className={`card w-full max-w-lg space-y-4 shadow-xl ${duplicateAlert || errorMsg ? 'docorg-shake' : ''}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">New Application &amp; Document Upload</h2>
            <p className="text-xs text-[var(--doc-muted)]">
              {mode === 'api'
                ? 'Creates a record on CampusDocFlow API and uploads PDF, JPG, or PNG files.'
                : 'PDFs route to Gemini API; DOCX & XLSX route through Microsoft MarkItDown.'}
            </p>
          </div>
          <button type="button" className="btn !p-1.5" aria-label="Close modal" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-medium">
              <span>Applicant Name</span>
              <input
                required
                minLength={2}
                className="w-full rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-2 text-sm outline-none focus:border-blue-500"
                placeholder="e.g. Aarav Verma"
                value={name}
                onChange={e => setName(e.target.value)}
              />
            </label>

            <label className="space-y-1 text-xs font-medium">
              <span>Applicant Email</span>
              <input
                type="email"
                required={mode === 'api'}
                className="w-full rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-2 text-sm outline-none focus:border-blue-500"
                placeholder="applicant@example.edu"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-medium">
              <span>Category</span>
              <select
                className="w-full rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-2.5 py-2 text-sm outline-none focus:border-blue-500"
                value={type}
                onChange={e => setType(e.target.value)}
              >
                <option>Scholarship</option>
                <option>Admission</option>
                <option>Employment</option>
                <option>General</option>
              </select>
            </label>

            <label className="space-y-1 text-xs font-medium">
              <span>Reference ID (opt.)</span>
              <input
                className="w-full rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-2 text-sm outline-none focus:border-blue-500"
                placeholder="ADM-2026-001"
                value={referenceNumber}
                onChange={e => setReferenceNumber(e.target.value)}
              />
            </label>
          </div>

          {/* Drag-and-drop area: scale & border shift ONLY while dragging over */}
          <div
            onDragOver={e => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => {
              e.preventDefault()
              setDragging(false)
              handleFiles(e.dataTransfer.files)
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-[var(--inner-radius)] border-2 border-dashed p-5 text-center transition-all duration-150 ${
              dragging
                ? 'scale-[1.01] border-blue-500 bg-blue-50/90 dark:bg-blue-950/40'
                : 'border-[var(--doc-border-strong)] bg-[var(--doc-surface-soft)] hover:border-blue-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={mode === 'api' ? '.pdf,.png,.jpg,.jpeg' : '.pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx'}
              className="hidden"
              onChange={e => handleFiles(e.target.files)}
            />
            <UploadCloud size={26} className="mx-auto mb-2 text-blue-600 dark:text-blue-400" />
            <p className="text-sm font-medium">
              {mode === 'api' ? 'Drop PDF, JPG, or PNG documents here' : 'Drop PDF, DOCX, XLSX, or image documents here'}
            </p>
            <p className="mt-0.5 text-xs text-[var(--doc-muted)]">or click to browse files</p>
          </div>

          {mode === 'demo' ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[var(--doc-muted)]">Quick test:</span>
              <button type="button" className="btn !px-2.5 !py-1 !text-xs" onClick={() => addDemoFiles('clean')}>
                <FileText size={12} className="text-blue-600" />
                Sample PDF + XLSX + DOCX
              </button>
              <button type="button" className="btn !px-2.5 !py-1 !text-xs" onClick={() => addDemoFiles('duplicate')}>
                <AlertTriangle size={12} className="text-amber-600" />
                Test duplicate upload
              </button>
            </div>
          ) : null}

          {files.length > 0 ? (
            <div className="space-y-1.5">
              {files.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  style={{ '--sub-padding': '6px', '--sub-border': '1px', '--sub-default-radius': '6px' }}
                  className="concentric-sub flex items-center justify-between border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-1.5 text-xs"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <FileText size={14} className="text-blue-600 dark:text-blue-400" />
                    {f.name}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="rounded-[var(--sub-radius)] bg-[var(--doc-tint)] px-1.5 py-0.5 text-[11px] text-blue-700 dark:text-blue-300">
                      {/\.(docx?|xlsx?)$/i.test(f.name) ? 'MarkItDown' : 'Gemini API'}
                    </span>
                    <button
                      type="button"
                      className="text-[var(--doc-muted)] hover:text-red-600"
                      aria-label={`Remove ${f.name}`}
                      onClick={() => setFiles(prev => prev.filter((_, i) => i !== idx))}
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {parsing ? (
            <div className="space-y-1.5 rounded-[var(--inner-radius)] border border-blue-200 bg-blue-50/70 p-3 text-xs dark:border-blue-800 dark:bg-blue-950/35">
              <div className="flex items-center justify-between font-medium text-blue-700 dark:text-blue-300">
                <span>
                  {progress >= 70
                    ? 'Scanning & verifying documents with AI…'
                    : 'Checking duplicates & uploading documents…'}
                </span>
                <span className="tabular-nums">{progress}%</span>
              </div>
              <BouncingDots count={24} duration={1.4} label="Uploading and scanning documents" />
            </div>
          ) : null}

          {duplicateAlert ? (
            <div className="flex items-start gap-2.5 rounded-[var(--inner-radius)] border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Duplicate upload blocked</p>
                <p className="mt-0.5">
                  <strong>{duplicateAlert.fileName}</strong> matches an existing upload on{' '}
                  <strong>
                    {duplicateAlert.matchedAppId} ({duplicateAlert.matchedApplicant})
                  </strong>
                  . Remove the duplicate file or replace it before queuing.
                </p>
              </div>
            </div>
          ) : null}

          {errorMsg ? (
            <div className="flex items-start gap-2.5 rounded-[var(--inner-radius)] border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-[var(--doc-border)] pt-3">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim() || (!files.length && mode === 'demo') || parsing}
              className="btn primary"
            >
              <CheckCircle2 size={15} />
              <span>{parsing ? 'Processing…' : 'Upload & Add to Queue'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
