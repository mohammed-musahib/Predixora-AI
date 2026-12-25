import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  BrainCircuit,
  CheckCircle2,
  Cpu,
  Plus,
} from 'lucide-react'
import { AppShell } from '../components/layout/AppShell'
import { EmptyState, LoadingState, MetricCard, StatusBadge } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

function getGreeting() {
  const hr = new Date().getHours()
  if (hr < 12) return 'Good morning'
  if (hr < 17) return 'Good afternoon'
  return 'Good evening'
}

export function DashboardPage() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notifOpen, setNotifOpen] = useState(false)

  useEffect(() => {
    api.dashboardSummary()
      .then(setData)
      .catch((err) => setError(err.message || 'Failed to load dashboard.'))
      .finally(() => setLoading(false))
  }, [])

  const todayStr = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    []
  )

  const kpis = data?.kpis || {}
  const firstName = (user?.full_name || 'Engineer').split(' ')[0]
  const alertsCount = kpis.potential_failure_alerts ?? 0
  const notifications = useMemo(() => {
    const items = []
    if (data?.model_status?.mode === 'placeholder') {
      items.push({
        id: 'model-placeholder',
        tone: 'warn',
        text: 'Placeholder ML mode active — model.pkl is not loaded.',
      })
    }
    if (alertsCount > 0) {
      items.push({
        id: 'alerts',
        tone: 'danger',
        text: `${alertsCount} prediction${alertsCount > 1 ? 's' : ''} flagged potential failure within 24 hours.`,
      })
    }
    ;(data?.recent_activity || []).slice(0, 3).forEach((a) => {
      items.push({
        id: a.id,
        tone: a.type === 'alert' ? 'danger' : 'ok',
        text: `${a.title} (${a.asset_code})`,
      })
    })
    return items
  }, [data, alertsCount])

  const healthRows = useMemo(() => {
    const total = Math.max(1, kpis.total_machines || 0)
    return [
      { label: 'Healthy', count: kpis.healthy_machines ?? 0, color: '#27845A' },
      { label: 'Warning', count: kpis.warning_machines ?? 0, color: '#D99A28' },
      { label: 'Alert', count: kpis.critical_machines ?? 0, color: '#C74747' },
      { label: 'Offline', count: kpis.offline_machines ?? 0, color: '#8E96A0' },
    ].map((r) => ({ ...r, pct: kpis.total_machines ? Math.round((r.count / total) * 100) : 0 }))
  }, [kpis])

  return (
    <AppShell
      title="Dashboard"
      subtitle="Operational overview across registered equipment"
      actions={
        <div className="flex items-center gap-2 relative">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className="btn-outline px-2.5 py-2 relative"
            aria-label="Toggle notifications"
          >
            <Bell className="w-4 h-4" />
            {notifications.length > 0 && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-copper" />
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 top-11 w-80 panel shadow-popover p-3 z-40 space-y-2">
              <div className="flex items-center justify-between px-1 pb-2 border-b border-line">
                <span className="text-xs font-semibold text-ink">Notifications</span>
                <button onClick={() => setNotifOpen(false)} className="text-[11px] text-muted hover:text-ink">
                  Close
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-muted px-1 py-2">No active alerts or recent updates.</p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="text-xs text-ink px-2 py-1.5 rounded bg-paper border border-line flex items-start gap-2">
                    <span
                      className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                        n.tone === 'danger' ? 'bg-danger' : n.tone === 'warn' ? 'bg-warn' : 'bg-ok'
                      }`}
                    />
                    <span>{n.text}</span>
                  </div>
                ))
              )}
            </div>
          )}
          <Link to="/predict" className="btn-primary text-xs sm:text-sm">
            <BrainCircuit className="w-4 h-4" />
            <span className="hidden sm:inline">Run Prediction</span>
          </Link>
        </div>
      }
    >
      {loading ? (
        <LoadingState label="Loading operational overview..." />
      ) : error ? (
        <div className="panel border-danger-border bg-danger-soft p-5 text-sm text-danger">{error}</div>
      ) : (
        <div className="space-y-6">
          {/* Personalized Top Bar */}
          <div className="panel p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-muted">{todayStr}</p>
              <h2 className="font-display text-2xl font-bold text-ink mt-0.5">
                {getGreeting()}, {firstName}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 rounded-md border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink">
                <span
                  className={`w-2 h-2 rounded-full ${
                    data?.model_status?.loaded ? 'bg-ok' : 'bg-warn'
                  }`}
                />
                {data?.model_status?.loaded
                  ? `Model ready · ${data.model_status.model_version}`
                  : 'Placeholder mode (no model.pkl)'}
              </div>
              <Link to="/sensors" className="btn-outline text-xs py-1.5 px-3">
                Upload CSV
              </Link>
            </div>
          </div>

          {/* Compact Metric Rail */}
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <MetricCard
              label="Total Machines"
              value={kpis.total_machines ?? 0}
              subtitle={`${kpis.total_readings ?? 0} stored sensor readings`}
              icon={Cpu}
            />
            <MetricCard
              label="Healthy Machines"
              value={kpis.healthy_machines ?? 0}
              subtitle={`${kpis.warning_machines ?? 0} warning · ${kpis.offline_machines ?? 0} offline`}
              icon={CheckCircle2}
              tone="ok"
            />
            <MetricCard
              label="Potential Failure Alerts"
              value={kpis.potential_failure_alerts ?? 0}
              subtitle={`${kpis.critical_machines ?? 0} assets flagged alert`}
              icon={AlertTriangle}
              tone={alertsCount > 0 ? 'danger' : 'default'}
            />
            <MetricCard
              label="Predictions Performed"
              value={kpis.total_predictions ?? 0}
              subtitle="Logged to database history"
              icon={BrainCircuit}
              tone="copper"
            />
          </div>

          {/* Health Overview + Operational Summary */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 panel p-6 flex flex-col justify-between gap-6">
              <div>
                <h3 className="font-display text-base font-bold text-ink">Machine Health Overview</h3>
                <p className="text-xs text-muted mt-0.5">Status breakdown across registered equipment</p>

                {kpis.total_machines === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <p className="text-sm text-muted">No equipment registered yet.</p>
                    <Link to="/machines" className="btn-navy text-xs">
                      <Plus className="w-3.5 h-3.5" /> Add first machine
                    </Link>
                  </div>
                ) : (
                  <div className="mt-5 space-y-3.5">
                    {healthRows.map((row) => (
                      <div key={row.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-ink">{row.label}</span>
                          <span className="font-mono text-muted tabular">
                            {row.count} ({row.pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-sm bg-[#EFEFE9] overflow-hidden">
                          <div
                            className="h-full transition-all duration-300"
                            style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Operational Summary */}
              <div className="pt-4 border-t border-line space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Operational Summary
                </p>
                <p className="text-xs text-muted leading-relaxed">
                  {kpis.total_machines === 0
                    ? 'Add a machine and upload historical CSV telemetry to begin monitoring.'
                    : alertsCount > 0
                      ? `${alertsCount} alert prediction(s) require manual review. Cross-check readings and consult Model Diagnosis before taking equipment offline.`
                      : 'All monitored readings remain based on operator entries and uploaded CSV logs (not live hardware streams).'}
                </p>
                <Link to="/diagnosis" className="inline-flex items-center gap-1 text-xs font-semibold text-copper hover:text-copper-hover pt-1">
                  Open Model Diagnosis <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Activity Timeline / Recent Predictions */}
            <div className="lg:col-span-7 panel p-6 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-5">
                <div>
                  <h3 className="font-display text-base font-bold text-ink">Sensor &amp; Prediction Activity</h3>
                  <p className="text-xs text-muted mt-0.5">Chronological feed of recent evaluations</p>
                </div>
                <Link to="/predict" className="text-xs font-semibold text-navy hover:text-copper inline-flex items-center gap-1">
                  All predictions <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {data?.recent_activity?.length ? (
                <ol className="relative border-l border-line ml-2 space-y-4 flex-1">
                  {data.recent_activity.slice(0, 7).map((item) => (
                    <li key={item.id} className="pl-5 relative">
                      <span
                        className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-surface ${
                          item.type === 'alert' ? 'bg-danger' : 'bg-ok'
                        }`}
                      />
                      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-line/70 last:border-b-0">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink">{item.title}</p>
                          <p className="text-xs text-muted font-mono mt-0.5">
                            {item.asset_code} · {new Date(item.timestamp).toLocaleString()}
                            {item.is_placeholder ? ' · PLACEHOLDER' : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          {item.probability !== null && item.probability !== undefined && (
                            <span className="font-mono text-xs text-ink tabular font-medium">
                              {(item.probability * 100).toFixed(1)}%
                            </span>
                          )}
                          <StatusBadge status={item.risk_level} />
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="flex-1 flex items-center justify-center py-6">
                  <EmptyState
                    icon={Activity}
                    title="No recent predictions"
                    description="Upload sensor telemetry or log manual readings to run your first 24-hour assessment."
                    action={
                      <Link to="/predict" className="btn-primary text-xs">
                        Go to AI Prediction
                      </Link>
                    }
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  )
}
