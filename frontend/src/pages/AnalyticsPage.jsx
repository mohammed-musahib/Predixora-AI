import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Cpu,
  Database,
  FileSpreadsheet,
  ShieldAlert,
  Upload,
} from 'lucide-react'
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AppShell } from '../components/layout/AppShell'
import { LoadingState } from '../components/ui'
import { useToast } from '../context/ToastContext'
import { api } from '../services/api'

const tooltipStyle = {
  backgroundColor: '#FFFFFF',
  borderColor: '#E3E5E7',
  borderRadius: '6px',
  color: '#20262D',
  fontSize: '12px',
  boxShadow: '0 8px 24px rgba(23, 43, 58, 0.08)',
}

const FEATURE_DESCRIPTIONS = {
  Sensor_Vibration_mm: 'Instantaneous hourly mechanical vibration (bearing wear / imbalance)',
  Temperature_Rolling_Mean_12h: '12-hour rolling temperature mean (sustained heating trend)',
  Sensor_Temp_C: 'Instantaneous hourly motor temperature',
  Vibration_Rolling_Std_12h: '12-hour rolling vibration standard deviation (erratic instability)',
  Sensor_Voltage_V: 'Supply line voltage stability',
}

function formatSourceLabel(src) {
  if (src === 'csv_upload') return 'CSV upload'
  if (src === 'manual') return 'Manual entry'
  if (src === 'prediction_input') return 'Prediction input'
  return src || 'unknown'
}

export function AnalyticsPage() {
  const { notify } = useToast()
  const [machines, setMachines] = useState([])
  const [machineId, setMachineId] = useState('')
  const [limit, setLimit] = useState(120)
  const [trendPayload, setTrendPayload] = useState(null)
  const [predSeries, setPredSeries] = useState([])
  const [fiData, setFiData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    const mFilter = machineId ? Number(machineId) : null
    Promise.all([
      api.listMachines(),
      api.analyticsTrends(mFilter, limit),
      api.analyticsPredictions(mFilter, 80),
      api.featureImportance(),
    ])
      .then(([mList, tRes, pRes, fRes]) => {
        setMachines(mList)
        setTrendPayload(tRes)
        setPredSeries(pRes.series || [])
        setFiData(fRes)
      })
      .catch((err) => notify(err.message, 'error'))
      .finally(() => setLoading(false))
  }, [machineId, limit])

  const trends = trendPayload?.series || []
  const summary = trendPayload?.summary || null
  const srcCounts = trendPayload?.source_breakdown || {
    csv_upload: 0,
    manual: 0,
    prediction_input: 0,
  }
  const hasSensorData = trends.length > 0

  const ev = fiData?.evaluation
  const ds = fiData?.dataset_summary
  const cm = ev?.confusion_matrix
  const missedFailures = cm ? cm[1][0] : 0
  const caughtFailures = cm ? cm[1][1] : 0
  const totalTestFailures = caughtFailures + missedFailures
  const zeroRecall = ev && ev.recall_class_1 === 0

  const fiRows = fiData?.importances || []
  const fiSum = fiRows.reduce((acc, item) => acc + Number(item.importance || 0), 0)
  const fiChart = fiRows.map((item) => ({
    feature: item.feature,
    raw: Number(item.importance),
    pct: Number((item.importance * 100).toFixed(4)),
  }))

  return (
    <AppShell
      title="Analytics"
      subtitle="Sensor trends, exact Colab feature importances, and model performance metrics"
      actions={
        <div className="flex items-center gap-2">
          <select
            className="input-field py-1.5 text-xs w-auto hidden sm:block"
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            aria-label="History window"
          >
            <option value={50}>Last 50</option>
            <option value={120}>Last 120</option>
            <option value={300}>Last 300</option>
          </select>
          <select
            className="input-field py-1.5 text-xs w-auto min-w-[140px]"
            value={machineId}
            onChange={(e) => setMachineId(e.target.value)}
            aria-label="Filter by machine"
          >
            <option value="">All machines</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.asset_code} — {m.name}
              </option>
            ))}
          </select>
        </div>
      }
    >
      {loading ? (
        <LoadingState label="Loading analytics workspace..." />
      ) : (
        <div className="space-y-6">
          {/* Source Distinction Bar */}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="panel p-4 flex items-start gap-3">
              <div className="w-8 h-8 rounded-md bg-paper border border-line flex items-center justify-center text-navy shrink-0">
                <Database className="w-4 h-4" />
              </div>
              <div className="text-xs leading-relaxed">
                <p className="font-semibold text-ink">
                  Model Evaluation Reference{' '}
                  <span className="ml-1.5 font-mono text-[10px] px-1.5 py-0.5 rounded bg-paper border border-line text-navy">
                    STATIC TEST SET
                  </span>
                </p>
                <p className="text-muted mt-0.5">
                  Unmodified metrics from <code className="text-ink">{fiData?.model_version}</code> evaluated on{' '}
                  {ds?.test_rows?.toLocaleString() || '1,993'} held-out rows from <code>iot_sensor_telemetry.csv</code>.
                </p>
              </div>
            </div>

            <div className="panel p-4 flex items-start gap-3">
              <div className="w-8 h-8 rounded-md bg-paper border border-line flex items-center justify-center text-ok shrink-0">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <div className="text-xs leading-relaxed">
                <p className="font-semibold text-ink">
                  Uploaded Sensor Readings{' '}
                  <span
                    className={`ml-1.5 font-mono text-[10px] px-1.5 py-0.5 rounded border ${
                      hasSensorData
                        ? 'bg-ok-soft text-ok border-ok-border'
                        : 'bg-warn-soft text-[#946411] border-warn-border'
                    }`}
                  >
                    {hasSensorData ? 'REAL UPLOADED DATA' : 'NO DATA YET'}
                  </span>
                </p>
                {hasSensorData ? (
                  <p className="text-muted mt-0.5">
                    Plotting {trendPayload.count} of {trendPayload.total_available} stored readings ({srcCounts.csv_upload} CSV · {srcCounts.manual} manual · {srcCounts.prediction_input} prediction). Not live IoT streaming.
                  </p>
                ) : (
                  <p className="text-muted mt-0.5">
                    No demonstration data is substituted. Upload a CSV or enter manual readings to plot sensor trends.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Model Metrics KPI Strip */}
          {ev && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="panel p-5">
                  <p className="text-xs font-medium text-muted">Accuracy</p>
                  <p className="mt-1.5 font-display text-3xl font-bold text-ink tabular">
                    {(ev.accuracy * 100).toFixed(2)}%
                  </p>
                  <p className="mt-1 text-xs text-muted font-mono">
                    {cm ? `${cm[0][0].toLocaleString()} / ${(ds?.test_rows || 1993).toLocaleString()} correct` : 'Default 0.50 cutoff'}
                  </p>
                </div>

                <div className="panel p-5">
                  <p className="text-xs font-medium text-muted">Precision (Class 1)</p>
                  <p className={`mt-1.5 font-display text-3xl font-bold tabular ${ev.precision_class_1 === 0 ? 'text-[#946411]' : 'text-navy'}`}>
                    {ev.precision_class_1.toFixed(2)}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {cm ? `${cm[1][1]} TP / ${cm[1][1] + cm[0][1]} predicted alerts` : 'Positive class'}
                  </p>
                </div>

                <div className={`panel p-5 ${zeroRecall ? 'border-l-4 border-l-danger bg-danger-soft/50' : ''}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs font-semibold ${zeroRecall ? 'text-danger' : 'text-muted'}`}>
                      Recall (Class 1)
                    </p>
                    {zeroRecall && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-danger">
                        <AlertTriangle className="w-3 h-3" /> ZERO
                      </span>
                    )}
                  </div>
                  <p className={`mt-1.5 font-display text-3xl font-bold tabular ${zeroRecall ? 'text-danger' : 'text-ok'}`}>
                    {ev.recall_class_1.toFixed(2)}
                  </p>
                  <p className={`mt-1 text-xs ${zeroRecall ? 'text-danger font-medium' : 'text-muted'}`}>
                    {caughtFailures} of {totalTestFailures} failures caught
                  </p>
                </div>

                <div className="panel p-5">
                  <p className="text-xs font-medium text-muted">F1-Score (Class 1)</p>
                  <p className={`mt-1.5 font-display text-3xl font-bold tabular ${ev.f1_class_1 === 0 ? 'text-[#946411]' : 'text-navy'}`}>
                    {ev.f1_class_1.toFixed(2)}
                  </p>
                  <p className="mt-1 text-xs text-muted">At cutoff {ev.threshold.toFixed(2)}</p>
                </div>
              </div>

              {zeroRecall && (
                <div role="alert" className="panel border-l-4 border-l-danger bg-danger-soft p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-danger shrink-0 mt-0.5" />
                    <div className="space-y-1 text-sm">
                      <p className="font-bold text-ink">
                        Zero Recall Warning — Model missed all {missedFailures} positive failure cases in the test set
                      </p>
                      <p className="text-xs text-[#593030] leading-relaxed">
                        Raw accuracy ({(ev.accuracy * 100).toFixed(2)}%) is dominated by {cm?.[0][0].toLocaleString() ?? '1,990'} normal hours. At the default 0.50 cutoff, TP = 0, FN = {missedFailures}, FP = {cm?.[0][1] ?? 0} (highest test probability: {ev.max_test_probability !== undefined ? `${(ev.max_test_probability * 100).toFixed(2)}%` : 'N/A'}). Metrics are never altered or inflated.
                      </p>
                    </div>
                  </div>
                  <Link to="/diagnosis" className="btn-navy text-xs shrink-0">
                    Open Diagnosis <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Feature Importance + Confusion Matrix */}
          <div className="grid xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7 panel p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-ink">Feature Importance (Colab Model)</h2>
                  <p className="text-xs text-muted mt-0.5">
                    Exact unmodified Gini weights · sum = <span className="font-mono text-navy">{fiSum.toFixed(6)}</span>
                  </p>
                </div>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-paper border border-line text-muted">
                  {fiData?.mode === 'real_model' ? 'MODEL.PKL VERIFIED' : 'METADATA'}
                </span>
              </div>

              {fiChart.length === 0 ? (
                <p className="text-sm text-muted py-8 text-center">No feature importance metadata available.</p>
              ) : (
                <>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={fiChart} layout="vertical" margin={{ left: 6, right: 24, top: 4, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E3E5E7" horizontal={false} />
                        <XAxis type="number" stroke="#68717C" tick={{ fontSize: 11 }} unit="%" domain={[0, 45]} />
                        <YAxis
                          type="category"
                          dataKey="feature"
                          stroke="#20262D"
                          tick={{ fontSize: 10.5, fontFamily: 'ui-monospace, monospace' }}
                          width={185}
                        />
                        <Tooltip
                          contentStyle={tooltipStyle}
                          formatter={(val, _, item) => [
                            `${Number(val).toFixed(4)}% (weight: ${item.payload.raw.toFixed(6)})`,
                            'Importance',
                          ]}
                        />
                        <Bar dataKey="pct" radius={[0, 3, 3, 0]} barSize={22}>
                          {fiChart.map((_, i) => (
                            <Cell key={i} fill={i === 0 ? '#D97736' : i < 3 ? '#172B3A' : '#8E9CA6'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="overflow-x-auto border border-line rounded-md">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#FAF9F6] border-b border-line text-[10px] uppercase tracking-wider text-muted">
                        <tr>
                          <th className="py-2 px-3">#</th>
                          <th className="py-2 px-3">Feature</th>
                          <th className="py-2 px-3 text-right">Weight</th>
                          <th className="py-2 px-3 text-right">Share</th>
                          <th className="py-2 px-3 hidden sm:table-cell">Meaning</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {fiRows.map((item, idx) => (
                          <tr key={item.feature} className="hover:bg-[#FAF9F6]">
                            <td className="py-2 px-3 font-mono text-muted">{idx + 1}</td>
                            <td className="py-2 px-3 font-mono text-ink whitespace-nowrap">{item.feature}</td>
                            <td className="py-2 px-3 text-right font-mono font-semibold text-navy tabular">
                              {Number(item.importance).toFixed(6)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-ink tabular">
                              {(item.importance * 100).toFixed(4)}%
                            </td>
                            <td className="py-2 px-3 text-muted hidden sm:table-cell">
                              {FEATURE_DESCRIPTIONS[item.feature] || 'Model input'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            <div className="xl:col-span-5 panel p-6 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-base font-bold text-ink">Confusion Matrix</h2>
                  <p className="text-xs text-muted mt-0.5">
                    Test split: {ds?.test_start_timestamp?.slice(0, 10) || '2023-11-29'} → {ds?.end_timestamp?.slice(0, 10) || '2024-02-20'}
                  </p>
                </div>
                {cm && (
                  <div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] font-mono text-muted mb-1.5 text-center">
                      <span />
                      <span>Pred: 0</span>
                      <span>Pred: 1</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 items-center">
                      <span className="text-[11px] font-mono text-muted text-right pr-2">Actual: 0</span>
                      <div className="rounded-md bg-navy text-white p-4 text-center">
                        <p className="font-display text-2xl font-bold tabular">{cm[0][0].toLocaleString()}</p>
                        <p className="text-[10px] text-[#B5C4CF] uppercase tracking-wider mt-0.5">True Neg</p>
                      </div>
                      <div className="rounded-md bg-paper border border-line p-4 text-center">
                        <p className="font-display text-2xl font-bold text-muted tabular">{cm[0][1]}</p>
                        <p className="text-[10px] text-muted uppercase tracking-wider mt-0.5">False Pos</p>
                      </div>

                      <span className="text-[11px] font-mono text-muted text-right pr-2">Actual: 1</span>
                      <div className="rounded-md bg-danger-soft border border-danger-border p-4 text-center">
                        <p className="font-display text-2xl font-bold text-danger tabular">{cm[1][0]}</p>
                        <p className="text-[10px] text-danger uppercase tracking-wider mt-0.5">Missed (FN)</p>
                      </div>
                      <div className="rounded-md bg-paper border border-line p-4 text-center">
                        <p className="font-display text-2xl font-bold text-muted tabular">{cm[1][1]}</p>
                        <p className="text-[10px] text-muted uppercase tracking-wider mt-0.5">True Pos</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <Link to="/diagnosis" className="panel-muted p-4 flex items-center justify-between gap-3 hover:border-copper transition-colors group">
                <div>
                  <p className="text-xs font-semibold text-ink group-hover:text-copper">
                    Inspect full Model Diagnosis
                  </p>
                  <p className="text-[11px] text-muted mt-0.5">
                    Precision-recall curve, threshold sweep &amp; 5-model comparison
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-muted group-hover:text-copper shrink-0" />
              </Link>
            </div>
          </div>

          {/* Sensor Trends */}
          <section className="space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-ink flex items-center gap-2">
                <Activity className="w-4 h-4 text-copper" />
                Sensor Reading Trends
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Actual readings uploaded or entered into your workspace.
              </p>
            </div>

            {!hasSensorData ? (
              <div className="panel border-dashed p-10 text-center space-y-4">
                <div className="w-11 h-11 rounded-md bg-paper border border-line mx-auto flex items-center justify-center text-muted">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div className="space-y-1 max-w-lg mx-auto">
                  <h3 className="font-display text-base font-bold text-ink">No sensor data available</h3>
                  <p className="text-sm text-muted">
                    Upload a CSV telemetry log or enter readings manually to populate temperature, vibration, and voltage trend charts.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <Link to="/sensors" className="btn-primary text-xs sm:text-sm">
                    <Upload className="w-4 h-4" /> Upload CSV / Log Readings
                  </Link>
                  {machines.length === 0 && (
                    <Link to="/machines" className="btn-outline text-xs sm:text-sm">
                      <Cpu className="w-4 h-4" /> Add Machine
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid lg:grid-cols-2 gap-6">
                {/* Temperature */}
                <div className="panel p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-ink">Temperature Trend (°C)</h3>
                      <p className="text-xs text-muted">Hourly value vs. 12h rolling mean</p>
                    </div>
                    {summary && (
                      <div className="flex gap-1.5 font-mono text-[10px]">
                        <span className="px-2 py-0.5 rounded bg-paper border border-line text-muted">min {summary.temp_min}°</span>
                        <span className="px-2 py-0.5 rounded bg-paper border border-line text-ink">avg {summary.temp_avg}°</span>
                        <span className="px-2 py-0.5 rounded bg-copper-soft border border-copper-border text-copper">max {summary.temp_max}°</span>
                      </div>
                    )}
                  </div>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trends} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E3E5E7" />
                        <XAxis dataKey="label" stroke="#68717C" tick={{ fontSize: 10 }} minTickGap={30} />
                        <YAxis stroke="#68717C" tick={{ fontSize: 11 }} unit="°" width={46} domain={['auto', 'auto']} />
                        <Tooltip
                          contentStyle={tooltipStyle}
                          formatter={(val, name) => [`${val} °C`, name]}
                          labelFormatter={(l, p) => (p?.[0]?.payload?.source ? `${l} · ${formatSourceLabel(p[0].payload.source)}` : l)}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Line type="monotone" dataKey="temp" name="Sensor_Temp_C" stroke="#172B3A" strokeWidth={2} dot={trends.length <= 25} />
                        <Line type="monotone" dataKey="temp_mean_12h" name="12h Rolling Mean" stroke="#D97736" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Vibration */}
                <div className="panel p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-ink">Vibration Trend (mm)</h3>
                      <p className="text-xs text-muted">Amplitude + 12h rolling std (right axis)</p>
                    </div>
                    {summary && (
                      <div className="flex gap-1.5 font-mono text-[10px]">
                        <span className="px-2 py-0.5 rounded bg-paper border border-line text-muted">min {summary.vib_min}</span>
                        <span className="px-2 py-0.5 rounded bg-ok-soft border border-ok-border text-ok">avg {summary.vib_avg}</span>
                        <span className="px-2 py-0.5 rounded bg-danger-soft border border-danger-border text-danger">max {summary.vib_max}</span>
                      </div>
                    )}
                  </div>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={trends} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E3E5E7" />
                        <XAxis dataKey="label" stroke="#68717C" tick={{ fontSize: 10 }} minTickGap={30} />
                        <YAxis yAxisId="left" stroke="#68717C" tick={{ fontSize: 11 }} width={44} domain={['auto', 'auto']} />
                        <YAxis yAxisId="right" orientation="right" stroke="#D97736" tick={{ fontSize: 10 }} width={40} />
                        <Tooltip
                          contentStyle={tooltipStyle}
                          formatter={(val, name) => [`${val} mm`, name]}
                          labelFormatter={(l, p) => (p?.[0]?.payload?.source ? `${l} · ${formatSourceLabel(p[0].payload.source)}` : l)}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Area yAxisId="left" type="monotone" dataKey="vibration" name="Sensor_Vibration_mm" stroke="#27845A" fill="#27845A" fillOpacity={0.12} strokeWidth={2} />
                        <Line yAxisId="right" type="monotone" dataKey="vib_std_12h" name="12h Rolling Std" stroke="#D97736" strokeWidth={2} dot={false} connectNulls={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Voltage */}
                <div className="panel p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-ink">Voltage Trend (V)</h3>
                      <p className="text-xs text-muted">Supply voltage vs. 220 V reference</p>
                    </div>
                    {summary && (
                      <div className="flex gap-1.5 font-mono text-[10px]">
                        <span className="px-2 py-0.5 rounded bg-paper border border-line text-muted">min {summary.volt_min}V</span>
                        <span className="px-2 py-0.5 rounded bg-paper border border-line text-ink">avg {summary.volt_avg}V</span>
                        <span className="px-2 py-0.5 rounded bg-paper border border-line text-muted">max {summary.volt_max}V</span>
                      </div>
                    )}
                  </div>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trends} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E3E5E7" />
                        <XAxis dataKey="label" stroke="#68717C" tick={{ fontSize: 10 }} minTickGap={30} />
                        <YAxis stroke="#68717C" tick={{ fontSize: 11 }} unit="V" width={54} domain={['auto', 'auto']} />
                        <Tooltip
                          contentStyle={tooltipStyle}
                          formatter={(val, name) => [`${val} V`, name]}
                          labelFormatter={(l, p) => (p?.[0]?.payload?.source ? `${l} · ${formatSourceLabel(p[0].payload.source)}` : l)}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <ReferenceLine y={220} stroke="#D99A28" strokeDasharray="4 4" label={{ value: '220V', fill: '#946411', fontSize: 10, position: 'right' }} />
                        <Line type="monotone" dataKey="voltage" name="Sensor_Voltage_V" stroke="#172B3A" strokeWidth={2} dot={trends.length <= 25} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Prediction Probability History */}
                <div className="panel p-6">
                  <div className="mb-4">
                    <h3 className="font-display text-base font-bold text-ink">Prediction History (%)</h3>
                    <p className="text-xs text-muted">Estimated risk probabilities vs. 50% default cutoff</p>
                  </div>
                  {predSeries.length === 0 ? (
                    <div className="h-72 flex flex-col items-center justify-center text-sm text-muted gap-3 border border-dashed border-line rounded-md">
                      <p>No predictions saved yet.</p>
                      <Link to="/predict" className="btn-outline text-xs py-1.5 px-3">Run Prediction</Link>
                    </div>
                  ) : (
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={predSeries} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E3E5E7" />
                          <XAxis dataKey="label" stroke="#68717C" tick={{ fontSize: 10 }} minTickGap={24} />
                          <YAxis stroke="#68717C" tick={{ fontSize: 11 }} domain={[0, 100]} unit="%" width={46} />
                          <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, 'Probability']} />
                          <ReferenceLine y={50} stroke="#C74747" strokeDasharray="4 4" label={{ value: '50% cutoff', fill: '#C74747', fontSize: 10, position: 'insideTopRight' }} />
                          <Bar dataKey="probability_pct" name="Risk (%)" radius={[3, 3, 0, 0]}>
                            {predSeries.map((entry, idx) => (
                              <Cell
                                key={idx}
                                fill={
                                  entry.failure_in_24_hours === 1
                                    ? '#C74747'
                                    : (entry.probability_pct || 0) >= 20
                                      ? '#D99A28'
                                      : '#27845A'
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  )
}
