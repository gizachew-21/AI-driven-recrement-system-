import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import DashboardLayout, { NavItem } from '../components/DashboardLayout';
import {
  LayoutDashboard, ClipboardList, Briefcase, Plus,
  FlaskConical, Sparkles, User, Brain, CheckCircle2,
} from 'lucide-react';

// ─── Sidebar ──────────────────────────────────────────────────────────────────

const sidebarItems: NavItem[] = [
  { label: 'Dashboard',    path: '/hr',              icon: <LayoutDashboard size={18} /> },
  { label: 'Applications', path: '/hr/applications', icon: <ClipboardList size={18} /> },
  { label: 'Jobs',         path: '/hr/jobs',         icon: <Briefcase size={18} /> },
  { label: 'Post Job',     path: '/hr/jobs/new',     icon: <Plus size={18} /> },
  { label: 'AI Analysis',  path: '/hr/ai-analysis',  icon: <Sparkles size={18} /> },
  { label: 'Analysis',     path: '/hr/analysis',     icon: <Brain size={18} /> },
  { label: 'Evaluation',   path: '/hr/evaluation',   icon: <FlaskConical size={18} /> },
  { label: 'Profile',      path: '/hr/profile',      icon: <User size={18} /> },
];

// ─── Types ────────────────────────────────────────────────────────────────────

interface Candidate {
  _id: string;
  userId: { _id: string; name: string; email: string };
  jobId: { _id: string; title: string; experienceLevel: string };
  matchScore: number;
  rank: number | null;
  totalApplicants: number | null;
  isTied: boolean;
}

interface Job {
  _id: string;
  title: string;
  experienceLevel: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function podiumLabel(rank: number) {
  if (rank === 1) return { label: 'Top Match', emoji: '🥇' };
  if (rank === 2) return { label: 'Runner Up',  emoji: '🥈' };
  if (rank === 3) return { label: 'Qualified',  emoji: '🥉' };
  return { label: `#${rank}`, emoji: '🏅' };
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CandidateAnalysisPage() {
  const navigate = useNavigate();

  const [jobs, setJobs]                   = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [candidates, setCandidates]       = useState<Candidate[]>([]);
  const [selectedId, setSelectedId]       = useState('');
  const [loading, setLoading]             = useState(false);
  const [analysisComplete, setAnalysisComplete] = useState(false);

  // Load jobs once
  useEffect(() => {
    api.get('/jobs?limit=200')
      .then(({ data }) => setJobs(data.jobs || []))
      .catch(console.error);
  }, []);

  // Load ranked candidates whenever job changes
  useEffect(() => {
    if (!selectedJobId) { setCandidates([]); setSelectedId(''); setAnalysisComplete(false); return; }
    setLoading(true);
    setAnalysisComplete(false);
    api.get(`/applications/job/${selectedJobId}?limit=100`)
      .then(({ data }) => {
        const sorted = (data.applications || []).sort(
          (a: Candidate, b: Candidate) => (a.rank ?? 999) - (b.rank ?? 999)
        );
        setCandidates(sorted);
        if (sorted.length > 0) setSelectedId(sorted[0]._id);
        // Simulate brief "analysis" delay for the status card
        setTimeout(() => setAnalysisComplete(true), 600);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedJobId]);

  const selected    = candidates.find((c) => c._id === selectedId) ?? null;
  const top3        = candidates.filter((c) => c.rank !== null && c.rank <= 3);
  const selectedJob = jobs.find((j) => j._id === selectedJobId);

  return (
    <DashboardLayout
      title=""
      navItems={sidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/hr/profile"
    >
      <div className="max-w-3xl mx-auto space-y-5">

        {/* ── Header ── */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold tracking-widest text-gray-400 uppercase mb-1">
              Candidate Analysis
            </p>
            <h1 className="text-2xl font-bold text-gray-800">Job Analysis</h1>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Live
          </div>
        </div>

        {/* ── Job Selector ── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <label className="block text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">
            Select Job Position
          </label>
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 bg-gray-50"
          >
            <option value="">Choose a job to analyse candidates…</option>
            {jobs.map((j) => (
              <option key={j._id} value={j._id}>{j.title}</option>
            ))}
          </select>
        </div>

        {/* ── Loading ── */}
        {loading && (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
          </div>
        )}

        {/* ── No candidates ── */}
        {!loading && selectedJobId && candidates.length === 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center text-gray-400 text-sm">
            No applications found for this job yet.
          </div>
        )}

        {/* ── Main content ── */}
        {!loading && candidates.length > 0 && (
          <>
            {/* Candidate selector (if more than 1) */}
            {candidates.length > 1 && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <label className="block text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">
                  Select Candidate
                </label>
                <select
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 bg-gray-50"
                >
                  {candidates.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.userId?.name} — {c.matchScore}% match
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* ── Candidate Card ── */}
            {selected && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                {/* Top row: avatar + name + badge */}
                <div className="flex items-center justify-between gap-4 mb-5">
                  <div className="flex items-center gap-4">
                    {/* Avatar */}
                    <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
                      style={{ background: 'linear-gradient(135deg, #7c3aed, #a78bfa)' }}>
                      <User size={22} className="text-white" />
                    </div>
                    <div>
                      <p className="font-bold text-gray-800 text-base leading-tight">
                        {selected.userId?.name}
                      </p>
                      <p className="text-sm text-gray-400 capitalize mt-0.5">
                        {selectedJob?.experienceLevel
                          ? selectedJob.experienceLevel.charAt(0).toUpperCase() + selectedJob.experienceLevel.slice(1) + ' Level'
                          : 'Mid Level'}
                      </p>
                    </div>
                  </div>

                  {/* Match badge — uses matchScore directly, no extra rounding */}
                  <span className="px-4 py-1.5 rounded-full text-sm font-bold border border-emerald-200 bg-emerald-50 text-emerald-600 whitespace-nowrap">
                    {selected.matchScore}% match
                  </span>
                </div>

                {/* Progress bar — uses the SAME matchScore as the badge */}
                <div>
                  <div className="flex justify-between text-xs text-gray-400 mb-1.5">
                    <span className="font-medium">{selected.userId?.name}</span>
                    <span className="font-semibold text-gray-600">{selected.matchScore}%</span>
                  </div>
                  <div className="h-2.5 w-full bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${selected.matchScore}%`,
                        background: 'linear-gradient(90deg, #7c3aed, #a78bfa)',
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── Podium Cards ── */}
            {top3.length > 0 && (
              <div className="grid grid-cols-3 gap-4">
                {top3.map((c) => {
                  const { label, emoji } = podiumLabel(c.rank!);
                  const isSelected = c._id === selectedId;
                  return (
                    <button
                      key={c._id}
                      onClick={() => setSelectedId(c._id)}
                      className="bg-white rounded-2xl border p-5 flex flex-col items-center gap-2 transition-all duration-200 hover:shadow-md cursor-pointer"
                      style={{
                        borderColor: isSelected ? '#7c3aed' : '#e5e7eb',
                        boxShadow: isSelected ? '0 0 0 2px rgba(124,58,237,0.15)' : undefined,
                      }}
                    >
                      <span className="text-3xl">{emoji}</span>
                      <p className="text-sm font-bold text-gray-700">#{c.rank}</p>
                      <p className="text-xs font-semibold text-gray-500">{label}</p>
                      <p className="text-sm font-bold text-indigo-600">{c.matchScore}%</p>
                    </button>
                  );
                })}
              </div>
            )}

            {/* ── AI Analysis Status Card ── */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'linear-gradient(135deg, #7c3aed, #a78bfa)' }}>
                <Brain size={20} className="text-white" />
              </div>
              <div className="flex-1">
                <p className="font-bold text-gray-800 text-sm">AI Analysis Complete</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {analysisComplete
                    ? 'Analysis complete ✓'
                    : 'Tokenising resume…'}
                </p>
              </div>
              {analysisComplete && (
                <CheckCircle2 size={20} className="text-emerald-500 shrink-0" />
              )}
            </div>

            {/* ── View Full Applications CTA ── */}
            <div className="flex justify-end">
              <button
                onClick={() => navigate(`/hr/applications`)}
                className="text-sm font-semibold px-5 py-2.5 rounded-xl text-white hover:opacity-90 transition-opacity"
                style={{ background: 'linear-gradient(135deg, #7c3aed, #a78bfa)' }}
              >
                View All Applications →
              </button>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
