import { useCallback, useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { authApi } from '../services/api'

const DEMO_TEAM = [
  { name: 'Priya Nair', focus: 'Scholarships & Financial Checks' },
  { name: 'Arjun Mehta', focus: 'Academic Transcripts & Eligibility' },
  { name: 'Gemini AI Agent', focus: 'PDF Extraction & Cross-Document Rules' },
]

export default function Team() {
  const { mode } = useApp()
  const [users, setUsers] = useState([])
  const [msg, setMsg] = useState('')
  const isApi = mode === 'api'

  const loadUsers = useCallback(async () => {
    if (!isApi) return
    try {
      const list = await authApi.getUsers()
      setUsers(list)
    } catch (err) {
      setMsg(err.message || 'Could not load institution members.')
    }
  }, [isApi])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Team &amp; Mission</h1>
        <p className="text-sm text-[var(--doc-muted)]">
          AI coordinates extraction and rule checks, while institution team members make every final decision.
        </p>
      </div>

      {msg ? (
        <p className="rounded-[var(--inner-radius,10px)] border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300">
          {msg}
        </p>
      ) : null}

      {isApi ? (
        <div className="grid gap-3 md:grid-cols-3">
          {users.map(member => (
            <div key={member.email} className="card space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-[var(--inner-radius)] bg-[var(--doc-tint)] text-blue-600 dark:text-blue-400">
                  <Users size={17} />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold">{member.name}</h2>
                  <p className="truncate text-xs text-[var(--doc-muted)]">{member.email}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {DEMO_TEAM.map(member => (
            <div key={member.name} className="card space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-[var(--inner-radius)] bg-[var(--doc-tint)] text-blue-600 dark:text-blue-400">
                  <Users size={17} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">{member.name}</h2>
                  <p className="text-xs text-[var(--doc-muted)]">{member.focus}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
