import { useState } from 'react';
import api from '../utils/api';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
import { FlaskConical, Sparkles, Info, LayoutDashboard, ClipboardList, Plus, User } from 'lucide-react';
import DashboardLayout, { NavItem } from '../components/DashboardLayout';

const hrSidebarItems: NavItem[] = [
  { label: 'Dashboard', path: '/hr', icon: <LayoutDashboard size={18} /> },
  { label: 'Applications', path: '/hr/applications', icon: <ClipboardList size={18} /> },
  { label: 'Post Job', path: '/hr/jobs/new', icon: <Plus size={18} /> },
  { label: 'AI Analysis', path: '/hr/ai-analysis', icon: <Sparkles size={18} /> },
  { label: 'Evaluation', path: '/hr/evaluation', icon: <FlaskConical size={18} /> },
  { label: 'Profile', path: '/hr/profile', icon: <User size={18} /> },
];

interface EvalResult {
  precision: number;
  recall: number;
  f1_score: number;
  accuracy: number;
  true_positives: number;
  false_positives: number;
  true_negatives: number;
  false_negatives: number;
  total_cases: number;
  threshold: number;
  details: { score: number; predicted_relevant: boolean; ground_truth: boolean; outcome: string }[];
}

const MetricCard = ({ label, value, color, desc }: { label: string; value: number; color: string; desc: string }) => (
  <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
    <p className="text-sm text-gray-500 mb-1">{label}</p>
    <p className={`text-3xl font-bold ${color}`}>{(value * 100).toFixed(1)}%</p>
    <p className="text-xs text-gray-400 mt-1">{desc}</p>
  </div>
);

export default function Evaluation() {
  const [threshold, setThreshold] = useState(50);
  const [result, setResult] = useState<EvalResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runEvaluation = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/analytics/evaluation?threshold=${threshold}`);
      setResult(data);
    } catch (e: unknown) {
      setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Evaluation failed');
    } finally {
      setLoading(false);
    }
  };

  const chartData = result
    ? [
      { name: 'Precision', value: +(result.precision * 100).toFixed(1), fill: '#6366f1' },
      { name: 'Recall', value: +(result.recall * 100).toFixed(1), fill: '#22c55e' },
      { name: 'F1 Score', value: +(result.f1_score * 100).toFixed(1), fill: '#f59e0b' },
      { name: 'Accuracy', value: +(result.accuracy * 100).toFixed(1), fill: '#3b82f6' },
    ]
    : [];

  const confusionData = result
    ? [
      { label: 'True Positives (TP)', value: result.true_positives, color: 'bg-green-100 text-green-800' },
      { label: 'True Negatives (TN)', value: result.true_negatives, color: 'bg-blue-100 text-blue-800' },
      { label: 'False Positives (FP)', value: result.false_positives, color: 'bg-yellow-100 text-yellow-800' },
      { label: 'False Negatives (FN)', value: result.false_negatives, color: 'bg-red-100 text-red-800' },
    ]
    : [];

  return (
    <DashboardLayout
      title="System Evaluation"
      subtitle="Precision, Recall, F1 and Accuracy metrics"
      navItems={hrSidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/hr/profile"
    >
      <div className="max-w-5xl mx-auto">
        {/* Info box */}
        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 mb-6 flex gap-3">
          <Info size={18} className="text-indigo-500 mt-0.5 shrink-0" />
          <div className="text-sm text-indigo-700">
            <p className="font-medium mb-1">How it works</p>
            <p>Ground truth is derived from admin-set application statuses: <strong>shortlisted = relevant</strong>, <strong>rejected = not relevant</strong>. Pending/reviewed applications use a 60% score proxy. The system predicts "relevant" if the combined TF-IDF + skill score ≥ threshold.</p>
          </div>
        </div>

        {/* Controls */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 mb-6 flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Relevance Threshold: <span className="text-indigo-600 font-bold">{threshold}%</span>
            </label>
            <input
              type="range" min={10} max={90} step={5} value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-48 accent-indigo-600"
            />
          </div>
          <button
            onClick={runEvaluation}
            disabled={loading}
            className="bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors"
          >
            {loading ? 'Running...' : 'Run Evaluation'}
          </button>
        </div>

        {error && <p className="text-red-500 mb-4 text-sm">{error}</p>}

        {result && (
          <>
            <p className="text-sm text-gray-500 mb-4">
              Evaluated on <strong>{result.total_cases}</strong> applications at threshold <strong>{result.threshold}%</strong>
            </p>

            {/* Metric Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <MetricCard label="Precision" value={result.precision} color="text-indigo-600" desc="Of predicted relevant, how many were correct" />
              <MetricCard label="Recall" value={result.recall} color="text-green-600" desc="Of actual relevant, how many were found" />
              <MetricCard label="F1 Score" value={result.f1_score} color="text-yellow-600" desc="Harmonic mean of Precision and Recall" />
              <MetricCard label="Accuracy" value={result.accuracy} color="text-blue-600" desc="Overall correct predictions" />
            </div>

            {/* Bar Chart */}
            <div className="bg-white rounded-xl border border-gray-100 p-5 mb-6">
              <h2 className="font-semibold text-gray-700 mb-4">Metrics Comparison</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                  <Tooltip formatter={(v) => `${v}%`} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Confusion Matrix */}
            <div className="bg-white rounded-xl border border-gray-100 p-5 mb-6">
              <h2 className="font-semibold text-gray-700 mb-4">Confusion Matrix</h2>
              <div className="grid grid-cols-2 gap-3">
                {confusionData.map((c) => (
                  <div key={c.label} className={`rounded-xl p-4 ${c.color}`}>
                    <p className="text-2xl font-bold">{c.value}</p>
                    <p className="text-sm font-medium">{c.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Per-case details */}
            <div className="bg-white rounded-xl border border-gray-100 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">#</th>
                    <th className="px-4 py-3 text-left">Score</th>
                    <th className="px-4 py-3 text-left">Predicted</th>
                    <th className="px-4 py-3 text-left">Ground Truth</th>
                    <th className="px-4 py-3 text-left">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {result.details.map((d, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-4 py-2 text-gray-400">{i + 1}</td>
                      <td className="px-4 py-2 font-medium">{d.score.toFixed(1)}%</td>
                      <td className="px-4 py-2">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${d.predicted_relevant ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                          {d.predicted_relevant ? 'Relevant' : 'Not Relevant'}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${d.ground_truth ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>
                          {d.ground_truth ? 'Relevant' : 'Not Relevant'}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${d.outcome === 'TP' ? 'bg-green-100 text-green-700' :
                            d.outcome === 'TN' ? 'bg-blue-100 text-blue-700' :
                              d.outcome === 'FP' ? 'bg-yellow-100 text-yellow-700' :
                                'bg-red-100 text-red-700'
                          }`}>{d.outcome}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

