import React from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Cpu,
  FileText,
  Lock,
  Upload,
} from 'lucide-react'
import { BrandLogo } from '../components/layout/AppShell'
import { useAuth } from '../context/AuthContext'

const CAPABILITIES = [
  {
    icon: BrainCircuit,
    title: '24-Hour Failure Forecasting',
    desc: 'Evaluates exact 5-feature telemetry vectors using your serialized Random Forest classifier and logs risk scores with maintenance guidance.',
  },
  {
    icon: Cpu,
    title: 'Asset & Fleet Registry',
    desc: 'Register, search, filter, and track industrial motors across bays and locations with isolated per-account ownership.',
  },
  {
    icon: Upload,
    title: 'CSV Telemetry Ingestion',
    desc: 'Preview datasets before uploading. The server sorts timestamps chronologically and derives 12-hour rolling mean and standard deviation.',
  },
  {
    icon: BarChart3,
    title: 'Transparent Model Analytics',
    desc: 'Visualize temperature, vibration, and voltage trends alongside exact Colab feature importances, confusion matrix, and honest zero-recall warnings.',
  },
  {
    icon: Activity,
    title: 'Dedicated Model Diagnosis',
    desc: 'Inspect class imbalance, precision-recall curves, validation threshold sweeps, and leak-free alternative model comparisons.',
  },
  {
    icon: FileText,
    title: 'Downloadable PDF Reports',
    desc: 'Export fleet-wide or per-machine engineering health reports containing prediction summaries and model transparency notes.',
  },
]

const WORKFLOW = [
  {
    step: '01',
    title: 'Register Equipment',
    desc: 'Add motors, pumps, or compressors with unique asset codes, types, locations, and baseline statuses.',
  },
  {
    step: '02',
    title: 'Ingest Sensor Logs',
    desc: 'Submit manual readings or upload historical IoT CSV files containing temperature, vibration, and voltage.',
  },
  {
    step: '03',
    title: 'Engineer Rolling Signals',
    desc: 'The pipeline computes 12-hour rolling temperature mean and vibration standard deviation chronologically.',
  },
  {
    step: '04',
    title: 'Forecast & Diagnose',
    desc: 'Run Failure_In_24_Hours inference, inspect recommendations, review diagnosis curves, and export PDFs.',
  },
]

const STACK = [
  { layer: 'Interface', tech: 'React 18, Vite 6, Tailwind CSS, Recharts, Manrope / Inter' },
  { layer: 'API Layer', tech: 'Python FastAPI, Pydantic v2, SQLAlchemy 2, ReportLab PDF' },
  { layer: 'Machine Learning', tech: 'scikit-learn 1.6, Random Forest (300 trees), Pandas, NumPy' },
  { layer: 'Storage & Auth', tech: 'PostgreSQL (Supabase) / SQLite dev, JWT + bcrypt hashing' },
]

function IndustrialTelemetryGraphic() {
  return (
    <div className="bg-navy text-white rounded-lg border border-navy-dark overflow-hidden shadow-popover">
      {/* Instrument header */}
      <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between text-[11px]">
        <div className="flex items-center gap-2 font-mono text-[#CBD5DC]">
          <span className="w-2 h-2 rounded-full bg-ok" />
          SAMPLE TELEMETRY · 2023-01-01
        </div>
        <span className="font-mono text-[#8FA4B3]">12H WINDOW</span>
      </div>

      {/* Custom technical SVG plot using exact first 15 hours from the real notebook */}
      <div className="px-5 pt-5 pb-3">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.08em] text-[#8FA4B3]">Temperature Profile</p>
            <p className="font-display text-xl font-bold tabular text-white mt-0.5">65.9 °C <span className="text-xs font-normal text-[#9CB0BF]">12h mean</span></p>
          </div>
          <div className="flex items-center gap-4 text-[10px] font-mono text-[#B5C4CF]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-white inline-block" /> Temp
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-copper inline-block" /> 12h Avg
            </span>
          </div>
        </div>

        <svg viewBox="0 0 420 156" className="w-full h-auto" role="img" aria-label="Sample hourly temperature and 12-hour rolling mean chart">
          {/* Warm-up region */}
          <rect x="28" y="10" width="290" height="120" fill="rgba(255,255,255,0.035)" />
          <text x="173" y="25" textAnchor="middle" fill="#7D95A7" fontSize="8.5" fontFamily="ui-monospace, monospace">
            12H ROLLING WARM-UP WINDOW
          </text>

          {/* Horizontal hairlines */}
          {[
            { y: 22, label: '70°' },
            { y: 62, label: '66°' },
            { y: 102, label: '62°' },
            { y: 130, label: '59°' },
          ].map((g) => (
            <g key={g.label}>
              <line x1="28" y1={g.y} x2="408" y2={g.y} stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
              <text x="22" y={g.y + 3} textAnchor="end" fill="#7D95A7" fontSize="8.5" fontFamily="ui-monospace, monospace">
                {g.label}
              </text>
            </g>
          ))}

          {/* Raw Temp polyline (exact notebook hours 0..14 scaled to 59..70°C) */}
          <polyline
            fill="none"
            stroke="#E5ECF0"
            strokeWidth="2"
            strokeLinejoin="round"
            points="28,57 55,76 82,53 109,26 136,79 163,79 190,25 217,49 244,86 271,56 298,86 325,86 352,65 379,129 406,123"
          />
          {/* Dots */}
          {[
            [28,57],[55,76],[82,53],[109,26],[136,79],[163,79],[190,25],[217,49],[244,86],[271,56],[298,86],[325,86],[352,65],[379,129],[406,123],
          ].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="2.6" fill="#172B3A" stroke="#E5ECF0" strokeWidth="1.5" />
          ))}

          {/* 12h rolling mean (hours 11..14) */}
          <polyline
            fill="none"
            stroke="#D97736"
            strokeWidth="2.5"
            strokeDasharray="5 3"
            points="325,63 352,64 379,68 406,74"
          />
          {[[325,63],[352,64],[379,68],[406,74]].map(([cx, cy], i) => (
            <circle key={`r${i}`} cx={cx} cy={cy} r="3" fill="#D97736" />
          ))}

          {/* X-axis ticks */}
          {[
            { x: 28, t: '00:00' },
            { x: 136, t: '04:00' },
            { x: 244, t: '08:00' },
            { x: 325, t: '11:00' },
            { x: 406, t: '14:00' },
          ].map((tk) => (
            <text key={tk.t} x={tk.x} y="147" textAnchor="middle" fill="#8FA4B3" fontSize="8.5" fontFamily="ui-monospace, monospace">
              {tk.t}
            </text>
          ))}
        </svg>
      </div>

      {/* Exact 5-feature contract footer */}
      <div className="px-5 py-4 border-t border-white/10 bg-navy-dark grid grid-cols-3 gap-3 text-[11px]">
        <div>
          <p className="text-[#7D95A7] uppercase tracking-wider text-[9px]">Vibration</p>
          <p className="font-mono font-semibold text-white mt-0.5 tabular">1.18 mm</p>
        </div>
        <div>
          <p className="text-[#7D95A7] uppercase tracking-wider text-[9px]">Voltage</p>
          <p className="font-mono font-semibold text-white mt-0.5 tabular">220.2 V</p>
        </div>
        <div>
          <p className="text-[#7D95A7] uppercase tracking-wider text-[9px]">Target</p>
          <p className="font-mono font-semibold text-copper mt-0.5">24h Risk</p>
        </div>
      </div>
    </div>
  )
}

export function LandingPage() {
  const { user } = useAuth()

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      {/* Navigation */}
      <header className="sticky top-0 z-40 bg-surface border-b border-line">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <BrandLogo to="/" />
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-muted">
            <a href="#overview" className="hover:text-ink transition-colors">Overview</a>
            <a href="#capabilities" className="hover:text-ink transition-colors">Capabilities</a>
            <a href="#how-it-works" className="hover:text-ink transition-colors">How It Works</a>
            <a href="#technology" className="hover:text-ink transition-colors">Technology</a>
          </nav>
          <div className="flex items-center gap-2.5">
            {user ? (
              <Link to="/dashboard" className="btn-primary text-xs sm:text-sm">
                Open Platform <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-outline text-xs sm:text-sm">Sign in</Link>
                <Link to="/register" className="btn-navy text-xs sm:text-sm">Get Started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Asymmetric Split Hero */}
      <section className="border-b border-line">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="eyebrow">PREDIXORA AI · Predict Smarter. Maintain Better.</p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-ink leading-[1.08] tracking-[-0.03em]">
              Know Your Machines Before They Fail.
            </h1>
            <p className="text-base sm:text-lg text-muted leading-relaxed max-w-xl">
              Turn industrial sensor data into actionable maintenance intelligence with machine learning.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to={user ? '/dashboard' : '/register'} className="btn-primary px-5 py-2.5">
                Explore Platform <ArrowRight className="w-4 h-4" />
              </Link>
              <a href="#how-it-works" className="btn-outline px-5 py-2.5">
                View How It Works
              </a>
            </div>
            <div className="pt-4 border-t border-line grid grid-cols-3 gap-6 max-w-md">
              <div>
                <p className="font-display text-2xl font-bold text-navy tabular">9,965</p>
                <p className="text-xs text-muted mt-0.5">Processed hours</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-navy tabular">5</p>
                <p className="text-xs text-muted mt-0.5">Sensor features</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-navy tabular">24h</p>
                <p className="text-xs text-muted mt-0.5">Forecast horizon</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <IndustrialTelemetryGraphic />
          </div>
        </div>
      </section>

      {/* Product Overview */}
      <section id="overview" className="bg-surface border-b border-line py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-4">
            <p className="eyebrow mb-2">Product Overview</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink leading-tight">
              Built for reliability teams who value honest metrics.
            </h2>
          </div>
          <div className="lg:col-span-8 grid sm:grid-cols-2 gap-8 text-sm text-muted leading-relaxed">
            <p>
              PREDIXORA AI connects industrial equipment records, CSV telemetry ingestion, and a serialized Random Forest classifier into a single calm operational workspace. Every reading and prediction is persisted in PostgreSQL with full per-account ownership checks.
            </p>
            <p>
              Unlike black-box demos, the platform exposes real test-set limitations transparently — including the zero-recall warning at the default 0.50 cutoff, validation precision-recall curves, and exact feature importance weights from the original trained model.
            </p>
          </div>
        </div>
      </section>

      {/* Capabilities (Architectural Hairline Grid) */}
      <section id="capabilities" className="border-b border-line py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="max-w-2xl mb-12">
            <p className="eyebrow mb-2">Platform Capabilities</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
              From raw telemetry CSV to downloadable maintenance reports.
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-line bg-surface">
            {CAPABILITIES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="p-7 border-r border-b border-line space-y-3 hover:bg-[#FAF9F6] transition-colors">
                <div className="w-9 h-9 rounded-md bg-paper border border-line flex items-center justify-center text-navy">
                  <Icon className="w-4 h-4" strokeWidth={1.8} />
                </div>
                <h3 className="font-display text-base font-bold text-ink">{title}</h3>
                <p className="text-sm text-muted leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-surface border-b border-line py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="max-w-2xl mb-12">
            <p className="eyebrow mb-2">How It Works</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
              A disciplined four-stage predictive workflow.
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {WORKFLOW.map((item) => (
              <div key={item.step} className="border-t-2 border-navy pt-5 space-y-2">
                <span className="font-mono text-xs font-semibold text-copper">{item.step}</span>
                <h3 className="font-display text-base font-bold text-ink">{item.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Technology Table */}
      <section id="technology" className="border-b border-line py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-4 space-y-3">
            <p className="eyebrow">Technology Stack</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
              Modern, maintainable engineering foundations.
            </h2>
            <p className="text-sm text-muted leading-relaxed">
              Prepared for GitHub source control, Supabase PostgreSQL, Render backend hosting, and Vercel frontend delivery.
            </p>
          </div>
          <div className="lg:col-span-8 panel overflow-hidden">
            {STACK.map((row, idx) => (
              <div
                key={row.layer}
                className={`px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-8 ${
                  idx !== STACK.length - 1 ? 'border-b border-line' : ''
                }`}
              >
                <span className="w-40 shrink-0 text-xs font-semibold uppercase tracking-wider text-navy flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-copper" />
                  {row.layer}
                </span>
                <span className="text-sm text-muted">{row.tech}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy text-[#B5C4CF] mt-auto py-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <BrandLogo to="/" inverted />
          <div className="text-xs space-y-1 sm:text-right">
            <p className="text-white font-medium">Predict Smarter. Maintain Better.</p>
            <p className="text-[#8FA4B3]">Uploaded CSV and manual telemetry only — not claimed as live IoT hardware streams.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
