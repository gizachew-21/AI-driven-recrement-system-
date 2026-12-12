import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import ScoreBadge from '../components/ScoreBadge';
import StatusBadge from '../components/StatusBadge';
import SkillsCell from '../components/SkillsCell';
import DashboardLayout from '../components/DashboardLayout';
import Pagination from '../components/Pagination';
import { candidateSidebarItems } from './CandidateDashboard';
import { ClipboardList, Search, RefreshCw, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';

interface Application {
  _id: string;
  jobId: { _id: string; title: string; companyName?: string; requiredSkills: string[] };
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  status: string;
  createdAt: string;
  appliedCVText?: string | null; // present on new snapshot applications, absent on legacy
}

export default function MyApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [filtered, setFiltered] = useState<Application[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [recalculating, setRecalculating] = useState(false);

  const fetchApplications = () => {
    setLoading(true);
    api.get('/applications')
      .then(({ data }) => {
        setApplications(data.applications);
        setFiltered(data.applications);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchApplications(); }, []);

  // Count legacy applications (no CV snapshot — scored with old pipeline)
  const legacyCount = applications.filter((a) => !a.appliedCVText).length;

  const handleRecalculateAll = async () => {
    setRecalculating(true);
    try {
      const { data } = await api.post('/applications/recalculate-all');
      toast.success(data.message || 'Scores updated.');
      fetchApplications(); // refresh the list
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Recalculation failed.');
    } finally {
      setRecalculating(false);
    }
  };

  // Filter whenever status or search changes — also reset to page 1
  useEffect(() => {
    let result = applications;
    if (statusFilter) result = result.filter((a) => a.status === statusFilter);
    if (search) result = result.filter((a) =>
      a.jobId?.title?.toLowerCase().includes(search.toLowerCase()) ?? false
    );
    setFiltered(result);
    setPage(1);
  }, [statusFilter, search, applications]);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <DashboardLayout
      title="My Applications"
      subtitle={`${applications.length} total application${applications.length !== 1 ? 's' : ''}`}
      navItems={candidateSidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/candidate/profile"
    >
      {/* Legacy score banner — shown only when old applications exist */}
      {legacyCount > 0 && (
        <div className="flex items-start gap-3 p-4 mb-4 bg-amber-50 border border-amber-200 rounded-xl text-sm">
          <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold text-amber-800">
              {legacyCount} application{legacyCount !== 1 ? 's have' : ' has'} outdated scores
            </p>
            <p className="text-amber-700 text-xs mt-0.5">
              These were submitted before the CV snapshot system. Recalculate to sync them with the current AI pipeline.
            </p>
          </div>
          <button
            onClick={handleRecalculateAll}
            disabled={recalculating}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-60 shrink-0"
          >
            <RefreshCw size={13} className={recalculating ? 'animate-spin' : ''} />
            {recalculating ? 'Updating…' : 'Fix Scores'}
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-[180px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by job title…"
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="reviewed">Reviewed</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm p-12 text-center">
          <ClipboardList size={40} className="mx-auto text-gray-300 mb-3" />
          <p className="text-gray-500 mb-1">
            {applications.length === 0 ? 'No applications yet.' : 'No results match your filters.'}
          </p>
          {applications.length === 0 && (
            <Link to="/jobs" className="text-indigo-600 hover:underline text-sm">
              Browse jobs to get started
            </Link>
          )}
        </div>
      ) : (
        <>
        <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Job</th>
                <th className="px-4 py-3 text-left">Score</th>
                <th className="px-4 py-3 text-left w-40">Matched Skills</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {paginated.map((app) => (
                <tr key={app._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    {app.jobId ? (
                      <>
                        <p className="font-medium text-gray-800">{app.jobId.title}</p>
                        {app.jobId.companyName && (
                          <p className="text-xs text-gray-400 mt-0.5">{app.jobId.companyName}</p>
                        )}
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-gray-400 italic">
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-300 inline-block" />
                        Job removed
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <ScoreBadge score={app.matchScore} />
                  </td>
                  <td className="px-4 py-3 max-w-[160px]">
                    <SkillsCell skills={app.matchedSkills ?? []} limit={2} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={app.status} />
                  </td>
                  <td className="px-4 py-3 text-gray-400">
                    {new Date(app.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    {app.jobId ? (
                      <Link
                        to={`/skill-gap/${app.jobId._id}`}
                        className="text-xs text-indigo-600 hover:underline"
                      >
                        Gap Analysis
                      </Link>
                    ) : (
                      <span className="text-xs text-gray-300 italic">N/A</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          page={page}
          totalPages={totalPages}
          totalCount={filtered.length}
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
