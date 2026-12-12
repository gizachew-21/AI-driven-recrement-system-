import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import DashboardLayout, { NavItem } from '../components/DashboardLayout';
import Pagination from '../components/Pagination';
import {
  LayoutDashboard, ClipboardList, Briefcase,
  Plus, FlaskConical, Sparkles, User,
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Job {
  _id: string;
  title: string;
  requiredSkills: string[];
  experienceLevel: string;
  location: string;
  isActive: boolean;
  createdAt: string;
}

const sidebarItems: NavItem[] = [
  { label: 'Dashboard',    path: '/hr',              icon: <LayoutDashboard size={18} /> },
  { label: 'Applications', path: '/hr/applications', icon: <ClipboardList size={18} /> },
  { label: 'Jobs',         path: '/hr/jobs',         icon: <Briefcase size={18} /> },
  { label: 'Post Job',     path: '/hr/jobs/new',     icon: <Plus size={18} /> },
  { label: 'AI Analysis',  path: '/hr/ai-analysis',  icon: <Sparkles size={18} /> },
  { label: 'Evaluation',   path: '/hr/evaluation',   icon: <FlaskConical size={18} /> },
  { label: 'Profile',      path: '/hr/profile',      icon: <User size={18} /> },
];

export default function HRJobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  useEffect(() => {
    api.get('/jobs?limit=200')
      .then(({ data }) => setJobs(data.jobs))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const totalPages = Math.ceil(jobs.length / pageSize);
  const paginated = jobs.slice((page - 1) * pageSize, page * pageSize);

  const deleteJob = async (id: string) => {
    if (!confirm('Delete this job?')) return;
    try {
      await api.delete(`/jobs/${id}`);
      setJobs((prev) => prev.filter((j) => j._id !== id));
      toast.success('Job deleted');
    } catch {
      toast.error('Failed to delete job');
    }
  };

  return (
    <DashboardLayout
      title="Jobs"
      subtitle={`${jobs.filter((j) => j.isActive).length} active job${jobs.filter((j) => j.isActive).length !== 1 ? 's' : ''}`}
      navItems={sidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/hr/profile"
    >
      <div className="flex justify-end mb-5">
        <Link
          to="/hr/jobs/new"
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
        >
          <Plus size={15} /> Post New Job
        </Link>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
        </div>
      ) : (
        <>
        <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Title</th>
                <th className="px-4 py-3 text-left">Level</th>
                <th className="px-4 py-3 text-left">Location</th>
                <th className="px-4 py-3 text-left">Skills</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Posted</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {paginated.map((job) => (
                <tr key={job._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">{job.title}</td>
                  <td className="px-4 py-3 capitalize text-gray-600">{job.experienceLevel}</td>
                  <td className="px-4 py-3 text-gray-500">{job.location}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {job.requiredSkills.slice(0, 3).map((s) => (
                        <span key={s} className="bg-indigo-50 text-indigo-700 text-xs px-1.5 py-0.5 rounded">{s}</span>
                      ))}
                      {job.requiredSkills.length > 3 && (
                        <span className="text-xs text-gray-400">+{job.requiredSkills.length - 3}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${job.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {job.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-400">
                    {new Date(job.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 flex gap-3">
                    <Link to={`/hr/jobs/${job._id}/edit`} className="text-indigo-600 hover:underline text-xs">Edit</Link>
                    <button onClick={() => deleteJob(job._id)} className="text-red-500 hover:underline text-xs">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {jobs.length === 0 && (
            <p className="text-center text-gray-400 py-10">No jobs posted yet.</p>
          )}
        </div>
        <Pagination
          page={page}
          totalPages={totalPages}
          totalCount={jobs.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          itemLabel="jobs"
        />
        </>
      )}
    </DashboardLayout>
  );
}

