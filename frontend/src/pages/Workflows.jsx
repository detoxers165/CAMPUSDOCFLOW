import { useEffect, useState } from 'react'
import { Workflow, Check } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { backendApi, INSTITUTION_RULES } from '../services/api'

const FIELD_LABELS = { name: 'Name', dateOfBirth: 'Date of birth', fatherName: "Father's name" }

export default function Workflows() {
  const { mode } = useApp()
  const [rules, setRules] = useState(INSTITUTION_RULES)
  const [apiData, setApiData] = useState(null)
  const [selectedKey, setSelectedKey] = useState('admission')
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')

  useEffect(() => {
    if (mode !== 'api') return
    backendApi
      .getWorkflows()
      .then(setApiData)
      .catch(err => setStatusMsg(err.message || 'Could not load workflows.'))
  }, [mode])

  const toggleLocal = id => {
    setRules(prev => prev.map(r => (r.id === id ? { ...r, enabled: !r.enabled } : r)))
  }

  if (mode === 'api') {
    const activeRule = apiData?.workflows?.[selectedKey]
    const toggleApiField = (list, value) => {
      if (!activeRule) return
      const nextList = activeRule[list].includes(value)
        ? activeRule[list].filter(x => x !== value)
        : [...activeRule[list], value]
      setApiData({
        ...apiData,
        workflows: {
          ...apiData.workflows,
          [selectedKey]: { ...activeRule, [list]: nextList },
        },
      })
    }

    const saveApiRule = async () => {
      if (!activeRule) return
      setSaving(true)
      setStatusMsg('')
      try {
        await backendApi.saveWorkflow(selectedKey, activeRule)
        setStatusMsg('Workflow saved. Applies to the next verification run.')
      } catch (err) {
        setStatusMsg(err.message || 'Save failed.')
      } finally {
        setSaving(false)
      }
    }

    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Workflow Builder</h1>
          <p className="text-sm text-[var(--doc-muted)]">
            Choose required documents and cross-document fields per application workflow.
          </p>
        </div>

        {!apiData ? (
          <div className="card">
            <div className="docorg-skeleton h-40 w-full" />
          </div>
        ) : (
          <div className="card max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <select
                value={selectedKey}
                onChange={e => setSelectedKey(e.target.value)}
                className="rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-2 text-sm font-medium capitalize outline-none focus:border-blue-500"
              >
                {Object.keys(apiData.workflows).map(k => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              {activeRule ? (
                <div className="flex flex-wrap gap-3 text-xs">
                  {[
                    ['minPercentage', 'Minimum percentage'],
                    ['maxFamilyIncome', 'Maximum family income (₹ per year)'],
                  ].map(([k, label]) => (
                    <label key={k} className="flex flex-col gap-1 font-medium text-[var(--doc-muted)]">
                      <span>{label}</span>
                      <input
                        type="number"
                        min="0"
                        className="rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-2.5 py-1.5 text-sm text-[var(--doc-ink)] outline-none focus:border-blue-500"
                        placeholder="Not applied"
                        value={activeRule.criteria?.[k] ?? ''}
                        onChange={e =>
                          setApiData({
                            ...apiData,
                            workflows: {
                              ...apiData.workflows,
                              [selectedKey]: {
                                ...activeRule,
                                criteria: {
                                  ...activeRule.criteria,
                                  [k]: e.target.value === '' ? null : Number(e.target.value),
                                },
                              },
                            },
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              ) : null}
              <button
                type="button"
                className="btn primary"
                disabled={saving || !activeRule?.required?.length}
                onClick={saveApiRule}
              >
                {saving ? 'Saving…' : 'Save workflow'}
              </button>
            </div>

            {statusMsg ? (
              <p className="rounded-[var(--inner-radius)] border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300">
                {statusMsg}
              </p>
            ) : null}

            <div className="space-y-2">
              <h2 className="text-sm font-semibold">Required documents</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {apiData.types.map(t => (
                  <label
                    key={t}
                    className="flex cursor-pointer items-center gap-2 rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-2 text-xs capitalize"
                  >
                    <input
                      type="checkbox"
                      className="accent-blue-600"
                      checked={activeRule.required.includes(t)}
                      onChange={() => toggleApiField('required', t)}
                    />
                    <span>{t}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold">Compare across documents (Gemini mode)</h2>
              <div className="grid gap-2 sm:grid-cols-3">
                {Object.entries(FIELD_LABELS).map(([val, label]) => (
                  <label
                    key={val}
                    className="flex cursor-pointer items-center gap-2 rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-2 text-xs"
                  >
                    <input
                      type="checkbox"
                      className="accent-blue-600"
                      checked={activeRule.compare.includes(val)}
                      onChange={() => toggleApiField('compare', val)}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Workflow Builder</h1>
        <p className="text-sm text-[var(--doc-muted)]">
          Institution-defined rules evaluated by the AI agent during verification.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {rules.map(rule => (
          <div key={rule.id} className="card flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Workflow size={16} className="text-blue-600 dark:text-blue-400" />
                <h2 className="text-sm font-semibold">{rule.name}</h2>
              </div>
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400">{rule.category}</p>
              <p className="text-xs text-[var(--doc-muted)]">{rule.description}</p>
            </div>

            <button
              type="button"
              onClick={() => toggleLocal(rule.id)}
              className={`btn !px-3 !py-1.5 !text-xs ${rule.enabled ? 'primary' : ''}`}
            >
              {rule.enabled ? (
                <>
                  <Check size={13} />
                  <span>Active</span>
                </>
              ) : (
                <span>Disabled</span>
              )}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
