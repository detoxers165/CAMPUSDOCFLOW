import { useEffect, useState } from 'react'
import { Eye, EyeOff, ShieldCheck, ArrowRight, MailCheck } from 'lucide-react'
import ThemeToggler from './ThemeToggler'
import { authApi } from '../services/api'

const TITLES = {
  signin: 'Sign in to CampusDocFlow',
  register: 'Create account',
  forgot: 'Forgot password',
  code: 'Enter verification code',
  reset: 'Set new password',
}

function PasswordField({ name, label, minLength = 8 }) {
  const [show, setShow] = useState(false)
  return (
    <label className="block space-y-1 text-xs font-medium">
      <span>{label}</span>
      <div className="relative flex items-center">
        <input
          name={name}
          type={show ? 'text' : 'password'}
          required
          minLength={minLength}
          maxLength={200}
          className="w-full rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] py-2 pr-9 pl-3 text-sm outline-none focus:border-blue-500"
        />
        <button
          type="button"
          aria-label={show ? 'Hide password' : 'Show password'}
          onClick={() => setShow(s => !s)}
          className="absolute right-2.5 text-[var(--doc-muted)] hover:text-[var(--doc-ink)]"
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </label>
  )
}

export default function AuthGate({ theme, setTheme, apiOnline, initialError = '', onAuthenticated, onEnterDemo }) {
  const [view, setView] = useState('signin')
  const [flow, setFlow] = useState({})
  const [error, setError] = useState(initialError)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(0)
  const [emailConfigured, setEmailConfigured] = useState(true)

  useEffect(() => {
    if (!apiOnline) return
    authApi
      .status()
      .then(s => setEmailConfigured(Boolean(s?.emailConfigured)))
      .catch(() => {})
  }, [apiOnline])

  useEffect(() => {
    if (!wait) return undefined
    const t = window.setTimeout(() => setWait(w => w - 1), 1000)
    return () => window.clearTimeout(t)
  }, [wait])

  const go = (next, msg = '') => {
    setView(next)
    setError('')
    setNotice(msg)
  }

  const run = async fn => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setError(err.message || 'Cannot reach backend.')
    } finally {
      setBusy(false)
    }
  }

  const submit = e => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    run(async () => {
      if (view === 'signin') {
        const user = await authApi.post('login', { ...f, remember: f.remember === 'on' })
        onAuthenticated(user)
        return
      }
      if ((view === 'register' || view === 'reset') && f.password !== f.confirm) {
        throw new Error('Passwords do not match.')
      }
      if (view === 'register' || view === 'forgot') {
        const res = await authApi.post(view, f)
        setFlow({ email: f.email, purpose: view === 'register' ? 'register' : 'reset' })
        setWait(60)
        go('code', res.message)
        return
      }
      if (view === 'code') {
        if (flow.purpose === 'register') {
          const res = await authApi.post('verify-email', { ...flow, code: f.code })
          go('signin', res.message)
          return
        }
        const res = await authApi.post('verify-reset', { ...flow, code: f.code })
        setFlow(prev => ({ ...prev, ...res }))
        go('reset')
        return
      }
      const res = await authApi.post('reset', { ...flow, password: f.password })
      go('signin', res.message)
    })
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center p-4">
      <div className="fixed top-4 right-4 z-20 flex items-center gap-3">
        <ThemeToggler theme={theme} onThemeChange={setTheme} variant="circle" duration={420} />
      </div>

      <form
        key={view}
        onSubmit={submit}
        style={{ '--outer-radius': '18px', '--container-padding': '22px', '--inner-default-radius': '10px' }}
        className="card w-full max-w-md space-y-4 shadow-sm"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-[var(--inner-radius)] bg-blue-600 text-white">
            <ShieldCheck size={19} />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight">CampusDocFlow</p>
            <p className="text-[11px] text-[var(--doc-muted)]">Document Verification Workspace</p>
          </div>
        </div>

        <h1 className="text-xl font-semibold tracking-tight">{TITLES[view]}</h1>

        {!emailConfigured && (view === 'register' || view === 'forgot') ? (
          <p className="rounded-[var(--inner-radius)] border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
            SMTP email is not configured yet. Add <code className="font-mono">SMTP_USER</code>,{' '}
            <code className="font-mono">SMTP_PASS</code>, and <code className="font-mono">SMTP_FROM</code> in{' '}
            <code className="font-mono">backend\.env</code> and restart the backend to send real OTP emails.
          </p>
        ) : null}

        {notice ? (
          <p
            role="status"
            className="rounded-[var(--inner-radius)] border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            {notice}
          </p>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="rounded-[var(--inner-radius)] border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
          >
            {error}
          </p>
        ) : null}

        {view === 'register' ? (
          <>
            <label className="block space-y-1 text-xs font-medium">
              <span>Full name</span>
              <input
                name="name"
                required
                minLength={2}
                placeholder="e.g. Priya Nair"
                className="w-full rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium">
              <span>Institution name</span>
              <input
                name="institution"
                required
                minLength={2}
                placeholder="e.g. Northfield University"
                className="w-full rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </label>
          </>
        ) : null}

        {['signin', 'register', 'forgot'].includes(view) ? (
          <label className="block space-y-1 text-xs font-medium">
            <span>Email address</span>
            <input
              name="email"
              type="email"
              required
              placeholder="reviewer@example.com"
              className="w-full rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </label>
        ) : null}

        {view === 'signin' ? (
          <>
            <PasswordField name="password" label="Password" minLength={1} />
            <div className="flex items-center justify-between text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-[var(--doc-muted)]">
                <input type="checkbox" name="remember" className="accent-blue-600" />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => go('forgot')}
                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Forgot password?
              </button>
            </div>
          </>
        ) : null}

        {view === 'register' || view === 'reset' ? (
          <>
            <PasswordField name="password" label="New password (8+ characters)" />
            <PasswordField name="confirm" label="Confirm password" />
          </>
        ) : null}

        {view === 'code' ? (
          <div className="space-y-2.5">
            {flow.email ? (
              <p className="flex items-center gap-1.5 text-xs text-[var(--doc-muted)]">
                <MailCheck size={14} className="text-blue-600 dark:text-blue-400" />
                <span>
                  Checking code for <strong>{flow.email}</strong>
                </span>
              </p>
            ) : null}
            <label className="block space-y-1 text-xs font-medium">
              <span>Six-digit code</span>
              <input
                name="code"
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                placeholder="000000"
                className="w-full rounded-[var(--inner-radius)] border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-2 text-center text-lg tabular-nums tracking-[0.4em] outline-none focus:border-blue-500"
              />
            </label>
            <button
              type="button"
              disabled={wait > 0 || busy}
              onClick={() =>
                run(async () => {
                  await authApi.post('resend', flow)
                  setWait(60)
                  setNotice('A new verification code was sent.')
                })
              }
              className="text-xs font-medium text-blue-600 hover:underline disabled:opacity-50 dark:text-blue-400"
            >
              {wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
            </button>
          </div>
        ) : null}

        <button type="submit" disabled={busy} className="btn primary w-full">
          <span>{busy ? 'Please wait…' : view === 'signin' ? 'Sign In' : 'Continue'}</span>
        </button>

        <div className="flex items-center justify-between text-xs">
          {view === 'signin' ? (
            <button
              type="button"
              onClick={() => go('register')}
              className="font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              Create Account
            </button>
          ) : (
            <button
              type="button"
              onClick={() => go('signin')}
              className="font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              Back to sign in
            </button>
          )}
        </div>

        <div className="border-t border-[var(--doc-border)] pt-3">
          <button type="button" onClick={onEnterDemo} className="btn w-full !text-xs">
            <span>Preview Demo Workspace (Offline Mode)</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </form>
    </div>
  )
}
