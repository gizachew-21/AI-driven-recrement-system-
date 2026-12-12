import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { Clock } from 'lucide-react';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'candidate', companyName: '' });
  const [loading, setLoading] = useState(false);
  const [pendingApproval, setPendingApproval] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await register(form.name, form.email, form.password, form.role, form.role === 'hr' ? form.companyName : undefined);
      if (result.pending) {
        setPendingApproval(true);
      } else {
        toast.success('Account created!');
        navigate('/');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Registration failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (pendingApproval) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 transition-colors duration-300">
        <div className="rounded-2xl p-8 w-full max-w-md text-center transition-colors duration-300"
          style={{ background: 'var(--bg-card)', border: '1px solid var(--card-border)', boxShadow: 'var(--card-shadow)' }}>
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(245, 158, 11, 0.1)' }}>
              <Clock size={32} style={{ color: '#f59e0b' }} />
            </div>
          </div>
          <h2 className="text-2xl font-bold mb-3" style={{ color: 'var(--text-primary)' }}>
            Account Pending Approval
          </h2>
          <p className="text-sm mb-6 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Your corporate HR/Recruiter account has been submitted and is <strong>pending System Admin approval</strong>.
            You'll be able to log in once your account is reviewed and approved.
          </p>
          <div className="rounded-xl p-4 mb-6 text-sm text-left"
            style={{ background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
            <p style={{ color: '#d97706' }}>
              <strong>What happens next?</strong><br />
              A system administrator will review your registration. This typically takes 1–2 business days.
            </p>
          </div>
          <Link to="/login"
            className="inline-block w-full text-white py-2.5 rounded-lg font-semibold hover:opacity-90 transition-opacity"
            style={{ background: 'var(--btn-gradient)' }}>
            Back to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 transition-colors duration-300">
      <div className="rounded-2xl p-8 w-full max-w-md transition-colors duration-300"
        style={{ background: 'var(--bg-card)', border: '1px solid var(--card-border)', boxShadow: 'var(--card-shadow)' }}>
        <h2 className="text-2xl font-bold mb-6 text-center" style={{ color: 'var(--text-primary)' }}>Create Account</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          {[
            { label: 'Full Name', type: 'text', key: 'name', placeholder: 'John Doe' },
            { label: 'Email', type: 'email', key: 'email', placeholder: 'you@example.com' },
            { label: 'Password', type: 'password', key: 'password', placeholder: 'Min 6 characters' },
          ].map((f) => (
            <div key={f.key}>
              <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>{f.label}</label>
              <input type={f.type} required minLength={f.key === 'password' ? 6 : undefined}
                value={form[f.key as keyof typeof form]}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none bg-transparent transition-colors duration-300"
                style={{ border: '1px solid var(--card-border)', color: 'var(--text-primary)' }}
                placeholder={f.placeholder} />
            </div>
          ))}
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>I am a</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none transition-colors duration-300"
              style={{ background: 'var(--bg-card)', border: '1px solid var(--card-border)', color: 'var(--text-primary)' }}>
              <option value="candidate">Job Candidate</option>
              <option value="hr">HR / Recruiter</option>
            </select>
          </div>
          {form.role === 'hr' && (
            <>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>Company Name</label>
                <input type="text" required
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none bg-transparent transition-colors duration-300"
                  style={{ border: '1px solid var(--card-border)', color: 'var(--text-primary)' }}
                  placeholder="e.g. RecruitAI Solutions" />
              </div>
              <div className="rounded-lg p-3 text-xs" style={{ background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.25)', color: '#d97706' }}>
                Corporate HR accounts require System Admin approval before you can log in.
              </div>
            </>
          )}
          <button type="submit" disabled={loading}
            className="w-full text-white py-2.5 rounded-lg font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
            style={{ background: 'var(--btn-gradient)' }}>
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>
        <p className="text-center text-sm mt-4" style={{ color: 'var(--text-muted)' }}>
          Already have an account?{' '}
          <Link to="/login" className="font-medium hover:underline" style={{ color: 'var(--accent)' }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
