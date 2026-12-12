import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useEffect, useState } from 'react';
import api from '../utils/api';
import {
  Upload, Brain, BarChart3, Zap, ArrowRight,
  CheckCircle, Users, Briefcase, Star, Play, ChevronLeft, ChevronRight, X,
} from 'lucide-react';

// ─── Keyframe animations injected once ───────────────────────────────────────
const ANIMATION_STYLES = `
  @keyframes scanGlow {
    0%, 100% { box-shadow: 0 0 0 0 rgba(99,102,241,0), 0 0 20px 4px rgba(99,102,241,0.10); }
    50%       { box-shadow: 0 0 0 3px rgba(99,102,241,0.25), 0 0 32px 8px rgba(168,85,247,0.18); }
  }
  @keyframes medalShimmer {
    0%   { opacity: 1; transform: scale(1); }
    50%  { opacity: 0.75; transform: scale(1.12); filter: brightness(1.3); }
    100% { opacity: 1; transform: scale(1); }
  }
  @keyframes syncFade {
    0%   { opacity: 0; transform: translateY(4px); }
    15%  { opacity: 1; transform: translateY(0); }
    80%  { opacity: 1; }
    100% { opacity: 0; }
  }
`;

// ─── Gradient CTA button ──────────────────────────────────────────────────────
function GradientBtn({ to, children, outline = false }: { to: string; children: React.ReactNode; outline?: boolean }) {
  if (outline) {
    return (
      <Link to={to}
        className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm border-2 border-white/40 text-white hover:bg-white/10 transition-all duration-200">
        {children}
      </Link>
    );
  }
  return (
    <Link to={to}
      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm text-white shadow-lg hover:shadow-xl hover:scale-[1.03] transition-all duration-200"
      style={{ background: 'var(--btn-gradient)' }}>
      {children}
    </Link>
  );
}

// ─── Sync log messages cycling on the AI badge ───────────────────────────────
const SYNC_MESSAGES = [
  'Tokenising resume…',
  'Extracting skills…',
  'Running spaCy NER…',
  'Encoding embeddings…',
  'Computing cosine sim…',
  'Scoring skill overlap…',
  'Applying domain check…',
  'Ranking candidates…',
  'Analysis complete ✓',
];

function SyncLog() {
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const cycle = () => {
      // fade out, advance, fade in
      setVisible(false);
      setTimeout(() => {
        setIdx((i) => (i + 1) % SYNC_MESSAGES.length);
        setVisible(true);
      }, 300);
    };
    const id = setInterval(cycle, 1800);
    return () => clearInterval(id);
  }, []);

  return (
    <span
      className="text-[9px] font-mono transition-opacity duration-300"
      style={{ opacity: visible ? 1 : 0, color: 'var(--illus-text-muted)' }}
    >
      {SYNC_MESSAGES[idx]}
    </span>
  );
}

// ─── Animated skill bar ───────────────────────────────────────────────────────
function AnimatedBar({ pct, color, delay }: { pct: number; color: string; delay: number }) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    // Small delay so bars stagger nicely, then ease to target
    const t = setTimeout(() => setWidth(pct), delay);
    return () => clearTimeout(t);
  }, [pct, delay]);

  return (
    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--illus-box-bg)' }}>
      <div
        className={`h-full bg-gradient-to-r ${color} rounded-full`}
        style={{
          width: `${width}%`,
          transition: `width 1.1s cubic-bezier(0.22, 1, 0.36, 1)`,
        }}
      />
    </div>
  );
}

// ─── AI Illustration ──────────────────────────────────────────────────────────
interface PublicSkill { name: string; pct: number; }
interface PublicMatch { id: string; jobRole: string; experience: string; matchScore: number; skills: PublicSkill[]; }

function AIIllustration() {
  const [data, setData] = useState<PublicMatch[]>([
    {
      id: 'dummy', jobRole: 'Software Engineer', experience: 'Full-Stack · 4 yrs exp', matchScore: 88,
      skills: [{ name: 'Frontend Skills', pct: 92 }, { name: 'Backend Skills', pct: 78 }, { name: 'Database Skills', pct: 65 }]
    }
  ]);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    api.get('/analytics/public/recent-matches')
      .then(res => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          // Never show 0% match cards on the landing page hero
          const valid = res.data.filter((m: PublicMatch) => m.matchScore > 0);
          if (valid.length > 0) setData(valid);
        }
      })
      .catch(() => { }); // silently fallback to dummy
  }, []);

  useEffect(() => {
    if (data.length <= 1) return;
    const t = setInterval(() => setIdx(i => (i + 1) % data.length), 6000);
    return () => clearInterval(t);
  }, [data]);

  const current = data[idx];

  return (
    <>
      {/* Inject keyframes once */}
      <style>{ANIMATION_STYLES}</style>

      <div className="relative w-full max-w-lg mx-auto select-none">
        {/* Glow blobs */}
        <div className="absolute -top-10 -left-10 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-10 -right-10 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl" />

        {/* ── 1. SCANNING GLOW — pulsing border on the main card ── */}
        <div
          className="relative backdrop-blur-sm rounded-3xl p-6 shadow-2xl"
          style={{
            background: 'var(--illus-card-bg)',
            border: '1px solid var(--illus-border)',
            animation: 'scanGlow 3s ease-in-out infinite',
          }}
        >

          {/* Top bar — window chrome */}
          <div className="flex items-center gap-2 mb-5">
            <div className="w-3 h-3 rounded-full bg-red-400" />
            <div className="w-3 h-3 rounded-full bg-yellow-400" />
            <div className="w-3 h-3 rounded-full bg-green-400" />
            <div className="flex-1 rounded-full h-5 ml-2 flex items-center px-3 transition-colors duration-300" style={{ background: 'var(--illus-box-bg)' }}>
              <span className="text-[9px] transition-colors duration-300" style={{ color: 'var(--illus-text-muted)' }}>recruitai.app / analysis</span>
            </div>
          </div>

          {/* Header label */}
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold uppercase tracking-widest transition-colors duration-300" style={{ color: 'var(--illus-text-muted)' }}>Candidate Analysis</span>
            <span className="text-emerald-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-400/30 flex items-center gap-1 transition-colors duration-300" style={{ background: 'rgba(52, 211, 153, 0.15)' }}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
              Live
            </span>
          </div>

          {/* Generic candidate card */}
          <div className="rounded-2xl p-4 mb-3 border transition-colors duration-300" style={{ background: 'var(--illus-box-bg)', borderColor: 'var(--illus-box-border)' }}>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-sm">
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 opacity-90">
                  <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
                </svg>
              </div>
              <div>
                <div className="font-semibold text-sm transition-colors duration-300" style={{ color: 'var(--illus-text)' }}>{current.jobRole}</div>
                <div className="text-xs transition-colors duration-300 capitalize" style={{ color: 'var(--illus-text-muted)' }}>{current.experience}</div>
              </div>
              <div className="ml-auto">
                <span className="text-emerald-500 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-400/30 transition-colors duration-300" style={{ background: 'rgba(52, 211, 153, 0.15)' }}>
                  {current.matchScore}% match
                </span>
              </div>
            </div>

            {/* ── 2. LIVE PROGRESS BARS — animate from 0 to target on mount ── */}
            <div className="space-y-2">
              {current.skills.map((s, idx) => {
                const color = idx === 0 ? 'from-indigo-400 to-purple-400' : idx === 1 ? 'from-emerald-400 to-teal-400' : 'from-amber-400 to-orange-400';
                return (
                  <div key={`${current.id}-${s.name}`}>
                    <div className="flex justify-between items-center gap-2 text-[10px] mb-0.5 transition-colors duration-300" style={{ color: 'var(--illus-text-muted)' }}>
                      <span className="truncate flex-1" title={s.name}>{s.name}</span>
                      <span className="shrink-0 font-medium">{s.pct}%</span>
                    </div>
                    <AnimatedBar pct={s.pct} color={color} delay={idx * 250} />
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── 3. PULSING RANK MEDALS ── */}
          <div className="grid grid-cols-3 gap-2 mb-3">
            {[
              { rank: '🥇', label: '#1', role: 'Top Match', score: `${current.matchScore}%`, delay: '0s', dur: '2.4s' },
              { rank: '🥈', label: '#2', role: 'Runner Up', score: `${Math.max(0, current.matchScore - 14)}%`, delay: '0.8s', dur: '2.4s' },
              { rank: '🥉', label: '#3', role: 'Qualified', score: `${Math.max(0, current.matchScore - 27)}%`, delay: '1.6s', dur: '2.4s' },
            ].map((c) => (
              <div key={c.label} className="rounded-xl p-2.5 text-center border transition-colors duration-300" style={{ background: 'var(--illus-box-bg)', borderColor: 'var(--illus-box-border)' }}>
                <div
                  className="text-base mb-0.5 inline-block"
                  style={{
                    animation: `medalShimmer ${c.dur} ease-in-out ${c.delay} infinite`,
                    display: 'inline-block',
                  }}
                >
                  {c.rank}
                </div>
                <div className="text-[10px] font-bold transition-colors duration-300" style={{ color: 'var(--illus-text)' }}>{c.label}</div>
                <div className="text-[10px] font-medium truncate transition-colors duration-300" style={{ color: 'var(--illus-text)' }}>{c.role}</div>
                <div className="text-[10px] transition-colors duration-300" style={{ color: 'var(--illus-text-muted)' }}>{c.score}</div>
              </div>
            ))}
          </div>

          {/* ── 4. AI SYNC LOG — live cycling log messages ── */}
          <div className="flex items-center gap-2 rounded-xl p-3 border transition-colors duration-300" style={{ background: 'var(--illus-box-bg)', borderColor: 'var(--illus-box-border)' }}>
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shrink-0">
              <Brain size={14} className="text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold transition-colors duration-300" style={{ color: 'var(--illus-text)' }}>AI Analysis Complete</div>
              <SyncLog />
            </div>
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          </div>

        </div>
      </div>
    </>
  );
}

// ─── Stats ────────────────────────────────────────────────────────────────────
const STATS = [
  { value: 'Contextual AI', label: 'Semantic Intelligence' },
  { value: 'Auto Parsing', label: 'Profile Extraction' },
  { value: 'Adaptive', label: 'Domain Scoring' },
  { value: 'Real-time', label: 'Score Updates' },
];

// ─── Features ─────────────────────────────────────────────────────────────────
const FEATURES = [
  {
    icon: <Upload size={24} />,
    gradient: 'from-indigo-500 to-blue-500',
    bg: 'bg-indigo-50',
    title: 'Smart Resume Parsing',
    desc: 'Upload PDF or DOCX. AI extracts skills, experience level, roles, and education automatically.',
    points: ['PDF & DOCX support', 'Skill auto-extraction', 'Experience detection'],
  },
  {
    icon: <Brain size={24} />,
    gradient: 'from-purple-500 to-pink-500',
    bg: 'bg-purple-50',
    title: 'Semantic AI Matching',
    desc: 'Sentence-BERT understands context — not just keywords. Java ≠ JavaScript, always.',
    points: ['Sentence-BERT embeddings', 'Domain mismatch penalty', 'Contextual disambiguation'],
  },
  {
    icon: <BarChart3 size={24} />,
    gradient: 'from-emerald-500 to-teal-500',
    bg: 'bg-emerald-50',
    title: 'Ranked Analytics',
    desc: 'Per-job candidate ranking with dense ranking, tie handling, and Top-3 podium cards.',
    points: ['Dense ranking algorithm', 'Score trend tracking', 'HR smart filters'],
  },
  {
    icon: <Zap size={24} />,
    gradient: 'from-amber-500 to-orange-500',
    bg: 'bg-amber-50',
    title: 'AI Job Recommendations',
    desc: 'Candidates get personalised job matches with "Why this job?" explanations.',
    points: ['Resume-based matching', 'Domain-aware scoring', 'Skill gap analysis'],
  },
];

// ─── How it works ─────────────────────────────────────────────────────────────
const STEPS = [
  { n: '01', title: 'Upload Resume', desc: 'Candidates upload PDF/DOCX. AI parses skills, experience, and education in seconds.' },
  { n: '02', title: 'AI Scores the Match', desc: 'Dynamically cross-references resumes against job profiles, calculating cross-functional capability and deep contextual alignment to surface top talent instantly.' },
  { n: '03', title: 'HR Sees Rankings', desc: 'Candidates are ranked per job with medal badges, trend indicators, and AI summaries.' },
];

// ─── Video Testimonials ───────────────────────────────────────────────────────
interface Testimonial {
  _id: string;
  candidateName: string;
  jobTitle: string;
  videoUrl: string;
  thumbnailUrl: string;
}

function VideoTestimonials() {
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    api.get('/testimonials')
      .then(res => setTestimonials(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (testimonials.length <= 1 || isPaused) return;
    const interval = setInterval(() => {
      setActiveIdx(prev => (prev + 1) % testimonials.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [testimonials, isPaused]);

  if (testimonials.length === 0) return null;

  const next = () => setActiveIdx(prev => (prev + 1) % testimonials.length);
  const prev = () => setActiveIdx(prev => (prev - 1 + testimonials.length) % testimonials.length);

  // /uploads paths are proxied by Vite — use relative URLs directly
  const resolveUrl = (url: string) => url;

  const isLocalFile = (url: string) => url.startsWith('/uploads');

  const getEmbedUrl = (url: string) => {
    if (url.includes('youtube.com/watch?v=')) {
      return url.replace('watch?v=', 'embed/');
    }
    if (url.includes('youtu.be/')) {
      return url.replace('youtu.be/', 'youtube.com/embed/');
    }
    if (url.includes('vimeo.com/')) {
      return url.replace('vimeo.com/', 'player.vimeo.com/video/');
    }
    return url;
  };

  return (
    <section className="py-24 relative overflow-hidden" style={{ background: 'var(--bg-page)' }}>
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-16">
          <span className="text-xs font-bold uppercase tracking-widest bg-clip-text text-transparent"
            style={{ backgroundImage: `linear-gradient(135deg, var(--accent), #a855f7)` }}>
            Success Stories
          </span>
          <h2 className="text-4xl font-black mt-2 mb-4" style={{ color: 'var(--text-primary)' }}>
            Video Testimonials
          </h2>
          <p className="max-w-xl mx-auto" style={{ color: 'var(--text-muted)' }}>
            Hear from candidates who transformed their careers using RecruitAI.
          </p>
        </div>

        <div className="relative group" 
          onMouseEnter={() => setIsPaused(true)} 
          onMouseLeave={() => setIsPaused(false)}>
          
          {/* Carousel Track */}
          <div className="flex gap-6 transition-transform duration-700 ease-out"
            style={{ transform: `translateX(-${activeIdx * (window.innerWidth < 640 ? 100 : 33.333)}%)` }}>
            {testimonials.map((t) => (
              <div key={t._id} className="min-w-full sm:min-w-[33.333%] px-2">
                <div className="bg-white rounded-3xl overflow-hidden shadow-xl border border-gray-100 hover:shadow-2xl transition-all duration-300 group/card">
                  <div className="relative aspect-video">
                    <img src={resolveUrl(t.thumbnailUrl)} alt={t.candidateName} className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-500" />
                    <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                      <button onClick={() => setSelectedVideo(t.videoUrl)}
                        className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white hover:scale-110 hover:bg-white/30 transition-all duration-300 group/play">
                        <Play size={32} className="fill-white translate-x-1" />
                      </button>
                    </div>
                    <div className="absolute bottom-4 left-4 right-4">
                      <div className="bg-white/10 backdrop-blur-md p-3 rounded-2xl border border-white/20">
                        <p className="text-white font-bold text-sm leading-tight">{t.candidateName}</p>
                        <p className="text-white/70 text-[10px] uppercase tracking-wider">{t.jobTitle}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Navigation Controls */}
          {testimonials.length > 1 && (
            <>
              <button onClick={prev} className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-4 w-12 h-12 rounded-full bg-white shadow-lg flex items-center justify-center text-gray-800 hover:bg-indigo-600 hover:text-white transition-all opacity-0 group-hover:opacity-100 hidden sm:flex">
                <ChevronLeft size={24} />
              </button>
              <button onClick={next} className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-4 w-12 h-12 rounded-full bg-white shadow-lg flex items-center justify-center text-gray-800 hover:bg-indigo-600 hover:text-white transition-all opacity-0 group-hover:opacity-100 hidden sm:flex">
                <ChevronRight size={24} />
              </button>
              <div className="flex justify-center gap-2 mt-8">
                {testimonials.map((_, i) => (
                  <button key={i} onClick={() => setActiveIdx(i)}
                    className={`w-2 h-2 rounded-full transition-all duration-300 ${i === activeIdx ? 'w-8 bg-indigo-600' : 'bg-gray-300 hover:bg-gray-400'}`} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Video Modal */}
      {selectedVideo && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/90 backdrop-blur-sm" onClick={() => setSelectedVideo(null)} />
          <div className="relative w-full max-w-4xl aspect-video bg-black rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
            <button onClick={() => setSelectedVideo(null)} className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition-colors">
              <X size={24} />
            </button>
            {isLocalFile(selectedVideo) ? (
              <video
                src={resolveUrl(selectedVideo)}
                controls
                autoPlay
                className="w-full h-full"
              />
            ) : (
              <iframe
                src={getEmbedUrl(selectedVideo)}
                className="w-full h-full"
                allow="autoplay; encrypted-media"
                allowFullScreen
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
}

// ─── Text Testimonials Slider ─────────────────────────────────────────────────
function TextTestimonialsSlider() {
  const [testimonials, setTestimonials] = useState<any[]>([
    {
      quote: "The platform was Simple, Structured and Streamlined.",
      name: "Miraf Kena",
      title: "Operations Manager, Zergaw Cloud",
      logoText: "Z."
    },
    {
      quote: "Expanding without RecruitAI would have been impossible.",
      name: "Mekdelawit Temesgen",
      title: "Business Development Manager, Globe Dock PLC",
      logoText: "Globe"
    },
    {
      quote: "RecruitAI is home to a lot of talented young professionals and we have built a great team with them.",
      name: "Helina",
      title: "Admin and Marketing, Sage Training Institute",
      logoText: "Sage"
    },
    {
      quote: "The AI matching accuracy is unmatched. We found the perfect fit in days instead of weeks.",
      name: "Amanuel K.",
      title: "HR Director, TechFlow",
      logoText: "TF"
    }
  ]);

  useEffect(() => {
    api.get('/testimonials/text')
      .then(res => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setTestimonials(res.data);
        }
      })
      .catch(() => {});
  }, []);

  // Duplicate the array to create a seamless infinite loop
  const loopTestimonials = [...testimonials, ...testimonials];

  return (
    <section className="pb-24 pt-4 relative overflow-hidden" style={{ background: 'var(--bg-page)' }}>
      <style>{`
        @keyframes scrollMarquee {
          0% { transform: translateX(0); }
          /* Shift left by exactly half the container plus half a gap (12px) to loop perfectly */
          100% { transform: translateX(calc(-50% - 12px)); }
        }
        .animate-marquee {
          animation: scrollMarquee 35s linear infinite;
        }
        .animate-marquee:hover {
          animation-play-state: paused;
        }
      `}</style>
      
      <div className="max-w-7xl mx-auto px-6 relative">
        {/* Gradient fade edges for a smooth entrance/exit */}
        <div className="absolute left-0 top-0 bottom-0 w-16 z-10 pointer-events-none" style={{ background: 'linear-gradient(to right, var(--bg-page), transparent)' }} />
        <div className="absolute right-0 top-0 bottom-0 w-16 z-10 pointer-events-none" style={{ background: 'linear-gradient(to left, var(--bg-page), transparent)' }} />
        
        <div className="flex overflow-hidden pb-4">
          <div className="flex gap-6 min-w-max animate-marquee">
            {loopTestimonials.map((t, i) => (
              <div key={i} className="w-[85vw] md:w-[40vw] lg:w-[350px] shrink-0">
                <div className="rounded-[2rem] p-8 shadow-sm hover:shadow-md transition-shadow border flex flex-col h-full min-h-[260px]" style={{ background: 'var(--bg-card)', borderColor: 'var(--card-border)' }}>
                  <p className="text-lg font-medium leading-relaxed mb-8 flex-grow" style={{ color: 'var(--text-primary)' }}>
                    "{t.quote}"
                  </p>
                  <div className="flex items-end justify-between mt-auto">
                    <div>
                      <h4 className="font-bold" style={{ color: 'var(--text-primary)' }}>{t.name}</h4>
                      <p className="text-sm mt-1 leading-snug max-w-[200px]" style={{ color: 'var(--text-muted)' }}>{t.title}</p>
                    </div>
                    {(t.logoText || t.logo) && (
                      <div className="font-black text-3xl ml-4 shrink-0 tracking-tighter" style={{ color: 'var(--accent-soft)' }}>
                        {t.logoText || t.logo}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function Home() {
  const { user } = useAuth();
  const { theme: _theme } = useTheme(); // consumed by CSS variables via ThemeContext

  const dashPath = user
    ? user.role === 'system_admin' ? '/system-admin'
      : user.role === 'hr' ? '/hr'
        : '/dashboard'
    : null;

  // Outline button uses CSS variables — works for both themes
  const OutlineBtn = ({ to, children }: { to: string; children: React.ReactNode }) => (
    <Link to={to}
      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm border-2 transition-all duration-200"
      style={{
        borderColor: 'var(--accent)',
        color: 'var(--accent)',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--accent-soft)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
    >
      {children}
    </Link>
  );

  return (
    <div className="min-h-screen" style={{ fontFamily: "'Poppins', sans-serif" }}>

      {/* ══ HERO ══════════════════════════════════════════════════════════════ */}
      <section
        className="min-h-screen flex items-center relative overflow-hidden"
        style={{ background: 'var(--hero-bg)' }}
      >
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full blur-3xl"
            style={{ background: 'var(--hero-blob1)' }} />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full blur-3xl"
            style={{ background: 'var(--hero-blob2)' }} />
          <div className="absolute inset-0"
            style={{
              backgroundImage: `linear-gradient(var(--hero-grid) 1px, transparent 1px), linear-gradient(90deg, var(--hero-grid) 1px, transparent 1px)`,
              backgroundSize: '60px 60px',
            }} />
        </div>

        <div className="max-w-7xl mx-auto px-6 pt-24 pb-16 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 mb-6"
                style={{ background: 'var(--hero-badge-bg)', border: '1px solid var(--hero-badge-border)' }}>
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-medium" style={{ color: 'var(--hero-muted)' }}>
                  AI-Powered Recruitment Platform
                </span>
              </div>

              <h1 className="text-5xl lg:text-6xl font-black leading-tight mb-6"
                style={{ color: 'var(--hero-text)' }}>
                Hire Smarter
                <br />
                <span className="bg-clip-text text-transparent"
                  style={{ backgroundImage: `linear-gradient(135deg, var(--accent), #a855f7)` }}>
                  with AI
                </span>
              </h1>



              <div className="flex flex-wrap gap-4 mb-10">
                {dashPath ? (
                  <GradientBtn to={dashPath}>Go to Dashboard <ArrowRight size={16} /></GradientBtn>
                ) : (
                  <>
                    <GradientBtn to="/register">Get Started Free <ArrowRight size={16} /></GradientBtn>
                    <OutlineBtn to="/jobs">Browse Jobs</OutlineBtn>
                  </>
                )}
              </div>

              <div className="flex items-center gap-6 flex-wrap">
                {[
                  { icon: <CheckCircle size={14} />, text: 'No credit card required' },
                  { icon: <Users size={14} />, text: 'Multi-role access' },
                  { icon: <Zap size={14} />, text: 'Real-time AI scoring' },
                ].map((t) => (
                  <div key={t.text} className="flex items-center gap-1.5 text-xs"
                    style={{ color: 'var(--text-muted)' }}>
                    <span className="text-emerald-500">{t.icon}</span>
                    {t.text}
                  </div>
                ))}
              </div>
            </div>

            <div className="hidden lg:block"><AIIllustration /></div>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0">
          <svg viewBox="0 0 1440 80" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M0 80L1440 80L1440 40C1200 80 960 0 720 20C480 40 240 80 0 40L0 80Z"
              fill="var(--wave-fill)" />
          </svg>
        </div>
      </section>

      {/* ══ STATS ═════════════════════════════════════════════════════════════ */}
      <section style={{ background: 'var(--bg-card)' }} className="py-12">
        <div className="max-w-5xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {STATS.map((s) => (
              <div key={s.label} className="text-center">
                <p className="text-xl font-black mb-1 bg-clip-text text-transparent"
                  style={{ backgroundImage: `linear-gradient(135deg, var(--accent), #a855f7)` }}>
                  {s.value}
                </p>
                <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ FEATURES ══════════════════════════════════════════════════════════ */}
      <section style={{ background: 'var(--bg-page)' }} className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <span className="text-xs font-bold uppercase tracking-widest bg-clip-text text-transparent"
              style={{ backgroundImage: `linear-gradient(135deg, var(--accent), #a855f7)` }}>
              Platform Features
            </span>
            <h2 className="text-4xl font-black mt-2 mb-3" style={{ color: 'var(--text-primary)' }}>
              Everything you need to hire better
            </h2>
            <p className="max-w-xl mx-auto" style={{ color: 'var(--text-muted)' }}>
              From intelligent resume parsing to semantic job matching — built for modern recruitment teams.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map((f) => (
              <div key={f.title}
                className="rounded-2xl p-6 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group"
                style={{ background: 'var(--bg-card)', border: '1px solid var(--card-border)', boxShadow: 'var(--card-shadow)' }}>
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${f.gradient} flex items-center justify-center text-white mb-4 shadow-md group-hover:scale-110 transition-transform duration-300`}>
                  {f.icon}
                </div>
                <h3 className="font-bold mb-2" style={{ color: 'var(--text-primary)' }}>{f.title}</h3>
                <p className="text-sm mb-4 leading-relaxed" style={{ color: 'var(--text-muted)' }}>{f.desc}</p>
                <ul className="space-y-1.5">
                  {f.points.map((p) => (
                    <li key={p} className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                      <div className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                        style={{ background: `linear-gradient(135deg, var(--accent), #a855f7)` }}>
                        <CheckCircle size={9} className="text-white" />
                      </div>
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ HOW IT WORKS ══════════════════════════════════════════════════════ */}
      <section style={{ background: 'var(--bg-card)' }} className="py-20">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-14">
            <span className="text-xs font-bold uppercase tracking-widest bg-clip-text text-transparent"
              style={{ backgroundImage: `linear-gradient(135deg, var(--accent), #a855f7)` }}>
              How It Works
            </span>
            <h2 className="text-4xl font-black mt-2" style={{ color: 'var(--text-primary)' }}>
              Three simple steps
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            <div className="hidden md:block absolute top-8 left-1/3 right-1/3 h-0.5"
              style={{ background: `linear-gradient(90deg, var(--accent-soft), var(--accent-soft))` }} />
            {STEPS.map((step) => (
              <div key={step.n} className="text-center relative">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-xl font-black mx-auto mb-4 shadow-lg"
                  style={{ background: `linear-gradient(135deg, var(--accent), #a855f7)` }}>
                  {step.n}
                </div>
                <h3 className="font-bold mb-2" style={{ color: 'var(--text-primary)' }}>{step.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ VIDEO TESTIMONIALS ══════════════════════════════════════════════ */}
      <VideoTestimonials />

      {/* ══ TEXT TESTIMONIALS SLIDER ════════════════════════════════════════ */}
      <TextTestimonialsSlider />


      {/* ══ CTA BANNER ════════════════════════════════════════════════════════ */}
      <section className="py-20 relative overflow-hidden" style={{ background: 'var(--cta-bg)' }}>
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-64 h-64 rounded-full blur-3xl"
            style={{ background: 'var(--hero-blob1)' }} />
          <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full blur-3xl"
            style={{ background: 'var(--hero-blob2)' }} />
        </div>
        <div className="max-w-3xl mx-auto px-6 text-center relative">
          <h2 className="text-3xl font-bold text-white mb-3 tracking-tight">
            Ready to transform your hiring?
          </h2>
          <p className="text-white/65 mb-8 text-base max-w-lg mx-auto leading-relaxed">
            Join RecruitAI today and let AI do the heavy lifting.
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            {dashPath ? (
              <GradientBtn to={dashPath}>Go to Dashboard <ArrowRight size={16} /></GradientBtn>
            ) : (
              <>
                <GradientBtn to="/register">Create Free Account <ArrowRight size={16} /></GradientBtn>
                <Link to="/about"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-medium text-sm border border-white/30 text-white/85 hover:bg-white/10 hover:border-white/50 transition-all duration-200">
                  Learn More
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ══ FOOTER ════════════════════════════════════════════════════════════ */}
      <footer className="py-8 text-white/50" style={{ background: 'var(--footer-bg)' }}>
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Briefcase size={12} className="text-white" />
            </div>
            <span className="font-semibold text-white/70">RecruitAI</span>
          </div>
          <p>© {new Date().getFullYear()} RecruitAI. AI-Driven Recruitment Platform.</p>
          <div className="flex gap-5">
            <Link to="/about" className="hover:text-white transition-colors">About</Link>
            <Link to="/jobs" className="hover:text-white transition-colors">Jobs</Link>
            <Link to="/login" className="hover:text-white transition-colors">Login</Link>
          </div>
        </div>
      </footer>

    </div>
  );
}
