import { useEffect, useState, useRef, FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { CheckCircle, XCircle } from 'lucide-react';
import Pagination from '../components/Pagination';
import {
  Users, Briefcase, FileText, BarChart3,
  Plus, ShieldCheck, UserCheck, UserX,
  Trash2, Edit2, X, Check, LayoutDashboard, User, Play, Video,
  Upload, Link, UsersRound,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend,
} from 'recharts';
import DashboardLayout, { NavItem } from '../components/DashboardLayout';

interface User {
  _id: string;
  name: string;
  email: string;
  role: 'system_admin' | 'hr' | 'candidate';
  isActive: boolean;
  createdAt: string;
}

interface Testimonial {
  _id: string;
  candidateName: string;
  jobTitle: string;
  videoUrl: string;
  thumbnailUrl: string;
}

interface TextTestimonial {
  _id: string;
  quote: string;
  name: string;
  title: string;
  logoText: string;
}

interface TeamMember {
  _id: string;
  initials: string;
  role: string;
  focus: string[];
  gradient: string;
  photoUrl: string;
  order: number;
}

interface Stats {
  totalUsers: number;
  totalJobs: number;
  totalApplications: number;
  totalResumes: number;
  usersByRole: { _id: string; count: number }[];
  appsByStatus: { _id: string; count: number }[];
  recentUsers: User[];
}

const ROLE_COLORS: Record<string, string> = {
  system_admin: '#6366f1',
  hr: '#0ea5e9',
  candidate: '#10b981',
};
const ROLE_LABELS: Record<string, string> = {
  system_admin: 'System Admin',
  hr: 'HR',
  candidate: 'Candidate',
};
const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  reviewed: '#3b82f6',
  shortlisted: '#10b981',
  rejected: '#ef4444',
};

const sidebarItems: NavItem[] = [
  { label: 'Dashboard',          path: '/system-admin',              icon: <LayoutDashboard size={18} /> },
  { label: 'AI Service Health', path: '/system-admin/ai-health',    icon: <CheckCircle size={18} /> },
  { label: 'User Management',    path: '/system-admin/users',        icon: <Users size={18} /> },
  { label: 'HR Approvals',       path: '/system-admin/hr-approvals', icon: <ShieldCheck size={18} /> },
  { label: 'Team Members',       path: '/system-admin/team',         icon: <UsersRound size={18} /> },
  { label: 'Video Testimonials', path: '/system-admin/testimonials', icon: <Video size={18} /> },
  { label: 'Text Testimonials',  path: '/system-admin/text-testimonials', icon: <FileText size={18} /> },
  { label: 'Profile',            path: '/system-admin/profile',      icon: <User size={18} /> },
];

// ── Create User Modal ──────────────────────────────────────────────────────
interface CreateModalProps {
  onClose: () => void;
  onCreated: (user: User) => void;
}

function CreateUserModal({ onClose, onCreated }: CreateModalProps) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'hr' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/system-admin/users', form);
      toast.success(`Account created for ${data.user.name}`);
      onCreated(data.user);
      onClose();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to create user';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-gray-800">Create New Account</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Jane Smith" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="jane@company.com" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input required type="password" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Min 6 characters" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
              <option value="hr">HR / Recruiter</option>
              <option value="candidate">Candidate</option>
              <option value="system_admin">System Admin</option>
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 border border-gray-300 text-gray-700 py-2 rounded-lg text-sm hover:bg-gray-50 transition-colors">Cancel</button>
            <button type="submit" disabled={loading}
              className="flex-1 bg-indigo-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors">
              {loading ? 'Creating…' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Testimonial Manager Component ──────────────────────────────────────────
function TestimonialManager() {
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ candidateName: '', jobTitle: '', videoUrl: '', thumbnailUrl: '' });
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);

  // File-upload state
  const [videoMode, setVideoMode]         = useState<'url' | 'file'>('url');
  const [thumbMode, setThumbMode]         = useState<'url' | 'file'>('url');
  const [videoFile, setVideoFile]         = useState<File | null>(null);
  const [thumbFile, setThumbFile]         = useState<File | null>(null);
  const [thumbPreview, setThumbPreview]   = useState<string>('');
  const [submitting, setSubmitting]       = useState(false);
  const videoRef = useRef<HTMLInputElement>(null);
  const thumbRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setForm({ candidateName: '', jobTitle: '', videoUrl: '', thumbnailUrl: '' });
    setEditingId(null);
    setVideoMode('url'); setThumbMode('url');
    setVideoFile(null);  setThumbFile(null);
    setThumbPreview('');
    if (videoRef.current) videoRef.current.value = '';
    if (thumbRef.current) thumbRef.current.value = '';
  };

  const loadTestimonials = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/system-admin/testimonials');
      setTestimonials(data);
    } catch { toast.error('Failed to load testimonials'); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadTestimonials(); }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const hasVideo = videoMode === 'file' ? !!videoFile : !!form.videoUrl.trim();
    const hasThumb = thumbMode === 'file' ? !!thumbFile : !!form.thumbnailUrl.trim();
    if (!hasVideo) { toast.error('Please provide a video URL or upload a video file'); return; }
    if (!hasThumb) { toast.error('Please provide a thumbnail URL or upload an image file'); return; }

    setSubmitting(true);
    const hasFiles = (videoMode === 'file' && !!videoFile) || (thumbMode === 'file' && !!thumbFile);

    try {
      if (hasFiles) {
        // Use native fetch for FormData — axios default Content-Type interferes with multipart boundary.
        // fetch() with FormData body automatically sets the correct Content-Type + boundary.
        const fd = new FormData();
        fd.append('candidateName', form.candidateName);
        fd.append('jobTitle', form.jobTitle);
        if (videoMode === 'file' && videoFile) fd.append('videoFile', videoFile);
        else fd.append('videoUrl', form.videoUrl);
        if (thumbMode === 'file' && thumbFile) fd.append('thumbnailFile', thumbFile);
        else fd.append('thumbnailUrl', form.thumbnailUrl);

        const token = localStorage.getItem('token');
        const url = editingId
          ? `/api/system-admin/testimonials/${editingId}`
          : '/api/system-admin/testimonials';
        const res = await fetch(url, {
          method: editingId ? 'PUT' : 'POST',
          headers: { Authorization: `Bearer ${token ?? ''}` },
          body: fd,
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error((err as { message?: string }).message || 'Server error');
        }
      } else {
        // No files — plain JSON, works fine with the axios instance defaults
        const body = {
          candidateName: form.candidateName,
          jobTitle:      form.jobTitle,
          videoUrl:      form.videoUrl,
          thumbnailUrl:  form.thumbnailUrl,
        };
        if (editingId) await api.put(`/system-admin/testimonials/${editingId}`, body);
        else            await api.post('/system-admin/testimonials', body);
      }

      toast.success(editingId ? 'Testimonial updated' : 'Testimonial added');
      resetForm();
      setShowForm(false);
      loadTestimonials();
    } catch { toast.error('Failed to save testimonial'); }
    finally { setSubmitting(false); }
  };


  const deleteTestimonial = async (id: string) => {
    if (!confirm('Delete this testimonial?')) return;
    try {
      await api.delete(`/system-admin/testimonials/${id}`);
      setTestimonials(prev => prev.filter(t => t._id !== id));
      toast.success('Deleted');
    } catch { toast.error('Failed to delete'); }
  };

  // /uploads paths are proxied by Vite to localhost:5000 — use relative URLs
  const resolveMedia = (url: string) => url;

  const isLocalFile = (url: string) => url.startsWith('/uploads');

  const getEmbedUrl = (url: string) => {
    if (url.includes('youtube.com/watch?v=')) return url.replace('watch?v=', 'embed/');
    if (url.includes('youtu.be/'))            return url.replace('youtu.be/', 'youtube.com/embed/');
    if (url.includes('vimeo.com/'))           return url.replace('vimeo.com/', 'player.vimeo.com/video/');
    return url;
  };

  // Helper: mode toggle button pair
  const ModeToggle = ({ mode, onChange }: { mode: 'url' | 'file'; onChange: (m: 'url' | 'file') => void }) => (
    <div className="flex rounded-md overflow-hidden border border-gray-200 w-fit mb-2">
      {(['url', 'file'] as const).map(m => (
        <button key={m} type="button" onClick={() => onChange(m)}
          className={`flex items-center gap-1 px-3 py-1 text-xs font-semibold transition-colors ${
            mode === m ? 'bg-indigo-600 text-white' : 'bg-white text-gray-500 hover:bg-gray-50'
          }`}>
          {m === 'url' ? <Link size={12} /> : <Upload size={12} />}
          {m === 'url' ? 'URL' : 'Upload File'}
        </button>
      ))}
    </div>
  );

  return (
  <div className="space-y-6">
    {/* AI Health Indicator */}
    <Link to="/system-admin/ai-health" className="block">
      <div className="flex items-center space-x-3 p-4 bg-gray-50 rounded-lg shadow hover:bg-gray-100 transition-colors">
        {aiStatus.available ? (
          <CheckCircle className="text-green-600" size={24} />
        ) : (
          <XCircle className="text-red-600" size={24} />
        )}
        <span className="font-medium text-gray-800">
          AI Service is {aiStatus.available ? 'available' : 'unavailable'}
        </span>
        {aiStatus.lastChecked && (
          <span className="text-sm text-gray-500">Last checked: {new Date(aiStatus.lastChecked).toLocaleTimeString()}</span>
        )}
      </div>
    </Link>
    <div className="flex justify-between items-center">
      <h2 className="text-xl font-bold text-gray-800">Testimonial Management</h2>
        <button onClick={() => { resetForm(); setShowForm(true); }}
        className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
        <Plus size={16} /> Add Testimonial
      </button>
      </div>

      {showForm && (
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold">{editingId ? 'Edit Testimonial' : 'New Testimonial'}</h3>
            <button onClick={() => { setShowForm(false); resetForm(); }} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Candidate Name */}
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">Candidate Name</label>
              <input required value={form.candidateName} onChange={e => setForm({ ...form, candidateName: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
            </div>
            {/* Job Title */}
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">Job Title</label>
              <input required value={form.jobTitle} onChange={e => setForm({ ...form, jobTitle: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
            </div>

            {/* Video */}
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">Video</label>
              <ModeToggle mode={videoMode} onChange={m => { setVideoMode(m); setVideoFile(null); if (videoRef.current) videoRef.current.value = ''; }} />
              {videoMode === 'url' ? (
                <input value={form.videoUrl} onChange={e => setForm({ ...form, videoUrl: e.target.value })}
                  placeholder="https://youtube.com/watch?v=... or .mp4 URL"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              ) : (
                <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-indigo-300 rounded-lg p-4 cursor-pointer hover:border-indigo-500 hover:bg-indigo-50 transition-colors">
                  <Upload size={22} className="text-indigo-400" />
                  <span className="text-xs text-gray-500">{videoFile ? videoFile.name : 'Click to browse MP4 / WebM / MOV'}</span>
                  <input ref={videoRef} type="file" accept="video/mp4,video/webm,video/ogg,video/quicktime,.mov,.avi" className="hidden"
                    onChange={e => setVideoFile(e.target.files?.[0] ?? null)} />
                </label>
              )}
            </div>

            {/* Thumbnail */}
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">Thumbnail Image</label>
              <ModeToggle mode={thumbMode} onChange={m => { setThumbMode(m); setThumbFile(null); setThumbPreview(''); if (thumbRef.current) thumbRef.current.value = ''; }} />
              {thumbMode === 'url' ? (
                <input value={form.thumbnailUrl} onChange={e => setForm({ ...form, thumbnailUrl: e.target.value })}
                  placeholder="https://... image URL"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              ) : (
                <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-indigo-300 rounded-lg p-4 cursor-pointer hover:border-indigo-500 hover:bg-indigo-50 transition-colors relative overflow-hidden">
                  {thumbPreview
                    ? <img src={thumbPreview} alt="preview" className="absolute inset-0 w-full h-full object-cover rounded-lg opacity-70" />
                    : <><Upload size={22} className="text-indigo-400" /><span className="text-xs text-gray-500">{thumbFile ? thumbFile.name : 'Click to browse JPG / PNG / WebP'}</span></>}
                  <input ref={thumbRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="hidden"
                    onChange={e => {
                      const f = e.target.files?.[0] ?? null;
                      setThumbFile(f);
                      setThumbPreview(f ? URL.createObjectURL(f) : '');
                    }} />
                </label>
              )}
            </div>

            {/* Submit */}
            <div className="md:col-span-2">
              <button type="submit" disabled={submitting}
                className="w-full bg-indigo-600 text-white py-2 rounded-lg font-bold hover:bg-indigo-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2">
                {submitting && <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />}
                {submitting ? 'Saving…' : `${editingId ? 'Update' : 'Create'} Testimonial`}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {testimonials.map(t => (
            <div key={t._id} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow group">
              <div className="relative aspect-video bg-gray-100 cursor-pointer" onClick={() => setSelectedVideo(t.videoUrl)}>
                <img src={resolveMedia(t.thumbnailUrl)}
                  alt={t.candidateName} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                    <Play size={32} className="text-white fill-white translate-x-0.5" />
                  </div>
                </div>
              </div>
              <div className="p-4">
                <h4 className="font-bold text-gray-800">{t.candidateName}</h4>
                <p className="text-xs text-gray-500 mb-4">{t.jobTitle}</p>
                <div className="flex gap-2">
                  <button onClick={() => { resetForm(); setEditingId(t._id); setForm({ candidateName: t.candidateName, jobTitle: t.jobTitle, videoUrl: t.videoUrl, thumbnailUrl: t.thumbnailUrl }); setShowForm(true); }}
                    className="flex-1 flex items-center justify-center gap-1 text-xs font-bold py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors text-gray-600">
                    <Edit2 size={12} /> Edit
                  </button>
                  <button onClick={() => deleteTestimonial(t._id)}
                    className="flex-1 flex items-center justify-center gap-1 text-xs font-bold py-1.5 rounded-lg border border-red-100 hover:bg-red-50 transition-colors text-red-500">
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
          {testimonials.length === 0 && !showForm && (
            <div className="col-span-full py-20 text-center bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
              <p className="text-gray-400">No testimonials yet. Click 'Add Testimonial' to get started.</p>
            </div>
          )}
        </div>
      )}

      {/* ── Video Player Modal ── */}
      {selectedVideo && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setSelectedVideo(null)} />
          <div className="relative w-full max-w-3xl aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl z-10">
            <button onClick={() => setSelectedVideo(null)}
              className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors">
              <X size={20} />
            </button>
            {isLocalFile(selectedVideo) ? (
              <video src={resolveMedia(selectedVideo)} controls autoPlay className="w-full h-full" />
            ) : (
              <iframe src={getEmbedUrl(selectedVideo)} className="w-full h-full"
                allow="autoplay; encrypted-media" allowFullScreen />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Text Testimonial Manager Component ─────────────────────────────────────
function TextTestimonialManager() {
  const [testimonials, setTestimonials] = useState<TextTestimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ quote: '', name: '', title: '', logoText: '' });
  const [submitting, setSubmitting] = useState(false);

  const resetForm = () => {
    setForm({ quote: '', name: '', title: '', logoText: '' });
    setEditingId(null);
  };

  const loadTestimonials = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/system-admin/text-testimonials');
      setTestimonials(data);
    } catch { toast.error('Failed to load text testimonials'); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadTestimonials(); }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.quote || !form.name || !form.title) {
      toast.error('Quote, Name, and Title are required');
      return;
    }
    setSubmitting(true);
    try {
      if (editingId) {
        await api.put(`/system-admin/text-testimonials/${editingId}`, form);
        toast.success('Text testimonial updated');
      } else {
        await api.post('/system-admin/text-testimonials', form);
        toast.success('Text testimonial added');
      }
      resetForm();
      setShowForm(false);
      loadTestimonials();
    } catch { toast.error('Failed to save text testimonial'); }
    finally { setSubmitting(false); }
  };

  const deleteTestimonial = async (id: string) => {
    if (!confirm('Delete this text testimonial?')) return;
    try {
      await api.delete(`/system-admin/text-testimonials/${id}`);
      setTestimonials(prev => prev.filter(t => t._id !== id));
      toast.success('Deleted');
    } catch { toast.error('Failed to delete'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-gray-800">Text Testimonial Management</h2>
        <button onClick={() => { resetForm(); setShowForm(true); }}
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
          <Plus size={16} /> Add Text Testimonial
        </button>
      </div>

      {showForm && (
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold">{editingId ? 'Edit Text Testimonial' : 'New Text Testimonial'}</h3>
            <button onClick={() => { setShowForm(false); resetForm(); }} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">Quote</label>
              <textarea required value={form.quote} onChange={e => setForm({ ...form, quote: e.target.value })} rows={3}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">Name</label>
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">Title / Company</label>
                <input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">Logo Text (Optional)</label>
                <input value={form.logoText} onChange={e => setForm({ ...form, logoText: e.target.value })} placeholder="e.g. TF, Z."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
            </div>
            <div>
              <button type="submit" disabled={submitting}
                className="w-full bg-indigo-600 text-white py-2 rounded-lg font-bold hover:bg-indigo-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2">
                {submitting && <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />}
                {submitting ? 'Saving…' : `${editingId ? 'Update' : 'Create'} Text Testimonial`}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {testimonials.map(t => (
            <div key={t._id} className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow p-5 flex flex-col">
              <p className="text-gray-800 text-sm font-medium italic mb-4 flex-grow">"{t.quote}"</p>
              <div className="flex items-end justify-between mb-4">
                <div>
                  <h4 className="font-bold text-gray-900 text-sm">{t.name}</h4>
                  <p className="text-xs text-gray-500">{t.title}</p>
                </div>
                {t.logoText && (
                  <div className="font-black text-xl text-indigo-600/30 shrink-0">
                    {t.logoText}
                  </div>
                )}
              </div>
              <div className="flex gap-2 pt-3 border-t border-gray-100">
                <button onClick={() => { resetForm(); setEditingId(t._id); setForm({ quote: t.quote, name: t.name, title: t.title, logoText: t.logoText }); setShowForm(true); }}
                  className="flex-1 flex items-center justify-center gap-1 text-xs font-bold py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors text-gray-600">
                  <Edit2 size={12} /> Edit
                </button>
                <button onClick={() => deleteTestimonial(t._id)}
                  className="flex-1 flex items-center justify-center gap-1 text-xs font-bold py-1.5 rounded-lg border border-red-100 hover:bg-red-50 transition-colors text-red-500">
                  <Trash2 size={12} /> Delete
                </button>
              </div>
            </div>
          ))}
          {testimonials.length === 0 && !showForm && (
            <div className="col-span-full py-20 text-center bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
              <p className="text-gray-400">No text testimonials yet. Click 'Add Text Testimonial' to get started.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Team Member Manager Component ─────────────────────────────────────────
const GRADIENT_OPTIONS = [
  { label: 'Indigo → Violet',  value: 'from-indigo-500 via-purple-500 to-violet-600' },
  { label: 'Violet → Fuchsia', value: 'from-violet-500 via-fuchsia-500 to-purple-600' },
  { label: 'Indigo → Blue',    value: 'from-indigo-400 via-blue-500 to-indigo-600' },
  { label: 'Purple → Violet',  value: 'from-purple-500 via-violet-500 to-indigo-600' },
  { label: 'Blue → Cyan',      value: 'from-blue-500 via-cyan-500 to-blue-600' },
  { label: 'Emerald → Teal',   value: 'from-emerald-500 via-teal-500 to-cyan-600' },
];

function TeamMemberManager() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    initials: '',
    role: '',
    focus: ['', '', ''],
    gradient: GRADIENT_OPTIONS[0].value,
    order: 0,
  });

  // Photo state
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string>('');
  const [clearPhoto, setClearPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setForm({ initials: '', role: '', focus: ['', '', ''], gradient: GRADIENT_OPTIONS[0].value, order: 0 });
    setEditingId(null);
    setPhotoFile(null);
    setPhotoPreview('');
    setExistingPhotoUrl('');
    setClearPhoto(false);
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const loadMembers = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/system-admin/team-members');
      setMembers(data);
    } catch { toast.error('Failed to load team members'); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadMembers(); }, []);

  const handleFocusChange = (idx: number, value: string) => {
    const updated = [...form.focus];
    updated[idx] = value;
    setForm({ ...form, focus: updated });
  };

  const addFocusField = () => setForm({ ...form, focus: [...form.focus, ''] });
  const removeFocusField = (idx: number) => {
    if (form.focus.length <= 1) return;
    setForm({ ...form, focus: form.focus.filter((_, i) => i !== idx) });
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setPhotoFile(file);
    setClearPhoto(false);
    setPhotoPreview(file ? URL.createObjectURL(file) : '');
  };

  const handleRemovePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview('');
    setClearPhoto(true);
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  // What to show in the avatar preview area
  const previewSrc = photoPreview || (!clearPhoto && existingPhotoUrl ? existingPhotoUrl : '');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.initials.trim() || !form.role.trim()) {
      toast.error('Initials and Role are required');
      return;
    }
    const cleanFocus = form.focus.map((f) => f.trim()).filter(Boolean);
    if (cleanFocus.length === 0) {
      toast.error('At least one focus area is required');
      return;
    }
    setSubmitting(true);
    try {
      // Always use FormData so we can attach the photo file when present
      const fd = new FormData();
      fd.append('initials', form.initials);
      fd.append('role', form.role);
      fd.append('focus', JSON.stringify(cleanFocus));
      fd.append('gradient', form.gradient);
      fd.append('order', String(form.order));
      if (photoFile) fd.append('photoFile', photoFile);
      if (clearPhoto) fd.append('clearPhoto', 'true');

      const token = localStorage.getItem('token');
      const url = editingId
        ? `/api/system-admin/team-members/${editingId}`
        : '/api/system-admin/team-members';
      const res = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: { Authorization: `Bearer ${token ?? ''}` },
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { message?: string }).message || 'Server error');
      }
      toast.success(editingId ? 'Team member updated' : 'Team member added');
      resetForm();
      setShowForm(false);
      loadMembers();
    } catch (err: unknown) {
      toast.error((err as Error).message || 'Failed to save');
    } finally {
      setSubmitting(false);
    }
  };

  const deleteMember = async (id: string, role: string) => {
    if (!confirm(`Delete team member "${role}"?`)) return;
    try {
      await api.delete(`/system-admin/team-members/${id}`);
      setMembers((prev) => prev.filter((m) => m._id !== id));
      toast.success('Team member deleted');
    } catch { toast.error('Failed to delete'); }
  };

  const startEdit = (m: TeamMember) => {
    setEditingId(m._id);
    setForm({
      initials: m.initials,
      role: m.role,
      focus: m.focus.length > 0 ? [...m.focus] : [''],
      gradient: m.gradient || GRADIENT_OPTIONS[0].value,
      order: m.order ?? 0,
    });
    setPhotoFile(null);
    setPhotoPreview('');
    setExistingPhotoUrl(m.photoUrl || '');
    setClearPhoto(false);
    if (photoInputRef.current) photoInputRef.current.value = '';
    setShowForm(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-gray-800">Team Member Management</h2>
          <p className="text-sm text-gray-500 mt-0.5">These profiles appear on the public About page.</p>
        </div>
        <button onClick={() => { resetForm(); setShowForm(true); }}
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
          <Plus size={16} /> Add Member
        </button>
      </div>

      {/* ── Form ── */}
      {showForm && (
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex justify-between items-center mb-5">
            <h3 className="font-bold text-gray-800">{editingId ? 'Edit Team Member' : 'New Team Member'}</h3>
            <button onClick={() => { setShowForm(false); resetForm(); }} className="text-gray-400 hover:text-gray-600">
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">

            {/* ── Photo upload ── */}
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-500 mb-2">
                Profile Photo
                <span className="text-gray-400 font-normal normal-case ml-1">(optional · JPG, PNG, WebP · max 5 MB)</span>
              </label>
              <div className="flex items-center gap-5">
                {/* Live avatar preview */}
                <div className="relative shrink-0">
                  {previewSrc ? (
                    <img src={previewSrc} alt="preview"
                      className="w-20 h-20 rounded-2xl object-cover shadow border border-gray-200" />
                  ) : (
                    <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${form.gradient} flex items-center justify-center text-white font-black text-2xl shadow`}>
                      {form.initials || '?'}
                    </div>
                  )}
                  {previewSrc && (
                    <button type="button" onClick={handleRemovePhoto}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center shadow hover:bg-red-600 transition-colors"
                      title="Remove photo">
                      <X size={12} />
                    </button>
                  )}
                </div>
                {/* Drop zone */}
                <label className="flex-1 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-indigo-300 rounded-xl p-4 cursor-pointer hover:border-indigo-500 hover:bg-indigo-50 transition-colors">
                  <Upload size={20} className="text-indigo-400" />
                  <span className="text-xs text-gray-500 text-center">
                    {photoFile ? photoFile.name : 'Click to browse or drag & drop'}
                  </span>
                  <input ref={photoInputRef} type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    className="hidden" onChange={handlePhotoChange} />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Initials */}
              <div>
                <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">
                  Initials <span className="text-red-400">*</span>
                </label>
                <input
                  required maxLength={3} value={form.initials}
                  onChange={(e) => setForm({ ...form, initials: e.target.value.toUpperCase() })}
                  placeholder="e.g. CA"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-mono tracking-widest"
                />
                <p className="text-xs text-gray-400 mt-1">Shown when no photo is set</p>
              </div>

              {/* Display Order */}
              <div>
                <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">Display Order</label>
                <input
                  type="number" min={0} value={form.order}
                  onChange={(e) => setForm({ ...form, order: Number(e.target.value) })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              {/* Gradient — fallback when no photo */}
              <div>
                <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">Fallback Avatar Color</label>
                <select value={form.gradient} onChange={(e) => setForm({ ...form, gradient: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none">
                  {GRADIENT_OPTIONS.map((g) => (
                    <option key={g.value} value={g.value}>{g.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Role */}
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">
                Role Title <span className="text-red-400">*</span>
              </label>
              <input
                required value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder="e.g. Chief AI Architect & Full-Stack Engineer"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            {/* Focus areas */}
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-500 mb-2">
                Core Focus Areas <span className="text-red-400">*</span>
              </label>
              <div className="space-y-2">
                {form.focus.map((f, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      value={f}
                      onChange={(e) => handleFocusChange(idx, e.target.value)}
                      placeholder={`Focus area ${idx + 1}`}
                      className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                    <button type="button" onClick={() => removeFocusField(idx)}
                      disabled={form.focus.length <= 1}
                      className="p-2 rounded-lg text-red-400 hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" onClick={addFocusField}
                className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors">
                <Plus size={14} /> Add Focus Area
              </button>
            </div>

            <button type="submit" disabled={submitting}
              className="w-full bg-indigo-600 text-white py-2.5 rounded-lg font-bold hover:bg-indigo-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2">
              {submitting && <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />}
              {submitting ? 'Saving…' : `${editingId ? 'Update' : 'Create'} Team Member`}
            </button>
          </form>
        </div>
      )}

      {/* ── List ── */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map((m) => (
            <div key={m._id} className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow p-5">
              <div className="flex items-start gap-4 mb-4">
                {/* Avatar — photo if available, else gradient initials */}
                {m.photoUrl ? (
                  <img
                    src={m.photoUrl}
                    alt={m.role}
                    className="w-14 h-14 rounded-xl object-cover shrink-0 shadow border border-gray-100"
                  />
                ) : (
                  <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${m.gradient || 'from-indigo-500 to-purple-600'} flex items-center justify-center text-white font-black text-base shrink-0 shadow`}>
                    {m.initials}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-gray-800 text-sm leading-snug">{m.role}</p>
                  <p className="text-xs text-gray-400 mt-0.5">Order: {m.order}</p>
                  {m.photoUrl && (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-600 mt-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                      Photo set
                    </span>
                  )}
                </div>
              </div>

              <ul className="space-y-1 mb-4">
                {m.focus.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-xs text-gray-500">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>

              <div className="flex gap-2 pt-3 border-t border-gray-100">
                <button onClick={() => startEdit(m)}
                  className="flex-1 flex items-center justify-center gap-1 text-xs font-bold py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors text-gray-600">
                  <Edit2 size={12} /> Edit
                </button>
                <button onClick={() => deleteMember(m._id, m.role)}
                  className="flex-1 flex items-center justify-center gap-1 text-xs font-bold py-1.5 rounded-lg border border-red-100 hover:bg-red-50 transition-colors text-red-500">
                  <Trash2 size={12} /> Delete
                </button>
              </div>
            </div>
          ))}

          {members.length === 0 && !showForm && (
            <div className="col-span-full py-20 text-center bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
              <UsersRound size={36} className="mx-auto mb-3 text-gray-300" />
              <p className="text-gray-400 text-sm">No team members yet. Click 'Add Member' to get started.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── HR Approvals Manager ──────────────────────────────────────────────────
function HRApprovalsManager() {
  const [pending, setPending] = useState<(User & { companyName?: string; createdAt: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);

  const loadPending = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/system-admin/pending-hr');
      setPending(data);
    } catch { toast.error('Failed to load pending HR requests'); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadPending(); }, []);

  const approve = async (id: string, name: string) => {
    setActionId(id);
    try {
      await api.put(`/system-admin/approve-hr/${id}`, {});
      setPending((prev) => prev.filter((u) => u._id !== id));
      toast.success(`${name} has been approved and can now log in.`);
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Approval failed');
    } finally { setActionId(null); }
  };

  const reject = async (id: string, name: string) => {
    if (!confirm(`Reject and permanently delete the registration for "${name}"?`)) return;
    setActionId(id);
    try {
      await api.delete(`/system-admin/reject-hr/${id}`);
      setPending((prev) => prev.filter((u) => u._id !== id));
      toast.success(`${name}'s registration has been rejected.`);
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Rejection failed');
    } finally { setActionId(null); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-800">HR Account Approvals</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Review and approve or reject pending corporate HR/Recruiter registrations.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
        </div>
      ) : pending.length === 0 ? (
        <div className="py-20 text-center bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
          <ShieldCheck size={40} className="mx-auto mb-3 text-green-400" />
          <p className="text-gray-500 font-medium">All caught up!</p>
          <p className="text-gray-400 text-sm mt-1">No pending HR registrations at this time.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Email</th>
                <th className="px-4 py-3 text-left">Company</th>
                <th className="px-4 py-3 text-left">Registered</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {pending.map((u) => (
                <tr key={u._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">{u.name}</td>
                  <td className="px-4 py-3 text-gray-500">{u.email}</td>
                  <td className="px-4 py-3 text-gray-600">{u.companyName || <span className="text-gray-300 italic">—</span>}</td>
                  <td className="px-4 py-3 text-gray-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium bg-amber-100 text-amber-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
                      Pending Approval
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => approve(u._id, u.name)}
                        disabled={actionId === u._id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-green-600 text-white hover:bg-green-700 disabled:opacity-60 transition-colors"
                      >
                        {actionId === u._id ? (
                          <span className="animate-spin rounded-full h-3 w-3 border-b-2 border-white" />
                        ) : (
                          <UserCheck size={13} />
                        )}
                        Approve
                      </button>
                      <button
                        onClick={() => reject(u._id, u.name)}
                        disabled={actionId === u._id}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 disabled:opacity-60 transition-colors"
                      >
                        <UserX size={13} />
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function SystemAdminDashboard() {
  const { user: currentUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [tab, setTab] = useState<'overview' | 'users' | 'hr-approvals' | 'testimonials' | 'text-testimonials' | 'team'>(
    location.pathname === '/system-admin/users' ? 'users' :
    location.pathname === '/system-admin/hr-approvals' ? 'hr-approvals' :
    location.pathname === '/system-admin/testimonials' ? 'testimonials' :
    location.pathname === '/system-admin/text-testimonials' ? 'text-testimonials' :
    location.pathname === '/system-admin/team' ? 'team' : 'overview'
  );

  // Sync tab with URL
  useEffect(() => {
    if (location.pathname === '/system-admin/users') setTab('users');
    else if (location.pathname === '/system-admin/hr-approvals') setTab('hr-approvals');
    else if (location.pathname === '/system-admin/testimonials') setTab('testimonials');
    else if (location.pathname === '/system-admin/text-testimonials') setTab('text-testimonials');
    else if (location.pathname === '/system-admin/team') setTab('team');
    else setTab('overview');
  }, [location.pathname]);
  const [roleFilter, setRoleFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [userPage, setUserPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState(5);
  const [pendingHRCount, setPendingHRCount] = useState(0);

  const loadStats = async () => {
    const { data } = await api.get('/system-admin/stats');
    setStats(data);
  };

  const loadUsers = async () => {
    const params = new URLSearchParams({ limit: '500' });
    if (roleFilter) params.append('role', roleFilter);
    if (searchQuery) params.append('search', searchQuery);
    const { data } = await api.get(`/system-admin/users?${params}`);
    setUsers(data.users);
    setUserPage(1);
  };

  const loadPendingHRCount = async () => {
    try {
      const { data } = await api.get('/system-admin/pending-hr');
      setPendingHRCount(Array.isArray(data) ? data.length : 0);
    } catch { /* non-critical — silently ignore */ }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try { await Promise.all([loadStats(), loadUsers(), loadPendingHRCount()]); }
      finally { setLoading(false); }
    };
    init();
  }, []);

  useEffect(() => { loadUsers(); }, [roleFilter]);

  const handleSearch = (e: FormEvent) => { e.preventDefault(); loadUsers(); };

  const toggleActive = async (userId: string, current: boolean) => {
    try {
      const { data } = await api.put(`/system-admin/users/${userId}`, { isActive: !current });
      setUsers((prev) => prev.map((u) => (u._id === userId ? data.user : u)));
      toast.success(data.user.isActive ? 'Account activated' : 'Account deactivated');
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed');
    }
  };

  const saveRoleEdit = async (userId: string) => {
    try {
      const { data } = await api.put(`/system-admin/users/${userId}`, { role: editRole });
      setUsers((prev) => prev.map((u) => (u._id === userId ? data.user : u)));
      setEditingId(null);
      toast.success('Role updated');
    } catch { toast.error('Failed to update role'); }
  };

  const deleteUser = async (userId: string, name: string) => {
    if (!confirm(`Delete account for "${name}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/system-admin/users/${userId}`);
      setUsers((prev) => prev.filter((u) => u._id !== userId));
      toast.success('User deleted');
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed');
    }
  };

  const roleChartData = stats?.usersByRole.map((r) => ({
    name: ROLE_LABELS[r._id] || r._id, value: r.count, fill: ROLE_COLORS[r._id] || '#94a3b8',
  })) || [];

  const statusChartData = stats?.appsByStatus.map((s) => ({
    name: s._id, count: s.count, fill: STATUS_COLORS[s._id] || '#94a3b8',
  })) || [];

  const activeUsers = stats ? users.filter(u => u.isActive).length : 0;

  const userTotalPages = Math.ceil(users.length / userPageSize);
  const paginatedUsers = users.slice((userPage - 1) * userPageSize, userPage * userPageSize);

  if (loading) {
    return (
      <DashboardLayout title="System Admin Dashboard" navItems={sidebarItems} accentColor="bg-[#1e2a4a]" profilePath="/system-admin/profile">
        <div className="flex justify-center py-24">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="System Control Dashboard"
      subtitle={`Welcome, ${currentUser?.name}`}
      navItems={sidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/system-admin/profile"
    >
      {/* ── TESTIMONIALS ── */}
      {tab === 'testimonials' && <TestimonialManager />}
      
      {/* ── TEXT TESTIMONIALS ── */}
      {tab === 'text-testimonials' && <TextTestimonialManager />}

      {/* ── TEAM MEMBERS ── */}
      {tab === 'team' && <TeamMemberManager />}

      {/* ── HR APPROVALS ── */}
      {tab === 'hr-approvals' && <HRApprovalsManager />}
      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {[
          { icon: <Users size={22} />, label: 'Total Users', value: stats?.totalUsers ?? 0, border: 'border-l-indigo-500' },
          { icon: <UserCheck size={22} />, label: 'Active Users', value: activeUsers, border: 'border-l-green-500' },
          { icon: <Briefcase size={22} />, label: 'Total Jobs', value: stats?.totalJobs ?? 0, border: 'border-l-sky-500' },
          { icon: <FileText size={22} />, label: 'Applications', value: stats?.totalApplications ?? 0, border: 'border-l-amber-500' },
        ].map((s) => (
          <div key={s.label} className={`bg-white rounded-xl border-l-4 ${s.border} shadow-sm p-5 flex items-center gap-4`}>
            <div className="text-gray-400">{s.icon}</div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wide">{s.label}</p>
              <p className="text-3xl font-bold text-gray-800">{s.value}</p>
            </div>
          </div>
        ))}
        {/* Pending HR Requests — clickable, navigates to HR Approvals tab */}
        <button
          onClick={() => navigate('/system-admin/hr-approvals')}
          className="bg-white rounded-xl border-l-4 border-l-rose-500 shadow-sm p-5 flex items-center gap-4 text-left hover:shadow-md hover:bg-rose-50/40 transition-all group"
        >
          <div className="relative">
            <ShieldCheck size={22} className="text-rose-400 group-hover:text-rose-500 transition-colors" />
            {pendingHRCount > 0 && (
              <span className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                {pendingHRCount > 9 ? '9+' : pendingHRCount}
              </span>
            )}
          </div>
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Pending HR</p>
            <p className={`text-3xl font-bold ${pendingHRCount > 0 ? 'text-rose-600' : 'text-gray-800'}`}>
              {pendingHRCount}
            </p>
          </div>
        </button>
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1 no-scrollbar">
        {([
          { key: 'overview',          label: 'Overview',           path: '/system-admin' },
          { key: 'users',             label: 'Users',              path: '/system-admin/users' },
          { key: 'hr-approvals',      label: 'HR Approvals',       path: '/system-admin/hr-approvals' },
          { key: 'team',              label: 'Team Members',       path: '/system-admin/team' },
          { key: 'testimonials',      label: 'Video Testimonials', path: '/system-admin/testimonials' },
          { key: 'text-testimonials', label: 'Text Testimonials',  path: '/system-admin/text-testimonials' },
        ] as const).map((t) => (
          <button key={t.key} onClick={() => navigate(t.path)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              tab === t.key ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}>
            {t.label}
          </button>
        ))}
        {tab === 'users' && (
          <button onClick={() => setShowCreateModal(true)}
            className="ml-auto flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors">
            <Plus size={15} /> Create Account
          </button>
        )}
      </div>

      {/* ── OVERVIEW ── */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Users by Role Pie */}
          <div className="bg-white rounded-xl shadow-sm p-5">
            <h2 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <ShieldCheck size={16} className="text-indigo-500" /> Users by Role
            </h2>
            {roleChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={roleChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80}
                    label={({ name, value }) => `${name}: ${value}`}>
                    {roleChartData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Pie>
                  <Tooltip /><Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : <p className="text-sm text-gray-400 text-center py-10">No data</p>}
          </div>

          {/* Applications by Status Bar */}
          <div className="bg-white rounded-xl shadow-sm p-5">
            <h2 className="font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <BarChart3 size={16} className="text-indigo-500" /> Applications by Status
            </h2>
            {statusChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={statusChartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {statusChartData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="text-sm text-gray-400 text-center py-10">No data</p>}
          </div>

          {/* Recently Joined */}
          <div className="bg-white rounded-xl shadow-sm p-5 lg:col-span-2">
            <h2 className="font-semibold text-gray-700 mb-4">Recently Joined Users</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Name</th>
                    <th className="px-4 py-3 text-left">Email</th>
                    <th className="px-4 py-3 text-left">Role</th>
                    <th className="px-4 py-3 text-left">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {stats?.recentUsers.map((u) => (
                    <tr key={u._id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-800">{u.name}</td>
                      <td className="px-4 py-3 text-gray-500">{u.email}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs px-2.5 py-1 rounded-full font-medium"
                          style={{ backgroundColor: ROLE_COLORS[u.role] + '20', color: ROLE_COLORS[u.role] }}>
                          {ROLE_LABELS[u.role] || u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── USER MANAGEMENT ── */}
      {tab === 'users' && (
        <>
          <div className="flex flex-wrap gap-3 mb-4">
            <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-[200px]">
              <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name…"
                className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700 transition-colors">Search</button>
            </form>
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
              <option value="">All Roles</option>
              <option value="system_admin">System Admin</option>
              <option value="hr">HR</option>
              <option value="candidate">Candidate</option>
            </select>
          </div>

          <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Name</th>
                  <th className="px-4 py-3 text-left">Email</th>
                  <th className="px-4 py-3 text-left">Role</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Joined</th>
                  <th className="px-4 py-3 text-left">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {paginatedUsers.map((u) => (
                  <tr key={u._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-800">{u.name}</td>
                    <td className="px-4 py-3 text-gray-500">{u.email}</td>
                    <td className="px-4 py-3">
                      {editingId === u._id ? (
                        <div className="flex items-center gap-1">
                          <select value={editRole} onChange={(e) => setEditRole(e.target.value)}
                            className="border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none">
                            <option value="system_admin">System Admin</option>
                            <option value="hr">HR</option>
                            <option value="candidate">Candidate</option>
                          </select>
                          <button onClick={() => saveRoleEdit(u._id)} className="text-green-600 hover:text-green-800"><Check size={14} /></button>
                          <button onClick={() => setEditingId(null)} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs px-2.5 py-1 rounded-full font-medium"
                            style={{ backgroundColor: ROLE_COLORS[u.role] + '20', color: ROLE_COLORS[u.role] }}>
                            {ROLE_LABELS[u.role] || u.role}
                          </span>
                          {u._id !== currentUser?.id && (
                            <button onClick={() => { setEditingId(u._id); setEditRole(u.role); }}
                              className="text-gray-400 hover:text-indigo-600"><Edit2 size={12} /></button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${u.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400">{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      {u._id !== currentUser?.id ? (
                        <div className="flex items-center gap-2">
                          <button onClick={() => toggleActive(u._id, u.isActive)} title={u.isActive ? 'Deactivate' : 'Activate'}
                            className={`p-1.5 rounded-lg transition-colors ${u.isActive ? 'text-amber-600 hover:bg-amber-50' : 'text-green-600 hover:bg-green-50'}`}>
                            {u.isActive ? <UserX size={15} /> : <UserCheck size={15} />}
                          </button>
                          <button onClick={() => deleteUser(u._id, u.name)} title="Delete"
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ) : <span className="text-xs text-gray-400 italic">You</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && <p className="text-center text-gray-400 py-10">No users found.</p>}
          </div>
          <Pagination
            page={userPage}
            totalPages={userTotalPages}
            totalCount={users.length}
            pageSize={userPageSize}
            onPageChange={setUserPage}
            onPageSizeChange={setUserPageSize}
            itemLabel="users"
          />
        </>
      )}

      {showCreateModal && (
        <CreateUserModal
          onClose={() => setShowCreateModal(false)}
          onCreated={(newUser) => setUsers((prev) => [newUser as User, ...prev])}
        />
      )}
    </DashboardLayout>
  );
}
