import { useState, useRef, useEffect } from 'react';
import api from '../utils/api';
import toast from 'react-hot-toast';
import {
  Upload, FileText, CheckCircle, Briefcase,
  GraduationCap, User, Sparkles, Clock,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import { candidateSidebarItems } from './CandidateDashboard';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Education {
  degree: string;
  field: string;
  institution: string;
}

interface Resume {
  fileUrl: string;
  fileName: string;
  extractedSkills: string[];
  summary: string;
  experienceLevel: string;
  totalYearsExp: number | null;
  roles: string[];
  education: Education[];
  updatedAt: string;
}

// ─── Upload progress steps (Phase 2 Item 7) ──────────────────────────────────

const STEPS = [
  { label: 'Reading file',           duration: 600  },
  { label: 'Extracting text',        duration: 800  },
  { label: 'Detecting skills',       duration: 1000 },
  { label: 'Analysing experience',   duration: 900  },
  { label: 'Generating AI summary',  duration: 700  },
];

function UploadProgress({ step }: { step: number }) {
  const total = STEPS.length;
  const pct   = Math.round(((step + 1) / total) * 100);

  return (
    <div className="bg-white border border-emerald-100 rounded-2xl p-6 mb-6 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-semibold text-gray-700">
          {step < total ? STEPS[step].label : 'Done!'}
        </span>
        <span className="text-xs font-bold text-emerald-600">{Math.min(pct, 100)}%</span>
      </div>

      {/* Progress bar */}
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-4">
        <div
          className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full transition-all duration-500"
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>

      {/* Step dots */}
      <div className="flex items-center gap-2">
        {STEPS.map((s, i) => (
          <div key={i} className="flex items-center gap-2 flex-1">
            <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 transition-colors ${
              i < step  ? 'bg-emerald-500 text-white' :
              i === step ? 'bg-emerald-100 text-emerald-700 ring-2 ring-emerald-400 animate-pulse' :
                           'bg-gray-100 text-gray-400'
            }`}>
              {i < step ? '✓' : i + 1}
            </div>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-0.5 rounded-full transition-colors ${i < step ? 'bg-emerald-400' : 'bg-gray-100'}`} />
            )}
          </div>
        ))}
      </div>

      <p className="text-xs text-gray-400 mt-3 text-center">
        AI is analysing your resume — this takes a few seconds…
      </p>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ResumeUpload() {
  const [resume, setResume]     = useState<Resume | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStep, setUploadStep] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const stepTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api.get('/resume/me').then(({ data }) => setResume(data)).catch(() => {});
    return () => { if (stepTimer.current) clearTimeout(stepTimer.current); };
  }, []);

  /** Advance through the visual steps while the real upload is in-flight */
  const runStepAnimation = (stepIndex: number) => {
    if (stepIndex >= STEPS.length - 1) return;
    stepTimer.current = setTimeout(() => {
      setUploadStep(stepIndex + 1);
      runStepAnimation(stepIndex + 1);
    }, STEPS[stepIndex].duration);
  };

  const handleUpload = async (file: File) => {
    if (!file) return;
    const allowed = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    if (!allowed.includes(file.type)) {
      toast.error('Only PDF or DOCX files are allowed');
      return;
    }

    const formData = new FormData();
    formData.append('resume', file);

    setUploading(true);
    setUploadStep(0);
    runStepAnimation(0);

    try {
      const { data } = await api.post('/resume/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadStep(STEPS.length); // mark complete
      setResume(data);
      toast.success('Resume uploaded and analysed!');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Upload failed';
      toast.error(msg);
    } finally {
      if (stepTimer.current) clearTimeout(stepTimer.current);
      setUploading(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  };

  return (
    <DashboardLayout
      title="My Resume"
      subtitle="Upload and manage your resume"
      navItems={candidateSidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/candidate/profile"
    >
      <div className="max-w-2xl mx-auto">

        {/* ── Upload Zone ── */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => !uploading && fileRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-10 text-center transition-colors mb-6 ${
            uploading
              ? 'border-emerald-300 bg-emerald-50 cursor-not-allowed'
              : dragOver
              ? 'border-emerald-500 bg-emerald-50 cursor-copy'
              : 'border-gray-300 hover:border-emerald-400 hover:bg-gray-50 cursor-pointer'
          }`}
        >
          <Upload size={40} className={`mx-auto mb-3 ${uploading ? 'text-emerald-300' : 'text-emerald-500'}`} />
          <p className="font-medium text-gray-700">
            {uploading ? 'Processing…' : 'Drag & drop your resume here'}
          </p>
          <p className="text-sm text-gray-400 mt-1">
            {uploading ? 'Please wait while AI analyses your resume' : 'or click to browse — PDF or DOCX, max 5 MB'}
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.doc,.docx"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
          />
        </div>

        {/* ── Step-by-step progress animation ── */}
        {uploading && <UploadProgress step={uploadStep} />}

        {/* ── Current Resume card ── */}
        {resume && !uploading && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5">

            {/* File header */}
            <div className="flex items-center gap-3">
              <FileText size={20} className="text-emerald-600 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-800 truncate">{resume.fileName}</p>
                <p className="text-xs text-gray-400">
                  Last updated: {new Date(resume.updatedAt).toLocaleDateString()}
                </p>
              </div>
              <CheckCircle size={18} className="text-emerald-500 shrink-0" />
            </div>

            {/* Experience level + years */}
            {(resume.experienceLevel || resume.totalYearsExp !== null) && (
              <div className="flex items-center gap-3 flex-wrap">
                {resume.experienceLevel && (
                  <span className="inline-flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold px-3 py-1 rounded-full capitalize">
                    <User size={11} /> {resume.experienceLevel} level
                  </span>
                )}
                {resume.totalYearsExp !== null && (
                  <span className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 text-slate-600 text-xs font-semibold px-3 py-1 rounded-full">
                    <Clock size={11} /> ~{resume.totalYearsExp} yr{resume.totalYearsExp !== 1 ? 's' : ''} experience
                  </span>
                )}
              </div>
            )}

            {/* Roles */}
            {resume.roles?.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <Briefcase size={12} /> Detected Roles
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {resume.roles.map((r) => (
                    <span key={r} className="bg-gray-50 border border-gray-200 text-gray-700 text-xs px-2.5 py-1 rounded-full capitalize">
                      {r}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Education */}
            {resume.education?.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <GraduationCap size={12} /> Education
                </h3>
                <div className="space-y-1.5">
                  {resume.education.map((e, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-gray-700">
                      <span className="font-semibold text-indigo-600 shrink-0">{e.degree}</span>
                      {e.field && <span className="text-gray-500">in {e.field}</span>}
                      {e.institution && <span className="text-gray-400">— {e.institution}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* AI Summary */}
            {resume.summary && (
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <Sparkles size={12} /> AI Summary
                </h3>
                <p className="text-sm text-gray-600 bg-gray-50 rounded-xl p-3 leading-relaxed">
                  {resume.summary}
                </p>
              </div>
            )}

            {/* Extracted Skills */}
            {resume.extractedSkills?.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Extracted Skills ({resume.extractedSkills.length})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {resume.extractedSkills.map((s) => (
                    <span key={s} className="bg-emerald-50 text-emerald-700 text-xs px-2.5 py-1 rounded-full border border-emerald-100">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
