import ThemeToggler from '../components/ThemeToggler'
import { useApp } from '../context/AppContext'

export default function Settings() {
  const { theme, setTheme, apiHealth, mode } = useApp()

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-[var(--doc-muted)]">
          Appearance preferences, database status, and document processing configuration.
        </p>
      </div>

      <div className="card flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">Theme Mode</h2>
          <p className="text-xs text-[var(--doc-muted)]">
            Switch between the white/light-blue theme and dark mode.
          </p>
        </div>
        <ThemeToggler theme={theme} onThemeChange={setTheme} variant="circle" duration={420} />
      </div>

      <div className="card space-y-2">
        <h2 className="text-sm font-semibold">Backend &amp; Database Status</h2>
        <div className="grid gap-2 text-xs sm:grid-cols-3">
          <div className="card-soft p-3">
            <p className="font-semibold text-blue-600 dark:text-blue-400">Database &amp; Storage</p>
            <p className="mt-0.5 text-[var(--doc-muted)]">
              {mode === 'api'
                ? `${apiHealth.database === 'supabase-postgres' ? 'Supabase Postgres' : 'Local JSON'} · ${
                    apiHealth.storage === 'supabase-storage' ? 'Supabase Storage' : 'Local Disk'
                  }`
                : 'Offline Demo Mode'}
            </p>
          </div>
          <div className="card-soft p-3">
            <p className="font-semibold text-blue-600 dark:text-blue-400">Gemini API</p>
            <p className="mt-0.5 text-[var(--doc-muted)]">
              Handles PDFs, scanned certificates, cross-document consistency, and verification reports.
            </p>
          </div>
          <div className="card-soft p-3">
            <p className="font-semibold text-blue-600 dark:text-blue-400">Microsoft MarkItDown</p>
            <p className="mt-0.5 text-[var(--doc-muted)]">
              Planned converter for DOCX, DOC, XLSX, and XLS uploads into Markdown prior to evaluation.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
