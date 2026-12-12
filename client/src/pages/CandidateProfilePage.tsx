import { useState, useEffect, FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../components/DashboardLayout';
import { candidateSidebarItems } from './CandidateDashboard';
import { User, KeyRound, CheckCircle, GraduationCap, Calendar } from 'lucide-react';
import api from '../utils/api';
import toast from 'react-hot-toast';

export default function CandidateProfilePage() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);
  const [pwdForm, setPwdForm] = useState({ current: '', newPwd: '', confirm: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  // Eligibility fields
  const [dateOfBirth, setDateOfBirth]       = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [educationLevel, setEducationLevel] = useState('none');
  const [savingEligibility, setSavingEligibility] = useState(false);

  // Load existing eligibility data from server
  useEffect(() => {
    api.get('/auth/me').then(({ data }) => {
      if (data.user.dateOfBirth) {
        setDateOfBirth(new Date(data.user.dateOfBirth).toISOString().split('T')[0]);
      }
      if (data.user.graduationYear) {
        setGraduationYear(String(data.user.graduationYear));
      }
      if (data.user.educationLevel) {
        setEducationLevel(data.user.educationLevel);
      }
    }).catch(() => {});
  }, []);

  const handleNameSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Name cannot be empty');
    setSavingName(true);
    try {
      await api.put('/auth/profile', { name });
      toast.success('Name updated');
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed'
      );
    } finally {
      setSavingName(false);
    }
  };

  const handleEligibilitySave = async (e: FormEvent) => {
    e.preventDefault();
    setSavingEligibility(true);
    try {
      await api.put('/auth/profile', {
        dateOfBirth:    dateOfBirth    || null,
        graduationYear: graduationYear || null,
        educationLevel: educationLevel || 'none',
      });
      toast.success('Eligibility info saved');
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed'
      );
    } finally {
      setSavingEligibility(false);
    }
  };

  const handlePasswordSave = async (e: FormEvent) => {
    e.preventDefault();
    if (pwdForm.newPwd !== pwdForm.confirm) return toast.error('Passwords do not match');
    if (pwdForm.newPwd.length < 6) return toast.error('Password must be at least 6 characters');
    setSavingPwd(true);
    try {
      await api.put('/auth/profile', {
        currentPassword: pwdForm.current,
        newPassword: pwdForm.newPwd,
      });
      toast.success('Password updated');
      setPwdForm({ current: '', newPwd: '', confirm: '' });
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed'
      );
    } finally {
      setSavingPwd(false);
    }
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'C';

  return (
    <DashboardLayout
      title="My Profile"
      subtitle="Manage your account details"
      navItems={candidateSidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/candidate/profile"
    >
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Avatar card */}
        <div className="bg-white rounded-xl shadow-sm p-6 flex items-center gap-5">
          <div className="w-16 h-16 rounded-full bg-[#1e2a4a] text-white flex items-center justify-center text-2xl font-bold">
            {initials}
          </div>
          <div>
            <p className="text-lg font-bold text-gray-800">{user?.name}</p>
            <p className="text-sm text-gray-500">{user?.email}</p>
            <span className="inline-block mt-1 text-xs bg-emerald-100 text-emerald-700 px-2.5 py-0.5 rounded-full font-medium">
              Candidate
            </span>
          </div>
        </div>

        {/* Update name */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <User size={16} className="text-emerald-600" /> Update Name
          </h2>
          <form onSubmit={handleNameSave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Your full name"
              />
            </div>
            <button
              type="submit"
              disabled={savingName}
              className="flex items-center gap-2 bg-[#1e2a4a] text-white px-5 py-2 rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity"
            >
              <CheckCircle size={15} /> {savingName ? 'Saving…' : 'Save Name'}
            </button>
          </form>
        </div>

        {/* Eligibility info */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-gray-700 mb-1 flex items-center gap-2">
            <GraduationCap size={16} className="text-emerald-600" /> Eligibility Information
          </h2>
          <p className="text-xs text-gray-400 mb-4">
            Some jobs have age or graduation year requirements. Providing this information ensures you only see jobs you qualify for.
          </p>
          <form onSubmit={handleEligibilitySave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1.5">
                <Calendar size={13} className="text-gray-400" /> Date of Birth
              </label>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1.5">
                <GraduationCap size={13} className="text-gray-400" /> Education Level
              </label>
              <select
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="none">Not specified</option>
                <option value="certificate">Certificate</option>
                <option value="diploma">Diploma</option>
                <option value="degree">Bachelor's Degree</option>
                <option value="masters">Master's Degree</option>
                <option value="phd">PhD / Doctorate</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1.5">
                <GraduationCap size={13} className="text-gray-400" /> Graduation Year
              </label>
              <input
                type="number"
                min="1990" max="2030"
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                placeholder="e.g. 2023"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={savingEligibility}
              className="flex items-center gap-2 bg-[#1e2a4a] text-white px-5 py-2 rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity"
            >
              <CheckCircle size={15} /> {savingEligibility ? 'Saving…' : 'Save Eligibility Info'}
            </button>
          </form>
        </div>

        {/* Change password */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <KeyRound size={16} className="text-emerald-600" /> Change Password
          </h2>
          <form onSubmit={handlePasswordSave} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Current Password
              </label>
              <input
                type="password"
                value={pwdForm.current}
                onChange={(e) => setPwdForm({ ...pwdForm, current: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="••••••••"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
              <input
                type="password"
                value={pwdForm.newPwd}
                onChange={(e) => setPwdForm({ ...pwdForm, newPwd: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Min 6 characters"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                value={pwdForm.confirm}
                onChange={(e) => setPwdForm({ ...pwdForm, confirm: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Repeat new password"
              />
            </div>
            <button
              type="submit"
              disabled={savingPwd}
              className="flex items-center gap-2 bg-[#1e2a4a] text-white px-5 py-2 rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity"
            >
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
              <span className="font-medium text-gray-800">Candidate</span>
            </div>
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
