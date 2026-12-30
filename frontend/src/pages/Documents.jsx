import { useNavigate } from 'react-router-dom'
import { FileText, ExternalLink } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { KNOWN_DOCUMENTS } from '../services/api'

export default function Documents() {
  const { applications, setSelectedQueueId } = useApp()
  const navigate = useNavigate()

  const uploadedRows = applications.flatMap(app => app.docs.map(doc => ({ app, doc })))

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Known Documents</h1>
        <p className="text-sm text-[var(--doc-muted)]">
          Supported document templates and live uploaded files across applications.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {KNOWN_DOCUMENTS.map(doc => (
          <div key={doc.id} className="card space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-[var(--inner-radius)] bg-[var(--doc-tint)] text-blue-600 dark:text-blue-400">
                  <FileText size={18} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">{doc.title}</h2>
                  <p className="text-xs text-[var(--doc-muted)]">{doc.processor}</p>
                </div>
              </div>
              <div className="flex gap-1">
                {doc.formats.map(fmt => (
                  <span
                    key={fmt}
                    className="rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-2 py-0.5 text-[11px] font-medium"
                  >
                    {fmt}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <p className="font-medium text-[var(--doc-muted)]">Extracted fields:</p>
              <div className="flex flex-wrap gap-1.5">
                {doc.requiredFields.map(field => (
                  <span
                    key={field}
                    className="rounded-full bg-[var(--doc-tint)] px-2.5 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300"
                  >
                    {field}
                  </span>
                ))}
              </div>
            </div>

            <p className="border-t border-[var(--doc-border)] pt-2 text-xs text-[var(--doc-muted)]">
              Rules are set per application type in Workflow Builder.
            </p>
          </div>
        ))}
      </div>

      <div className="card space-y-3">
        <h2 className="text-sm font-semibold">Uploaded Files ({uploadedRows.length})</h2>
        <div className="divide-y divide-[var(--doc-border)]">
          {uploadedRows.map(({ app, doc }) => (
            <div
              key={doc.id}
              onClick={() => {
                setSelectedQueueId(app.id)
                navigate('/verification')
              }}
              className="docorg-interactive flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-[var(--inner-radius)] px-2 py-2.5 text-xs transition-colors hover:bg-[var(--doc-surface-soft)]"
            >
              <div>
                <span className="font-medium">{doc.file}</span>
                <p className="text-[11px] text-[var(--doc-muted)]">
                  {app.name} ({app.displayId || app.id}) · {doc.format}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {doc.duplicate ? (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    Possible duplicate
                  </span>
                ) : null}
                {doc.fileUrl ? (
                  <a
                    href={doc.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={e => e.stopPropagation()}
                    className="btn !px-2 !py-1 !text-[11px]"
                  >
                    <ExternalLink size={12} />
                    <span>Open</span>
                  </a>
                ) : null}
              </div>
            </div>
          ))}
          {uploadedRows.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--doc-muted)]">No uploaded documents yet.</p>
          ) : null}
        </div>
      </div>
    </div>
  )
}
