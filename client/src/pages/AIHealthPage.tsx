// pages/AIHealthPage.tsx
import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import DashboardLayout, { NavItem } from '../components/DashboardLayout';
import {
  CheckCircle, XCircle, RefreshCw, Activity, Clock,
  Zap, BarChart2, AlertTriangle, ArrowLeft, Cpu, Server,
  TrendingUp, Bell,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import {
  LayoutDashboard, Users, ShieldCheck, Video, FileText, User, UsersRound,
} from 'lucide-react';

// ── Types ─────────────────────────────────────────────────────────────────────

interface AlertEvent {
  type: 'outage' | 'recovery' | 'test';
  message: string;
  timestamp: string;
}

interface AIMetrics {
  available: boolean;
  lastChecked: string | null;
  lastDownAt: string | null;
  lastUpAt: string | null;
  uptimePercent: number;
  totalChecks: number;
  successChecks: number;
  avgResponseTime: number | null;
  latestResponseTime: number | null;
  responseTimes: number[];
  alertHistory: AlertEvent[];
  serviceVersion: string | null;
  serviceModels: Record<string, string> | null;
  consecutiveFailures: number;
  aiServiceUrl: string;
}

// ── Sidebar (mirrors SystemAdminDashboard) ────────────────────────────────────

const sidebarItems: NavItem[] = [
  { label: 'Dashboard',          path: '/system-admin',                   icon: <LayoutDashboard size={18} /> },
  { label: 'AI Service Health',  path: '/system-admin/ai-health',         icon: <Activity size={18} /> },
  { label: 'User Management',    path: '/system-admin/users',             icon: <Users size={18} /> },
  { label: 'HR Approvals',       path: '/system-admin/hr-approvals',      icon: <ShieldCheck size={18} /> },
  { label: 'Team Members',       path: '/system-admin/team',              icon: <UsersRound size={18} /> },
  { label: 'Video Testimonials', path: '/system-admin/testimonials',      icon: <Video size={18} /> },
  { label: 'Text Testimonials',  path: '/system-admin/text-testimonials', icon: <FileText size={18} /> },
  { label: 'Profile',            path: '/system-admin/profile',           icon: <User size={18} /> },
];

// ── Metric Card ───────────────────────────────────────────────────────────────

interface MetricCardProps {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  color: 'green' | 'red' | 'blue' | 'purple' | 'amber' | 'indigo';
  pulse?: boolean;
}

const COLOR_MAP = {
  green:  { bg: 'bg-green-50',  border: 'border-green-200',  icon: 'text-green-600',  value: 'text-green-700'  },
  red:    { bg: 'bg-red-50',    border: 'border-red-200',    icon: 'text-red-600',    value: 'text-red-700'    },
  blue:   { bg: 'bg-blue-50',   border: 'border-blue-200',   icon: 'text-blue-600',   value: 'text-blue-700'   },
  purple: { bg: 'bg-purple-50', border: 'border-purple-200', icon: 'text-purple-600', value: 'text-purple-700' },
  amber:  { bg: 'bg-amber-50',  border: 'border-amber-200',  icon: 'text-amber-600',  value: 'text-amber-700'  },
  indigo: { bg: 'bg-indigo-50', border: 'border-indigo-200', icon: 'text-indigo-600', value: 'text-indigo-700' },
};

function MetricCard({ label, value, sub, icon, color, pulse }: MetricCardProps) {
  const c = COLOR_MAP[color];
  return (
    <div className={`relative rounded-2xl border ${c.border} ${c.bg} p-5 flex items-start gap-4 shadow-sm hover:shadow-md transition-shadow`}>
      {pulse && (
        <span className="absolute top-3 right-3 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
        </span>
      )}
      <div className={`p-2.5 rounded-xl bg-white shadow-sm ${c.icon}`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-0.5">{label}</p>
        <p className={`text-2xl font-extrabold ${c.value} leading-tight`}>{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5 truncate">{sub}</p>}
      </div>
    </div>
  );
}

// ── Response Time Chart ───────────────────────────────────────────────────────

function ResponseChart({ times }: { times: number[] }) {
  const data = times.map((t, i) => ({ check: `#${i + 1}`, ms: t }));
  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp size={18} className="text-indigo-500" />
        <h3 className="font-bold text-gray-800">Response Time History</h3>
        <span className="ml-auto text-xs text-gray-400">Last {times.length} checks</span>
      </div>
      {times.length === 0 ? (
        <div className="h-40 flex items-center justify-center text-gray-400 text-sm">No data yet</div>
      ) : (
        <ResponsiveContainer width="100%" height={160}>
          <AreaChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="rtGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="check" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} unit="ms" />
            <Tooltip
              formatter={(v: number) => [`${v} ms`, 'Response']}
              contentStyle={{ borderRadius: 8, fontSize: 12 }}
            />
            <Area
              type="monotone"
              dataKey="ms"
              stroke="#6366f1"
              strokeWidth={2}
              fill="url(#rtGrad)"
              dot={{ r: 3, fill: '#6366f1' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

// ── Alert History ─────────────────────────────────────────────────────────────

function AlertHistory({ events }: { events: AlertEvent[] }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-4">
        <Bell size={18} className="text-amber-500" />
        <h3 className="font-bold text-gray-800">Alert History</h3>
        <span className="ml-auto text-xs text-gray-400">{events.length} event{events.length !== 1 ? 's' : ''}</span>
      </div>
      {events.length === 0 ? (
        <div className="py-10 text-center text-gray-400 text-sm">
          <CheckCircle size={32} className="mx-auto mb-2 text-green-400" />
          No alerts — service has been running smoothly
        </div>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {events.map((ev, i) => (
            <div
              key={i}
              className={`flex items-start gap-3 p-3 rounded-xl border text-sm ${
                ev.type === 'outage'
                  ? 'bg-red-50 border-red-100'
                  : ev.type === 'test'
                  ? 'bg-blue-50 border-blue-100'
                  : 'bg-green-50 border-green-100'
              }`}
            >
              {ev.type === 'outage' ? (
                <AlertTriangle size={16} className="text-red-500 mt-0.5 shrink-0" />
              ) : ev.type === 'test' ? (
                <Bell size={16} className="text-blue-500 mt-0.5 shrink-0" />
              ) : (
                <CheckCircle size={16} className="text-green-500 mt-0.5 shrink-0" />
              )}
              <div className="min-w-0">
                <p className={`font-semibold text-xs uppercase mb-0.5 ${
                  ev.type === 'outage' ? 'text-red-600' : ev.type === 'test' ? 'text-blue-600' : 'text-green-600'
                }`}>
                  {ev.type === 'outage' ? 'Outage' : ev.type === 'test' ? 'Test Alert' : 'Recovery'}
                </p>
                <p className="text-gray-700 text-xs leading-relaxed">{ev.message}</p>
                <p className="text-gray-400 text-xs mt-1">{new Date(ev.timestamp).toLocaleString()}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function AIHealthPage() {
  const [metrics, setMetrics] = useState<AIMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);

  const fetchMetrics = useCallback(async () => {
    try {
      const { data } = await api.get('/system-admin/ai-status');
      setMetrics(data);
      setLastFetched(new Date());
    } catch {
      // keep stale data if available
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const { data } = await api.post('/system-admin/ai-status/refresh');
      setMetrics(data);
      setLastFetched(new Date());
    } catch {
      await fetchMetrics();
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 30_000);
    return () => clearInterval(interval);
  }, [fetchMetrics]);

  const up = metrics?.available ?? false;

  return (
    <DashboardLayout
      title="AI Service Health"
      subtitle="Real-time monitoring and metrics for the AI screening service"
      navItems={sidebarItems}
      profilePath="/system-admin/profile"
    >
      <div className="space-y-6">

        {/* ── Header bar ── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/system-admin"
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-indigo-600 transition-colors"
          >
            <ArrowLeft size={15} /> Back to Dashboard
          </Link>
        <div className="flex items-center gap-3">
            {lastFetched && (
              <span className="text-xs text-gray-400">
                Updated {lastFetched.toLocaleTimeString()}
              </span>
            )}
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors"
            >
              <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
              {refreshing ? 'Checking…' : 'Refresh Now'}
            </button>
          </div>
        </div>

        {/* ── Status banner ── */}
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
          </div>
        ) : (
          <>
            <div
              className={`flex items-center gap-4 p-5 rounded-2xl border-2 shadow-sm ${
                up
                  ? 'bg-green-50 border-green-300'
                  : 'bg-red-50 border-red-300'
              }`}
            >
              <div className={`p-3 rounded-xl ${up ? 'bg-green-100' : 'bg-red-100'}`}>
                {up ? (
                  <CheckCircle size={28} className="text-green-600" />
                ) : (
                  <XCircle size={28} className="text-red-600" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className={`text-xl font-extrabold ${up ? 'text-green-700' : 'text-red-700'}`}>
                  AI Service is {up ? 'Online' : 'Offline'}
                </h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  {metrics?.aiServiceUrl} &nbsp;·&nbsp;
                  {metrics?.lastChecked
                    ? `Last checked ${new Date(metrics.lastChecked).toLocaleTimeString()}`
                    : 'Not yet checked'}
                  {metrics?.serviceVersion && ` · v${metrics.serviceVersion}`}
                </p>
              </div>
              {!up && metrics && metrics.consecutiveFailures > 0 && (
                <div className="shrink-0 bg-red-100 text-red-700 text-xs font-bold px-3 py-1.5 rounded-full flex items-center gap-1">
                  <AlertTriangle size={13} />
                  {metrics.consecutiveFailures} consecutive failure{metrics.consecutiveFailures !== 1 ? 's' : ''}
                </div>
              )}
            </div>

            {/* ── Metric cards ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                label="Status"
                value={up ? 'Online' : 'Offline'}
                sub={up ? 'Service responding' : 'Not reachable'}
                icon={up ? <CheckCircle size={20} /> : <XCircle size={20} />}
                color={up ? 'green' : 'red'}
                pulse={!up}
              />
              <MetricCard
                label="Uptime"
                value={`${metrics?.uptimePercent ?? 100}%`}
                sub={`${metrics?.successChecks ?? 0} / ${metrics?.totalChecks ?? 0} checks passed`}
                icon={<Activity size={20} />}
                color={
                  (metrics?.uptimePercent ?? 100) >= 95
                    ? 'green'
                    : (metrics?.uptimePercent ?? 100) >= 80
                    ? 'amber'
                    : 'red'
                }
              />
              <MetricCard
                label="Avg Response"
                value={metrics?.avgResponseTime != null ? `${metrics.avgResponseTime} ms` : '—'}
                sub={
                  metrics?.latestResponseTime != null
                    ? `Latest: ${metrics.latestResponseTime} ms`
                    : 'No data yet'
                }
                icon={<Zap size={20} />}
                color={
                  metrics?.avgResponseTime == null
                    ? 'blue'
                    : metrics.avgResponseTime < 500
                    ? 'green'
                    : metrics.avgResponseTime < 1500
                    ? 'amber'
                    : 'red'
                }
              />
              <MetricCard
                label="Total Checks"
                value={metrics?.totalChecks ?? 0}
                sub={`${metrics?.alertHistory.length ?? 0} alert event${(metrics?.alertHistory.length ?? 0) !== 1 ? 's' : ''}`}
                icon={<BarChart2 size={20} />}
                color="indigo"
              />
            </div>

            {/* ── Second row: timestamps + models ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <MetricCard
                label="Last Outage"
                value={metrics?.lastDownAt ? new Date(metrics.lastDownAt).toLocaleString() : 'None recorded'}
                icon={<Clock size={20} />}
                color="amber"
              />
              <MetricCard
                label="Last Recovery"
                value={metrics?.lastUpAt ? new Date(metrics.lastUpAt).toLocaleString() : 'N/A'}
                icon={<CheckCircle size={20} />}
                color="green"
              />
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Cpu size={18} className="text-purple-500" />
                  <h3 className="font-bold text-gray-800 text-sm">AI Models</h3>
                </div>
                {metrics?.serviceModels ? (
                  <ul className="space-y-1.5">
                    {Object.entries(metrics.serviceModels).map(([key, val]) => (
                      <li key={key} className="flex items-start gap-2 text-xs">
                        <Server size={12} className="text-gray-400 mt-0.5 shrink-0" />
                        <span>
                          <span className="font-semibold text-gray-600 capitalize">{key}:</span>{' '}
                          <span className="text-gray-500">{val}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-gray-400">
                    {up ? 'Model info not available' : 'Service offline — no model data'}
                  </p>
                )}
              </div>
            </div>

            {/* ── Chart + Alert history ── */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ResponseChart times={metrics?.responseTimes ?? []} />
              <AlertHistory events={metrics?.alertHistory ?? []} />
            </div>

            {/* ── Email alert notice ── */}
            <div className="flex items-start gap-3 bg-indigo-50 border border-indigo-200 rounded-2xl p-4 text-sm text-indigo-800">
              <Bell size={18} className="text-indigo-500 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold mb-0.5">Email alerts are active</p>
                <p className="text-indigo-600 text-xs">
                  The system automatically emails the admin when the AI service goes down or recovers.
                  Alerts fire only on status transitions to avoid inbox spam.
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
