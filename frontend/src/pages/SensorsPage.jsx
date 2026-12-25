import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Plus,
  Upload,
} from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AppShell } from '../components/layout/AppShell'
import { EmptyState, LoadingState } from '../components/ui'
import { useToast } from '../context/ToastContext'
import { api } from '../services/api'

const REQUIRED_COLS = [
  'Timestamp',
  'Sensor_Temp_C',
  'Sensor_Vibration_mm',
  'Sensor_Voltage_V',
]

function toLocalDatetimeInput(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function SensorsPage() {
  const { notify } = useToast()
  const [params] = useSearchParams()
  const [machines, setMachines] = useState([])
  const [machineId, setMachineId] = useState(params.get('machine') || '')
  const [readings, setReadings] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [csvFile, setCsvFile] = useState(null)
  const [csvPreview, setCsvPreview] = useState(null)
  const [csvError, setCsvError] = useState('')

  const [form, setForm] = useState({
    recorded_at: toLocalDatetimeInput(),
    Sensor_Temp_C: '66.5',
    Sensor_Vibration_mm: '1.18',
    Sensor_Voltage_V: '220.2',
  })

  useEffect(() => {
    api.listMachines()
      .then((list) => {
        setMachines(list)
        if (!machineId && list.length > 0) setMachineId(String(list[0].id))
      })
      .catch((err) => notify(err.message, 'error'))
      .finally(() => setLoading(false))
  }, [])

  const loadReadings = async (id) => {
    if (!id) return
    try {
      const data = await api.listSensors(Number(id), 120)
      setReadings(data)
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  useEffect(() => {
    if (machineId) loadReadings(machineId)
  }, [machineId])

  const handleFileSelect = (file) => {
    setCsvError('')
    setCsvPreview(null)
    if (!file) {
      setCsvFile(null)
      return
    }
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setCsvFile(null)
      setCsvError('Only .csv files are supported.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setCsvFile(null)
      setCsvError('CSV exceeds the 10 MB limit.')
      return
    }
    setCsvFile(file)
    const reader = new FileReader()
    reader.onload = (ev) => {
      const raw = String(ev.target?.result || '').trim()
      const lines = raw.split(/\r?\n/).filter(Boolean)
      if (lines.length < 2) {
        setCsvError('CSV must include a header row and at least one data row.')
        return
      }
      const headers = lines[0].split(',').map((h) => h.trim())
      const missing = REQUIRED_COLS.filter((c) => !headers.includes(c))
      if (missing.length > 0) {
        setCsvError(`Missing required column(s): ${missing.join(', ')}`)
      }
      const rows = lines.slice(1, 6).map((ln) => ln.split(',').map((v) => v.trim()))
      setCsvPreview({ headers, rows, totalRows: lines.length - 1, valid: missing.length === 0 })
    }
    reader.readAsText(file.slice(0, 64 * 1024))
  }

  const handleManualSubmit = async (e) => {
    e.preventDefault()
    if (!machineId) return
    setSubmitting(true)
    try {
      await api.createSensor({
        machine_id: Number(machineId),
        recorded_at: new Date(form.recorded_at).toISOString(),
        Sensor_Temp_C: Number(form.Sensor_Temp_C),
        Sensor_Vibration_mm: Number(form.Sensor_Vibration_mm),
        Sensor_Voltage_V: Number(form.Sensor_Voltage_V),
        source: 'manual',
      })
      notify('Reading saved with updated 12-hour rolling statistics.', 'success')
      await loadReadings(machineId)
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCsvUpload = async (e) => {
    e.preventDefault()
    if (!machineId || !csvFile || csvError) return
    setUploading(true)
    try {
      const res = await api.uploadCsv(Number(machineId), csvFile)
      notify(res.message, 'success')
      setCsvFile(null)
      setCsvPreview(null)
      e.target.reset()
      await loadReadings(machineId)
    } catch (err) {
      setCsvError(err.message)
      notify(err.message, 'error')
    } finally {
      setUploading(false)
    }
  }

  const chartData = [...readings]
    .reverse()
    .slice(-60)
    .map((r) => ({
      time: new Date(r.recorded_at).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      temp: r.sensor_temp_c,
      tempMean: r.temperature_rolling_mean_12h,
    }))

  return (
    <AppShell
      title="Sensor Monitoring"
      subtitle="Upload historical telemetry CSVs or log manual readings with rolling feature computation"
    >
      {loading ? (
        <LoadingState label="Loading sensor workspace..." />
      ) : machines.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="Register a machine first"
          description="Sensor readings must be attached to a machine in your equipment registry."
          action={<Link to="/machines" className="btn-primary">Go to Machines</Link>}
        />
      ) : (
        <div className="space-y-6">
          {/* Active Machine Selector */}
          <div className="panel p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label htmlFor="sm-machine" className="text-xs font-semibold uppercase tracking-wider text-muted">
                Equipment
              </label>
              <select
                id="sm-machine"
                className="input-field w-auto min-w-[230px]"
                value={machineId}
                onChange={(e) => setMachineId(e.target.value)}
              >
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.asset_code} — {m.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-muted">
              <strong className="text-ink tabular">{readings.length}</strong> stored readings · historical/manual data (not live IoT streaming)
            </p>
          </div>

          {/* CSV Upload + Manual Entry */}
          <div className="grid lg:grid-cols-12 gap-6">
            <form onSubmit={handleCsvUpload} className="lg:col-span-7 panel p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-copper" />
                  <h2 className="font-display text-base font-bold text-ink">CSV Telemetry Upload</h2>
                </div>
                <span className="text-[11px] font-mono text-muted">max 10 MB · 10,000 rows</span>
              </div>

              <label
                className={`block rounded-md border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
                  csvError
                    ? 'border-danger bg-danger-soft'
                    : csvFile
                      ? 'border-ok bg-ok-soft'
                      : 'border-[#CFD3D7] bg-paper hover:border-navy'
                }`}
              >
                <Upload className={`w-6 h-6 mx-auto mb-2 ${csvFile ? 'text-ok' : 'text-muted'}`} />
                <p className="text-sm font-medium text-ink">
                  {csvFile ? csvFile.name : 'Click to select a telemetry .csv file'}
                </p>
                <p className="text-xs text-muted font-mono mt-1">
                  Columns: Timestamp, Sensor_Temp_C, Sensor_Vibration_mm, Sensor_Voltage_V
                </p>
                <input
                  type="file"
                  accept=".csv"
                  className="sr-only"
                  onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                />
              </label>

              {csvError && (
                <div role="alert" className="flex items-start gap-2 rounded-md border border-danger-border bg-danger-soft p-3 text-xs text-danger">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{csvError}</span>
                </div>
              )}

              {csvPreview && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-ok">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Preview (first {csvPreview.rows.length} rows of ~{csvPreview.totalRows})
                    </span>
                    <span className="text-muted">Rolling 12h stats computed server-side</span>
                  </div>
                  <div className="overflow-x-auto border border-line rounded-md">
                    <table className="w-full text-[11px] font-mono text-left">
                      <thead className="bg-[#FAF9F6] border-b border-line text-muted">
                        <tr>
                          {csvPreview.headers.slice(0, 6).map((h) => (
                            <th key={h} className="px-2.5 py-2 whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {csvPreview.rows.map((r, ri) => (
                          <tr key={ri}>
                            {r.slice(0, 6).map((cell, ci) => (
                              <td key={ci} className="px-2.5 py-1.5 text-ink whitespace-nowrap">{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <button type="submit" disabled={uploading || !csvFile || Boolean(csvError)} className="btn-primary">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? 'Processing & Saving...' : 'Upload & Process CSV'}
              </button>
            </form>

            <form onSubmit={handleManualSubmit} className="lg:col-span-5 panel p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-navy" />
                <h2 className="font-display text-base font-bold text-ink">Manual Reading Entry</h2>
              </div>
              <div>
                <label className="label-field" htmlFor="s-time">Timestamp</label>
                <input
                  id="s-time"
                  type="datetime-local"
                  required
                  className="input-field font-mono text-xs"
                  value={form.recorded_at}
                  onChange={(e) => setForm({ ...form, recorded_at: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="label-field" htmlFor="s-temp">Temp (°C)</label>
                  <input
                    id="s-temp"
                    type="number"
                    step="0.01"
                    required
                    className="input-field font-mono tabular"
                    value={form.Sensor_Temp_C}
                    onChange={(e) => setForm({ ...form, Sensor_Temp_C: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-field" htmlFor="s-vib">Vib (mm)</label>
                  <input
                    id="s-vib"
                    type="number"
                    step="0.001"
                    min="0"
                    required
                    className="input-field font-mono tabular"
                    value={form.Sensor_Vibration_mm}
                    onChange={(e) => setForm({ ...form, Sensor_Vibration_mm: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-field" htmlFor="s-volt">Volt (V)</label>
                  <input
                    id="s-volt"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    className="input-field font-mono tabular"
                    value={form.Sensor_Voltage_V}
                    onChange={(e) => setForm({ ...form, Sensor_Voltage_V: e.target.value })}
                  />
                </div>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                12-hour rolling temperature mean and vibration standard deviation are automatically calculated from up to 11 prior stored readings for this machine.
              </p>
              <button type="submit" disabled={submitting} className="btn-navy w-full">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {submitting ? 'Saving...' : 'Save Reading'}
              </button>
            </form>
          </div>

          {/* Trend Chart */}
          {chartData.length > 0 && (
            <div className="panel p-6">
              <h2 className="font-display text-base font-bold text-ink">Temperature &amp; Rolling 12h Mean</h2>
              <p className="text-xs text-muted mt-0.5 mb-5">Last {chartData.length} chronologically ordered readings</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3E5E7" />
                    <XAxis dataKey="time" stroke="#68717C" tick={{ fontSize: 11 }} minTickGap={30} />
                    <YAxis stroke="#68717C" tick={{ fontSize: 11 }} unit="°" width={46} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E3E5E7',
                        borderRadius: '6px',
                        color: '#20262D',
                        fontSize: '12px',
                        boxShadow: '0 8px 24px rgba(23,43,58,0.08)',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line type="monotone" dataKey="temp" name="Temperature (°C)" stroke="#172B3A" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="tempMean" name="12h Rolling Mean" stroke="#D97736" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Sensor History Table */}
          {readings.length > 0 && (
            <div className="panel overflow-hidden">
              <div className="px-6 py-4 border-b border-line">
                <h2 className="font-display text-base font-bold text-ink">Sensor History</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left font-mono">
                  <thead className="bg-[#FAF9F6] border-b border-line text-[11px] uppercase tracking-wider text-muted">
                    <tr>
                      <th className="py-2.5 px-4">Timestamp</th>
                      <th className="py-2.5 px-4 text-right">Temp (°C)</th>
                      <th className="py-2.5 px-4 text-right">12h Mean</th>
                      <th className="py-2.5 px-4 text-right">Vib (mm)</th>
                      <th className="py-2.5 px-4 text-right">Vib 12h Std</th>
                      <th className="py-2.5 px-4 text-right">Voltage (V)</th>
                      <th className="py-2.5 px-4">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {readings.slice(0, 30).map((r) => (
                      <tr key={r.id} className="hover:bg-[#FAF9F6]">
                        <td className="py-2.5 px-4 text-muted whitespace-nowrap">{new Date(r.recorded_at).toLocaleString()}</td>
                        <td className="py-2.5 px-4 text-right text-ink tabular">{r.sensor_temp_c.toFixed(2)}</td>
                        <td className="py-2.5 px-4 text-right text-copper font-semibold tabular">
                          {r.temperature_rolling_mean_12h !== null ? r.temperature_rolling_mean_12h.toFixed(2) : 'NaN'}
                        </td>
                        <td className="py-2.5 px-4 text-right text-ink tabular">{r.sensor_vibration_mm.toFixed(3)}</td>
                        <td className="py-2.5 px-4 text-right text-navy font-semibold tabular">
                          {r.vibration_rolling_std_12h !== null ? r.vibration_rolling_std_12h.toFixed(3) : 'NaN'}
                        </td>
                        <td className="py-2.5 px-4 text-right text-ink tabular">{r.sensor_voltage_v.toFixed(2)}</td>
                        <td className="py-2.5 px-4 text-muted">{r.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  )
}
