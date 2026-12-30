import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  INITIAL_APPLICATIONS,
  MONTHLY_ACTIVITY,
  authApi,
  backendApi,
  normalizeBackendApp,
} from '../services/api'

const AppContext = createContext(null)

const BASELINE_COUNTS = {
  totalOffset: 888,
  pendingOffset: 60,
  readyOffset: 26,
  approvedOffset: 711,
  duplicatesBlocked: 14,
}

const DEMO_USER = {
  name: 'Priya Nair',
  email: 'priya.nair@northfield.edu',
  institution: 'Northfield University',
}

function nowStamp() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function inferFormat(filename) {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.docx') || lower.endsWith('.doc')) return 'DOCX · MarkItDown'
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) return 'XLSX · MarkItDown'
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'Image · Gemini Vision'
  return 'PDF · Gemini API'
}

const WORKFLOW_BY_CATEGORY = {
  Scholarship: 'scholarship',
  Admission: 'admission',
  Employment: 'onboarding',
  General: 'general',
}

export function AppProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('docorg-theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })

  const [mode, setMode] = useState('demo') // 'api' | 'demo'
  const [authChecked, setAuthChecked] = useState(false)
  const [user, setUser] = useState(DEMO_USER)
  const [showAuthScreen, setShowAuthScreen] = useState(false)
  const [apiHealth, setApiHealth] = useState({ ok: false, mode: 'mock' })

  const [applications, setApplications] = useState(INITIAL_APPLICATIONS)
  const [demoMonthlyActivity, setDemoMonthlyActivity] = useState(MONTHLY_ACTIVITY)
  const [selectedQueueId, setSelectedQueueId] = useState('CDF-2041')
  const [duplicatesBlocked, setDuplicatesBlocked] = useState(BASELINE_COUNTS.duplicatesBlocked)
  const [initialLoading, setInitialLoading] = useState(true)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    try {
      localStorage.setItem('docorg-theme', theme)
    } catch {
      // Ignore storage access errors
    }
  }, [theme])

  const loadBackendApps = useCallback(async () => {
    const [rawApps, health] = await Promise.all([backendApi.getApplications(), backendApi.health()])
    setApiHealth(health)
    const normalized = rawApps.map(normalizeBackendApp)
    setApplications(normalized)
    if (normalized.length > 0) {
      setSelectedQueueId(curr => (normalized.some(a => a.id === curr) ? curr : normalized[0].id))
    }
  }, [])

  // Detect whether the Express backend is reachable and whether a session cookie already exists
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const health = await backendApi.health()
        if (!active) return
        setApiHealth(health)
        try {
          const me = await authApi.me()
          if (!active) return
          setUser(me)
          setMode('api')
          setShowAuthScreen(false)
          await loadBackendApps()
        } catch {
          // Backend is online and user is not signed in yet -> show Login Page first
          if (!active) return
          setMode('demo')
          setShowAuthScreen(true)
        }
      } catch {
        if (!active) return
        setApiHealth({ ok: false, mode: 'offline' })
        setMode('demo')
      } finally {
        if (active) {
          setAuthChecked(true)
          window.setTimeout(() => setInitialLoading(false), 320)
        }
      }
    })()
    return () => {
      active = false
    }
  }, [loadBackendApps])

  // Poll backend periodically when signed into live API mode
  useEffect(() => {
    if (mode !== 'api') return undefined
    const id = window.setInterval(() => {
      loadBackendApps().catch(err => {
        if (err.status === 401) {
          setMode('demo')
          setUser(DEMO_USER)
          setShowAuthScreen(true)
        }
      })
    }, 6000)
    return () => window.clearInterval(id)
  }, [mode, loadBackendApps])

  const handleAuthenticated = useCallback(
    async authedUser => {
      setUser(authedUser)
      setMode('api')
      setShowAuthScreen(false)
      await loadBackendApps()
    },
    [loadBackendApps]
  )

  const logout = useCallback(async () => {
    if (mode === 'api') {
      await authApi.logout().catch(() => {})
      setApplications(INITIAL_APPLICATIONS)
      setSelectedQueueId('CDF-2041')
    }
    setUser(DEMO_USER)
    setMode('demo')
    setShowAuthScreen(true)
  }, [mode])

  const queueApplications = useMemo(() => {
    const order = { High: 0, Normal: 1, Low: 2 }
    const activeStatuses = new Set(['Ready for Review', 'Submitted', 'Processing', 'Needs Information', 'Draft'])
    return [...applications].sort((a, b) => {
      const aActive = activeStatuses.has(a.status) ? 0 : 1
      const bActive = activeStatuses.has(b.status) ? 0 : 1
      if (aActive !== bActive) return aActive - bActive
      const pDiff = (order[a.priority] ?? 1) - (order[b.priority] ?? 1)
      if (pDiff !== 0) return pDiff
      return b.date.localeCompare(a.date)
    })
  }, [applications])

  const monthlyActivity = useMemo(() => {
    if (mode === 'demo') return demoMonthlyActivity
    if (!applications.length) return []
    const counts = new Map()
    for (const app of applications) {
      const ym = (app.date || new Date().toISOString().slice(0, 10)).slice(0, 7)
      counts.set(ym, (counts.get(ym) || 0) + 1)
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([ym, value]) => ({
        label: new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        value,
      }))
  }, [applications, demoMonthlyActivity, mode])

  const kpis = useMemo(() => {
    const pending = applications.filter(
      a => a.status === 'Submitted' || a.status === 'Processing' || a.status === 'Draft'
    ).length
    const ready = applications.filter(a => a.status === 'Ready for Review' || a.status === 'Needs Information').length
    const approved = applications.filter(a => a.status === 'Approved').length
    const rejected = applications.filter(a => a.status === 'Rejected').length
    const duplicateDocs = applications.reduce(
      (sum, app) => sum + (app.docs?.filter(d => d.duplicate).length || 0),
      0
    )

    if (mode === 'api') {
      return {
        total: applications.length,
        pending,
        ready,
        approved,
        rejectedCount: rejected,
        duplicatesBlocked: duplicateDocs,
        activeQueueCount: pending + ready,
      }
    }

    return {
      total: BASELINE_COUNTS.totalOffset + applications.length,
      pending: BASELINE_COUNTS.pendingOffset + pending,
      ready: BASELINE_COUNTS.readyOffset + ready,
      approved: BASELINE_COUNTS.approvedOffset + approved,
      rejectedCount: 38 + rejected,
      duplicatesBlocked,
      activeQueueCount: pending + ready,
    }
  }, [applications, duplicatesBlocked, mode])

  const checkDuplicateFiles = useCallback(
    files => {
      for (const file of files) {
        const lower = file.name.toLowerCase()
        for (const app of applications) {
          const hit = app.docs.find(d => d.file.toLowerCase() === lower)
          if (hit) {
            return {
              fileName: file.name,
              matchedAppId: app.displayId || app.id,
              matchedApplicant: app.name,
            }
          }
        }
      }
      return null
    },
    [applications]
  )

  const addApplication = useCallback(
    async ({ name, email = 'applicant@example.edu', referenceNumber = '', type, files, priority = 'High' }) => {
      if (mode === 'api') {
        try {
          const created = await backendApi.createApplication({
            applicantName: name.trim(),
            email: email.trim(),
            workflow: WORKFLOW_BY_CATEGORY[type] || 'admission',
            referenceNumber: referenceNumber.trim(),
          })
          let finalRaw = created
          if (files.length > 0) {
            const uploaded = await backendApi.uploadDocuments(created.id, files)
            finalRaw = uploaded.application
            // Start AI verification straight away. A failure here must not undo the upload.
            try {
              if ((await backendApi.health()).mode === 'gemini') finalRaw = await backendApi.verifyApplication(created.id)
            } catch (err) {
              console.error('Automatic verification failed:', err.message)
            }
          }
          const normalized = normalizeBackendApp(finalRaw)
          await loadBackendApps()
          setSelectedQueueId(normalized.id)
          const dupDoc = normalized.docs.find(d => d.duplicate)
          return {
            ok: true,
            application: normalized,
            warning: dupDoc ? `Duplicate SHA-256 detected for ${dupDoc.file}.` : null,
          }
        } catch (err) {
          return { ok: false, error: err.message }
        }
      }

      const duplicate = checkDuplicateFiles(files)
      if (duplicate) {
        setDuplicatesBlocked(n => n + 1)
        return { ok: false, duplicate }
      }

      const numericIds = applications
        .map(a => Number.parseInt(String(a.id).replace(/\D/g, ''), 10))
        .filter(n => !Number.isNaN(n))
      const nextNum = (numericIds.length ? Math.max(...numericIds) : 2041) + 1
      const newId = referenceNumber.trim() || `CDF-${nextNum}`
      const today = new Date().toISOString().slice(0, 10)

      const docs = files.map((file, idx) => ({
        id: `doc-${nextNum}-${idx + 1}`,
        name: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
        file: file.name,
        format: inferFormat(file.name),
        hash: `sha256:${Math.random().toString(16).slice(2, 8)}-${file.name.slice(0, 8)}`,
        size: `${Math.max(24, Math.round(file.size / 1024))} KB`,
        fields: [
          { label: 'Applicant name', value: name, confidence: 97, page: 1 },
          { label: 'Category', value: type, confidence: 95, page: 1 },
          { label: 'Source file', value: file.name, confidence: 99, page: 1 },
        ],
      }))

      const newApp = {
        id: newId,
        displayId: newId,
        name: name.trim(),
        email,
        type,
        workflow: WORKFLOW_BY_CATEGORY[type] || 'admission',
        date: today,
        reviewer: user.name,
        status: 'Submitted',
        priority,
        aiVerified: false,
        aiSummary: 'Uploaded and parsed. Ready to run Gemini AI verification.',
        docs,
        checks: [
          {
            id: `chk-${nextNum}-1`,
            name: 'Duplicate upload detection',
            status: 'Passed',
            detail: 'No duplicate file signature found in repository.',
          },
          {
            id: `chk-${nextNum}-2`,
            name: 'AI Verification pending',
            status: 'Not Verified',
            detail: 'Send to Gemini AI Agent from the Verification Queue.',
          },
        ],
        history: [{ at: nowStamp(), actor: 'System', action: `Created ${newId} with ${docs.length} document(s)` }],
      }

      setApplications(prev => [newApp, ...prev])
      setDemoMonthlyActivity(prev =>
        prev.map((item, idx) => (idx === prev.length - 1 ? { ...item, value: item.value + 1 } : item))
      )
      setSelectedQueueId(newId)
      return { ok: true, application: newApp }
    },
    [applications, checkDuplicateFiles, loadBackendApps, mode, user.name]
  )

  const completeAiVerification = useCallback(
    async id => {
      if (mode === 'api') {
        const updatedRaw = await backendApi.verifyApplication(id)
        const normalized = normalizeBackendApp(updatedRaw)
        setApplications(prev => prev.map(a => (a.id === id ? normalized : a)))
        return normalized
      }

      setApplications(prev =>
        prev.map(app => {
          if (app.id !== id) return app
          const hasMismatch = app.id === 'CDF-2039'
          const updatedChecks = [
            {
              id: `chk-${id}-dup`,
              name: 'Duplicate upload detection',
              status: 'Passed',
              detail: 'Zero duplicate hashes matched across institution records.',
            },
            {
              id: `chk-${id}-name`,
              name: 'Cross-document name match',
              status: 'Passed',
              detail: `“${app.name}” verified across all ${app.docs.length} uploaded document(s).`,
            },
            {
              id: `chk-${id}-rule`,
              name: `${app.type} eligibility rules`,
              status: hasMismatch ? 'Failed' : 'Passed',
              detail: hasMismatch
                ? 'Receipt total differs from approved institutional schedule.'
                : 'All extracted fields comply with active institution rules.',
            },
            {
              id: `chk-${id}-issuer`,
              name: 'Issuer authenticity',
              status: 'Uncertain',
              detail: 'No live issuer registry attached. Human reviewer sign-off required.',
            },
          ]
          return {
            ...app,
            aiVerified: true,
            status: hasMismatch ? 'Needs Information' : 'Ready for Review',
            aiSummary: `Gemini API + MarkItDown completed analysis across ${app.docs.length} file(s). Ready for final human verdict.`,
            checks: updatedChecks,
            history: [
              ...app.history,
              { at: nowStamp(), actor: 'Gemini AI Agent', action: 'Completed automated verification & report' },
            ],
          }
        })
      )
      return null
    },
    [mode]
  )

  const updateApplicationStatus = useCallback(
    async (id, status, note) => {
      if (mode === 'api') {
        const decisionMap = {
          Approved: 'approved',
          Rejected: 'rejected',
          'Needs Information': 'request_information',
        }
        const decision = decisionMap[status]
        if (!decision) return
        const updatedRaw = await backendApi.decideApplication(id, decision, note || '')
        const normalized = normalizeBackendApp(updatedRaw)
        setApplications(prev => prev.map(a => (a.id === id ? normalized : a)))
        return
      }

      setApplications(prev =>
        prev.map(app =>
          app.id === id
            ? {
                ...app,
                status,
                reviewer: user.name,
                history: [
                  ...app.history,
                  { at: nowStamp(), actor: user.name, action: note || `Updated status to ${status}` },
                ],
              }
            : app
        )
      )
    },
    [mode, user.name]
  )

  const togglePriority = useCallback(id => {
    setApplications(prev =>
      prev.map(app => (app.id === id ? { ...app, priority: app.priority === 'High' ? 'Normal' : 'High' } : app))
    )
  }, [])

  const deleteDocument = useCallback(
    async (appId, docId) => {
      if (mode === 'api') {
        const updatedRaw = await backendApi.deleteDocument(appId, docId)
        const normalized = normalizeBackendApp(updatedRaw)
        setApplications(prev => prev.map(a => (a.id === appId ? normalized : a)))
        return
      }

      setApplications(prev =>
        prev.map(app => {
          if (app.id !== appId) return app
          const removed = app.docs.find(d => d.id === docId)
          const nextDocs = app.docs.filter(d => d.id !== docId)
          return {
            ...app,
            docs: nextDocs,
            history: [
              ...app.history,
              {
                at: nowStamp(),
                actor: user.name,
                action: `Removed document ${removed ? removed.file : docId}`,
              },
            ],
          }
        })
      )
    },
    [mode, user.name]
  )

  const deleteApplication = useCallback(
    async appId => {
      if (mode === 'api') {
        await backendApi.deleteApplication(appId)
        await loadBackendApps()
        return
      }

      setApplications(prev => {
        const next = prev.filter(a => a.id !== appId)
        if (selectedQueueId === appId && next.length > 0) {
          setSelectedQueueId(next[0].id)
        }
        return next
      })
    },
    [loadBackendApps, mode, selectedQueueId]
  )

  const addDocumentsToApplication = useCallback(
    async (appId, files) => {
      if (mode === 'api') {
        try {
          const uploaded = await backendApi.uploadDocuments(appId, files)
          let raw = uploaded.application
          try {
            if ((await backendApi.health()).mode === 'gemini') raw = await backendApi.verifyApplication(appId)
          } catch (err) {
            console.error('Automatic verification failed:', err.message)
          }
          const normalized = normalizeBackendApp(raw)
          setApplications(prev => prev.map(a => (a.id === appId ? normalized : a)))
          return { ok: true }
        } catch (err) {
          return { ok: false, error: err.message }
        }
      }

      const duplicate = checkDuplicateFiles(files)
      if (duplicate) {
        setDuplicatesBlocked(n => n + 1)
        return { ok: false, duplicate }
      }
      setApplications(prev =>
        prev.map(app => {
          if (app.id !== appId) return app
          const added = files.map((file, i) => ({
            id: `doc-${appId}-${Date.now()}-${i}`,
            name: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
            file: file.name,
            format: inferFormat(file.name),
            hash: `sha256:${Math.random().toString(16).slice(2, 8)}`,
            size: `${Math.max(18, Math.round(file.size / 1024))} KB`,
            fields: [
              { label: 'Applicant name', value: app.name, confidence: 96, page: 1 },
              { label: 'File source', value: file.name, confidence: 99, page: 1 },
            ],
          }))
          return {
            ...app,
            docs: [...app.docs, ...added],
            aiVerified: false,
            status: 'Processing',
            history: [
              ...app.history,
              { at: nowStamp(), actor: user.name, action: `Added ${added.length} document(s)` },
            ],
          }
        })
      )
      return { ok: true }
    },
    [checkDuplicateFiles, mode, user.name]
  )

  const value = {
    theme,
    setTheme,
    mode,
    authChecked,
    showAuthScreen,
    setShowAuthScreen,
    user,
    apiHealth,
    handleAuthenticated,
    logout,
    applications,
    queueApplications,
    monthlyActivity,
    selectedQueueId,
    setSelectedQueueId,
    kpis,
    initialLoading,
    addApplication,
    completeAiVerification,
    updateApplicationStatus,
    togglePriority,
    deleteDocument,
    deleteApplication,
    addDocumentsToApplication,
    reloadApplications: loadBackendApps,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
