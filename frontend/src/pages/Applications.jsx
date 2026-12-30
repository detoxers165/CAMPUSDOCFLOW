import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpDown, ArrowRight, Plus, Trash2, Check } from 'lucide-react'
import Badge from '../components/Badge'
import HoldButton from '../components/HoldButton'
import SearchInput from '../components/SearchInput'
import { useApp } from '../context/AppContext'

export default function Applications({ onOpenUpload }) {
  const { applications, initialLoading, setSelectedQueueId, deleteApplication } = useApp()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [newest, setNewest] = useState(true)
  const [expandedId, setExpandedId] = useState(null)
  const navigate = useNavigate()

  const statuses = useMemo(() => ['All', ...new Set(applications.map(a => a.status))], [applications])
  const categories = useMemo(() => ['All', ...new Set(applications.map(a => a.type))], [applications])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return applications
      .filter(
        a =>
          (statusFilter === 'All' || a.status === statusFilter) &&
          (categoryFilter === 'All' || a.type === categoryFilter) &&
          (!q || `${a.name} ${a.id} ${a.displayId || ''} ${a.type}`.toLowerCase().includes(q))
      )
      .sort((a, b) => (newest ? -1 : 1) * a.date.localeCompare(b.date))
  }, [applications, query, statusFilter, categoryFilter, newest])

  const openInQueue = id => {
    setSelectedQueueId(id)
    navigate('/verification')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Applications</h1>
          <p className="text-sm text-[var(--doc-muted)]">
            Search by application ID or name, filter by category or status, and open items in the queue.
          </p>
        </div>

        <button type="button" onClick={onOpenUpload} className="btn primary">
          <Plus size={16} />
          <span>New Application</span>
        </button>
      </div>

      <div className="card space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            className="min-w-[230px] flex-1"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search by application ID (CDF-2041) or name…"
          />

          <select
            className="btn"
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
          >
            {categories.map(c => (
              <option key={c} value={c}>
                {c === 'All' ? 'All categories' : c}
              </option>
            ))}
          </select>

          <select
            className="btn"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            {statuses.map(s => (
              <option key={s} value={s}>
                {s === 'All' ? 'All statuses' : s}
              </option>
            ))}
          </select>

          <button type="button" className="btn" onClick={() => setNewest(v => !v)}>
            <ArrowUpDown size={14} />
            <span>{newest ? 'Newest first' : 'Oldest first'}</span>
          </button>
        </div>

        {initialLoading ? (
          <div className="space-y-2.5">
            {[0, 1, 2, 3, 4].map(i => (
              <div key={i} className="docorg-skeleton h-12 w-full" />
            ))}
          </div>
        ) : (
          <div className="divide-y divide-[var(--doc-border)]">
            {rows.map(app => {
              const isExpanded = expandedId === app.id
              return (
                <motion.div
                  key={app.id}
                  layout
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="py-2"
                >
                  <div
                    onClick={() => setExpandedId(isExpanded ? null : app.id)}
                    className="docorg-interactive grid cursor-pointer grid-cols-[1fr_auto] items-center gap-3 rounded-[var(--inner-radius)] px-2.5 py-2.5 text-sm transition-colors hover:bg-[var(--doc-surface-soft)] md:grid-cols-[2fr_1fr_1fr_1fr_auto]"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{app.name}</span>
                        {app.priority === 'High' ? <Badge s="High" /> : null}
                      </div>
                      <p className="text-xs text-[var(--doc-muted)] tabular-nums">
                        {app.displayId || app.id} · {app.docs.length} doc(s)
                      </p>
                    </div>
                    <span className="text-xs text-[var(--doc-muted)] max-md:hidden">{app.type}</span>
                    <span className="text-xs text-[var(--doc-muted)] tabular-nums max-md:hidden">{app.date}</span>
                    <span className="text-xs text-[var(--doc-muted)] max-md:hidden">{app.reviewer}</span>
                    <Badge s={app.status} />
                  </div>

                  {isExpanded ? (
                    <div
                      style={{ '--sub-padding': '12px', '--sub-border': '1px', '--sub-default-radius': '8px' }}
                      className="concentric-sub mx-2.5 mt-1 mb-2.5 flex flex-wrap items-center justify-between gap-3 border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] p-3 text-xs"
                    >
                      <div className="space-y-1">
                        <p className="font-medium text-[var(--doc-ink)]">Summary</p>
                        <p className="max-w-xl text-[var(--doc-muted)]">{app.aiSummary}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <HoldButton
                          size="sm"
                          holdTime={1200}
                          resetAfter={900}
                          icon={<Trash2 size={13} />}
                          doneIcon={<Check size={13} />}
                          doneLabel="Deleted"
                          onHold={() => deleteApplication(app.id)}
                        >
                          Hold to delete
                        </HoldButton>

                        <button
                          type="button"
                          className="btn primary !rounded-[var(--sub-radius)] !py-1.5 !text-xs"
                          onClick={() => openInQueue(app.id)}
                        >
                          <span>Inspect in Queue</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    </div>
                  ) : null}
                </motion.div>
              )
            })}
          </div>
        )}

        {!initialLoading && rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--doc-muted)]">
            No matching applications. Try clearing the search query or filters.
          </p>
        ) : null}
      </div>
    </div>
  )
}
