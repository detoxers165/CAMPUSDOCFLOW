import { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  LayoutDashboard,
  Files,
  ShieldCheck,
  Workflow,
  FileText,
  BarChart3,
  Users,
  Settings,
  Menu,
  X,
  Plus,
  LogOut,
  LogIn,
} from 'lucide-react'
import Dock from './Dock'
import ThemeToggler from './ThemeToggler'
import { useApp } from '../context/AppContext'

const NAV_ROUTES = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, group: 0 },
  { to: '/applications', label: 'Applications', icon: Files, group: 0 },
  { to: '/verification', label: 'Verification Queue', icon: ShieldCheck, group: 0, showQueueBadge: true },
  { to: '/workflows', label: 'Workflow Builder', icon: Workflow, group: 1 },
  { to: '/documents', label: 'Known Documents', icon: FileText, group: 1 },
  { to: '/reports', label: 'Report Analysis', icon: BarChart3, group: 1 },
  { to: '/team', label: 'Team & Mission', icon: Users, group: 2 },
  { to: '/settings', label: 'Settings', icon: Settings, group: 2 },
]

export default function Shell({ onOpenUpload }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { theme, setTheme, kpis, user, mode, apiHealth, logout, setShowAuthScreen } = useApp()

  const dockItems = []
  NAV_ROUTES.forEach((route, idx) => {
    if (idx > 0 && route.group !== NAV_ROUTES[idx - 1].group) {
      dockItems.push({ separator: true })
    }
    const Icon = route.icon
    const active = route.to === '/' ? location.pathname === '/' : location.pathname.startsWith(route.to)
    dockItems.push({
      label: route.label,
      icon: <Icon size={19} strokeWidth={1.9} />,
      active,
      badge: route.showQueueBadge ? kpis.activeQueueCount : undefined,
      onClick: () => navigate(route.to),
    })
  })

  const currentNav =
    NAV_ROUTES.find(r => (r.to === '/' ? location.pathname === '/' : location.pathname.startsWith(r.to))) ||
    NAV_ROUTES[0]

  return (
    <div className="min-h-screen">
      {/* Top Minimalist Header — spans full width above the left Dock */}
      <header className="sticky top-0 z-30 w-full border-b border-[var(--doc-border)] bg-[var(--doc-surface)]/95 backdrop-blur-sm">
        <div className="flex h-14 w-full items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="btn !p-2 lg:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={18} />
            </button>

            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white shadow-xs">
                C
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold tracking-tight">CampusDocFlow</span>
                  <span className="text-xs text-[var(--doc-muted)]">/</span>
                  <span className="text-sm font-medium text-blue-600 dark:text-blue-400">
                    {currentNav.label}
                  </span>
                </div>
                <p className="hidden text-[11px] text-[var(--doc-muted)] sm:block">
                  {user.institution} · Document Verification
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button type="button" onClick={onOpenUpload} className="btn primary !py-1.5 !text-xs sm:!text-sm">
              <Plus size={15} />
              <span>Upload Docs</span>
            </button>

            <div className="hidden items-center gap-2 rounded-full border border-[var(--doc-border)] bg-[var(--doc-surface-soft)] px-3 py-1 text-xs md:flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  mode === 'api' && apiHealth.ok ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-500'
                }`}
              />
              <span className="font-medium">{user.name}</span>
              <span className="capitalize text-[var(--doc-muted)]">
                {mode === 'api' ? apiHealth.mode : 'Demo'}
              </span>
            </div>

            {mode === 'api' ? (
              <button type="button" onClick={logout} className="btn !px-2.5 !py-1.5 !text-xs" title="Sign out">
                <LogOut size={14} />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthScreen(true)}
                className="btn !px-2.5 !py-1.5 !text-xs"
                title="Sign in to live backend"
              >
                <LogIn size={14} />
                <span className="hidden sm:inline">Sign in</span>
              </button>
            )}

            <ThemeToggler theme={theme} onThemeChange={setTheme} variant="circle" duration={420} />
          </div>
        </div>
      </header>

      {/* Desktop Left-Side Dock Navigation */}
      <div className="hidden lg:block">
        <Dock
          items={dockItems}
          position="left"
          theme={theme}
          baseItemSize={44}
          magnification={56}
          distance={125}
          panelHeight={64}
          gap={8}
          roundness={0.55}
          badgeColor="#2563eb"
          accentColor="#2563eb"
        />
      </div>

      {/* Mobile Slide-Out Navigation */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[var(--doc-border)] bg-[var(--doc-surface)] p-4 transition-transform duration-200 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-base font-semibold tracking-tight">CampusDocFlow</p>
            <p className="text-xs text-[var(--doc-muted)]">{user.institution}</p>
          </div>
          <button
            type="button"
            className="btn !p-1.5"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X size={17} />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1">
          {NAV_ROUTES.map(route => {
            const Icon = route.icon
            const active = route.to === '/' ? location.pathname === '/' : location.pathname.startsWith(route.to)
            return (
              <button
                key={route.to}
                type="button"
                onClick={() => {
                  navigate(route.to)
                  setMobileOpen(false)
                }}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-[var(--doc-ink)] hover:bg-[var(--doc-tint)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon size={17} />
                  {route.label}
                </span>
                {route.showQueueBadge && kpis.activeQueueCount > 0 ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      active ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                    }`}
                  >
                    {kpis.activeQueueCount}
                  </span>
                ) : null}
              </button>
            )
          })}
        </nav>
      </aside>

      {/* Main Content with 160ms Tab/Route Spatial Continuity */}
      <div className="lg:pl-28">
        <main className="mx-auto max-w-7xl p-4 lg:p-6">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-5"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  )
}
