import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Loader2,
  ShieldAlert,
} from 'lucide-react'
import { AppShell } from '../components/layout/AppShell'
import { EmptyState, LoadingState, StatusBadge } from '../components/ui'
import { useToast } from '../context/ToastContext'
import { api } from '../services/api'

export function PredictPage() {
  const { notify } = useToast()
  const [params] = useSearchParams()

  const [machines, setMachines] = useState([])
  const [modelInfo, setModelInfo] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState(null)

  const [form, setForm] = useState({
    machine_id: params.get('machine') || '',
    Sensor_Temp_C: '66.4',
    Sensor_Vibration_mm: '1.15',
    Sensor_Voltage_V: '220.2',
    Temperature_Rolling_Mean_12h: '65.8',
    Vibration_Rolling_Std_12h: '0.18',
    threshold: 0.5,
  })

  useEffect(() => {
    Promise.all([api.listMachines(), api.modelStatus(), api.listPredictions(null, 30)])
      .then(([mList, mStatus, pHist]) => {
        setMachines(mList)
        setModelInfo(mStatus)
        setHistory(pHist)
        setForm((prev) => ({
          ...prev,
          machine_id: prev.machine_id || (mList[0] ? String(mList[0].id) : ''),
        }))
      })
      .catch((err) => notify(err.message, 'error'))
      .finally(() => setLoading(false))
  }, [])

  const handlePredict = async (e) => {
    e.preventDefault()
    if (!form.machine_id) return
    setRunning(true)
    try {
      const res = await api.runPrediction({
        machine_id: Number(form.machine_id),
        Sensor_Temp_C: Number(form.Sensor_Temp_C),
        Sensor_Vibration_mm: Number(form.Sensor_Vibration_mm),
        Sensor_Voltage_V: Number(form.Sensor_Voltage_V),
        Temperature_Rolling_Mean_12h: Number(form.Temperature_Rolling_Mean_12h),
        Vibration_Rolling_Std_12h: Number(form.Vibration_Rolling_Std_12h),
        threshold: Number(form.threshold),
        save_sensor_reading: true,
      })
      setResult(res)
      notify(
        res.failure_in_24_hours === 1
          ? 'Potential risk estimate flagged and logged.'
          : 'Prediction completed and saved to history.',
        res.failure_in_24_hours === 1 ? 'error' : 'success'
      )
      setHistory(await api.listPredictions(null, 30))
    } catch (err) {
      notify(err.message, 'error')
    } finally {
      setRunning(false)
    }
  }

  return (
    <AppShell
      title="AI Prediction"
      subtitle="Dedicated 24-hour machine health estimation using the preserved Random Forest model"
    >
      {loading ? (
        <LoadingState label="Loading prediction workspace..." />
      ) : machines.length === 0 ? (
        <EmptyState
          icon={BrainCircuit}
          title="Register a machine first"
          description="Predictions are linked to an equipment record so results and recommendations stay audited."
          action={<Link to="/machines" className="btn-primary">Add Equipment</Link>}
        />
      ) : (
        <div className="space-y-6">
          {modelInfo && !modelInfo.loaded && (
            <div role="alert" className="panel border-warn-border bg-warn-soft p-4 flex items-start gap-3 text-sm text-[#7A510A]">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-warn" />
              <div>
                <p className="font-semibold">Placeholder Mode — model.pkl Not Loaded</p>
                <p className="text-xs mt-1">{modelInfo.load_error}</p>
              </div>
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Input Form */}
            <form onSubmit={handlePredict} className="lg:col-span-7 panel p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-line">
                <div>
                  <h2 className="font-display text-base font-bold text-ink">Equipment &amp; Sensor Vector</h2>
                  <p className="text-xs text-muted mt-0.5">Exact 5-feature input order required by the trained model</p>
                </div>
                <span className="font-mono text-[11px] px-2.5 py-1 rounded bg-paper border border-line text-navy">
                  {modelInfo?.model_version || 'RandomForest'}
                </span>
              </div>

              <div>
                <label className="label-field" htmlFor="p-machine">Select Machine</label>
                <select
                  id="p-machine"
                  required
                  className="input-field"
                  value={form.machine_id}
                  onChange={(e) => setForm({ ...form, machine_id: e.target.value })}
                >
                  {machines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.asset_code} — {m.name} {m.location ? `(${m.location})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label-field" htmlFor="f1">1. Temperature (Sensor_Temp_C, °C)</label>
                  <input
                    id="f1"
                    type="number"
                    step="0.01"
                    required
                    className="input-field font-mono tabular"
                    value={form.Sensor_Temp_C}
                    onChange={(e) => setForm({ ...form, Sensor_Temp_C: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-field" htmlFor="f2">2. Vibration (Sensor_Vibration_mm, mm)</label>
                  <input
                    id="f2"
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
                  <label className="label-field" htmlFor="f3">3. Voltage (Sensor_Voltage_V, V)</label>
                  <input
                    id="f3"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    className="input-field font-mono tabular"
                    value={form.Sensor_Voltage_V}
                    onChange={(e) => setForm({ ...form, Sensor_Voltage_V: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label-field" htmlFor="f4">4. 12h Temp Mean (°C)</label>
                  <input
                    id="f4"
                    type="number"
                    step="0.01"
                    required
                    className="input-field font-mono tabular"
                    value={form.Temperature_Rolling_Mean_12h}
                    onChange={(e) => setForm({ ...form, Temperature_Rolling_Mean_12h: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="label-field" htmlFor="f5">5. 12h Vibration Std Dev (mm)</label>
                  <input
                    id="f5"
                    type="number"
                    step="0.001"
                    min="0"
                    required
                    className="input-field font-mono tabular"
                    value={form.Vibration_Rolling_Std_12h}
                    onChange={(e) => setForm({ ...form, Vibration_Rolling_Std_12h: e.target.value })}
                  />
                </div>
              </div>

              <div className="panel-muted p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="p-thresh" className="font-semibold text-ink">
                    Alert Probability Threshold
                  </label>
                  <span className="font-mono font-bold text-copper tabular">
                    {(Number(form.threshold) * 100).toFixed(0)}%
                  </span>
                </div>
                <input
                  id="p-thresh"
                  type="range"
                  min="0.10"
                  max="0.90"
                  step="0.05"
                  value={form.threshold}
                  onChange={(e) => setForm({ ...form, threshold: Number(e.target.value) })}
                  className="w-full accent-copper cursor-pointer"
                />
                <p className="text-[11px] text-muted">
                  Default is 50%. See <Link to="/diagnosis" className="text-copper font-medium hover:underline">Model Diagnosis</Link> for how lowering the threshold affects recall and false-alarm count on the validation set.
                </p>
              </div>

              <button type="submit" disabled={running} className="btn-primary w-full py-2.5">
                {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <BrainCircuit className="w-4 h-4" />}
                {running ? 'Evaluating model...' : 'Run Prediction'}
              </button>
            </form>

            {/* Prediction Result */}
            <div className="lg:col-span-5 panel p-6 space-y-5">
              <h2 className="font-display text-base font-bold text-ink pb-3 border-b border-line">
                Forecast Assessment
              </h2>
              {!result ? (
                <div className="py-12 text-center space-y-2 text-muted text-sm">
                  <BrainCircuit className="w-7 h-7 mx-auto opacity-45" />
                  <p>Enter sensor readings and click <strong>Run Prediction</strong> to view the 24-hour risk estimate.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div
                    className={`rounded-md border p-4 space-y-3 ${
                      result.is_placeholder
                        ? 'border-warn-border bg-warn-soft'
                        : result.failure_in_24_hours === 1
                          ? 'border-danger-border bg-danger-soft'
                          : 'border-ok-border bg-ok-soft'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        {result.failure_in_24_hours === 1 ? (
                          <ShieldAlert className="w-5 h-5 text-danger shrink-0" />
                        ) : result.is_placeholder ? (
                          <AlertTriangle className="w-5 h-5 text-warn shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5 text-ok shrink-0" />
                        )}
                        <div>
                          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                            Failure_In_24_Hours = {result.failure_in_24_hours}
                          </p>
                          <p className="font-display text-lg font-bold text-ink">
                            {result.is_placeholder
                              ? 'Placeholder Output'
                              : result.failure_in_24_hours === 1
                                ? 'Elevated Risk Estimate'
                                : 'No Failure Estimated'}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={result.risk_level} />
                    </div>

                    {result.failure_probability !== null && (
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-muted">Estimated probability</span>
                          <span className="font-mono font-semibold text-ink tabular">
                            {(result.failure_probability * 100).toFixed(2)}%
                          </span>
                        </div>
                        <div className="h-2 rounded-sm bg-white/80 border border-line overflow-hidden">
                          <div
                            className={`h-full ${result.failure_in_24_hours === 1 ? 'bg-danger' : 'bg-ok'}`}
                            style={{ width: `${Math.max(2, result.failure_probability * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="panel-muted p-4 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Maintenance Recommendation
                    </p>
                    <p className="text-sm text-ink leading-relaxed">{result.recommendation}</p>
                  </div>

                  <p className="text-[11px] font-mono text-muted">
                    Timestamp: {new Date(result.predicted_at).toLocaleString()} · Cutoff {(result.threshold_used * 100).toFixed(0)}% · ID #{result.id}
                  </p>
                </div>
              )}

              <p className="pt-4 border-t border-line text-[11px] text-muted leading-relaxed">
                <strong>Important:</strong> Machine learning outputs are probabilistic risk estimates, not guaranteed failure warnings. Confirm alerts with physical inspection.
              </p>
            </div>
          </div>

          {/* Prediction History */}
          <div className="panel overflow-hidden">
            <div className="px-6 py-4 border-b border-line">
              <h2 className="font-display text-base font-bold text-ink">Prediction History</h2>
            </div>
            {history.length === 0 ? (
              <p className="p-6 text-sm text-muted">No predictions recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left font-mono">
                  <thead className="bg-[#FAF9F6] border-b border-line text-[11px] uppercase tracking-wider text-muted">
                    <tr>
                      <th className="py-2.5 px-4">Timestamp</th>
                      <th className="py-2.5 px-4">Machine</th>
                      <th className="py-2.5 px-4">Temp / Vib / Volt</th>
                      <th className="py-2.5 px-4 text-right">Prob.</th>
                      <th className="py-2.5 px-4">Result</th>
                      <th className="py-2.5 px-4 font-sans">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {history.map((p) => (
                      <tr key={p.id} className="hover:bg-[#FAF9F6]">
                        <td className="py-2.5 px-4 text-muted whitespace-nowrap">{new Date(p.predicted_at).toLocaleString()}</td>
                        <td className="py-2.5 px-4 text-navy font-semibold">{p.asset_code || `#${p.machine_id}`}</td>
                        <td className="py-2.5 px-4 text-ink tabular whitespace-nowrap">
                          {p.sensor_temp_c.toFixed(1)}°C / {p.sensor_vibration_mm.toFixed(2)}mm / {p.sensor_voltage_v.toFixed(1)}V
                        </td>
                        <td className="py-2.5 px-4 text-right text-ink tabular">
                          {p.failure_probability !== null ? `${(p.failure_probability * 100).toFixed(1)}%` : 'N/A'}
                        </td>
                        <td className="py-2.5 px-4 font-semibold">
                          {p.is_placeholder ? (
                            <span className="text-[#946411]">PLACEHOLDER</span>
                          ) : p.failure_in_24_hours === 1 ? (
                            <span className="text-danger">1 (Alert)</span>
                          ) : (
                            <span className="text-ok">0 (Normal)</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-sans"><StatusBadge status={p.risk_level} /></td>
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
