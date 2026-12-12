import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import ScoreBadge from '../components/ScoreBadge';
import {
  Sparkles, MapPin, Briefcase, CheckCircle, XCircle,
  TrendingUp, Minus, CheckCircle2, Info,
  ChevronDown, ChevronUp, Bookmark
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../components/DashboardLayout';
import { candidateSidebarItems } from './CandidateDashboard';

// ─── Types ────────────────────────────────────────────────────────────────────

interface RecommendedJob {
  job: {
    _id: string;
    title: string;
    companyName?: string;
    description: string;
    requiredSkills: string[];
    experienceLevel: string;
    location: string;
  };
  matchScore: number;
  semanticScore: number | null;
  skillScore: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  explanation: string[] | null;   // "Why this job?" lines from /explain
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function MatchTier({ score }: { score: number }) {
  if (score >= 75)
    return (
      <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-semibold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
        <TrendingUp size={11} /> Strong fit
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-yellow-600 text-xs font-semibold bg-yellow-50 border border-yellow-200 px-2 py-0.5 rounded-full">
      <Minus size={11} /> Partial fit
    </span>
  );
}

/** "Why this job?" collapsible explanation panel */
function WhyThisJob({ lines, semanticScore, skillScore }: {
  lines: string[] | null;
  semanticScore: number | null;
  skillScore: number | null;
}) {
  const [open, setOpen] = useState(false);
  if (!lines || lines.length === 0) return null;

  return (
    <div className="mt-3 border border-indigo-100 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 transition-colors text-left"
      >
        <span className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
          <Info size={13} /> Why this job?
        </span>
        {open ? <ChevronUp size={14} className="text-indigo-500" /> : <ChevronDown size={14} className="text-indigo-500" />}
      </button>

      {open && (
        <div className="px-4 py-3 bg-white space-y-2">
          {lines.map((line, i) => (
            <p key={i} className="text-xs text-gray-600 leading-relaxed">{line}</p>
          ))}

          {/* Score breakdown bar */}
          {(semanticScore !== null || skillScore !== null) && (
            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
              {skillScore !== null && (
                <div>
                  <div className="flex justify-between text-[10px] text-gray-500 mb-1">
                    <span>Skill match</span><span>{skillScore}%</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 rounded-full">
                    <div className="h-full bg-emerald-400 rounded-full transition-all duration-700" style={{ width: `${skillScore}%` }} />
                  </div>
                </div>
              )}
              {semanticScore !== null && (
                <div>
                  <div className="flex justify-between text-[10px] text-gray-500 mb-1">
                    <span>Semantic similarity</span><span>{semanticScore}%</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 rounded-full">
                    <div className="h-full bg-indigo-400 rounded-full transition-all duration-700" style={{ width: `${semanticScore}%` }} />
                  </div>
                </div>
              )}
              <p className="text-[10px] text-gray-400 pt-1">
                Final score = skill match × 70% + semantic similarity × 30%
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function RecommendedJobs() {
  const [recommendations, setRecommendations] = useState<RecommendedJob[]>([]);
  const [candidateSkills, setCandidateSkills]   = useState<string[]>([]);
  const [appliedJobIds, setAppliedJobIds]       = useState<Set<string>>(new Set());
  const [savedJobs, setSavedJobs]               = useState<string[]>([]);
  const [loading, setLoading]                   = useState(true);
  const [error, setError]                       = useState('');

  const fetchSavedJobs = async () => {
    try {
      const { data } = await api.get('/jobs/saved');
      setSavedJobs((data.savedJobs || []).map((j: any) => j._id));
    } catch {}
  };

  const handleToggleSave = async (jobId: string, event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    try {
      const { data } = await api.post(`/jobs/${jobId}/save`);
      if (data.saved) {
        toast.success("Job bookmarked successfully!", { icon: '⭐' });
      } else {
        toast.success("Job removed from saved list.", { icon: '🗑️' });
      }
      fetchSavedJobs();
    } catch {
      toast.error("Failed to toggle save status.");
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        const [recRes, appRes] = await Promise.allSettled([
          api.get('/jobs/recommendations'),
          api.get('/applications?limit=200'),
        ]);

        if (recRes.status === 'fulfilled') {
          setRecommendations(recRes.value.data.recommendations || []);
          setCandidateSkills(recRes.value.data.candidateSkills || []);
        } else {
          setError(recRes.reason?.response?.data?.message || 'Failed to load recommendations');
        }

        if (appRes.status === 'fulfilled') {
          const ids = new Set<string>(
            (appRes.value.data.applications || []).map(
              (a: any) => a.jobId?._id?.toString() ?? a.jobId?.toString()
            )
          );
          setAppliedJobIds(ids);
        }

        await fetchSavedJobs();
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Recommended Jobs" navItems={candidateSidebarItems} accentColor="bg-[#1e2a4a]" profilePath="/candidate/profile">
        <div className="flex flex-col items-center justify-center py-24 gap-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-500" />
          <p className="text-sm text-gray-500">Analyzing your resume against all available jobs…</p>
        </div>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <DashboardLayout title="Recommended Jobs" navItems={candidateSidebarItems} accentColor="bg-[#1e2a4a]" profilePath="/candidate/profile">
        <div className="max-w-2xl mx-auto py-16 text-center">
          <p className="text-red-500 mb-4">{error}</p>
          {error.toLowerCase().includes('resume') ? (
            <Link to="/resume" className="bg-[#1e2a4a] text-white px-5 py-2 rounded-lg text-sm hover:opacity-90 transition-opacity">
              Upload Resume
            </Link>
          ) : (
            <Link to="/dashboard" className="text-indigo-600 hover:underline text-sm">Go to Dashboard</Link>
          )}
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Recommended Jobs"
      subtitle={`${recommendations.length} AI-matched role${recommendations.length !== 1 ? 's' : ''} based on your resume`}
      navItems={candidateSidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/candidate/profile"
    >
      <div className="max-w-4xl mx-auto">

        {/* Candidate skills summary */}
        {candidateSkills.length > 0 && (
          <div className="bg-indigo-50 border border-indigo-100 rounded-2xl px-5 py-4 mb-8">
            <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide mb-2">
              Your detected skills ({candidateSkills.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {candidateSkills.map((s) => (
                <span key={s} className="bg-white border border-indigo-200 text-indigo-700 text-xs px-2.5 py-1 rounded-full">
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* No results */}
        {recommendations.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
            <Sparkles size={40} className="text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 mb-2">No matches found yet.</p>
            <p className="text-sm text-gray-400 mb-6">
              Try updating your resume with more skills, or check back when new jobs are posted.
            </p>
            <Link to="/jobs" className="bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm hover:bg-indigo-700 transition-colors">
              Browse All Jobs
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {recommendations.map(({ job, matchScore, semanticScore, skillScore, matchedSkills, missingSkills, explanation }, index) => {
              const alreadyApplied = appliedJobIds.has(job._id);
              return (
                <div
                  key={job._id}
                  className={`bg-white rounded-2xl border p-6 hover:shadow-md transition-shadow ${
                    alreadyApplied ? 'border-emerald-200 bg-emerald-50/30' : 'border-gray-100'
                  }`}
                >
                  {/* Top row */}
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="flex items-center gap-3">
                      <span className={`flex-shrink-0 w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center ${
                        index === 0 ? 'bg-yellow-100 text-yellow-700' :
                        index === 1 ? 'bg-slate-100 text-slate-600'   :
                        index === 2 ? 'bg-orange-100 text-orange-600' :
                                      'bg-indigo-50 text-indigo-600'
                      }`}>
                        #{index + 1}
                      </span>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="font-semibold text-gray-800 text-lg leading-tight">{job.title}</h2>
                          {alreadyApplied && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-semibold bg-emerald-100 px-2 py-0.5 rounded-full">
                              <CheckCircle2 size={11} /> Applied
                            </span>
                          )}
                        </div>
                        {job.companyName && (
                          <p className="text-sm font-semibold text-indigo-600 mt-0.5">{job.companyName}</p>
                        )}
                        <div className="flex items-center gap-3 text-xs text-gray-400 mt-0.5">
                          <span className="flex items-center gap-1"><MapPin size={11} /> {job.location || 'Remote'}</span>
                          <span className="flex items-center gap-1"><Briefcase size={11} /> {job.experienceLevel}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <MatchTier score={matchScore} />
                      <ScoreBadge score={matchScore} />
                      <button
                        onClick={(e) => handleToggleSave(job._id, e)}
                        className="p-2 rounded-full border border-gray-100 shadow-sm hover:scale-110 active:scale-95 transition-all duration-300 bg-white cursor-pointer ml-1"
                        aria-label={savedJobs.includes(job._id) ? 'Remove Bookmark' : 'Add Bookmark'}
                      >
                        <Bookmark
                          size={14}
                          className={`transition-colors duration-300 ${
                            savedJobs.includes(job._id)
                              ? 'fill-yellow-500 stroke-yellow-500 text-yellow-500'
                              : 'text-gray-400 hover:text-indigo-600'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-sm text-gray-500 mb-4 line-clamp-2">{job.description}</p>

                  {/* Skills breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                    <div>
                      <p className="text-xs font-semibold text-green-700 flex items-center gap-1 mb-1.5">
                        <CheckCircle size={12} /> You have ({matchedSkills.length})
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {matchedSkills.length === 0 ? (
                          <span className="text-xs text-gray-400">
                            {job.requiredSkills && job.requiredSkills.length > 0
                              ? 'None matched'
                              : 'Matched via job description'}
                          </span>
                        ) : (
                          matchedSkills.map((s) => (
                            <span key={s} className="bg-green-50 text-green-700 text-xs px-2 py-0.5 rounded-full">{s}</span>
                          ))
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-red-500 flex items-center gap-1 mb-1.5">
                        <XCircle size={12} /> You need ({missingSkills.length})
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {missingSkills.length === 0 ? (
                          <span className="text-xs text-gray-400">
                            {job.requiredSkills && job.requiredSkills.length > 0
                              ? 'No gaps — great fit!'
                              : 'No specific skills listed'}
                          </span>
                        ) : (
                          missingSkills.slice(0, 5).map((s) => (
                            <span key={s} className="bg-red-50 text-red-600 text-xs px-2 py-0.5 rounded-full">{s}</span>
                          ))
                        )}
                        {missingSkills.length > 5 && (
                          <span className="text-xs text-gray-400">+{missingSkills.length - 5} more</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* ── Why this job? (Phase 2 Item 6) ── */}
                  <WhyThisJob lines={explanation} semanticScore={semanticScore} skillScore={skillScore} />

                  {/* Actions */}
                  <div className="flex items-center gap-3 pt-4 mt-3 border-t border-gray-100">
                    {alreadyApplied ? (
                      <span className="text-sm text-emerald-600 font-medium flex items-center gap-1">
                        <CheckCircle2 size={14} /> Application submitted
                      </span>
                    ) : (
                      <Link
                        to={`/jobs/${job._id}`}
                        className="bg-indigo-600 text-white text-sm font-medium px-5 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
                      >
                        Apply Now
                      </Link>
                    )}
                    <Link to={`/skill-gap/${job._id}`} className="text-sm text-indigo-600 hover:underline">
                      View Skill Gap
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
