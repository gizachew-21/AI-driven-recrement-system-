import { useState, FormEvent, useRef, useEffect, KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import toast from 'react-hot-toast';
import { ArrowLeft, Mail, KeyRound, Lock, Eye, EyeOff, CheckCircle2 } from 'lucide-react';

const roleDashboard: Record<string, string> = {
  system_admin: '/system-admin',
  hr: '/hr',
  candidate: '/dashboard',
};

// ── Shared input style helper ─────────────────────────────────────────────────
const inputCls =
  'w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-transparent transition-colors duration-300';
const inputStyle = {
  border: '1px solid var(--card-border)',
  color: 'var(--text-primary)',
};

// ── Step 1: Enter email ───────────────────────────────────────────────────────
function ForgotEmailStep({
  onSent,
  onBack,
}: {
  onSent: (email: string) => void;
  onBack: () => void;
}) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      toast.success('Reset code sent — check your inbox');
      onSent(email);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to send reset code';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm hover:underline"
        style={{ color: 'var(--accent)' }}
      >
        <ArrowLeft size={14} /> Back to Sign In
      </button>

      <div className="flex items-center gap-3 mb-1">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: 'rgba(99,102,241,0.12)' }}
        >
          <Mail size={20} style={{ color: 'var(--accent)' }} />
        </div>
        <div>
          <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Forgot Password
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Enter your registered email to receive a 6-digit code
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
            Email Address
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls}
            style={inputStyle}
            placeholder="you@example.com"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full text-white py-2.5 rounded-lg font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
          style={{ background: 'var(--btn-gradient)' }}
        >
          {loading ? 'Sending code…' : 'Send Reset Code'}
        </button>
      </form>
    </div>
  );
}

// ── Step 2: Enter 6-digit OTP ─────────────────────────────────────────────────
function VerifyCodeStep({
  email,
  onVerified,
  onBack,
}: {
  email: string;
  onVerified: (otp: string) => void;
  onBack: () => void;
}) {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  // Countdown timer for resend
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const otp = digits.join('');

  const handleChange = (idx: number, val: string) => {
    const char = val.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[idx] = char;
    setDigits(next);
    if (char && idx < 5) refs.current[idx + 1]?.focus();
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      refs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setDigits(pasted.split(''));
      refs.current[5]?.focus();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) return toast.error('Enter all 6 digits');
    setLoading(true);
    try {
      await api.post('/auth/verify-reset-code', { email, otp });
      toast.success('Code verified!');
      onVerified(otp);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Invalid or expired code';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await api.post('/auth/forgot-password', { email });
      toast.success('New code sent!');
      setDigits(Array(6).fill(''));
      setCountdown(60);
      refs.current[0]?.focus();
    } catch {
      toast.error('Failed to resend code');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="space-y-5">
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm hover:underline"
        style={{ color: 'var(--accent)' }}
      >
        <ArrowLeft size={14} /> Back
      </button>

      <div className="flex items-center gap-3 mb-1">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: 'rgba(99,102,241,0.12)' }}
        >
          <KeyRound size={20} style={{ color: 'var(--accent)' }} />
        </div>
        <div>
          <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Enter Verification Code
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Sent to <span className="font-semibold">{email}</span>
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 6-digit OTP boxes */}
        <div className="flex gap-2 justify-between" onPaste={handlePaste}>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => { refs.current[i] = el; }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={d}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className="w-11 h-12 text-center text-xl font-bold rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all"
              style={{
                border: d ? '2px solid var(--accent)' : '1px solid var(--card-border)',
                background: d ? 'rgba(99,102,241,0.08)' : 'transparent',
                color: 'var(--text-primary)',
              }}
            />
          ))}
        </div>

        <button
          type="submit"
          disabled={loading || otp.length < 6}
          className="w-full text-white py-2.5 rounded-lg font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
          style={{ background: 'var(--btn-gradient)' }}
        >
          {loading ? 'Verifying…' : 'Verify Code'}
        </button>
      </form>

      {/* Resend */}
      <p className="text-center text-sm" style={{ color: 'var(--text-muted)' }}>
        Didn't receive it?{' '}
        {countdown > 0 ? (
          <span>Resend in {countdown}s</span>
        ) : (
          <button
            onClick={handleResend}
            disabled={resending}
            className="font-medium hover:underline disabled:opacity-60"
            style={{ color: 'var(--accent)' }}
          >
            {resending ? 'Sending…' : 'Resend Code'}
          </button>
        )}
      </p>
    </div>
  );
}

// ── Step 3: Set new password ──────────────────────────────────────────────────
function ResetPasswordStep({
  email,
  otp,
  onDone,
}: {
  email: string;
  otp: string;
  onDone: () => void;
}) {
  const [form, setForm] = useState({ newPassword: '', confirm: '' });
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.newPassword !== form.confirm) {
      return toast.error('Passwords do not match');
    }
    if (form.newPassword.length < 6) {
      return toast.error('Password must be at least 6 characters');
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', {
        email,
        otp,
        newPassword: form.newPassword,
      });
      setDone(true);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Reset failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="text-center space-y-4 py-4">
        <div className="flex justify-center">
          <CheckCircle2 size={52} className="text-emerald-500" />
        </div>
        <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Password Reset!
        </h2>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Your password has been updated. You can now sign in with your new credentials.
        </p>
        <button
          onClick={onDone}
          className="w-full text-white py-2.5 rounded-lg font-semibold hover:opacity-90 transition-opacity"
          style={{ background: 'var(--btn-gradient)' }}
        >
          Back to Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 mb-1">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: 'rgba(99,102,241,0.12)' }}
        >
          <Lock size={20} style={{ color: 'var(--accent)' }} />
        </div>
        <div>
          <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Set New Password
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Choose a strong password for your account
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* New password */}
        <div>
          <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
            New Password
          </label>
          <div className="relative">
            <input
              type={showNew ? 'text' : 'password'}
              required
              minLength={6}
              value={form.newPassword}
              onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
              className={inputCls + ' pr-10'}
              style={inputStyle}
              placeholder="Min 6 characters"
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            >
              {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {/* Confirm password */}
        <div>
          <label className="block text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
            Confirm New Password
          </label>
          <div className="relative">
            <input
              type={showConfirm ? 'text' : 'password'}
              required
              minLength={6}
              value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
              className={inputCls + ' pr-10'}
              style={inputStyle}
              placeholder="Repeat your new password"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            >
              {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {/* Match indicator */}
          {form.confirm && (
            <p
              className="text-xs mt-1"
              style={{
                color:
                  form.newPassword === form.confirm ? '#10b981' : '#ef4444',
              }}
            >
              {form.newPassword === form.confirm ? '✓ Passwords match' : '✗ Passwords do not match'}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full text-white py-2.5 rounded-lg font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
          style={{ background: 'var(--btn-gradient)' }}
        >
          {loading ? 'Resetting…' : 'Reset Password'}
        </button>
      </form>
    </div>
  );
}

// ── Main Login page ───────────────────────────────────────────────────────────
type View = 'login' | 'forgot-email' | 'verify-code' | 'reset-password';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Forgot password flow state
  const [view, setView] = useState<View>('login');
  const [fpEmail, setFpEmail] = useState('');
  const [fpOtp, setFpOtp] = useState('');

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      toast.success('Welcome back!');
      navigate(roleDashboard[user.role] || '/');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Login failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 transition-colors duration-300">
      <div
        className="rounded-2xl p-8 w-full max-w-md transition-colors duration-300"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--card-border)',
          boxShadow: 'var(--card-shadow)',
        }}
      >
        {/* ── LOGIN VIEW ── */}
        {view === 'login' && (
          <>
            <h2
              className="text-2xl font-bold mb-6 text-center"
              style={{ color: 'var(--text-primary)' }}
            >
              Sign In
            </h2>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  className="block text-sm font-medium mb-1"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={inputCls}
                  style={inputStyle}
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label
                  className="block text-sm font-medium mb-1"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className={inputCls + ' pr-10'}
                    style={inputStyle}
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {/* Forgot password link */}
                <div className="flex justify-end mt-1.5">
                  <button
                    type="button"
                    onClick={() => setView('forgot-email')}
                    className="text-xs font-medium hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    Forgot Password?
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full text-white py-2.5 rounded-lg font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
                style={{ background: 'var(--btn-gradient)' }}
              >
                {loading ? 'Signing in…' : 'Sign In'}
              </button>
            </form>

            <p className="text-center text-sm mt-4" style={{ color: 'var(--text-muted)' }}>
              Don't have an account?{' '}
              <Link
                to="/register"
                className="font-medium hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                Register
              </Link>
            </p>
          </>
        )}

        {/* ── FORGOT EMAIL VIEW ── */}
        {view === 'forgot-email' && (
          <ForgotEmailStep
            onSent={(email) => {
              setFpEmail(email);
              setView('verify-code');
            }}
            onBack={() => setView('login')}
          />
        )}

        {/* ── VERIFY CODE VIEW ── */}
        {view === 'verify-code' && (
          <VerifyCodeStep
            email={fpEmail}
            onVerified={(otp) => {
              setFpOtp(otp);
              setView('reset-password');
            }}
            onBack={() => setView('forgot-email')}
          />
        )}

        {/* ── RESET PASSWORD VIEW ── */}
        {view === 'reset-password' && (
          <ResetPasswordStep
            email={fpEmail}
            otp={fpOtp}
            onDone={() => {
              setView('login');
              setFpEmail('');
              setFpOtp('');
            }}
          />
        )}
      </div>
    </div>
  );
}
