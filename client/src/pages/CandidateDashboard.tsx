import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import ScoreBadge from '../components/ScoreBadge';
import StatusBadge from '../components/StatusBadge';
import DashboardLayout, { NavItem } from '../components/DashboardLayout';
import Pagination from '../components/Pagination';
import toast from 'react-hot-toast';
import {
  RadarChart, PolarGrid, PolarAngleAxis,
  Radar, ResponsiveContainer, Tooltip,
} from 'recharts';
import {
  LayoutDashboard, Upload, Briefcase, Sparkles,
  FileText, User, TrendingUp, ClipboardList,
  MapPin, ArrowRight, CheckCircle2, TrendingDown, Minus, Bookmark,
} from 'lucide-react';

interface Application {
  _id: string;
  jobId: { _id: string; title: string; companyName?: string; requiredSkills: string[] };
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  status: string;
  createdAt: string;
}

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
  matchedSkills: string[];
  missingSkills: string[];
}

export const candidateSidebarItems: NavItem[] = [
  { label: 'Dashboard',        path: '/dashboard',         icon: <LayoutDashboard size={18} /> },
  { label: 'My Applications',  path: '/my-applications',   icon: <ClipboardList size={18} /> },
  { label: 'Browse Jobs',      path: '/jobs',              icon: <Briefcase size={18} /> },
  { label: 'Recommended Jobs', path: '/recommendations',   icon: <Sparkles size={18} /> },
  { label: 'My Resume',        path: '/resume',            icon: <FileText size={18} /> },
  { label: 'Profile',          path: '/candidate/profile', icon: <User size={18} /> },
];

/** Score-tier pill — two-color palette */
function MatchTier({ score }: { score: number }) {
  if (score >= 75)
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
        style={{ background: '#F0FDF4', color: '#16A34A' }}>
        <TrendingUp size={10} /> Strong
      </span>
    );
  if (score >= 40)
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
        style={{ background: 'rgba(67,24,255,0.08)', color: '#4318FF' }}>
        <Minus size={10} /> Partial
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
      style={{ background: '#FEF2F2', color: '#DC2626' }}>
      <TrendingDown size={10} /> Low
    </span>
  );
}

export default function CandidateDashboard() {
  const { user } = useAuth();
  const [applications, setApplications]     = useState<Application[]>([]);
  const [hasResume, setHasResume]           = useState(false);
  const [recommendations, setRecommendations] = useState<RecommendedJob[]>([]);
  const [savedJobs, setSavedJobs]           = useState<string[]>([]);
  const [recLoading, setRecLoading]         = useState(false);
  const [loading, setLoading]               = useState(true);
  const [appPage, setAppPage]               = useState(1);
  const [appPageSize, setAppPageSize]       = useState(5);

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
        const [appRes, resumeRes] = await Promise.allSettled([
          api.get('/applications'),
          api.get('/resume/me'),
        ]);
        if (appRes.status === 'fulfilled')    setApplications(appRes.value.data.applications || []);
        if (resumeRes.status === 'fulfilled') {
          setHasResume(true);
          fetchSavedJobs();
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // Fetch top-3 recommendations only after we know the candidate has a resume
  useEffect(() => {
    if (!hasResume) return;
    setRecLoading(true);
    api.get('/jobs/recommendations')
      .then(({ data }) => setRecommendations((data.recommendations || []).slice(0, 3)))
      .catch(() => {})
      .finally(() => setRecLoading(false));
  }, [hasResume]);

  const latest      = applications[0];
  const avgScore    = applications.length
    ? Math.round(applications.reduce((s, a) => s + a.matchScore, 0) / applications.length)
    : 0;
  const shortlisted = applications.filter((a) => a.status === 'shortlisted').length;

  const appTotalPages = Math.ceil(applications.length / appPageSize);
  const paginatedApps = applications.slice((appPage - 1) * appPageSize, appPage * appPageSize);

  const radarData = latest
    ? [
        { subject: 'Match Score',    value: latest.matchScore },
        {
          subject: 'Matched Skills',
          value: Math.min(
            100,
            (latest.matchedSkills.length /
              Math.max(1, latest.matchedSkills.length + latest.missingSkills.length)) * 100
          ),
        },
        { subject: 'Applications', value: Math.min(100, applications.length * 10) },
        { subject: 'Shortlisted',  value: Math.min(100, shortlisted * 25) },
      ]
    : [];

  if (loading) {
    return (
      <DashboardLayout
        title="Candidate Dashboard"
        navItems={candidateSidebarItems}
        accentColor="bg-[#1e2a4a]"
        profilePath="/candidate/profile"
      >
        <div className="flex justify-center py-24">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2" style={{ borderColor: '#4318FF' }} />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Candidate Dashboard"
      subtitle={`Welcome back, ${user?.name}`}
      navItems={candidateSidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/candidate/profile"
    >
      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          { icon: <ClipboardList size={22} />, label: 'Total Applications', value: applications.length, link: '' },
          { icon: <TrendingUp size={22} />,    label: 'Avg Match Score',    value: applications.length ? `${avgScore}%` : '—', link: '' },
          { icon: <Upload size={22} />,        label: 'Resume',             value: hasResume ? 'Uploaded' : 'Missing', link: '/resume' },
          { icon: <Sparkles size={22} />,      label: 'Shortlisted',        value: shortlisted, link: '' },
        ].map((s) => {
          const card = (
            <div
              key={s.label}
              className={`bg-white rounded-xl p-5 flex items-center gap-4 ${s.link ? 'cursor-pointer hover:shadow-md' : ''} transition-shadow`}
              style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px', borderLeft: '4px solid #4318FF' }}
            >
              <div style={{ color: '#4318FF' }}>{s.icon}</div>
              <div>
                <p className="text-xs uppercase tracking-wide" style={{ color: '#A0AEC0' }}>{s.label}</p>
                <p className="text-2xl font-bold" style={{ color: '#1B254B' }}>{s.value}</p>
              </div>
            </div>
          );
          return s.link ? <Link key={s.label} to={s.link}>{card}</Link> : card;
        })}
      </div>

      {/* ── Quick Action Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Link to="/resume"
          className="rounded-xl p-5 flex items-center gap-4 hover:opacity-90 transition-opacity"
          style={{ background: '#1B254B', color: '#FFFFFF' }}>
          <div className="bg-white/10 p-3 rounded-lg"><Upload size={22} /></div>
          <div>
            <p className="font-semibold">{hasResume ? 'Update Resume' : 'Upload Resume'}</p>
            <p className="text-xs text-white/60">PDF or DOCX</p>
          </div>
        </Link>
        <Link to="/jobs"
          className="bg-white rounded-xl p-5 flex items-center gap-4 hover:shadow-md transition-shadow"
          style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px' }}>
          <div className="p-3 rounded-lg" style={{ background: 'rgba(67,24,255,0.08)' }}>
            <Briefcase size={22} style={{ color: '#4318FF' }} />
          </div>
          <div>
            <p className="font-semibold" style={{ color: '#1B254B' }}>Browse Jobs</p>
            <p className="text-xs" style={{ color: '#A0AEC0' }}>Find your next role</p>
          </div>
        </Link>
        <Link to="/recommendations"
          className="bg-white rounded-xl p-5 flex items-center gap-4 hover:shadow-md transition-shadow"
          style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px' }}>
          <div className="p-3 rounded-lg" style={{ background: 'rgba(67,24,255,0.08)' }}>
            <Sparkles size={22} style={{ color: '#4318FF' }} />
          </div>
          <div>
            <p className="font-semibold" style={{ color: '#1B254B' }}>AI Recommendations</p>
            <p className="text-xs" style={{ color: '#A0AEC0' }}>Matched to your skills</p>
          </div>
        </Link>
      </div>

      {/* ── Jobs for You (AI-powered inline preview) ── */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Sparkles size={16} style={{ color: '#4318FF' }} />
            <h2 className="font-semibold" style={{ color: '#1B254B' }}>Jobs for You</h2>
            <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'rgba(67,24,255,0.08)', color: '#4318FF' }}>AI-powered</span>
          </div>
          <Link to="/recommendations" className="text-xs flex items-center gap-1 hover:underline" style={{ color: '#4318FF' }}>
            View all <ArrowRight size={12} />
          </Link>
        </div>

        {!hasResume ? (
          <div className="bg-white rounded-xl p-5 flex items-center gap-4"
            style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px' }}>
            <div className="p-3 rounded-lg shrink-0" style={{ background: 'rgba(67,24,255,0.08)' }}>
              <Upload size={20} style={{ color: '#4318FF' }} />
            </div>
            <div>
              <p className="text-sm font-semibold" style={{ color: '#1B254B' }}>Upload your resume to get AI job matches</p>
              <p className="text-xs mt-0.5" style={{ color: '#A0AEC0' }}>We'll analyze your skills and suggest the best-fitting roles.</p>
            </div>
            <Link to="/resume" className="ml-auto shrink-0 text-white text-xs font-semibold px-4 py-2 rounded-lg hover:opacity-90 transition-opacity"
              style={{ background: '#4318FF' }}>
              Upload Now
            </Link>
          </div>
        ) : recLoading ? (
          <div className="bg-white rounded-xl p-6 flex items-center gap-3"
            style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px' }}>
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 shrink-0" style={{ borderColor: '#4318FF' }} />
            <p className="text-sm" style={{ color: '#A0AEC0' }}>Finding your best-fit roles…</p>
          </div>
        ) : recommendations.length === 0 ? (
          <div className="bg-white rounded-xl p-6 text-center text-sm"
            style={{ border: '1px solid #E8EDF5', color: '#A0AEC0' }}>
            No strong matches yet. Try updating your resume with more skills.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recommendations.map(({ job, matchScore, matchedSkills, missingSkills }, idx) => (
              <div key={job._id}
                className="bg-white rounded-xl p-4 flex flex-col hover:shadow-md transition-shadow"
                style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px' }}>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 flex-1">
                    <span className="w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 text-white"
                      style={{ background: '#4318FF', opacity: idx === 0 ? 1 : idx === 1 ? 0.75 : 0.55 }}>
                      #{idx + 1}
                    </span>
                    <h3 className="text-sm font-semibold leading-tight line-clamp-2" style={{ color: '#1B254B' }}>{job.title}</h3>
                  </div>
                  <button
                    onClick={(e) => handleToggleSave(job._id, e)}
                    className="p-1 rounded-full border border-gray-100 shadow-sm hover:scale-110 active:scale-95 transition-all duration-300 bg-white cursor-pointer shrink-0 ml-1"
                    aria-label={savedJobs.includes(job._id) ? 'Remove Bookmark' : 'Add Bookmark'}
                  >
                    <Bookmark
                      size={12}
                      className={`transition-colors duration-300 ${
                        savedJobs.includes(job._id)
                          ? 'fill-yellow-500 stroke-yellow-500 text-yellow-500'
                          : 'text-gray-400 hover:text-indigo-600'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex flex-col gap-0.5 mb-3">
                  {job.companyName && (
                    <p className="text-xs font-medium" style={{ color: '#4318FF' }}>{job.companyName}</p>
                  )}
                  <div className="flex items-center gap-2 text-[11px]" style={{ color: '#A0AEC0' }}>
                    <span className="flex items-center gap-0.5"><MapPin size={10} /> {job.location || 'Remote'}</span>
                    <span>·</span>
                    <span className="capitalize">{job.experienceLevel}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-3">
                  <ScoreBadge score={matchScore} />
                  <MatchTier score={matchScore} />
                </div>
                <div className="flex flex-wrap gap-1 mb-3">
                  {matchedSkills.slice(0, 3).map((s) => (
                    <span key={s} className="text-[10px] px-1.5 py-0.5 rounded-full flex items-center gap-0.5"
                      style={{ background: '#F0FDF4', color: '#16A34A' }}>
                      <CheckCircle2 size={9} /> {s}
                    </span>
                  ))}
                  {matchedSkills.length > 3 && (
                    <span className="text-[10px]" style={{ color: '#A0AEC0' }}>+{matchedSkills.length - 3} more</span>
                  )}
                  {matchedSkills.length === 0 && (
                    <span className="text-[10px]" style={{ color: '#A0AEC0' }}>
                      {job.requiredSkills && job.requiredSkills.length > 0
                        ? 'No skills matched yet'
                        : 'Matched via job description'}
                    </span>
                  )}
                </div>

                {missingSkills.length > 0 && (
                  <p className="text-[10px] mb-3" style={{ color: '#DC2626' }}>
                    {missingSkills.length} skill{missingSkills.length !== 1 ? 's' : ''} to develop
                  </p>
                )}

                <div className="mt-auto flex items-center gap-3 pt-3" style={{ borderTop: '1px solid #E8EDF5' }}>
                  <Link to={`/jobs/${job._id}`}
                    className="flex-1 text-center text-white text-xs font-semibold py-1.5 rounded-lg hover:opacity-90 transition-opacity"
                    style={{ background: '#4318FF' }}>
                    Apply Now
                  </Link>
                  <Link to={`/skill-gap/${job._id}`}
                    className="text-xs font-medium hover:underline whitespace-nowrap"
                    style={{ color: '#4318FF' }}>
                    Skill Gap
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Main content: Applications Table + Radar ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Applications Table */}
        <div className="lg:col-span-2">
          <h2 className="font-semibold mb-3" style={{ color: '#1B254B' }}>My Applications ({applications.length})</h2>
          {applications.length === 0 ? (
            <div className="bg-white rounded-xl p-10 text-center"
              style={{ border: '1px solid #E8EDF5', color: '#A0AEC0' }}>
              No applications yet.{' '}
              <Link to="/jobs" className="font-medium hover:underline" style={{ color: '#4318FF' }}>Browse jobs</Link>{' '}
              to get started.
            </div>
          ) : (
            <div className="bg-white rounded-xl overflow-hidden"
              style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px' }}>
              <table className="w-full text-sm">
                <thead style={{ background: '#F4F7FE', borderBottom: '1px solid #E8EDF5' }}>
                  <tr>
                    <th className="px-4 py-3 text-left text-xs uppercase tracking-wide font-semibold" style={{ color: '#A0AEC0' }}>Job</th>
                    <th className="px-4 py-3 text-left text-xs uppercase tracking-wide font-semibold" style={{ color: '#A0AEC0' }}>Score</th>
                    <th className="px-4 py-3 text-left text-xs uppercase tracking-wide font-semibold" style={{ color: '#A0AEC0' }}>Status</th>
                    <th className="px-4 py-3 text-left text-xs uppercase tracking-wide font-semibold" style={{ color: '#A0AEC0' }}>Date</th>
                    <th className="px-4 py-3 text-left text-xs uppercase tracking-wide font-semibold" style={{ color: '#A0AEC0' }}>Actions</th>
                  </tr>
                </thead>
                <tbody style={{ borderTop: '1px solid #E8EDF5' }}>
                  {paginatedApps.map((app) => (
                    <tr key={app._id} className="hover:bg-gray-50 transition-colors" style={{ borderBottom: '1px solid #F4F7FE' }}>
                      <td className="px-4 py-3">
                        <p className="font-medium" style={{ color: '#1B254B' }}>{app.jobId?.title}</p>
                        {app.jobId?.companyName && (
                          <p className="text-xs mt-0.5" style={{ color: '#A0AEC0' }}>{app.jobId.companyName}</p>
                        )}
                      </td>
                      <td className="px-4 py-3"><ScoreBadge score={app.matchScore} /></td>
                      <td className="px-4 py-3"><StatusBadge status={app.status} /></td>
                      <td className="px-4 py-3 text-xs" style={{ color: '#A0AEC0' }}>{new Date(app.createdAt).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <Link to={`/skill-gap/${app.jobId?._id}`} className="text-xs font-medium hover:underline" style={{ color: '#4318FF' }}>
                          Gap Analysis
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            page={appPage}
            totalPages={appTotalPages}
            totalCount={applications.length}
            pageSize={appPageSize}
            onPageChange={setAppPage}
            onPageSizeChange={setAppPageSize}
            itemLabel="applications"
          />
        </div>

        {/* Radar Chart */}
        <div className="bg-white rounded-xl p-5"
          style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px' }}>
          <h2 className="font-semibold mb-4" style={{ color: '#1B254B' }}>Latest Application Stats</h2>
          {radarData.length > 0 ? (
            <ResponsiveContainer width="100%" height={window.innerWidth < 640 ? 200 : 240}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#E8EDF5" />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11, fill: '#A0AEC0' }} />
                <Radar dataKey="value" stroke="#4318FF" fill="#4318FF" fillOpacity={0.15} />
                <Tooltip
                  contentStyle={{ borderRadius: '8px', fontSize: '12px', border: '1px solid #E8EDF5' }}
                  formatter={(v) => [`${Number(v ?? 0).toFixed(0)}%`, '']}
                />
              </RadarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex flex-col items-center justify-center h-48 text-sm" style={{ color: '#A0AEC0' }}>
              <ClipboardList size={32} className="mb-2 opacity-30" />
              Apply to a job to see your stats
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
