import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { candidateSidebarItems } from './CandidateDashboard';
import DashboardLayout from '../components/DashboardLayout';
import ScoreBadge from '../components/ScoreBadge';
import {
  MapPin,
  Briefcase,
  Search,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Sparkles,
  Upload,
  CheckCircle2,
  FolderOpen,
  Calendar,
  DollarSign
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Job {
  _id: string;
  title: string;
  companyName?: string;
  description: string;
  requiredSkills: string[];
  experienceLevel: string;
  location: string;
  createdAt: string;
  salary?: {
    min: number | null;
    max: number | null;
    currency: string;
  };
  applicationDeadline?: string | null;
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
    createdAt: string;
    salary?: {
      min: number | null;
      max: number | null;
      currency: string;
    };
  };
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
}

export default function Jobs() {
  const { user } = useAuth();
  const isCandidate = user?.role === 'candidate';

  // Tabs state: 'for-you' | 'latest' | 'saved'
  const [activeTab, setActiveTab] = useState<'for-you' | 'latest' | 'saved'>(
    isCandidate ? 'for-you' : 'latest'
  );

  // Data lists
  const [latestJobs, setLatestJobs] = useState<Job[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendedJob[]>([]);
  const [savedJobs, setSavedJobs] = useState<Job[]>([]);
  const [appliedJobIds, setAppliedJobIds] = useState<Set<string>>(new Set());

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [expLevel, setExpLevel] = useState('');

  // Pagination for Latest Jobs
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // States
  const [loading, setLoading] = useState(true);
  const [recLoading, setRecLoading] = useState(false);
  const [hasResume, setHasResume] = useState(false);

  // Load Initial Status & Saved Jobs & Applications once on mount if candidate
  useEffect(() => {
    if (!isCandidate) {
      fetchLatestJobs();
      return;
    }

    const checkCandidateStatus = async () => {
      setLoading(true);
      try {
        const [resumeRes, appRes] = await Promise.allSettled([
          api.get('/resume/me'),
          api.get('/applications?limit=200'),
        ]);

        if (resumeRes.status === 'fulfilled') {
          setHasResume(true);
        } else {
          setHasResume(false);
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
      } catch (err) {
        console.error('Error fetching candidate settings', err);
      } finally {
        setLoading(false);
      }
    };

    checkCandidateStatus();
  }, [isCandidate]);

  // Fetch Recommended Jobs if candidate has resume
  useEffect(() => {
    if (!isCandidate || !hasResume) return;

    const fetchRecommendations = async () => {
      setRecLoading(true);
      try {
        const { data } = await api.get('/jobs/recommendations');
        setRecommendations(data.recommendations || []);
      } catch (err) {
        console.error('Failed to fetch recommendations', err);
      } finally {
        setRecLoading(false);
      }
    };

    fetchRecommendations();
  }, [isCandidate, hasResume]);

  // Fetch Latest Jobs whenever page or experience filter changes, or on search submit
  useEffect(() => {
    fetchLatestJobs();
  }, [page, expLevel]);

  const fetchLatestJobs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '9' });
      if (searchQuery) params.append('search', searchQuery);
      if (expLevel) params.append('experienceLevel', expLevel);

      const { data } = await api.get(`/jobs?${params}`);
      setLatestJobs(data.jobs || []);
      setTotalPages(data.pages || 1);
      setTotalCount(data.total || 0);
    } catch (err) {
      console.error('Failed to fetch jobs', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSavedJobs = async () => {
    try {
      const { data } = await api.get('/jobs/saved');
      setSavedJobs(data.savedJobs || []);
    } catch (err) {
      console.error('Failed to fetch saved jobs', err);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchLatestJobs();
  };

  const handleToggleSave = async (jobId: string, event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    if (!isCandidate) {
      toast.error('Please log in as a candidate to save jobs!');
      return;
    }

    try {
      const { data } = await api.post(`/jobs/${jobId}/save`);
      const isSavedNow = data.saved;
      if (isSavedNow) {
        toast.success('Job bookmarked successfully!', {
          icon: '⭐',
          style: { borderRadius: '10px', background: '#333', color: '#fff' }
        });
      } else {
        toast.success('Job removed from saved list.', {
          icon: '🗑️',
          style: { borderRadius: '10px', background: '#333', color: '#fff' }
        });
      }
      await fetchSavedJobs();
    } catch (err) {
      toast.error('Failed to toggle save status.');
    }
  };

  // Cross reference save status
  const isJobSaved = (jobId: string) => {
    return savedJobs.some((j) => j._id === jobId);
  };

  // Cross reference AI score from recommendations
  const getAIScore = (jobId: string) => {
    const match = recommendations.find((r) => r.job._id === jobId);
    return match ? match.matchScore : null;
  };

  // Client-side filtering for Recommendations & Saved Jobs
  const getFilteredRecommendations = () => {
    return recommendations.filter((r) => {
      const titleMatch = r.job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.job.companyName && r.job.companyName.toLowerCase().includes(searchQuery.toLowerCase()));
      const expMatch = !expLevel || r.job.experienceLevel === expLevel;
      return titleMatch && expMatch;
    });
  };

  const getFilteredSavedJobs = () => {
    return savedJobs.filter((j) => {
      const titleMatch = j.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (j.companyName && j.companyName.toLowerCase().includes(searchQuery.toLowerCase()));
      const expMatch = !expLevel || j.experienceLevel === expLevel;
      return titleMatch && expMatch;
    });
  };

  // Empty state custom visual component
  function EmptyState({
    title,
    description,
    actionText,
    actionLink,
    icon: Icon
  }: {
    title: string;
    description: string;
    actionText?: string;
    actionLink?: string;
    icon: any;
  }) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-6 text-center bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700 max-w-md mx-auto my-8 shadow-sm transition-all duration-300">
        <div
          className="p-4 rounded-full mb-4 animate-bounce"
          style={{ background: 'rgba(67,24,255,0.08)', color: '#4318FF' }}
        >
          <Icon size={42} />
        </div>
        <h3 className="text-lg font-bold mb-2" style={{ color: '#1B254B' }}>{title}</h3>
        <p className="text-sm mb-6 max-w-xs" style={{ color: '#A0AEC0' }}>{description}</p>
        {actionText && actionLink && (
          <Link
            to={actionLink}
            className="px-6 py-2.5 text-white text-xs font-semibold rounded-xl shadow-sm hover:opacity-90 transition-all duration-300"
            style={{ background: '#4318FF' }}
          >
            {actionText}
          </Link>
        )}
      </div>
    );
  }

  // Visual card listing component
  function JobCard({ job, aiScore }: { job: Job; aiScore?: number | null }) {
    const saved = isJobSaved(job._id);
    const applied = appliedJobIds.has(job._id);

    return (
      <div
        className="relative rounded-2xl p-5 hover:shadow-lg transition-all duration-300 flex flex-col h-full bg-white dark:bg-gray-800 border"
        style={{
          borderColor: applied ? '#C6F6D5' : '#E8EDF5',
          boxShadow: 'rgba(149,157,165,0.08) 0px 4px 16px',
          background: applied ? 'rgba(240,253,244,0.3)' : ''
        }}
      >
        {/* Bookmark Action */}
        {isCandidate && (
          <button
            onClick={(e) => handleToggleSave(job._id, e)}
            className="absolute top-4 right-4 p-2 rounded-full border border-gray-100 dark:border-gray-700 shadow-sm hover:scale-110 active:scale-95 transition-all duration-300 bg-white dark:bg-gray-800 cursor-pointer"
            aria-label={saved ? 'Remove Bookmark' : 'Add Bookmark'}
          >
            <Bookmark
              size={16}
              className={`transition-colors duration-300 ${
                saved
                  ? 'fill-yellow-500 stroke-yellow-500 text-yellow-500 scale-110'
                  : 'text-gray-400 dark:text-gray-500 hover:text-indigo-600'
              }`}
            />
          </button>
        )}

        <div className="pr-8">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h3 className="font-bold text-base leading-snug text-gray-800 dark:text-white truncate max-w-[200px]" title={job.title}>
              {job.title}
            </h3>
            {applied && (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
                <CheckCircle2 size={8} /> Applied
              </span>
            )}
          </div>
          {job.companyName && (
            <p className="text-xs font-semibold mb-3 text-indigo-600 dark:text-indigo-400">
              {job.companyName}
            </p>
          )}
        </div>

        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4 line-clamp-2 leading-relaxed">
          {job.description}
        </p>

        {/* Dynamic Badges */}
        <div className="flex items-center gap-3 text-[11px] text-gray-400 dark:text-gray-500 mb-4">
          <span className="flex items-center gap-1">
            <MapPin size={12} /> {job.location || 'Remote'}
          </span>
          <span className="flex items-center gap-1">
            <Briefcase size={12} /> <span className="capitalize">{job.experienceLevel}</span>
          </span>
        </div>

        {/* Salary & Deadline */}
        <div className="flex flex-wrap items-center gap-2 mb-4 border-t border-gray-50 dark:border-gray-700/50 pt-3">
          {job.salary?.max && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
              <DollarSign size={10} />
              {job.salary.min ? `${job.salary.min.toLocaleString()} – ` : ''}
              {job.salary.max.toLocaleString()} {job.salary.currency || 'ETB'}
            </span>
          )}
          {(() => {
            if (!job.applicationDeadline) {
              return (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-400 border border-gray-200 dark:bg-gray-700 dark:text-gray-400 dark:border-gray-600">
                  <Calendar size={10} />
                  No deadline
                </span>
              );
            }
            const deadline = new Date(job.applicationDeadline);
            const now = new Date();
            const daysLeft = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
            if (daysLeft <= 3) {
              return (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200 animate-pulse">
                  <Calendar size={10} />
                  {daysLeft <= 0 ? 'Deadline today' : `${daysLeft}d left — closes ${deadline.toLocaleDateString()}`}
                </span>
              );
            }
            if (daysLeft <= 7) {
              return (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  <Calendar size={10} />
                  {daysLeft}d left — closes {deadline.toLocaleDateString()}
                </span>
              );
            }
            return (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800">
                <Calendar size={10} />
                Closes {deadline.toLocaleDateString()}
              </span>
            );
          })()}
        </div>

        <div className="flex flex-wrap gap-1 mb-4 mt-auto">
          {job.requiredSkills.slice(0, 3).map((s) => (
            <span
              key={s}
              className="text-[9px] font-medium px-2 py-0.5 rounded-full bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-400 border border-gray-100 dark:border-gray-700"
            >
              {s}
            </span>
          ))}
          {job.requiredSkills.length > 3 && (
            <span className="text-[9px] text-gray-400 pt-0.5">
              +{job.requiredSkills.length - 3} more
            </span>
          )}
        </div>

        {/* Card Footer: AI score + Button */}
        <div
          className="flex items-center justify-between gap-3 pt-3 border-t border-gray-100 dark:border-gray-700"
        >
          {aiScore !== undefined && aiScore !== null ? (
            <div className="flex items-center gap-1">
              <ScoreBadge score={aiScore} />
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                Match
              </span>
            </div>
          ) : (
            <div className="text-[10px] text-gray-400 dark:text-gray-500">
              Posted {new Date(job.createdAt).toLocaleDateString()}
            </div>
          )}
          <Link
            to={`/jobs/${job._id}`}
            className="text-white text-xs font-semibold px-4 py-1.5 rounded-lg hover:opacity-90 transition-opacity"
            style={{ background: '#4318FF' }}
          >
            Details
          </Link>
        </div>
      </div>
    );
  }

  // Define tab headers
  const filteredRecs = getFilteredRecommendations();
  const filteredSaved = getFilteredSavedJobs();

  const tabHeader = (
    <div className="mb-6">
      {isCandidate ? (
        <div className="flex items-center border-b border-gray-200 dark:border-gray-700 mb-6 gap-6 md:gap-8 overflow-x-auto scrollbar-none">
          {[
            {
              id: 'for-you',
              label: 'For You',
              count: recommendations.length,
              icon: <Sparkles size={14} />
            },
            {
              id: 'latest',
              label: 'Latest Jobs',
              count: totalCount,
              icon: <Briefcase size={14} />
            },
            {
              id: 'saved',
              label: 'Saved Jobs',
              count: savedJobs.length,
              icon: <Bookmark size={14} />
            }
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id as any);
                  setPage(1);
                }}
                className={`flex items-center gap-2 pb-3.5 text-sm font-semibold border-b-2 transition-all duration-300 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-indigo-600 dark:text-indigo-400 border-indigo-600 dark:border-indigo-400'
                    : 'text-gray-400 dark:text-gray-500 border-transparent hover:text-gray-700 dark:hover:text-gray-300'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                    active
                      ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400'
                      : 'bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500'
                  }`}
                >
                  {tab.count >= 1000 ? `${(tab.count / 1000).toFixed(1)}k` : tab.count}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <h1 className="text-2xl font-bold mb-6 text-gray-800 dark:text-white">
          Open Positions
        </h1>
      )}

      {/* Modern Filter & Search Bar */}
      <form onSubmit={handleSearchSubmit} className="flex flex-wrap gap-3 mb-6">
        <div className="flex-1 min-w-[240px] relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search job titles or companies..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 bg-white dark:bg-gray-800 text-sm transition-all duration-300 text-gray-800 dark:text-white"
          />
        </div>
        <select
          value={expLevel}
          onChange={(e) => {
            setExpLevel(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 bg-white dark:bg-gray-800 text-sm transition-all duration-300 text-gray-700 dark:text-gray-300 cursor-pointer"
        >
          <option value="">All Experience Levels</option>
          <option value="entry">Entry Level</option>
          <option value="mid">Mid Level</option>
          <option value="senior">Senior Level</option>
          <option value="lead">Lead / Management</option>
        </select>
        {activeTab === 'latest' && (
          <button
            type="submit"
            className="text-white text-xs font-semibold px-6 py-2.5 rounded-xl hover:opacity-90 shadow-sm hover:shadow transition-all duration-300 cursor-pointer"
            style={{ background: '#4318FF' }}
          >
            Search
          </button>
        )}
      </form>
    </div>
  );

  // Main feed loading states
  const mainFeed = (
    <div>
      {tabHeader}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 gap-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2" style={{ borderColor: '#4318FF' }} />
          <p className="text-xs text-gray-400">Loading active roles...</p>
        </div>
      ) : activeTab === 'for-you' ? (
        // ─── TABS 1: FOR YOU ───
        !hasResume ? (
          <EmptyState
            title="Upload your resume to get AI matches"
            description="We'll automatically read your skills, match them to open roles, and show your compatibility score instantly."
            actionText="Upload Resume"
            actionLink="/resume"
            icon={Upload}
          />
        ) : recLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2" style={{ borderColor: '#4318FF' }} />
            <p className="text-xs text-gray-400">Analyzing matching roles in the database...</p>
          </div>
        ) : filteredRecs.length === 0 ? (
          <EmptyState
            title="No matches found"
            description="Try editing the search fields, or add more skills to your resume to matches closer to your expertise."
            actionText="Explore Jobs"
            actionLink="/jobs"
            icon={FolderOpen}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRecs.map(({ job, matchScore }) => (
              <JobCard
                key={job._id}
                job={{
                  ...job,
                  createdAt: (job as any).createdAt || new Date().toISOString()
                }}
                aiScore={matchScore}
              />
            ))}
          </div>
        )
      ) : activeTab === 'saved' ? (
        // ─── TABS 2: SAVED JOBS ───
        filteredSaved.length === 0 ? (
          <EmptyState
            title="Your saved jobs list is empty"
            description="Whenever you find an interesting position, click the bookmark icon on the card to save it here for later."
            icon={FolderOpen}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredSaved.map((job) => (
              <JobCard key={job._id} job={job} aiScore={getAIScore(job._id)} />
            ))}
          </div>
        )
      ) : (
        // ─── TABS 3: LATEST JOBS ───
        latestJobs.length === 0 ? (
          <EmptyState
            title="No job listings found"
            description="We couldn't find any job matches under your queries. Try clearing search filters."
            icon={FolderOpen}
          />
        ) : (
          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {latestJobs.map((job) => (
                <JobCard key={job._id} job={job} aiScore={getAIScore(job._id)} />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center items-center gap-3 mt-8">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 rounded-xl border disabled:opacity-40 hover:bg-gray-50 transition-colors bg-white dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                >
                  <ChevronLeft size={18} />
                </button>
                <span className="text-xs text-gray-500">
                  Page {page} of {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-2 rounded-xl border disabled:opacity-40 hover:bg-gray-50 transition-colors bg-white dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );

  // Return wrapped in layout or raw public depending on role
  if (isCandidate) {
    return (
      <DashboardLayout
        title="Browse Jobs"
        subtitle="Explore matching roles, latest vacancies, and save items of interest"
        navItems={candidateSidebarItems}
        profilePath="/candidate/profile"
      >
        {mainFeed}
      </DashboardLayout>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {mainFeed}
    </div>
  );
}
