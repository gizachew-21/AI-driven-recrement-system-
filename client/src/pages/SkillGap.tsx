import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../utils/api';
import { AlertTriangle, CheckCircle, XCircle, BookOpen, ExternalLink } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import { candidateSidebarItems } from './CandidateDashboard';

interface SkillGapData {
  job_title: string;
  matched_skills: string[];
  missing_skills: string[];
  match_percentage: number;
  gap_severity: 'low' | 'medium' | 'high';
  learning_suggestions: { skill: string; platform: string; url: string }[];
}

const severityConfig = {
  low:    { color: 'text-green-700 bg-green-50 border-green-200',  icon: <CheckCircle size={18} className="text-green-600" />,  label: 'Low Gap' },
  medium: { color: 'text-yellow-700 bg-yellow-50 border-yellow-200', icon: <AlertTriangle size={18} className="text-yellow-600" />, label: 'Medium Gap' },
  high:   { color: 'text-red-700 bg-red-50 border-red-200',        icon: <XCircle size={18} className="text-red-600" />,        label: 'High Gap' },
};

export default function SkillGap() {
  const { jobId } = useParams();
  const [data, setData] = useState<SkillGapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/analytics/skill-gap/${jobId}`)
      .then(({ data }) => setData(data))
      .catch((e) => setError(e.response?.data?.message || 'Failed to load skill gap'))
      .finally(() => setLoading(false));
  }, [jobId]);

  if (loading) return (
    <DashboardLayout title="Skill Gap Analysis" navItems={candidateSidebarItems} accentColor="bg-[#1e2a4a]" profilePath="/candidate/profile">
      <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-500" /></div>
    </DashboardLayout>
  );
  if (error) return (
    <DashboardLayout title="Skill Gap Analysis" navItems={candidateSidebarItems} accentColor="bg-[#1e2a4a]" profilePath="/candidate/profile">
      <div className="max-w-2xl mx-auto py-8 text-center text-red-500">{error} — <Link to="/jobs" className="text-indigo-600 underline">Browse Jobs</Link></div>
    </DashboardLayout>
  );
  if (!data) return null;

  const sev = severityConfig[data.gap_severity];
  const total = data.matched_skills.length + data.missing_skills.length;

  return (
    <DashboardLayout
      title="Skill Gap Analysis"
      subtitle={`Job: ${data.job_title}`}
      navItems={candidateSidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/candidate/profile"
    >
    <div className="max-w-3xl mx-auto">
      {/* Score + Severity */}
      <div className={`flex items-center gap-3 border rounded-2xl p-5 mb-6 ${sev.color}`}>
        {sev.icon}
        <div>
          <p className="font-semibold text-lg">{data.match_percentage.toFixed(1)}% Match — {sev.label}</p>
          <p className="text-sm opacity-80">{data.matched_skills.length} of {total} required skills matched</p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="bg-gray-100 rounded-full h-3 mb-8 overflow-hidden">
        <div
          className={`h-3 rounded-full transition-all ${data.gap_severity === 'low' ? 'bg-green-500' : data.gap_severity === 'medium' ? 'bg-yellow-500' : 'bg-red-500'}`}
          style={{ width: `${data.match_percentage}%` }}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Matched */}
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h2 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
            <CheckCircle size={16} className="text-green-500" /> You Have ({data.matched_skills.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {data.matched_skills.length === 0
              ? <p className="text-sm text-gray-400">None matched</p>
              : data.matched_skills.map((s) => (
                  <span key={s} className="bg-green-50 text-green-700 text-xs px-2.5 py-1 rounded-full">{s}</span>
                ))}
          </div>
        </div>

        {/* Missing */}
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h2 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
            <XCircle size={16} className="text-red-400" /> You Need ({data.missing_skills.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {data.missing_skills.length === 0
              ? <p className="text-sm text-gray-400">No gaps — great match!</p>
              : data.missing_skills.map((s) => (
                  <span key={s} className="bg-red-50 text-red-700 text-xs px-2.5 py-1 rounded-full">{s}</span>
                ))}
          </div>
        </div>
      </div>

      {/* Learning Suggestions */}
      {data.learning_suggestions.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm p-5">
          <h2 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <BookOpen size={16} className="text-indigo-500" /> Learning Resources
          </h2>
          <div className="space-y-3">
            {data.learning_suggestions.map((s) => (
              <div key={s.skill} className="flex items-center justify-between bg-indigo-50 rounded-xl px-4 py-3">
                <div>
                  <p className="font-medium text-gray-800 text-sm">{s.skill}</p>
                  <p className="text-xs text-gray-500">{s.platform}</p>
                </div>
                <a href={s.url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1 text-indigo-600 hover:text-indigo-800 text-xs font-medium">
                  Learn <ExternalLink size={12} />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
    </DashboardLayout>
  );
}
