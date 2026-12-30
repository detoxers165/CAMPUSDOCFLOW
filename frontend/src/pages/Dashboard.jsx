import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, BarChart3, CheckCircle2, Clock, FileCheck2, Files, ShieldAlert } from 'lucide-react'
import ActivityRibbon from '../components/ActivityRibbon'
import Badge from '../components/Badge'
import CountNumber from '../components/CountNumber'
import { useApp } from '../context/AppContext'

export default function Dashboard() {
  const { applications, queueApplications, monthlyActivity, kpis, initialLoading, setSelectedQueueId, user } = useApp()
  const navigate = useNavigate()

  const topQueueItem = queueApplications[0]
  const recentApps = applications.slice(0, 5)

  const cards = [
    { label: 'Total applications', value: kpis.total, icon: Files, tone: 'bg-[var(--doc-tint)] text-blue-600 dark:text-blue-400' },
    { label: 'Pending verification', value: kpis.pending, icon: Clock, tone: 'bg-[var(--doc-tint)] text-blue-600 dark:text-blue-400' },
    { label: 'Ready for review', value: kpis.ready, icon: FileCheck2, tone: 'bg-[var(--doc-tint)] text-blue-600 dark:text-blue-400' },
    { label: 'Approved', value: kpis.approved, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' },
  ]

  const openInQueue = id => {
    setSelectedQueueId(id)
    navigate('/verification')
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-[var(--doc-muted)]">
          {user.institution} · {new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}
        </p>
      </div>

      {/* KPI Row with Skeleton Placeholder on initial mount */}
      {initialLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="card space-y-3">
              <div className="docorg-skeleton h-4 w-28" />
              <div className="docorg-skeleton h-8 w-20" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {cards.map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className="card flex items-start justify-between gap-2">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[var(--doc-muted)] sm:text-sm">{label}</p>
                <p className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  <CountNumber value={value} />
                </p>
              </div>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--inner-radius)] ${tone}`}>
                <Icon size={18} />
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Activity Graph + Next in Live Queue */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {monthlyActivity.length > 0 ? (
            <ActivityRibbon
              label="Application activity"
              unit="applications"
              data={monthlyActivity}
              color="#2563eb"
              height={155}
              width="100%"
            />
          ) : (
            <div className="card flex h-full min-h-[260px] flex-col justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <BarChart3 size={16} className="text-blue-600 dark:text-blue-400" />
                <span>Application activity</span>
              </div>
              <div className="my-auto py-8 text-center">
                <p className="text-sm font-medium">No application activity yet</p>
                <p className="mt-1 text-xs text-[var(--doc-muted)]">
                  Create or upload your first application to start tracking monthly submissions.
                </p>
              </div>
              <div className="text-xs text-[var(--doc-muted)] tabular-nums">0 applications recorded</div>
            </div>
          )}
        </div>

        <div className="card flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Next in Verification Queue</h2>
              {topQueueItem?.priority === 'High' ? <Badge s="High" /> : null}
            </div>

            {topQueueItem ? (
              <div className="card-soft space-y-2 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{topQueueItem.name}</span>
                  <span className="text-xs text-[var(--doc-muted)] tabular-nums">{topQueueItem.displayId || topQueueItem.id}</span>
                </div>
                <p className="text-xs text-[var(--doc-muted)] tabular-nums">
                  {topQueueItem.type} · {topQueueItem.docs.length} document(s) · {topQueueItem.date}
                </p>
                <div className="pt-1">
                  <Badge s={topQueueItem.status} />
                </div>
              </div>
            ) : (
              <p className="text-sm text-[var(--doc-muted)]">All queued applications have been reviewed.</p>
            )}

            <div className="flex items-center justify-between rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 text-[var(--doc-muted)]">
                <ShieldAlert size={14} className="text-blue-600 dark:text-blue-400" />
                Duplicates blocked
              </span>
              <span className="font-semibold tabular-nums">
                <CountNumber value={kpis.duplicatesBlocked} />
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {topQueueItem ? (
              <button type="button" onClick={() => openInQueue(topQueueItem.id)} className="btn primary w-full">
                <span>Open Verification Queue</span>
                <ArrowRight size={15} />
              </button>
            ) : (
              <Link to="/applications" className="btn w-full">
                View all applications
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Recent Applications */}
      <div className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Recent applications</h2>
          <Link to="/applications" className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
            View all
          </Link>
        </div>

        {initialLoading ? (
          <div className="space-y-2.5">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="docorg-skeleton h-11 w-full" />
            ))}
          </div>
        ) : (
          <div className="divide-y divide-[var(--doc-border)]">
            {recentApps.map(a => (
              <button
                key={a.id}
                type="button"
                onClick={() => openInQueue(a.id)}
                className="docorg-interactive grid w-full grid-cols-[1fr_auto] items-center gap-3 rounded-[var(--inner-radius)] px-2.5 py-2.5 text-left text-sm transition-colors hover:bg-[var(--doc-surface-soft)] md:grid-cols-[2fr_1fr_1fr_1fr_auto]"
              >
                <div>
                  <span className="font-medium">{a.name}</span>
                  <p className="text-xs text-[var(--doc-muted)] tabular-nums">{a.displayId || a.id}</p>
                </div>
                <span className="text-xs text-[var(--doc-muted)] max-md:hidden">{a.type}</span>
                <span className="text-xs text-[var(--doc-muted)] tabular-nums max-md:hidden">{a.date}</span>
                <span className="text-xs text-[var(--doc-muted)] max-md:hidden">{a.reviewer}</span>
                <Badge s={a.status} />
              </button>
            ))}
            {recentApps.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--doc-muted)]">
                No applications yet. Click Upload Docs above to create one.
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
