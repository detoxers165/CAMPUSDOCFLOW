import CountNumber from '../components/CountNumber'
import { useApp } from '../context/AppContext'

export default function Reports() {
  const { kpis, applications } = useApp()

  const totalOutcome = kpis.approved + kpis.rejectedCount + kpis.duplicatesBlocked || 1
  const rows = [
    {
      label: 'Approved applications',
      count: kpis.approved,
      pct: Math.round((kpis.approved / totalOutcome) * 100),
      bar: 'bg-emerald-500',
    },
    {
      label: 'Rejected applications',
      count: kpis.rejectedCount,
      pct: Math.round((kpis.rejectedCount / totalOutcome) * 100),
      bar: 'bg-red-500',
    },
    {
      label: 'Repeated / duplicate uploads blocked',
      count: kpis.duplicatesBlocked,
      pct: Math.round((kpis.duplicatesBlocked / totalOutcome) * 100),
      bar: 'bg-blue-600',
    },
  ]

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Report Analysis</h1>
        <p className="text-sm text-[var(--doc-muted)]">
          Live breakdown of approvals, rejections, and blocked duplicate uploads.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card space-y-1">
          <p className="text-xs font-medium text-[var(--doc-muted)]">Total Approved</p>
          <p className="text-3xl font-semibold text-emerald-600 dark:text-emerald-400">
            <CountNumber value={kpis.approved} />
          </p>
        </div>
        <div className="card space-y-1">
          <p className="text-xs font-medium text-[var(--doc-muted)]">Total Rejected</p>
          <p className="text-3xl font-semibold text-red-600 dark:text-red-400">
            <CountNumber value={kpis.rejectedCount} />
          </p>
        </div>
        <div className="card space-y-1">
          <p className="text-xs font-medium text-[var(--doc-muted)]">Repeated / Duplicate Files</p>
          <p className="text-3xl font-semibold text-blue-600 dark:text-blue-400">
            <CountNumber value={kpis.duplicatesBlocked} />
          </p>
        </div>
      </div>

      <div className="card space-y-4">
        <h2 className="text-sm font-semibold">Outcome Distribution</h2>
        <div className="space-y-3">
          {rows.map(r => (
            <div key={r.label} className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium">
                <span>{r.label}</span>
                <span className="tabular-nums text-[var(--doc-muted)]">
                  {r.count.toLocaleString()} ({r.pct}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--doc-tint)]">
                <div className={`h-full rounded-full ${r.bar} transition-all duration-300`} style={{ width: `${r.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-[var(--doc-muted)]">
          Active session queue holds {applications.length} tracked applications.
        </p>
      </div>
    </div>
  )
}
