import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import ScoreBadge from '../components/ScoreBadge';
import StatusBadge from '../components/StatusBadge';
import DashboardLayout, { NavItem } from '../components/DashboardLayout';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import {
  Plus, Users, Briefcase, TrendingUp,
  LayoutDashboard, ClipboardList, FlaskConical, Sparkles, User,
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Application {
  _id: string;
  userId: { name: string; email: string };
  jobId: { title: string };
  matchScore: number;
  matchedSkills: string[];
  status: string;
  createdAt: string;
}

interface Job {
  _id: string;
  title: string;
  requiredSkills: string[];
  experienceLevel: string;
  isActive: boolean;
}

const sidebarItems: NavItem[] = [
  { label: 'Dashboard',    path: '/hr',             icon: <LayoutDashboard size={18} /> },
  { label: 'Applications', path: '/hr/applications', icon: <ClipboardList size={18} /> },
  { label: 'Jobs',         path: '/hr/jobs',        icon: <Briefcase size={18} /> },
  { label: 'Post Job',     path: '/hr/jobs/new',    icon: <Plus size={18} /> },
  { label: 'AI Analysis',  path: '/hr/ai-analysis',  icon: <Sparkles size={18} /> },
  { label: 'Evaluation',   path: '/hr/evaluation',  icon: <FlaskConical size={18} /> },
  { label: 'Profile',      path: '/hr/profile',     icon: <User size={18} /> },
];

export default function AdminDashboard() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [appRes, jobRes] = await Promise.all([
        api.get('/applications?limit=50'),
        api.get('/jobs?limit=50'),
      ]);
      setApplications(appRes.data.applications);
      setJobs(jobRes.data.jobs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const scoreRanges = [
    { range: '0-25',   count: applications.filter((a) => a.matchScore <= 25).length },
    { range: '26-50',  count: applications.filter((a) => a.matchScore > 25 && a.matchScore <= 50).length },
    { range: '51-75',  count: applications.filter((a) => a.matchScore > 50 && a.matchScore <= 75).length },
    { range: '76-100', count: applications.filter((a) => a.matchScore > 75).length },
  ];

  return (
    <DashboardLayout
      title="HR Dashboard"
      subtitle="Manage jobs, applications and candidates"
      navItems={sidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/hr/profile"
    >
      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {[
          { icon: <Users size={22} />, label: 'Total Applications', value: applications.length },
          { icon: <Briefcase size={22} />, label: 'Active Jobs', value: jobs.filter((j) => j.isActive).length },
          {
            icon: <TrendingUp size={22} />, label: 'Avg Match Score',
            value: applications.length
              ? Math.round(applications.reduce((s, a) => s + a.matchScore, 0) / applications.length) + '%'
              : '—',
          },
        ].map((s) => (
          <div key={s.label}
            className="bg-white rounded-xl p-5 flex items-center gap-4"
            style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px', borderLeft: '4px solid #4318FF' }}>
            <div style={{ color: '#4318FF' }}>{s.icon}</div>
            <div>
              <p className="text-xs uppercase tracking-wide" style={{ color: '#A0AEC0' }}>{s.label}</p>
              <p className="text-3xl font-bold" style={{ color: '#1B254B' }}>{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Score Distribution Chart ── */}
      <div className="bg-white rounded-xl p-5 mb-6"
        style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px' }}>
        <h2 className="font-semibold mb-4" style={{ color: '#1B254B' }}>Match Score Distribution</h2>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={scoreRanges}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="range" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip />
            <Bar dataKey="count" fill="#4318FF" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Quick Links ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link to="/hr/applications"
          className="bg-white rounded-xl p-5 flex items-center gap-4 hover:shadow-md transition-shadow"
          style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px', borderLeft: '4px solid #4318FF' }}>
          <div className="p-3 rounded-lg" style={{ background: 'rgba(67,24,255,0.08)' }}>
            <ClipboardList size={22} style={{ color: '#4318FF' }} />
          </div>
          <div>
            <p className="font-semibold" style={{ color: '#1B254B' }}>View Applications</p>
            <p className="text-xs" style={{ color: '#A0AEC0' }}>Review & update statuses</p>
          </div>
        </Link>
        <Link to="/hr/jobs"
          className="bg-white rounded-xl p-5 flex items-center gap-4 hover:shadow-md transition-shadow"
          style={{ border: '1px solid #E8EDF5', boxShadow: 'rgba(149,157,165,0.12) 0px 4px 16px', borderLeft: '4px solid #4318FF' }}>
          <div className="p-3 rounded-lg" style={{ background: 'rgba(67,24,255,0.08)' }}>
            <Briefcase size={22} style={{ color: '#4318FF' }} />
          </div>
          <div>
            <p className="font-semibold" style={{ color: '#1B254B' }}>Manage Jobs</p>
            <p className="text-xs" style={{ color: '#A0AEC0' }}>Edit or delete postings</p>
          </div>
        </Link>
        <Link to="/hr/jobs/new"
          className="rounded-xl p-5 flex items-center gap-4 hover:opacity-90 transition-colors"
          style={{ background: '#4318FF', color: '#FFFFFF' }}>
          <div className="bg-white/10 p-3 rounded-lg"><Plus size={22} /></div>
          <div>
            <p className="font-semibold">Post New Job</p>
            <p className="text-xs text-white/60">Create a job listing</p>
          </div>
        </Link>
      </div>
    </DashboardLayout>
  );
}

