import { useState, FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import DashboardLayout, { NavItem } from '../components/DashboardLayout';
import {
  LayoutDashboard, ClipboardList, Plus, FlaskConical, Sparkles,
  User, KeyRound, CheckCircle, Building,
} from 'lucide-react';
import api from '../utils/api';
import toast from 'react-hot-toast';

const sidebarItems: NavItem[] = [
  { label: 'Dashboard',    path: '/hr',             icon: <LayoutDashboard size={18} /> },
  { label: 'Applications', path: '/hr/applications', icon: <ClipboardList size={18} /> },
  { label: 'Post Job',     path: '/hr/jobs/new',    icon: <Plus size={18} /> },
  { label: 'AI Analysis',  path: '/hr/ai-analysis',  icon: <Sparkles size={18} /> },
  { label: 'Evaluation',   path: '/hr/evaluation',  icon: <FlaskConical size={18} /> },
  { label: 'Profile',      path: '/hr/profile',     icon: <User size={18} /> },
];

export default function HRProfilePage() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);

  const [companyName, setCompanyName] = useState(user?.companyName || '');
  const [savingCompanyName, setSavingCompanyName] = useState(false);

  const [pwdForm, setPwdForm] = useState({ current: '', newPwd: '', confirm: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  const handleNameSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Name cannot be empty');
    setSavingName(true);
    try {
      const { data } = await api.put('/auth/profile', { name });
      if (data && data.user) {
        setUser(data.user);
      }
      toast.success('Name updated');
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed');
    } finally {
      setSavingName(false);
    }
  };

  const handleCompanySave = async (e: FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) return toast.error('Company Name cannot be empty');
    setSavingCompanyName(true);
    try {
      const { data } = await api.put('/auth/profile', { companyName });
      if (data && data.user) {
        setUser(data.user);
      }
      toast.success('Company Name updated');
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed');
    } finally {
      setSavingCompanyName(false);
    }
  };

  const handlePasswordSave = async (e: FormEvent) => {
    e.preventDefault();
    if (pwdForm.newPwd !== pwdForm.confirm) return toast.error('Passwords do not match');
    if (pwdForm.newPwd.length < 6) return toast.error('Password must be at least 6 characters');
    setSavingPwd(true);
    try {
      await api.put('/auth/profile', { currentPassword: pwdForm.current, newPassword: pwdForm.newPwd });
      toast.success('Password updated');
      setPwdForm({ current: '', newPwd: '', confirm: '' });
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed');
    } finally {
      setSavingPwd(false);
    }
  };

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'HR';

  return (
    <DashboardLayout title="My Profile" subtitle="Manage your account details" navItems={sidebarItems} accentColor="bg-[#1e2a4a]">
      <div className="max-w-2xl mx-auto space-y-6">

        {/* Avatar card */}
        <div className="bg-white rounded-xl shadow-sm p-6 flex items-center gap-5">
          <div className="w-16 h-16 rounded-full bg-indigo-600 text-white flex items-center justify-center text-2xl font-bold">
            {initials}
          </div>
          <div>
            <p className="text-lg font-bold text-gray-800">{user?.name}</p>
            <p className="text-sm text-gray-500">{user?.email}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="inline-block text-xs bg-sky-100 text-sky-700 px-2.5 py-0.5 rounded-full font-medium capitalize">
                {user?.role?.replace('_', ' ')}
              </span>
              {user?.companyName && (
                <span className="inline-block text-xs bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full font-semibold">
                  {user.companyName}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Update name */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <User size={16} className="text-indigo-500" /> Update Name
          </h2>
          <form onSubmit={handleNameSave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Your full name"
              />
            </div>
            <button type="submit" disabled={savingName}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors">
              <CheckCircle size={15} /> {savingName ? 'Saving…' : 'Save Name'}
            </button>
          </form>
        </div>

        {/* Update company */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <Building size={16} className="text-indigo-500" /> Update Company Name
          </h2>
          <form onSubmit={handleCompanySave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Company Name</label>
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Your company name"
              />
            </div>
            <button type="submit" disabled={savingCompanyName}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors">
              <CheckCircle size={15} /> {savingCompanyName ? 'Saving…' : 'Save Company Name'}
            </button>
          </form>
        </div>

        {/* Change password */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <KeyRound size={16} className="text-indigo-500" /> Change Password
          </h2>
          <form onSubmit={handlePasswordSave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
              <input type="password" value={pwdForm.current} onChange={(e) => setPwdForm({ ...pwdForm, current: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="••••••••" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
              <input type="password" value={pwdForm.newPwd} onChange={(e) => setPwdForm({ ...pwdForm, newPwd: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Min 6 characters" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
              <input type="password" value={pwdForm.confirm} onChange={(e) => setPwdForm({ ...pwdForm, confirm: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Repeat new password" />
            </div>
            <button type="submit" disabled={savingPwd}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors">
              <KeyRound size={15} /> {savingPwd ? 'Saving…' : 'Update Password'}
            </button>
          </form>
        </div>

        {/* Read-only info */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-gray-700 mb-4">Account Info</h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b border-gray-50">
              <span className="text-gray-500">Email</span>
              <span className="font-medium text-gray-800">{user?.email}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-50">
              <span className="text-gray-500">Role</span>
              <span className="font-medium text-gray-800 capitalize">{user?.role?.replace('_', ' ')}</span>
            </div>
            {user?.role === 'hr' && (
              <div className="flex justify-between py-2 border-b border-gray-50">
                <span className="text-gray-500">Company Name</span>
                <span className="font-semibold text-gray-800">{user?.companyName || 'Not Set'}</span>
              </div>
            )}
            <div className="flex justify-between py-2">
              <span className="text-gray-500">User ID</span>
              <span className="font-mono text-xs text-gray-400">{user?.id}</span>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

