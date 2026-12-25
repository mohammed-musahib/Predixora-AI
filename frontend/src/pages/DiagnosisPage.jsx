import React, { useEffect, useState } from 'react'
import { BookOpen } from 'lucide-react'
import { ModelDiagnosisSection } from '../components/analytics/ModelDiagnosisSection'
import { AppShell } from '../components/layout/AppShell'
import { LoadingState } from '../components/ui'
import { useToast } from '../context/ToastContext'
import { api } from '../services/api'

const METRIC_GUIDE = [
  {
    term: 'Accuracy',
    plain: 'Percentage of all hours classified correctly (normal + failure combined).',
    caveat: 'Misleading when 99.85% of hours are normal — predicting "no failure" always scores 99.85%.',
  },
  {
    term: 'Precision',
    plain: 'When the system raises a failure alert, how often is a failure actually coming?',
    caveat: 'Low precision means more false alarms for maintenance technicians to inspect.',
  },
  {
    term: 'Recall',
    plain: 'Of all real failures that occurred, what fraction did the model catch in advance?',
    caveat: 'Zero recall (0.00) means all 3 real failure events were missed at the default 0.50 cutoff.',
  },
  {
    term: 'F1-Score',
    plain: 'Balances precision and recall into one number (0.00 = worst, 1.00 = perfect).',
    caveat: 'Drops to 0.00 whenever either precision or recall is zero.',
  },
  {
    term: 'Confusion Matrix',
    plain: 'Four buckets showing TN (quiet normal), FP (false alarm), FN (missed failure), and TP (caught failure).',
    caveat: 'Essential for spotting whether high accuracy hides missed breakdowns.',
  },
  {
    term: 'Class Imbalance',
    plain: 'Only 15 of 9,965 hours precede a failure (0.15%).',
    caveat: 'With only 3 test failures, a single caught or missed event shifts Recall by 33.3%.',
  },
]

export function DiagnosisPage() {
  const { notify } = useToast()
  const [diagnosis, setDiagnosis] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.modelDiagnosis()
      .then(setDiagnosis)
      .catch((err) => notify(err.message || 'Could not load model diagnosis.', 'error'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <AppShell
      title="Model Diagnosis"
      subtitle="Plain-language metric guide, class imbalance analysis, PR curve, and model comparison"
    >
      {loading ? (
        <LoadingState label="Loading diagnosis report..." />
      ) : (
        <div className="space-y-6">
          {/* Plain-language guide for technical & non-technical stakeholders */}
          <div className="panel p-6 space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-copper" />
              <h2 className="font-display text-base font-bold text-ink">Understanding Model Metrics</h2>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {METRIC_GUIDE.map((item) => (
                <div key={item.term} className="panel-muted p-4 space-y-1.5">
                  <p className="font-display text-sm font-bold text-navy">{item.term}</p>
                  <p className="text-xs text-ink leading-relaxed">{item.plain}</p>
                  <p className="text-[11px] text-muted leading-relaxed pt-1 border-t border-line">{item.caveat}</p>
                </div>
              ))}
            </div>
          </div>

          <ModelDiagnosisSection diagnosis={diagnosis} />
        </div>
      )}
    </AppShell>
  )
}
