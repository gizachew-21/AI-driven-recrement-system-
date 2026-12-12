import { useEffect, useRef, useState } from 'react';
import api from '../utils/api';
import ScoreBadge from '../components/ScoreBadge';
import StatusBadge from '../components/StatusBadge';
import DashboardLayout, { NavItem } from '../components/DashboardLayout';
import Pagination from '../components/Pagination';
import SkillsCell from '../components/SkillsCell';
import {
  LayoutDashboard, ClipboardList, Briefcase, Plus, FlaskConical,
  Sparkles, User, Trophy, ChevronUp, ChevronDown, ChevronsUpDown,
  TrendingUp, TrendingDown, Minus, Users, FileText, Eye, RefreshCw,
} from 'lucide-react';import toast from 'react-hot-toast';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Application {
  _id: string;
  userId: { _id: string; name: string; email: string };
  jobId: { _id: string; title: string };
  matchScore: number;
  previousScore: number | null;
  matchedSkills: string[];
  missingSkills: string[];
  aiSummary: string | null;
  status: string;
  createdAt: string;
  rank: number | null;
  totalApplicants: number | null;
  isTied: boolean;
  rankTrend: 'up' | 'down' | 'same';
  appliedCVPath: string | null;
}

interface Job { _id: string; title: string }
type SortKey = 'rank' | 'matchScore' | 'name' | 'date';
type SortDir = 'asc' | 'desc';

// ─── Sidebar ──────────────────────────────────────────────────────────────────

const sidebarItems: NavItem[] = [
  { label: 'Dashboard', path: '/hr', icon: <LayoutDashboard size={18} /> },
  { label: 'Applications', path: '/hr/applications', icon: <ClipboardList size={18} /> },
  { label: 'Jobs', path: '/hr/jobs', icon: <Briefcase size={18} /> },
  { label: 'Post Job', path: '/hr/jobs/new', icon: <Plus size={18} /> },
  { label: 'AI Analysis', path: '/hr/ai-analysis', icon: <Sparkles size={18} /> },
  { label: 'Evaluation', path: '/hr/evaluation', icon: <FlaskConical size={18} /> },
  { label: 'Profile', path: '/hr/profile', icon: <User size={18} /> },
];

// ─── Sub-components ───────────────────────────────────────────────────────────

function RankBadge({ rank, total, isTied }: { rank: number | null; total: number | null; isTied: boolean }) {
  if (rank === null) return <span className="text-xs" style={{ color: '#A0AEC0' }}>—</span>;
  const isTop = rank <= 3;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border"
      style={{
        background: isTop ? 'rgba(67,24,255,0.08)' : '#F4F7FE',
        color: isTop ? '#4318FF' : '#A0AEC0',
        borderColor: isTop ? 'rgba(67,24,255,0.20)' : '#E8EDF5',
      }}>
      {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null}
      <span>{isTied ? '=' : ''}#{rank}</span>
      {total !== null && <span className="font-normal opacity-50">/ {total}</span>}
    </span>
  );
}

function TrendIcon({ currScore }: { trend: 'up' | 'down' | 'same'; prevScore: number | null; currScore: number }) {
  if (currScore >= 75)
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold" style={{ color: '#16A34A' }}>
        <TrendingUp size={14} /> High
      </span>
    );
  if (currScore >= 40)
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold" style={{ color: '#4318FF' }}>
        <Minus size={14} /> Mid
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold" style={{ color: '#DC2626' }}>
      <TrendingDown size={14} /> Low
    </span>
  );
}

function SortHeader({ label, sortKey, current, dir, onSort }: {
  label: string; sortKey: SortKey; current: SortKey; dir: SortDir; onSort: (k: SortKey) => void;
}) {
  const active = current === sortKey;
  return (
    <th className="px-4 py-3 text-left cursor-pointer select-none group" onClick={() => onSort(sortKey)}>
      <span className="inline-flex items-center gap-1 text-gray-500 text-xs uppercase font-semibold group-hover:text-indigo-600 transition-colors">
        {label}
        {active
          ? dir === 'asc' ? <ChevronUp size={12} className="text-indigo-500" /> : <ChevronDown size={12} className="text-indigo-500" />
          : <ChevronsUpDown size={12} className="opacity-30" />}
      </span>
    </th>
  );
}

function PodiumCards({ top3 }: { top3: Application[] }) {
  if (top3.length === 0) return null;
  const order = [top3[1], top3[0], top3[2]].filter(Boolean);
  const heights = ['h-20', 'h-28', 'h-16'];
  const labels = ['2nd', '1st', '3rd'];
  const emojis = ['🥈', '🥇', '🥉'];
  return (
    <div className="mb-6 bg-white rounded-xl p-4 md:p-6"
      style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px' }}>
      <div className="flex items-center gap-2 mb-5">
        <Trophy size={16} style={{ color: '#4318FF' }} />
        <h3 className="text-sm font-bold" style={{ color: '#1B254B' }}>Top Candidates</h3>
        {top3[0]?.isTied && (
          <span className="text-xs px-2 py-0.5 rounded-full"
            style={{ background: 'rgba(67,24,255,0.08)', color: '#4318FF' }}>
            Tied scores — equal rank
          </span>
        )}
      </div>
      <div className="flex flex-col sm:flex-row items-center sm:items-end justify-center gap-4">
        {order.map((app, i) => (
          <div key={app._id} className="flex flex-col items-center gap-2 w-full sm:w-36">
            <div className="w-full rounded-lg px-3 py-2 text-center"
              style={{ background: i === 1 ? 'rgba(67,24,255,0.08)' : '#F4F7FE', border: `1px solid ${i === 1 ? 'rgba(67,24,255,0.20)' : '#E8EDF5'}` }}>
              <p className="text-xs font-bold truncate" style={{ color: '#1B254B' }}>{app.userId?.name}</p>
              <p className="text-[10px] truncate" style={{ color: '#A0AEC0' }}>{app.userId?.email}</p>
              <p className="text-sm font-black mt-1" style={{ color: '#4318FF' }}>{app.matchScore}%</p>
            </div>
            <div className={`w-full ${heights[i]} hidden sm:flex rounded-t-md items-center justify-center`}
              style={{ background: i === 1 ? 'rgba(67,24,255,0.08)' : '#F4F7FE', border: `1px solid ${i === 1 ? 'rgba(67,24,255,0.20)' : '#E8EDF5'}` }}>
              <span className="text-2xl">{emojis[i]}</span>
            </div>
            <span className="text-xs font-semibold" style={{ color: '#A0AEC0' }}>{labels[i]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HRApplicationsPage() {
  const [allApps, setAllApps] = useState<Application[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [filterJobId, setFilterJobId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [minScore, setMinScore] = useState('');
  const [topOnly, setTopOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('rank');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Track previous filter values so we can reset page when they change
  const prevFiltersRef = useRef({ filterJobId: '\0', filterStatus: '', minScore: '', pageSize: 5 });

  // Load jobs list once for the dropdown
  useEffect(() => {
    api.get('/jobs?limit=200')
      .then(({ data }) => setJobs(data.jobs || []))
      .catch(() => { });
  }, []);

  // Single unified fetch effect — all state vars are in deps so no stale closures
  useEffect(() => {
    const prev = prevFiltersRef.current;
    const filtersChanged =
      prev.filterJobId !== filterJobId ||
      prev.filterStatus !== filterStatus ||
      prev.minScore !== minScore ||
      prev.pageSize !== pageSize;

    prevFiltersRef.current = { filterJobId, filterStatus, minScore, pageSize };

    // When a filter or page size changes, always use page 1
    let activePage = page;
    if (filtersChanged) {
      activePage = 1;
      if (page !== 1) setPage(1);
    }

    const params = new URLSearchParams({
      page: String(activePage),
      limit: String(pageSize),
    });
    if (filterStatus) params.append('status', filterStatus);
    if (minScore) params.append('minScore', minScore);

    const endpoint = filterJobId
      ? `/applications/job/${filterJobId}?${params}`
      : `/applications?${params}`;

    setLoading(true);
    api.get(endpoint)
      .then(({ data }) => {
        setAllApps(data.applications || []);
        setTotalPages(data.pages || 1);
        setTotalCount(data.total || 0);
      })
      .catch(() => {
        setAllApps([]);
        setTotalPages(1);
        setTotalCount(0);
      })
      .finally(() => setLoading(false));
    // All filter + page values are deps — no stale closures possible
  }, [filterJobId, filterStatus, minScore, pageSize, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir(key === 'rank' ? 'asc' : 'desc'); }
  };

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.put(`/applications/${id}/status`, { status });
      setAllApps((prev) => prev.map((a) => (a._id === id ? { ...a, status } : a)));
      toast.success('Status updated');
    } catch {
      toast.error('Failed to update status');
    }
  };

  /**
   * Re-run AI scoring for a single application and patch the global allApps
   * state so BOTH the table row and any expanded preview panel re-render with
   * the identical unified integer — no separate un-synchronized API call.
   */
  const recalculateScore = async (id: string) => {
    try {
      toast.loading('Recalculating score…', { id: `recalc-${id}` });
      const { data } = await api.post(`/applications/${id}/recalculate`);
      // Patch the single application in-place so every component reading from
      // allApps (table row, expanded summary, podium cards) gets the same value.
      setAllApps((prev) =>
        prev.map((a) =>
          a._id === id
            ? {
                ...a,
                matchScore:    data.matchScore,
                previousScore: data.previousScore ?? a.matchScore,
                semanticScore: data.semanticScore ?? a.semanticScore,
                skillScore:    data.skillScore ?? a.skillScore,
                matchedSkills: data.matchedSkills ?? a.matchedSkills,
                missingSkills: data.missingSkills ?? a.missingSkills,
                aiSummary:     data.aiSummary     ?? a.aiSummary,
              }
            : a
        )
      );
      toast.success('Score updated', { id: `recalc-${id}` });
    } catch {
      toast.error('Recalculation failed', { id: `recalc-${id}` });
    }
  };

  // Client-side sort (server already sorted by score; this lets HR re-sort by other columns)
  const sorted = [...allApps].sort((a, b) => {
    let cmp = 0;
    if (sortKey === 'rank') cmp = (a.rank ?? 999) - (b.rank ?? 999);
    if (sortKey === 'matchScore') cmp = a.matchScore - b.matchScore;
    if (sortKey === 'name') cmp = (a.userId?.name ?? '').localeCompare(b.userId?.name ?? '');
    if (sortKey === 'date') cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    return sortDir === 'asc' ? cmp : -cmp;
  });

  // "Top 3 only" is purely client-side — no re-fetch needed
  const displayed = topOnly ? sorted.filter((a) => a.rank !== null && a.rank <= 3) : sorted;

  // Podium uses the full (unsorted/unfiltered) page data, ranked by rank asc
  const top3 = filterJobId
    ? [...allApps].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)).slice(0, 3)
    : [];

  const selectedJobTitle = jobs.find((j) => j._id === filterJobId)?.title;

  return (
    <DashboardLayout
      title="Applications"
      subtitle={
        filterJobId
          ? `${totalCount} candidate${totalCount !== 1 ? 's' : ''} for "${selectedJobTitle}"`
          : `${totalCount} total application${totalCount !== 1 ? 's' : ''}`
      }
      navItems={sidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/hr/profile"
    >
      {/* ── Filters ── */}
      <div className="flex gap-3 mb-5 flex-wrap items-center">
        <div className="flex items-center gap-2 rounded-lg px-3 py-1.5"
          style={{ background: 'rgba(67,24,255,0.06)', border: '1px solid rgba(67,24,255,0.15)' }}>
          <Trophy size={14} style={{ color: '#4318FF' }} className="shrink-0" />
          <select value={filterJobId} onChange={(e) => { setFilterJobId(e.target.value); setTopOnly(false); }}
            className="bg-transparent text-sm font-medium focus:outline-none" style={{ color: '#4318FF' }}>
            <option value="">All Jobs</option>
            {jobs.map((j) => <option key={j._id} value={j._id}>{j.title}</option>)}
          </select>
        </div>

        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
          className="rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
          style={{ border: '1px solid #E8EDF5', color: '#1B254B' }}>
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="reviewed">Reviewed</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="rejected">Rejected</option>
        </select>

        <select value={minScore} onChange={(e) => setMinScore(e.target.value)}
          className="rounded-lg px-3 py-2 text-sm focus:outline-none"
          style={{ border: '1px solid #E8EDF5', color: '#1B254B' }}>
          <option value="">Any Score</option>
          <option value="75">75%+</option>
          <option value="50">50%+</option>
          <option value="25">25%+</option>
        </select>

        {filterJobId && (
          <button onClick={() => setTopOnly((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
            style={topOnly
              ? { background: 'rgba(67,24,255,0.08)', border: '1px solid rgba(67,24,255,0.20)', color: '#4318FF' }
              : { background: '#FFFFFF', border: '1px solid #E8EDF5', color: '#A0AEC0' }}>
            <Trophy size={13} /> Top 3 only
          </button>
        )}

        {filterJobId && (
          <span className="ml-auto flex items-center gap-1 text-xs italic" style={{ color: '#A0AEC0' }}>
            <Users size={12} /> Ranked by AI match score
          </span>
        )}
      </div>

      {/* ── Podium ── */}
      {filterJobId && !loading && top3.length > 0 && <PodiumCards top3={top3} />}

      {loading ? (
        <div className="flex justify-center py-10">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2" style={{ borderColor: '#4318FF' }} />
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl overflow-x-auto"
            style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px' }}>
            <table className="w-full text-sm">
              <thead style={{ background: '#F4F7FE', borderBottom: '1px solid #E8EDF5' }}>
                <tr>
                  <SortHeader label="Rank" sortKey="rank" current={sortKey} dir={sortDir} onSort={handleSort} />
                  <SortHeader label="Candidate" sortKey="name" current={sortKey} dir={sortDir} onSort={handleSort} />
                  {!filterJobId && <th className="px-4 py-3 text-left text-xs uppercase font-semibold" style={{ color: '#A0AEC0' }}>Job</th>}
                  <SortHeader label="Score" sortKey="matchScore" current={sortKey} dir={sortDir} onSort={handleSort} />
                  <th className="px-4 py-3 text-left text-xs uppercase font-semibold" style={{ color: '#A0AEC0' }}>Trend</th>
                  <th className="px-4 py-3 text-left text-xs uppercase font-semibold w-40" style={{ color: '#A0AEC0' }}>Matched Skills</th>
                  <th className="px-4 py-3 text-left text-xs uppercase font-semibold" style={{ color: '#A0AEC0' }}>Status</th>
                  <SortHeader label="Date" sortKey="date" current={sortKey} dir={sortDir} onSort={handleSort} />
                  <th className="px-4 py-3 text-left text-xs uppercase font-semibold" style={{ color: '#A0AEC0' }}>CV / Resume</th>
                  <th className="px-4 py-3 text-left text-xs uppercase font-semibold" style={{ color: '#A0AEC0' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {displayed.map((app) => (
                  <>
                    <tr key={app._id}
                      className="transition-colors hover:bg-gray-50/80"
                      style={{ borderBottom: '1px solid #F4F7FE' }}>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <RankBadge rank={app.rank} total={app.totalApplicants} isTied={app.isTied ?? false} />
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium" style={{ color: '#1B254B' }}>{app.userId?.name}</p>
                        <p className="text-xs" style={{ color: '#A0AEC0' }}>{app.userId?.email}</p>
                      </td>
                      {!filterJobId && (
                        <td className="px-4 py-3 text-xs" style={{ color: '#A0AEC0' }}>{app.jobId?.title}</td>
                      )}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <ScoreBadge score={app.matchScore} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <TrendIcon trend={app.rankTrend ?? 'same'} prevScore={app.previousScore} currScore={app.matchScore} />
                      </td>
                      <td className="px-4 py-3 max-w-[160px]">
                        <SkillsCell skills={app.matchedSkills ?? []} variant="indigo" limit={2} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={app.status} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs" style={{ color: '#A0AEC0' }}>
                        {new Date(app.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {app.appliedCVPath ? (
                          <a
                            href="#"
                            title="View submitted CV"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors hover:opacity-80"
                            style={{ background: 'rgba(67,24,255,0.08)', color: '#4318FF', border: '1px solid rgba(67,24,255,0.20)' }}
                            onClick={(e) => {
                              e.preventDefault();
                              const token = localStorage.getItem('token');
                              window.open(`http://localhost:5000/api/applications/${app._id}/cv?token=${token}`, '_blank');
                            }}
                          >
                            <Eye size={12} />
                            View CV
                          </a>
                        ) : (
                          <span className="text-xs" style={{ color: '#A0AEC0' }}>—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <select value={app.status} onChange={(e) => updateStatus(app._id, e.target.value)}
                            className="rounded px-2 py-1 text-xs focus:outline-none"
                            style={{ border: '1px solid #E8EDF5', color: '#1B254B' }}>
                            <option value="pending">Pending</option>
                            <option value="reviewed">Reviewed</option>
                            <option value="shortlisted">Shortlisted</option>
                            <option value="rejected">Rejected</option>
                          </select>
                          {app.aiSummary && (
                            <button onClick={() => setExpandedId(expandedId === app._id ? null : app._id)}
                              className="p-1 rounded transition-colors"
                              style={{
                                color: expandedId === app._id ? '#4318FF' : '#A0AEC0',
                                background: expandedId === app._id ? 'rgba(67,24,255,0.08)' : 'transparent'
                              }}>
                              <FileText size={14} />
                            </button>
                          )}
                          {/* Recalculate score — patches allApps state globally so
                              the table row and any preview panel stay in sync */}
                          <button
                            onClick={() => recalculateScore(app._id)}
                            title="Recalculate AI score"
                            className="p-1 rounded transition-colors hover:bg-gray-100"
                            style={{ color: '#A0AEC0' }}
                          >
                            <RefreshCw size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {expandedId === app._id && app.aiSummary && (
                      <tr key={`${app._id}-summary`} style={{ background: 'rgba(67,24,255,0.04)' }}>
                      <td colSpan={filterJobId ? 9 : 10} className="px-6 py-3">
                          <div className="flex items-start gap-2">
                            <Sparkles size={13} className="mt-0.5 shrink-0" style={{ color: '#4318FF' }} />
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: '#4318FF' }}>AI Resume Summary</p>
                              <p className="text-xs leading-relaxed" style={{ color: '#1B254B' }}>{app.aiSummary}</p>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
            {displayed.length === 0 && (
              <p className="text-center py-10 text-sm" style={{ color: '#A0AEC0' }}>No applications found.</p>
            )}
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            totalCount={totalCount}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="applications"
          />
        </>
      )}
    </DashboardLayout>
  );
}
