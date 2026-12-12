import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import DashboardLayout, { NavItem } from '../components/DashboardLayout';
import {
  Sparkles, LayoutDashboard, ClipboardList, Briefcase, Plus, User,
  FlaskConical, CheckCircle2, XCircle, Search, UserCheck
} from 'lucide-react';

const sidebarItems: NavItem[] = [
  { label: 'Dashboard', path: '/hr', icon: <LayoutDashboard size={18} /> },
  { label: 'Applications', path: '/hr/applications', icon: <ClipboardList size={18} /> },
  { label: 'Jobs', path: '/hr/jobs', icon: <Briefcase size={18} /> },
  { label: 'Post Job', path: '/hr/jobs/new', icon: <Plus size={18} /> },
  { label: 'AI Analysis', path: '/hr/ai-analysis', icon: <Sparkles size={18} /> },
  { label: 'Evaluation', path: '/hr/evaluation', icon: <FlaskConical size={18} /> },
  { label: 'Profile', path: '/hr/profile', icon: <User size={18} /> },
];

export default function AIAnalysisPage() {
  const navigate = useNavigate();

  const [jobs, setJobs] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);

  const [selectedJobId, setSelectedJobId] = useState('');
  const [selectedCandidateId, setSelectedCandidateId] = useState('');

  const [candidateName, setCandidateName] = useState('');
  const [yearsExp, setYearsExp] = useState('2 - 3 Years');
  const [resumeText, setResumeText] = useState('');
  const [candidateSkills, setCandidateSkills] = useState<string[]>([]);

  // When an existing application is found for the selected candidate+job,
  // storedResult holds its matchScore/matchedSkills/missingSkills directly.
  // This is shown immediately without re-running the AI, so the modal always
  // matches the Applications and Dashboard views.
  const [storedResult, setStoredResult] = useState<{
    matchScore: number;
    matchedSkills: string[];
    missingSkills: string[];
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    api.get('/jobs?limit=100').then(({ data }) => setJobs(data.jobs || [])).catch(console.error);

    api.get('/applications?limit=200').then(({ data }) => {
      const apps = data.applications || [];
      const uniqueMap = new Map<string, { id: string; name: string; email: string }>();
      apps.forEach((app: any) => {
        if (app.userId && !uniqueMap.has(app.userId._id)) {
          uniqueMap.set(app.userId._id, {
            id: app.userId._id,
            name: app.userId.name,
            email: app.userId.email,
          });
        }
      });
      setCandidates(Array.from(uniqueMap.values()));
    }).catch(console.error);
  }, []);

  // Called whenever candidate or job selection changes.
  // If an application exists for this pair, load its stored data + CV snapshot.
  // Otherwise fall back to the profile resume for a fresh analysis.
  const loadForSelection = async (candidateId: string, jobId: string) => {
    setResult(null);
    setStoredResult(null);
    setResumeText('');
    setCandidateSkills([]);

    if (!candidateId) return;

    setFetchLoading(true);
    setError('');

    try {
      if (jobId) {
        try {
          const { data } = await api.get(`/applications/cv-snapshot/${candidateId}/${jobId}`);
          // Existing application found — store its scores for immediate display
          setStoredResult({
            matchScore:    data.matchScore,
            matchedSkills: data.matchedSkills || [],
            missingSkills: data.missingSkills || [],
          });
          // Also load the CV text so "Analyze Now" can re-run if HR wants a fresh score
          setResumeText(data.appliedCVText || '');
          setCandidateSkills(data.appliedCVSkills || []);
          return;
        } catch {
          // 404 — no application yet, fall through to profile resume
        }
      }

      // No existing application — load profile resume for fresh analysis
      const { data } = await api.get(`/resume/${candidateId}`);
      setResumeText(data.extractedText || '');
      setCandidateSkills(data.extractedSkills || []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Could not load candidate data.');
    } finally {
      setFetchLoading(false);
    }
  };

  const handleCandidateChange = async (userId: string) => {
    setSelectedCandidateId(userId);
    const candidate = candidates.find(c => c.id === userId);
    setCandidateName(candidate?.name || '');
    await loadForSelection(userId, selectedJobId);
  };

  const handleJobChange = async (jobId: string) => {
    setSelectedJobId(jobId);
    await loadForSelection(selectedCandidateId, jobId);
  };

  const handleAnalyze = async () => {
    if (!selectedJobId) { setError('Please select a job target.'); return; }
    if (!selectedCandidateId) { setError('Please select a candidate.'); return; }
    if (!resumeText.trim()) { setError('No resume text found for this candidate.'); return; }

    setLoading(true); setError(''); setResult(null);
    const jobInfo = jobs.find(j => j._id === selectedJobId);
    const fullJobDesc = `${jobInfo?.title}\n\n${jobInfo?.description}`;

    try {
      const payload = {
        resume_text: resumeText,
        job_description: fullJobDesc,
        job_title: jobInfo?.title || '',
        candidate_skills: candidateSkills,
        required_skills: jobInfo?.requiredSkills || [],
      };
      console.log('AIAnalysisPage payload:', payload);
      const { data } = await api.post('/applications/ai-match', payload);

      // Compute the unified integer score the same way the server does:
      // Math.floor(combined_score) — never re-derive on the frontend differently.
      const freshScore = Math.floor(
        data.combined_score > 1 ? data.combined_score : data.combined_score * 100
      );

      // If an application already exists for this candidate+job, persist the
      // fresh score back to the database via the recalculate endpoint so the
      // Applications table and this panel always show the same integer.
      // We do this silently — a failure here doesn't block showing the result.
      if (selectedCandidateId && selectedJobId) {
        try {
          // Find the application ID from the cv-snapshot endpoint (it returns
          // the stored scores; we just need to know the application exists).
          // We use the recalculate-by-candidate+job route if available, or
          // fall back to a no-op if the application doesn't exist yet.
          const snapshotRes = await api.get(
            `/applications/cv-snapshot/${selectedCandidateId}/${selectedJobId}`
          ).catch(() => null);

          if (snapshotRes) {
            // Application exists — find its _id so we can recalculate
            const appsRes = await api.get(
              `/applications?limit=200`
            ).catch(() => null);

            if (appsRes) {
              const match = (appsRes.data.applications || []).find(
                (a: any) =>
                  a.userId?._id === selectedCandidateId &&
                  a.jobId?._id  === selectedJobId
              );
              if (match?._id) {
                const { data: recalcData } = await api.post(`/applications/${match._id}/recalculate`).catch(() => null);
                if (recalcData) {
                  const matched = recalcData.matchedSkills ?? recalcData.matched_skills ?? data.matched_skills ?? [];
                  const missing = recalcData.missingSkills ?? recalcData.missing_skills ?? data.missing_skills ?? [];
                  setStoredResult({
                    matchScore: Math.floor(recalcData.matchScore),
                    matchedSkills: matched,
                    missingSkills: missing,
                  });
                } else {
                  setStoredResult({
                    matchScore: freshScore,
                    matchedSkills: data.matched_skills || [],
                    missingSkills: data.missing_skills || [],
                  });
                }
                return;
              }
            }
          }
        } catch {
          // Silent — don't block the UI on a background sync failure
        }
      }

      // Store fresh result for UI display; this mirrors DB state
      setStoredResult({
        matchScore: freshScore,
        matchedSkills: data.matched_skills || [],
        missingSkills: data.missing_skills || [],
      });
      // Clear temporary result as we now rely on storedResult
      setResult(null);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Error occurred during AI analysis.');
    } finally {
      setLoading(false);
    }
  };

  const selectedJobInfo = jobs.find(j => j._id === selectedJobId);

  // Display priority: stored application data > fresh AI result
  // storedResult uses matchScore (integer, same as Applications/Dashboard views)
  // freshResult uses combined_score from the AI endpoint
  const displayScore: number = storedResult
    ? storedResult.matchScore
    : result
      ? Math.floor(result.combined_score > 1 ? result.combined_score : result.combined_score * 100)
      : 0;

  const displayMatchedSkills: string[] = storedResult
    ? storedResult.matchedSkills
    : result?.matched_skills || [];

  const displayMissingSkills: string[] = storedResult
    ? storedResult.missingSkills
    : result?.missing_skills || [];

  const showResult = storedResult !== null || result !== null;
  const isStoredData = storedResult !== null && result === null;

  const pct = displayScore;
  const circumference = 2 * Math.PI * 60;
  const strokeOffset = circumference - (circumference * pct) / 100;

  return (
    <DashboardLayout
      title=""
      navItems={sidebarItems}
      accentColor="bg-[#1e2a4a]"
    >
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header content */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Analyze Candidate</h1>
            <p className="text-sm text-gray-500">Match existing candidates against job requirements using AI.</p>
          </div>
          <div className="flex gap-3">
            <button onClick={() => navigate('/hr/jobs')} className="text-sm font-semibold px-4 py-2 bg-white border border-gray-200 rounded-lg shadow-sm text-gray-700">Back to Jobs</button>
            <button onClick={() => navigate('/hr/jobs/new')} className="text-sm font-semibold px-4 py-2 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-white shadow-sm transition-colors">New Job</button>
          </div>
        </div>

        {/* TOP SECTION (3 Columns) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

          {/* L: Select Candidate */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col">
            <h3 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <User className="text-indigo-500" size={18} /> Select Candidate
            </h3>
            <div className="space-y-4 flex-1 flex flex-col">
              <select
                value={selectedCandidateId}
                onChange={(e) => handleCandidateChange(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Select Candidate...</option>
                {candidates.map(c => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
              </select>

              <div className="mt-2 flex-1 border border-dashed border-gray-100 rounded-lg bg-gray-50 p-4 flex flex-col items-center justify-center text-center">
                {fetchLoading ? (
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" />
                ) : selectedCandidateId ? (
                  <>
                    <UserCheck className="text-emerald-500 mb-2" size={24} />
                    <p className="text-xs font-bold text-gray-800 uppercase tracking-wider">Resume Loaded</p>
                    <p className="text-[11px] text-gray-500 mt-1">{resumeText ? `${resumeText.length} characters extracted` : 'No text content available'}</p>
                  </>
                ) : (
                  <div className="text-gray-400">
                    <Search size={22} className="mx-auto mb-2 opacity-30" />
                    <p className="text-xs font-medium">Please select a candidate to analyze their CV.</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* M: Select Job */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col">
            <h3 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <Briefcase className="text-indigo-500" size={18} /> Select Job
            </h3>
            <select
              value={selectedJobId}
              onChange={(e) => handleJobChange(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-800 mb-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Select Job Target...</option>
              {jobs.map(j => <option key={j._id} value={j._id}>{j.title}</option>)}
            </select>
            {selectedJobInfo && (
              <div className="flex-1 bg-gray-50 p-4 rounded-md text-sm text-gray-600 overflow-hidden relative border border-gray-100">
                <p className="font-bold text-gray-800 mb-1">{selectedJobInfo.title}</p>
                <p className="line-clamp-4 leading-relaxed">{selectedJobInfo.description}</p>
              </div>
            )}
          </div>

          {/* R: Additional Info */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col justify-between">
            <div>
              <h3 className="font-semibold text-gray-700 mb-4">Additional Info</h3>
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-gray-500 block mb-1">Candidate Name</label>
                  <input type="text" value={candidateName} disabled className="w-full border border-gray-200 bg-gray-50 rounded p-2 text-sm outline-none cursor-not-allowed" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 block mb-1">Years of Experience</label>
                  <select value={yearsExp} onChange={e => setYearsExp(e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    <option>0 - 1 Year</option><option>2 - 3 Years</option><option>4 - 6 Years</option><option>7+ Years</option>
                  </select>
                </div>
              </div>
            </div>
            <button
              onClick={handleAnalyze}
              disabled={loading || fetchLoading || !selectedCandidateId}
              className="mt-6 w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-lg text-sm transition-colors disabled:opacity-50"
            >
              {loading ? 'AI analyzing...' : 'Analyze Now'}
            </button>
          </div>

        </div>

        {error && <div className="p-4 text-sm font-medium text-red-600 bg-red-50 border border-red-100 rounded-lg">{error}</div>}

        {/* BOTTOM SECTION (AI Result) */}
        {showResult && (
          <>
            {/* Stored-data notice — shown when displaying the saved application score */}
            {isStoredData && (
              <div className="flex items-center gap-2 px-4 py-2.5 bg-indigo-50 border border-indigo-100 rounded-xl text-xs text-indigo-700 font-medium">
                <CheckCircle2 size={14} className="text-indigo-500 shrink-0" />
                Showing saved application score. Click <strong>Analyze Now</strong> to re-run a fresh AI analysis.
              </div>
            )}

            {/* No-match warning banner */}
            {pct === 0 && (
              <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                <XCircle size={18} className="shrink-0 mt-0.5 text-red-500" />
                <div>
                  <p className="font-semibold">No skill match found</p>
                  <p className="text-red-500 text-xs mt-0.5">
                    This candidate has <strong>0 of {displayMissingSkills.length} required skills</strong> for this job.
                    {displayMissingSkills.length > 0 && (
                      <> Missing: {displayMissingSkills.slice(0, 3).join(', ')}{displayMissingSkills.length > 3 ? ` +${displayMissingSkills.length - 3} more` : ''}.</>
                    )}
                  </p>
                </div>
              </div>
            )}

          <div className="bg-white rounded-xl shadow-md border border-gray-100 p-8 flex flex-col md:flex-row gap-8 items-start animate-in fade-in slide-in-from-bottom-4 duration-500">

            {/* LEFT: Big circle */}
            <div className="w-full md:w-1/4 flex flex-col justify-center items-center py-4 border-r border-gray-50">
              <div className={`relative w-40 h-40 flex items-center justify-center mb-4 ${
                pct >= 75 ? 'text-emerald-500' : pct >= 40 ? 'text-yellow-500' : 'text-red-400'
              }`}>
                <svg className="absolute w-full h-full transform -rotate-90">
                  <circle cx="80" cy="80" r="60" stroke="#f3f4f6" strokeWidth="12" fill="transparent" />
                  <circle cx="80" cy="80" r="60" stroke="currentColor" strokeWidth="12" fill="transparent" strokeDasharray={circumference} strokeDashoffset={strokeOffset} strokeLinecap="round" />
                </svg>
                <span className="text-4xl font-bold text-gray-800">{pct}%</span>
              </div>
              <p className={`font-bold text-xl ${pct >= 75 ? 'text-emerald-500' : pct >= 40 ? 'text-yellow-500' : 'text-red-400'}`}>
                {pct >= 75 ? 'Strong Match' : pct >= 40 ? 'Partial Match' : pct === 0 ? 'No Match' : 'Low Match'}
              </p>
              <p className="text-xs text-gray-400 mt-1 font-medium text-center px-4">
                AI Score based on skill overlap and semantic similarity.
              </p>
            </div>

            {/* MIDDLE: Matched & Missing Skills */}
            <div className="w-full md:w-[45%] grid grid-cols-2 gap-8 px-4">
              <div>
                <h4 className="font-black text-xs uppercase tracking-widest text-gray-400 mb-5 pb-1 border-b border-gray-100">Matched Skills</h4>
                <ul className="space-y-4">
                  {displayMatchedSkills.map((s: string, i: number) => (
                    <li key={i} className="text-sm flex gap-2.5 items-start text-gray-700 font-semibold leading-tight">
                      <div className="mt-0.5 shrink-0 w-4 h-4 rounded-full bg-emerald-100 flex items-center justify-center">
                        <CheckCircle2 className="text-emerald-600" size={10} />
                      </div>
                      <span>{s}</span>
                    </li>
                  ))}
                  {displayMatchedSkills.length === 0 && (
                    <li className="text-xs text-gray-400 italic">No matched skills</li>
                  )}
                </ul>
              </div>
              <div>
                <h4 className="font-black text-xs uppercase tracking-widest text-gray-400 mb-5 pb-1 border-b border-gray-100">Missing Skills</h4>
                <ul className="space-y-4">
                  {displayMissingSkills.map((s: string, i: number) => (
                    <li key={i} className="text-sm flex gap-2.5 items-start text-gray-600 font-medium leading-tight">
                      <div className="mt-0.5 shrink-0 w-4 h-4 rounded-full bg-red-100 flex items-center justify-center">
                        <XCircle className="text-red-600" size={10} />
                      </div>
                      <span>{s}</span>
                    </li>
                  ))}
                  {displayMissingSkills.length === 0 && (
                    <li className="text-xs text-gray-400 italic">No missing skills</li>
                  )}
                </ul>
              </div>
            </div>

            {/* RIGHT: Score breakdown — only shown for fresh AI results */}
            {!isStoredData && result && (
            <div className="w-full md:w-[30%] bg-gray-50 p-6 rounded-2xl border border-gray-100">
              <h4 className="font-bold text-sm text-gray-800 mb-2">Score Breakdown</h4>
              <p className="text-[11px] text-gray-400 mb-5 leading-relaxed">
                Final = Skill Match × 70% + Semantic Similarity × 30%
              </p>
              <div className="space-y-5">
                {(() => {
                  const skillPct = Math.floor(result.skill_score > 1 ? result.skill_score : result.skill_score * 100);
                  return (
                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1.5">
                        <span className="text-gray-600">Skill Match <span className="font-normal text-gray-400">(weight 70%)</span></span>
                        <span className="text-gray-700">{skillPct}%</span>
                      </div>
                      <div className="h-2.5 w-full bg-white rounded-full border border-gray-100">
                        <div className={`h-full rounded-full transition-all duration-1000 ${skillPct >= 75 ? 'bg-emerald-500' : skillPct >= 40 ? 'bg-yellow-400' : 'bg-red-400'}`}
                          style={{ width: `${skillPct}%` }} />
                      </div>
                      <p className="text-[10px] text-gray-400 mt-1">
                        {result.matched_skills?.length || 0} of {(result.matched_skills?.length || 0) + (result.missing_skills?.length || 0)} required skills matched
                      </p>
                    </div>
                  );
                })()}
                {(() => {
                  const semPct = Math.floor(result.semantic_score > 1 ? result.semantic_score : result.semantic_score * 100);
                  return (
                    <div>
                      <div className="flex justify-between text-xs font-bold mb-1.5">
                        <span className="text-gray-600">Semantic Similarity <span className="font-normal text-gray-400">(weight 30%)</span></span>
                        <span className="text-gray-700">{semPct}%</span>
                      </div>
                      <div className="h-2.5 w-full bg-white rounded-full border border-gray-100">
                        <div className={`h-full rounded-full transition-all duration-1000 ${semPct >= 60 ? 'bg-indigo-500' : semPct >= 30 ? 'bg-indigo-300' : 'bg-gray-300'}`}
                          style={{ width: `${semPct}%` }} />
                      </div>
                      <p className="text-[10px] text-gray-400 mt-1">Sentence-BERT cosine similarity</p>
                    </div>
                  );
                })()}
                <div className="pt-3 border-t border-gray-200">
                  <div className="flex justify-between text-xs font-bold mb-1.5">
                    <span className="text-gray-700">Combined Score</span>
                    <span className={`font-black ${pct >= 75 ? 'text-emerald-600' : pct >= 40 ? 'text-yellow-600' : 'text-red-500'}`}>{pct}%</span>
                  </div>
                  <div className="h-3 w-full bg-white rounded-full border border-gray-100">
                    <div className={`h-full rounded-full transition-all duration-1000 ${pct >= 75 ? 'bg-emerald-500' : pct >= 40 ? 'bg-yellow-400' : 'bg-red-400'}`}
                      style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            </div>
            )}

            {/* RIGHT: Stored data summary — shown when displaying saved application */}
            {isStoredData && (
            <div className="w-full md:w-[30%] bg-gray-50 p-6 rounded-2xl border border-gray-100 flex flex-col gap-4">
              <div>
                <h4 className="font-bold text-sm text-gray-800 mb-1">Application Score</h4>
                <p className="text-[11px] text-gray-400 leading-relaxed">Saved at time of application submission.</p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`text-3xl font-black ${pct >= 75 ? 'text-emerald-600' : pct >= 40 ? 'text-yellow-600' : 'text-red-500'}`}>{pct}%</span>
                <div className="flex-1 h-3 bg-white rounded-full border border-gray-100">
                  <div className={`h-full rounded-full ${pct >= 75 ? 'bg-emerald-500' : pct >= 40 ? 'bg-yellow-400' : 'bg-red-400'}`}
                    style={{ width: `${pct}%` }} />
                </div>
              </div>
              <div className="text-xs text-gray-500 space-y-1">
                <p><span className="font-semibold text-emerald-600">{displayMatchedSkills.length}</span> matched · <span className="font-semibold text-red-500">{displayMissingSkills.length}</span> missing</p>
                <p className="text-gray-400">Click <strong>Analyze Now</strong> to run a fresh analysis.</p>
              </div>
            </div>
            )}

          </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
