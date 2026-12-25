import React, { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  BrainCircuit,
  Cpu,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Microscope,
  Settings,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'

const NAV_GROUPS = [
  {
    label: 'Operations',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/machines', label: 'Machines', icon: Cpu },
      { to: '/sensors', label: 'Sensor Monitor', icon: Activity },
      { to: '/predict', label: 'AI Prediction', icon: BrainCircuit },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/diagnosis', label: 'Model Diagnosis', icon: Microscope },
      { to: '/reports', label: 'Reports', icon: FileText },
    ],
  },
  {
    label: 'Account',
    items: [{ to: '/profile', label: 'Profile & Settings', icon: Settings }],
  },
]

export function BrandLogo({ to = '/', inverted = false }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group">
      <div
        className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
          inverted ? 'bg-copper text-white' : 'bg-navy text-white'
        }`}
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.4">
          <path d="M3 13h3.5l2.5-6 4 11 2.5-5H21" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div className="leading-none">
        <span
          className={`block font-display text-[14px] font-extrabold tracking-tight ${
            inverted ? 'text-white' : 'text-navy'
          }`}
        >
          PREDIXORA <span className="text-copper">AI</span>
        </span>
        <span
          className={`block text-[10px] tracking-[0.06em] mt-0.5 ${
            inverted ? 'text-[#9CB0BF]' : 'text-muted'
          }`}
        >
          Industrial Intelligence
        </span>
      </div>
    </Link>
  )
}

export function AppShell({ children, title, subtitle, actions }) {
  const { user, logout } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    notify('Signed out successfully.', 'info')
    navigate('/login')
  }

  const sidebar = (
    <div className="flex flex-col h-full bg-navy text-white">
      <div className="px-5 h-16 flex items-center justify-between border-b border-white/10">
        <BrandLogo to="/dashboard" inverted />
        <button
          className="lg:hidden text-[#9CB0BF] hover:text-white"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto" aria-label="Workspace navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7D95A7]">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-white/10 text-white border-l-2 border-copper pl-[10px]'
                        : 'text-[#B5C4CF] hover:text-white hover:bg-white/5'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0 opacity-90" strokeWidth={1.8} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="px-1">
          <p className="text-xs font-semibold text-white truncate">{user?.full_name}</p>
          <p className="text-[11px] text-[#9CB0BF] truncate mt-0.5">{user?.email}</p>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-[#D5E0E8] hover:bg-white/10 hover:text-white transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-paper text-ink">
      {/* Desktop Navy Rail */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen border-r border-navy-dark">
        {sidebar}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-navy/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] h-full z-10">{sidebar}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-surface border-b border-line px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="lg:hidden p-2 rounded-md border border-line text-ink hover:bg-paper"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-ink truncate leading-tight">
                {title}
              </h1>
              {subtitle && <p className="text-xs text-muted truncate hidden sm:block">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1360px] w-full mx-auto">{children}</main>
      </div>
    </div>
  )
}
