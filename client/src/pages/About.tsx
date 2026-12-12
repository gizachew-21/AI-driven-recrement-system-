import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import {
  Brain, ShieldCheck, Globe, Mail, MapPin,
  Zap, Database, Server, Cpu, ArrowRight, Users,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────
interface TeamMember {
  _id: string;
  initials: string;
  role: string;
  focus: string[];
  gradient: string;
  photoUrl: string;
  order: number;
}

// ─── Gradient palette for team cards (cycles if more members added) ───────────
const ACCENT_PALETTE = [
  { accent: '#6B46FF', accentSoft: 'rgba(107,70,255,0.10)', gradient: 'from-indigo-500 via-purple-500 to-violet-600' },
  { accent: '#a855f7', accentSoft: 'rgba(168,85,247,0.10)', gradient: 'from-violet-500 via-fuchsia-500 to-purple-600' },
  { accent: '#6366f1', accentSoft: 'rgba(99,102,241,0.10)', gradient: 'from-indigo-400 via-blue-500 to-indigo-600' },
  { accent: '#8b5cf6', accentSoft: 'rgba(139,92,246,0.10)', gradient: 'from-purple-500 via-violet-500 to-indigo-600' },
];

// ─── Capabilities matrix data ─────────────────────────────────────────────────
const CAPABILITIES = [
  {
    icon: <Brain size={18} />,
    pillar: 'Semantic Mapping',
    tech: 'Contextual AI Intelligence',
    benefit: 'Analyzes overall context proximity between resumes and job posts.',
    color: 'text-indigo-500',
    bg: 'rgba(67,24,255,0.08)',
  },
  {
    icon: <Cpu size={18} />,
    pillar: 'Entity Extraction',
    tech: 'Automated Profile Parsing',
    benefit: 'Automatically identifies core competencies and experience levels.',
    color: 'text-purple-500',
    bg: 'rgba(168,85,247,0.08)',
  },
  {
    icon: <Database size={18} />,
    pillar: 'Multi-Company Scope',
    tech: 'Adaptive Domain Scoring',
    benefit: 'Enforces secure, independent database boundaries for separate HR corporate accounts.',
    color: 'text-violet-500',
    bg: 'rgba(139,92,246,0.08)',
  },
  {
    icon: <Server size={18} />,
    pillar: 'Automated Ingestion',
    tech: 'Smart Notification Engine',
    benefit: 'Dispatches dynamic, personalized updates immediately when status flags transition.',
    color: 'text-fuchsia-500',
    bg: 'rgba(217,70,239,0.08)',
  },
];

// ─── Contact items ────────────────────────────────────────────────────────────
const CONTACTS = [
  {
    icon: <Mail size={20} />,
    label: 'Model Inference & Backend Integration',
    category: 'Technical & Architecture Support',
    value: 'developer@recruitai.com',
    href: 'mailto:developer@recruitai.com',
    gradient: 'from-indigo-500 to-purple-600',
  },
  {
    icon: <Mail size={20} />,
    label: 'SaaS Licensing & Multi-Tenant Deployment',
    category: 'Enterprise Partnership',
    value: 'solutions@recruitai.com',
    href: 'mailto:solutions@recruitai.com',
    gradient: 'from-purple-500 to-fuchsia-600',
  },
  {
    icon: <MapPin size={20} />,
    label: 'Engineering Hub',
    category: 'Office Location',
    value: 'Debre Tabor, Amhara, Ethiopia',
    href: null,
    gradient: 'from-violet-500 to-purple-600',
  },
];

// ─── Philosophy pillars ───────────────────────────────────────────────────────
const PHILOSOPHY = [
  {
    icon: <Brain size={22} />,
    title: 'Eliminating Cognitive Overload',
    body: 'Traditional manual screening suffers from structural performance drops due to high-volume resume fatigue. RecruitAI processes evaluation metrics deterministically — 24 hours a day, 7 days a week — with zero degradation.',
    gradient: 'from-indigo-500 to-purple-600',
    formula: false,
  },
  {
    icon: <ShieldCheck size={22} />,
    title: 'Standardized Algorithmic Scoring',
    body: 'Every candidate is audited through a strict mathematical combination that rules out arbitrary variance, securing a fully transparent, data-driven hiring loop.',
    gradient: 'from-purple-500 to-fuchsia-600',
    formula: true,
  },
];

// ─── Team skeleton loader ─────────────────────────────────────────────────────
function TeamSkeleton() {
  return (
    <div className="grid md:grid-cols-2 gap-8">
      {[0, 1].map((i) => (
        <div key={i} className="rounded-3xl p-8 border animate-pulse"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--card-border)' }}>
          <div className="flex items-start gap-5">
            <div className="w-16 h-16 rounded-2xl shrink-0" style={{ background: 'var(--bg-page)' }} />
            <div className="flex-1 space-y-3">
              <div className="h-4 rounded-lg w-3/4" style={{ background: 'var(--bg-page)' }} />
              <div className="h-3 rounded-lg w-1/3" style={{ background: 'var(--bg-page)' }} />
              <div className="space-y-2 pt-2">
                {[0, 1, 2].map((j) => (
                  <div key={j} className="h-3 rounded-lg" style={{ background: 'var(--bg-page)', width: `${70 + j * 8}%` }} />
                ))}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function About() {
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [teamLoading, setTeamLoading] = useState(true);

  useEffect(() => {
    api.get('/testimonials/team')
      .then((res) => setTeamMembers(res.data))
      .catch(() => setTeamMembers([]))
      .finally(() => setTeamLoading(false));
  }, []);

  return (
    <div className="min-h-screen transition-colors duration-300" style={{ background: 'var(--bg-page)' }}>

      {/* ══ SECTION 1 — HERO ══════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden">
        {/* Background blobs */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-32 -left-32 w-[600px] h-[600px] rounded-full blur-3xl opacity-30"
            style={{ background: 'radial-gradient(circle, #4318FF 0%, transparent 70%)' }} />
          <div className="absolute -bottom-32 -right-32 w-[500px] h-[500px] rounded-full blur-3xl opacity-20"
            style={{ background: 'radial-gradient(circle, #a855f7 0%, transparent 70%)' }} />
          <div className="absolute inset-0"
            style={{
              backgroundImage: 'linear-gradient(rgba(67,24,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(67,24,255,0.03) 1px, transparent 1px)',
              backgroundSize: '60px 60px',
            }} />
        </div>

        <div className="relative max-w-5xl mx-auto px-6 pt-28 pb-24 text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-full mb-8 border"
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              borderColor: 'rgba(67,24,255,0.20)',
            }}>
            <Globe size={13} />
            Enterprise-Grade AI Recruitment Platform
          </div>

          <h1 className="text-4xl md:text-5xl lg:text-6xl font-black mb-6 leading-tight"
            style={{ color: 'var(--text-primary)' }}>
            Bridging Talent and Opportunity
            <br />
            <span className="bg-clip-text text-transparent"
              style={{ backgroundImage: 'linear-gradient(135deg, #4318FF 0%, #a855f7 100%)' }}>
              with Semantic Intelligence
            </span>
          </h1>

          <p className="text-lg md:text-xl max-w-3xl mx-auto leading-relaxed"
            style={{ color: 'var(--text-muted)' }}>
            RecruitAI is an enterprise-grade recruitment platform designed to eliminate structural
            inefficiencies in traditional hiring. By deploying advanced NLP and multi-tenant data
            architecture, we transition talent acquisition from rigid keyword matching to
            context-aware competency evaluation.
          </p>

          {/* Stat pills */}
          <div className="flex flex-wrap justify-center gap-3 mt-10">
            {[
              { label: 'Contextual AI Intelligence', sub: 'Semantic AI Model' },
              { label: 'Automated Profile Parsing', sub: 'Skill Extraction' },
              { label: 'Adaptive Domain Scoring', sub: 'Skill / Semantic Weight' },
              { label: 'Real-time', sub: 'Score Updates' },
            ].map((s) => (
              <div key={s.label}
                className="px-5 py-3 rounded-2xl border text-center"
                style={{ background: 'var(--bg-card)', borderColor: 'var(--card-border)' }}>
                <p className="text-sm font-extrabold" style={{ color: 'var(--accent)' }}>{s.label}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{s.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ SECTION 2 — MEET THE TEAM ════════════════════════════════════════ */}
      <section id="team-section" className="max-w-5xl mx-auto px-6 pb-24">
        <div className="text-center mb-14">
          <span className="text-xs font-bold uppercase tracking-widest bg-clip-text text-transparent"
            style={{ backgroundImage: 'linear-gradient(135deg, #4318FF, #a855f7)' }}>
            The Team
          </span>
          <h2 className="text-3xl md:text-4xl font-black mt-2 mb-3" style={{ color: 'var(--text-primary)' }}>
            The Minds Behind RecruitAI
          </h2>
          <p className="max-w-xl mx-auto text-base" style={{ color: 'var(--text-muted)' }}>
            An engineering-first team dedicated to building scalable, intelligent, and merit-driven software solutions.
          </p>
        </div>

        {teamLoading ? (
          <TeamSkeleton />
        ) : teamMembers.length === 0 ? (
          <div className="rounded-3xl border py-16 text-center"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--card-border)' }}>
            <Users size={40} className="mx-auto mb-3 opacity-30" style={{ color: 'var(--text-muted)' }} />
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Team profiles coming soon.</p>
          </div>
        ) : (
          <div className={`grid gap-8 ${teamMembers.length === 1 ? 'md:grid-cols-1 max-w-lg mx-auto' : 'md:grid-cols-2'}`}>
            {teamMembers.map((member, idx) => {
              const palette = ACCENT_PALETTE[idx % ACCENT_PALETTE.length];
              // Use the stored gradient if it looks like a Tailwind class, else fall back to palette
              const gradientClass = member.gradient || palette.gradient;
              return (
                <div key={member._id}
                  className="rounded-3xl p-8 border relative overflow-hidden group hover:shadow-xl transition-all duration-300"
                  style={{ background: 'var(--bg-card)', borderColor: 'var(--card-border)' }}>

                  {/* Subtle gradient glow on hover */}
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none rounded-3xl"
                    style={{ background: `radial-gradient(ellipse at top left, ${palette.accentSoft} 0%, transparent 60%)` }} />

                  <div className="relative flex items-start gap-5">
                    {/* Avatar — real photo if set, else gradient initials */}
                    {member.photoUrl ? (
                      <img
                        src={member.photoUrl}
                        alt={member.role}
                        className="w-16 h-16 rounded-2xl object-cover shrink-0 shadow-lg"
                      />
                    ) : (
                      <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${gradientClass} flex items-center justify-center text-white font-black text-xl shrink-0 shadow-lg`}>
                        {member.initials}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-base leading-snug mb-4" style={{ color: 'var(--text-primary)' }}>
                        {member.role}
                      </h3>

                      <p className="text-xs font-semibold uppercase tracking-widest mb-3"
                        style={{ color: palette.accent }}>
                        Core Focus
                      </p>

                      <ul className="space-y-2">
                        {member.focus.map((f) => (
                          <li key={f} className="flex items-center gap-2.5 text-sm" style={{ color: 'var(--text-muted)' }}>
                            <span className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ background: palette.accent }} />
                            {f}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ══ SECTION 3 — CORE PHILOSOPHY ══════════════════════════════════════ */}
      <section className="max-w-5xl mx-auto px-6 pb-24">
        <div className="text-center mb-14">
          <span className="text-xs font-bold uppercase tracking-widest bg-clip-text text-transparent"
            style={{ backgroundImage: 'linear-gradient(135deg, #4318FF, #a855f7)' }}>
            Philosophy
          </span>
          <h2 className="text-3xl md:text-4xl font-black mt-2 mb-3" style={{ color: 'var(--text-primary)' }}>
            Engineering a Fatigue-Free,
            <br />
            <span className="bg-clip-text text-transparent"
              style={{ backgroundImage: 'linear-gradient(135deg, #4318FF 0%, #a855f7 100%)' }}>
              Meritocratic Future
            </span>
          </h2>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {PHILOSOPHY.map((p) => (
            <div key={p.title}
              className="rounded-3xl p-8 border flex flex-col gap-5"
              style={{ background: 'var(--bg-card)', borderColor: 'var(--card-border)' }}>

              <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${p.gradient} flex items-center justify-center text-white shadow-md`}>
                {p.icon}
              </div>

              <div>
                <h3 className="font-bold text-lg mb-3" style={{ color: 'var(--text-primary)' }}>
                  {p.title}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {p.body}
                </p>
              </div>

              {p.formula && (
                <div className="rounded-2xl p-5 border mt-1"
                  style={{ background: 'var(--bg-page)', borderColor: 'var(--card-border)' }}>
                  <p className="text-sm font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
                    Smart Competency Evaluation
                  </p>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Our platform accurately measures candidate suitability by balancing precise keyword matching with contextual understanding, ensuring fair evaluation across all career fields.
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ══ SECTION 4 — MULTI-TENANCY ════════════════════════════════════════ */}
      <section className="max-w-5xl mx-auto px-6 pb-24">
        <div className="rounded-3xl overflow-hidden border relative"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--card-border)' }}>

          <div className="h-1.5 w-full"
            style={{ background: 'linear-gradient(90deg, #4318FF 0%, #6B46FF 50%, #a855f7 100%)' }} />

          <div className="p-10 md:p-14">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest bg-clip-text text-transparent"
                  style={{ backgroundImage: 'linear-gradient(135deg, #4318FF, #a855f7)' }}>
                  Architecture
                </span>
                <h2 className="text-2xl md:text-3xl font-black mt-2 mb-5" style={{ color: 'var(--text-primary)' }}>
                  Built for Modern Scale:
                  <br />Multi-Tenant Architecture
                </h2>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  RecruitAI is engineered as a robust Software-as-a-Service (SaaS) engine. The system
                  provides total data isolation and scope filtering across multiple distinct enterprise
                  organizations. Recruiters manage dedicated, context-isolated pipelines where
                  communication triggers — via dynamic, secure SMTP routes — map strictly back to
                  their specific corporate profile, shielding internal data footprints from other tenants.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {[
                  { icon: <ShieldCheck size={16} />, label: 'Total Data Isolation', desc: 'Per-tenant MongoDB scoping' },
                  { icon: <Zap size={16} />, label: 'Dynamic SMTP Routing', desc: 'Secure, context-aware email dispatch' },
                  { icon: <Database size={16} />, label: 'Role-Based Access Control', desc: 'HR · Candidate · System Admin' },
                  { icon: <Globe size={16} />, label: 'Enterprise SaaS Ready', desc: 'Scalable multi-org deployment' },
                ].map((item) => (
                  <div key={item.label}
                    className="flex items-center gap-4 rounded-2xl px-5 py-4 border"
                    style={{ background: 'var(--bg-page)', borderColor: 'var(--card-border)' }}>
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white"
                      style={{ background: 'linear-gradient(135deg, #4318FF, #6B46FF)' }}>
                      {item.icon}
                    </div>
                    <div>
                      <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{item.label}</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══ SECTION 5 — CAPABILITIES MATRIX ═════════════════════════════════ */}
      <section className="max-w-5xl mx-auto px-6 pb-24">
        <div className="text-center mb-14">
          <span className="text-xs font-bold uppercase tracking-widest bg-clip-text text-transparent"
            style={{ backgroundImage: 'linear-gradient(135deg, #4318FF, #a855f7)' }}>
            System Capabilities
          </span>
          <h2 className="text-3xl md:text-4xl font-black mt-2" style={{ color: 'var(--text-primary)' }}>
            Capabilities Matrix
          </h2>
        </div>

        <div className="rounded-3xl border overflow-hidden"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--card-border)' }}>

          {/* Table header */}
          <div className="grid grid-cols-3 px-6 py-4 text-xs font-bold uppercase tracking-widest"
            style={{
              background: 'linear-gradient(135deg, #4318FF 0%, #6B46FF 50%, #a855f7 100%)',
              color: 'rgba(255,255,255,0.90)',
            }}>
            <span>Pillar Module</span>
            <span>Capability</span>
            <span>Strategic Benefit</span>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--card-border)' }}>
            {CAPABILITIES.map((cap, i) => (
              <div key={cap.pillar}
                className="grid grid-cols-3 gap-4 px-6 py-5 items-start"
                style={{ background: i % 2 === 0 ? 'transparent' : 'var(--bg-page)' }}>

                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: cap.bg }}>
                    <span className={cap.color}>{cap.icon}</span>
                  </div>
                  <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                    {cap.pillar}
                  </span>
                </div>

                <div>
                  <span className="inline-block text-xs font-mono font-semibold px-3 py-1.5 rounded-lg"
                    style={{ background: cap.bg, color: 'var(--text-primary)' }}>
                    {cap.tech}
                  </span>
                </div>

                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {cap.benefit}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ SECTION 6 — CONTACT ══════════════════════════════════════════════ */}
      <section className="max-w-5xl mx-auto px-6 pb-28">
        <div className="text-center mb-14">
          <span className="text-xs font-bold uppercase tracking-widest bg-clip-text text-transparent"
            style={{ backgroundImage: 'linear-gradient(135deg, #4318FF, #a855f7)' }}>
            Contact
          </span>
          <h2 className="text-3xl md:text-4xl font-black mt-2 mb-3" style={{ color: 'var(--text-primary)' }}>
            Partner With Us
          </h2>
          <p className="max-w-xl mx-auto text-base" style={{ color: 'var(--text-muted)' }}>
            Have technical inquiries about our AI models, enterprise licensing, or platform
            architecture? Reach out to our engineering group.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-14">
          {CONTACTS.map((c) => (
            <div key={c.category}
              className="rounded-3xl p-7 border flex flex-col gap-4 group hover:shadow-lg transition-all duration-300"
              style={{ background: 'var(--bg-card)', borderColor: 'var(--card-border)' }}>

              <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${c.gradient} flex items-center justify-center text-white shadow-md`}>
                {c.icon}
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1"
                  style={{ color: 'var(--text-muted)' }}>
                  {c.category}
                </p>
                <p className="text-sm font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
                  {c.label}
                </p>
                {c.href ? (
                  <a href={c.href}
                    className="text-sm font-medium hover:underline transition-colors"
                    style={{ color: 'var(--accent)' }}>
                    {c.value}
                  </a>
                ) : (
                  <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{c.value}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* CTA strip */}
        <div className="rounded-3xl p-10 text-center relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #3730A3 0%, #4318FF 50%, #6B46FF 100%)' }}>
          <div className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: 'linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }} />
          <div className="relative">
            <h3 className="text-2xl font-black text-white mb-3">Ready to get started?</h3>
            <p className="text-indigo-200 text-sm mb-7 max-w-md mx-auto">
              Create a free account and let AI match you to your next opportunity.
            </p>
            <div className="flex gap-4 justify-center flex-wrap">
              <Link to="/register"
                className="inline-flex items-center gap-2 bg-white text-indigo-700 font-bold px-7 py-3 rounded-xl hover:bg-indigo-50 transition-colors text-sm shadow-lg">
                Create Account <ArrowRight size={15} />
              </Link>
              <Link to="/jobs"
                className="inline-flex items-center gap-2 border-2 border-white/40 text-white font-bold px-7 py-3 rounded-xl hover:bg-white/10 transition-colors text-sm">
                Browse Jobs
              </Link>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
