import React from 'react'
import { Loader2, X } from 'lucide-react'

export function StatusBadge({ status }) {
  const key = (status || 'healthy').toLowerCase()
  const map = {
    healthy: {
      cls: 'bg-ok-soft text-ok border-ok-border',
      dot: 'bg-ok',
      label: 'Healthy',
    },
    warning: {
      cls: 'bg-warn-soft text-[#946411] border-warn-border',
      dot: 'bg-warn',
      label: 'Warning',
    },
    critical: {
      cls: 'bg-danger-soft text-danger border-danger-border',
      dot: 'bg-danger',
      label: 'Alert',
    },
    offline: {
      cls: 'bg-[#F0F1F2] text-muted border-line',
      dot: 'bg-[#8E96A0]',
      label: 'Offline',
    },
    unavailable: {
      cls: 'bg-warn-soft text-[#946411] border-warn-border',
      dot: 'bg-warn',
      label: 'Placeholder',
    },
  }
  const cfg = map[key] || {
    cls: 'bg-[#F0F1F2] text-muted border-line',
    dot: 'bg-[#8E96A0]',
    label: status || 'Unknown',
  }

  return (
    <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${cfg.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  )
}

export function MetricCard({ label, value, subtitle, icon: Icon, tone = 'default' }) {
  const toneValue = {
    default: 'text-ink',
    ok: 'text-ok',
    warn: 'text-[#946411]',
    danger: 'text-danger',
    copper: 'text-copper',
  }[tone]

  const toneIcon = {
    default: 'text-navy bg-[#F2F4F6] border-line',
    ok: 'text-ok bg-ok-soft border-ok-border',
    warn: 'text-[#946411] bg-warn-soft border-warn-border',
    danger: 'text-danger bg-danger-soft border-danger-border',
    copper: 'text-copper bg-copper-soft border-copper-border',
  }[tone]

  return (
    <div className="panel p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted leading-snug">{label}</p>
        {Icon && (
          <div className={`w-8 h-8 rounded-md border flex items-center justify-center shrink-0 ${toneIcon}`}>
            <Icon className="w-4 h-4" strokeWidth={1.8} />
          </div>
        )}
      </div>
      <div>
        <p className={`font-display text-3xl font-bold tabular leading-none ${toneValue}`}>{value}</p>
        {subtitle && <p className="mt-2 text-xs text-muted">{subtitle}</p>}
      </div>
    </div>
  )
}

// Keep alias so any existing import remains safe
export const StatCard = MetricCard

export function LoadingState({ label = 'Loading workspace...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-muted gap-3">
      <Loader2 className="w-5 h-5 animate-spin text-copper" />
      <p className="text-sm">{label}</p>
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="panel border-dashed p-10 flex flex-col items-center text-center gap-3">
      {Icon && (
        <div className="w-11 h-11 rounded-md bg-paper border border-line flex items-center justify-center text-muted">
          <Icon className="w-5 h-5" strokeWidth={1.7} />
        </div>
      )}
      <h3 className="text-base font-bold text-ink">{title}</h3>
      {description && <p className="text-sm text-muted max-w-md leading-relaxed">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/45"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className={`panel w-full ${maxWidth} max-h-[90vh] overflow-y-auto shadow-popover`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-line">
          <h2 className="text-base font-bold text-ink">{title}</h2>
          <button
            onClick={onClose}
            className="text-muted hover:text-ink rounded p-1 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}
