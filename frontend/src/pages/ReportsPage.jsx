import React, { useEffect, useState } from 'react'
import { Download, FileText, Loader2 } from 'lucide-react'
import { AppShell } from '../components/layout/AppShell'
import { EmptyState, LoadingState, MetricCard, StatusBadge } from '../components/ui'
import { useToast } from '../context/ToastContext'
import { api, triggerBlobDownload } from '../services/api'

export function ReportsPage() {
  const { notify } = useToast()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [downloadingId, setDownloadingId] = useState(null)

  useEffect(() => {
    api.reportsSummary()
      .then(setData)
      .catch((err) => notify(err.message, 'error'))
      .finally(() => setLoading(false))
  }, [])

  const handleFleetPdf = async () => {
    setDownloadingId('fleet')
    try {
      const blob = await api.downloadFleetPdf()
      triggerBlobDownload(blob, 'predixora_fleet_report.pdf')
      notify('Fleet PDF report downloaded.', 'success')
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setDownloadingId(null)
    }
  }

  const handleMachinePdf = async (machine) => {
    setDownloadingId(String(machine.id))
    try {
      const blob = await api.downloadMachinePdf(machine.id)
      triggerBlobDownload(blob, `predixora_${machine.asset_code}_report.pdf`)
      notify(`Report for ${machine.name} downloaded.`, 'success')
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <AppShell
      title="Reports"
      subtitle="Machine health reports, sensor summaries, and downloadable PDF exports"
      actions={
        <button onClick={handleFleetPdf} disabled={downloadingId === 'fleet'} className="btn-primary text-xs sm:text-sm">
          {downloadingId === 'fleet' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          Download Fleet PDF
        </button>
      }
    >
      {loading ? (
        <LoadingState label="Preparing reports..." />
      ) : (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard label="Total Machines" value={data?.fleet?.total_machines ?? 0} />
            <MetricCard label="Healthy" value={data?.fleet?.healthy ?? 0} tone="ok" />
            <MetricCard label="Predictions Logged" value={data?.fleet?.total_predictions ?? 0} tone="copper" />
            <MetricCard label="Failure Alerts (24h)" value={data?.fleet?.total_alerts ?? 0} tone={(data?.fleet?.total_alerts ?? 0) > 0 ? 'danger' : 'default'} />
          </div>

          <div className="panel overflow-hidden">
            <div className="px-6 py-4 border-b border-line flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-ink">Machine Health Reports</h2>
                <p className="text-xs text-muted mt-0.5">Generated server-side with ReportLab including transparent model evaluation notes.</p>
              </div>
              <span className="font-mono text-[11px] text-muted">
                Model: {data?.model_status?.model_version}
              </span>
            </div>

            {!data?.machines?.length ? (
              <div className="p-8">
                <EmptyState
                  icon={FileText}
                  title="No machines to report"
                  description="Add equipment records and run predictions to export asset-level PDF reports."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAF9F6] border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <tr>
                      <th className="py-3 px-4">Equipment</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Readings</th>
                      <th className="py-3 px-4 text-right">Predictions</th>
                      <th className="py-3 px-4 text-right">Alerts</th>
                      <th className="py-3 px-4 text-right">Last Prob.</th>
                      <th className="py-3 px-4 text-right">Export</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.machines.map((m) => (
                      <tr key={m.id} className="hover:bg-[#FAF9F6]">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-ink">{m.name}</p>
                          <p className="font-mono text-xs text-muted">{m.asset_code} · {m.location || 'Unassigned'}</p>
                        </td>
                        <td className="py-3 px-4"><StatusBadge status={m.status} /></td>
                        <td className="py-3 px-4 text-right font-mono text-ink tabular">{m.reading_count}</td>
                        <td className="py-3 px-4 text-right font-mono text-ink tabular">{m.prediction_count}</td>
                        <td className="py-3 px-4 text-right font-mono text-danger font-semibold tabular">{m.alert_count}</td>
                        <td className="py-3 px-4 text-right font-mono text-ink tabular">
                          {m.latest_probability !== null && m.latest_probability !== undefined
                            ? `${(m.latest_probability * 100).toFixed(1)}%`
                            : '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleMachinePdf(m)}
                            disabled={downloadingId === String(m.id)}
                            className="btn-outline py-1.5 px-3 text-xs"
                          >
                            {downloadingId === String(m.id) ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  )
}
