import { CheckCircle2, AlertTriangle, XCircle, Clock, ShieldAlert } from 'lucide-react'

const toneMap = {
  Approved: 'ok',
  Passed: 'ok',
  Rejected: 'bad',
  Failed: 'bad',
  'Needs Information': 'warn',
  Uncertain: 'warn',
  'Not Verified': 'warn',
  'Ready for Review': 'brand',
  Processing: 'sky',
  Submitted: 'sky',
  High: 'high',
  Normal: 'neutral',
}

const classMap = {
  ok: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
  bad: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/70',
  warn: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  brand: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800/70',
  sky: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70',
  high: 'bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-950/80 dark:text-blue-200 dark:border-blue-700',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
}

export default function Badge({ s, animateOutcome = false }) {
  const tone = toneMap[s] || 'neutral'
  const animClass =
    animateOutcome && tone === 'ok'
      ? 'docorg-check-pop'
      : animateOutcome && tone === 'warn'
        ? 'docorg-uncertain-pulse'
        : animateOutcome && tone === 'bad'
          ? 'docorg-shake'
          : ''

  let Icon = null
  if (s === 'Passed' || s === 'Approved') Icon = CheckCircle2
  else if (s === 'Failed' || s === 'Rejected') Icon = XCircle
  else if (s === 'Uncertain' || s === 'Needs Information' || s === 'Not Verified') Icon = AlertTriangle
  else if (s === 'Processing' || s === 'Submitted') Icon = Clock
  else if (s === 'High') Icon = ShieldAlert

  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${classMap[tone]} ${animClass}`}
    >
      {Icon ? <Icon size={12} aria-hidden="true" /> : null}
      {s}
    </span>
  )
}
