import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { MapPin, Briefcase, CheckCircle, AlertTriangle, GraduationCap, Calendar, DollarSign, Users, Hash, Upload, X, FileText } from 'lucide-react';

interface EligibilityCriteria {
  graduationYearMin: number | null;
  graduationYearMax: number | null;
  ageMin: number | null;
  ageMax: number | null;
  minimumEducation?: string | null;
}

interface Job {
  _id: string;
  title: string;
  companyName?: string;
  description: string;
  requiredSkills: string[];
  experienceLevel: string;
  qualifications: string;
  location: string;
  createdAt: string;
  applicationDeadline?: string | null;
  salary?: { min: number | null; max: number | null; currency: string };
  genderPreference?: string;
  numberOfOpenings?: number;
  eligibilityCriteria?: EligibilityCriteria;
}

function calculateAge(dob: string): number {
  const today = new Date();
  const birth = new Date(dob);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
}

export default function JobDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [job, setJob] = useState<Job | null>(null);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [eligibilityFailures, setEligibilityFailures] = useState<string[]>([]);

  // ── CV upload modal state ─────────────────────────────────────────────────
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvError, setCvError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Candidate's own eligibility data (fetched from /auth/me)
  const [candidateDob, setCandidateDob] = useState<string | null>(null);
  const [candidateGradYear, setCandidateGradYear] = useState<number | null>(null);
  const [candidateEducation, setCandidateEducation] = useState<string>('none');
  const [eligibilityChecked, setEligibilityChecked] = useState(false);

  const EDUCATION_LEVELS = ['none', 'certificate', 'diploma', 'degree', 'masters', 'phd'];
  const EDUCATION_LABELS: Record<string, string> = {
    none: 'Not specified', certificate: 'Certificate', diploma: 'Diploma',
    degree: "Bachelor's Degree", masters: "Master's Degree", phd: 'PhD / Doctorate',
  };

  useEffect(() => {
    api.get(`/jobs/${id}`).then(({ data }) => setJob(data)).catch(() => navigate('/jobs'));
  }, [id]);

  // Once job is loaded and user is a candidate, check eligibility client-side for preview
  useEffect(() => {
    if (!job || user?.role !== 'candidate') return;
    api.get('/auth/me').then(({ data }) => {
      const u = data.user;
      setCandidateDob(u.dateOfBirth || null);
      setCandidateGradYear(u.graduationYear || null);
      setCandidateEducation(u.educationLevel || 'none');

      const c = job.eligibilityCriteria;
      if (!c) { setEligibilityChecked(true); return; }

      const failures: string[] = [];
      const { graduationYearMin, graduationYearMax, ageMin, ageMax, minimumEducation } = c;

      // ── Education level check ──────────────────────────────────────────
      if (minimumEducation && minimumEducation !== 'none') {
        const candidateIdx = EDUCATION_LEVELS.indexOf(u.educationLevel || 'none');
        const requiredIdx  = EDUCATION_LEVELS.indexOf(minimumEducation);
        if (candidateIdx < requiredIdx) {
          const reqLabel = EDUCATION_LABELS[minimumEducation] || minimumEducation;
          const canLabel = EDUCATION_LABELS[u.educationLevel || 'none'] || 'Not specified';
          failures.push(
            u.educationLevel === 'none' || !u.educationLevel
              ? `This job requires a minimum of ${reqLabel}. Please add your education level in your profile.`
              : `This job requires a minimum of ${reqLabel}. Your current level (${canLabel}) does not meet this requirement.`
          );
        }
      }

      if (graduationYearMin != null || graduationYearMax != null) {
        if (!u.graduationYear) {
          failures.push(`This job requires graduation ${graduationYearMin && graduationYearMax ? `between ${graduationYearMin}–${graduationYearMax}` : graduationYearMin ? `in ${graduationYearMin} or later` : `in ${graduationYearMax} or earlier`}. Please add your graduation year in your profile.`);
        } else {
          if (graduationYearMin && u.graduationYear < graduationYearMin)
            failures.push(`You graduated in ${u.graduationYear}, but this job requires graduation in ${graduationYearMin} or later.`);
          if (graduationYearMax && u.graduationYear > graduationYearMax)
            failures.push(`You graduated in ${u.graduationYear}, but this job only accepts candidates who graduated in ${graduationYearMax} or earlier.`);
        }
      }

      if (ageMin != null || ageMax != null) {
        if (!u.dateOfBirth) {
          failures.push(`This job has an age requirement (${ageMin && ageMax ? `${ageMin}–${ageMax}` : ageMin ? `min ${ageMin}` : `max ${ageMax}`} years). Please add your date of birth in your profile.`);
        } else {
          const age = calculateAge(u.dateOfBirth);
          if (ageMin && age < ageMin) failures.push(`Your age (${age}) is below the minimum required age of ${ageMin}.`);
          if (ageMax && age > ageMax) failures.push(`Your age (${age}) exceeds the maximum allowed age of ${ageMax}.`);
        }
      }

      setEligibilityFailures(failures);
      setEligibilityChecked(true);
    }).catch(() => setEligibilityChecked(true));
  }, [job, user]);

  // Step 1: open the modal (eligibility already checked client-side)
  const handleApplyClick = () => {
    if (!user) return navigate('/login');
    setCvFile(null);
    setCvError('');
    setShowApplyModal(true);
  };

  // Step 2: submit the modal form with the job-specific CV
  const handleApply = async () => {
    if (!cvFile) { setCvError('Please select your CV file before submitting.'); return; }
    setApplying(true);
    setCvError('');
    try {
      const formData = new FormData();
      // jobId must be appended before the file so the backend receives it
      // in req.body before Multer processes the file stream.
      formData.append('jobId', id!);
      formData.append('cv', cvFile);

      await api.post('/applications/apply', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setApplied(true);
      setShowApplyModal(false);
      toast.success('Application submitted successfully!');
    } catch (err: unknown) {
      const errData = (err as { response?: { data?: { message?: string; eligibilityFailures?: string[]; disqualified?: boolean } } })?.response?.data;
      if (errData?.disqualified && errData.eligibilityFailures) {
        setEligibilityFailures(errData.eligibilityFailures);
        setShowApplyModal(false);
        toast.error('You do not meet the eligibility criteria for this job.');
      } else {
        setCvError(errData?.message || 'Application failed. Please try again.');
      }
    } finally {
      setApplying(false);
    }
  };

  if (!job) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" /></div>;

  const c = job.eligibilityCriteria;
  const hasEligibilityCriteria = c && (c.graduationYearMin != null || c.graduationYearMax != null || c.ageMin != null || c.ageMax != null || (c.minimumEducation && c.minimumEducation !== 'none'));
  const isDisqualified = eligibilityChecked && eligibilityFailures.length > 0;
  const deadlinePassed = job.applicationDeadline ? new Date(job.applicationDeadline) < new Date() : false;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="rounded-2xl shadow-sm p-8 transition-colors duration-300"
        style={{ background: 'var(--bg-card)', border: '1px solid var(--card-border)' }}>
        <h1 className="text-3xl font-bold mb-1 transition-colors duration-300" style={{ color: 'var(--text-primary)' }}>{job.title}</h1>
        {job.companyName && (
          <p className="text-base font-semibold text-indigo-600 mb-3 flex items-center gap-1.5">
            <Briefcase size={15} className="text-indigo-400" /> {job.companyName}
          </p>
        )}
        <div className="flex items-center gap-4 text-sm mb-4 flex-wrap transition-colors duration-300" style={{ color: 'var(--text-muted)' }}>
          <span className="flex items-center gap-1"><MapPin size={14} />{job.location}</span>
          <span className="flex items-center gap-1"><Briefcase size={14} />{job.experienceLevel} level</span>
          {job.numberOfOpenings && job.numberOfOpenings > 0 && (
            <span className="flex items-center gap-1"><Hash size={14} />{job.numberOfOpenings} opening{job.numberOfOpenings !== 1 ? 's' : ''}</span>
          )}
          {job.genderPreference && job.genderPreference !== 'any' && (
            <span className="flex items-center gap-1 capitalize"><Users size={14} />{job.genderPreference} only</span>
          )}
        </div>

        {/* ── Key info: labeled rows like "Deadline: June 6, 2026" ── */}
        <div className="mb-6 space-y-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
          {/* Salary */}
          <p>
            <span className="font-medium" style={{ color: 'var(--text-primary)' }}>Salary: </span>
            {(job.salary?.min || job.salary?.max)
              ? (job.salary!.min && job.salary!.max
                  ? `${job.salary!.currency} ${job.salary!.min.toLocaleString()} – ${job.salary!.max.toLocaleString()}`
                  : job.salary!.min
                    ? `From ${job.salary!.currency} ${job.salary!.min.toLocaleString()}`
                    : `Up to ${job.salary!.currency} ${job.salary!.max!.toLocaleString()}`)
              : 'Negotiable'}
          </p>

          {/* Deadline — only show if set */}
          {job.applicationDeadline && (
            <p>
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>Deadline: </span>
              {(() => {
                const d = new Date(job.applicationDeadline);
                const passed = d < new Date();
                const label = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
                return passed
                  ? <span className="text-red-500 font-semibold">{label} (Closed)</span>
                  : <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{label}</span>;
              })()}
            </p>
          )}

          {/* Vacancies */}
          {job.numberOfOpenings && job.numberOfOpenings > 0 && (
            <p>
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>Vacancies: </span>
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{job.numberOfOpenings}</span>
            </p>
          )}

          {/* Gender preference */}
          {job.genderPreference && job.genderPreference !== 'any' && (
            <p className="capitalize">
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>Applicants Needed: </span>
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{job.genderPreference}</span>
            </p>
          )}
        </div>

        {/* ── Eligibility criteria notice ── */}
        {hasEligibilityCriteria && (
          <div className="mb-6 border border-amber-200 bg-amber-50 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-amber-800 mb-2 flex items-center gap-2">
              <AlertTriangle size={14} /> Eligibility Requirements
            </h3>
            <div className="space-y-1.5 text-xs text-amber-700">
              {c!.minimumEducation && c!.minimumEducation !== 'none' && (
                <p className="flex items-center gap-1.5">
                  <GraduationCap size={12} />
                  Minimum education: <strong>{
                    { certificate: 'Certificate', diploma: 'Diploma', degree: "Bachelor's Degree", masters: "Master's Degree", phd: 'PhD / Doctorate' }[c!.minimumEducation] || c!.minimumEducation
                  }</strong>
                </p>
              )}
              {(c!.graduationYearMin != null || c!.graduationYearMax != null) && (
                <p className="flex items-center gap-1.5">
                  <GraduationCap size={12} />
                  Graduation year: {c!.graduationYearMin && c!.graduationYearMax
                    ? `${c!.graduationYearMin} – ${c!.graduationYearMax}`
                    : c!.graduationYearMin ? `${c!.graduationYearMin} or later`
                      : `${c!.graduationYearMax} or earlier`}
                </p>
              )}
              {(c!.ageMin != null || c!.ageMax != null) && (
                <p className="flex items-center gap-1.5">
                  <Calendar size={12} />
                  Age: {c!.ageMin && c!.ageMax ? `${c!.ageMin}–${c!.ageMax} years`
                    : c!.ageMin ? `minimum ${c!.ageMin} years`
                      : `maximum ${c!.ageMax} years`}
                </p>
              )}
            </div>
          </div>
        )}

        {/* ── Disqualification warning ── */}
        {isDisqualified && (
          <div className="mb-6 border border-red-200 bg-red-50 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-red-700 mb-2 flex items-center gap-2">
              <AlertTriangle size={14} /> You do not meet the eligibility criteria
            </h3>
            <ul className="space-y-1">
              {eligibilityFailures.map((r, i) => (
                <li key={i} className="text-xs text-red-600 flex items-start gap-1.5">
                  <span className="mt-0.5">•</span> {r}
                </li>
              ))}
            </ul>
            {user?.role === 'candidate' && (
              <Link to="/candidate/profile" className="inline-block mt-3 text-xs text-red-700 underline font-medium">
                Update your profile →
              </Link>
            )}
          </div>
        )}

        <div className="mb-6">
          <h2 className="font-semibold mb-2 transition-colors duration-300" style={{ color: 'var(--text-primary)' }}>Job Description</h2>
          <p className="whitespace-pre-line transition-colors duration-300" style={{ color: 'var(--text-muted)' }}>{job.description}</p>
        </div>

        {job.qualifications && (
          <div className="mb-6">
            <h2 className="font-semibold mb-2 transition-colors duration-300" style={{ color: 'var(--text-primary)' }}>Qualifications</h2>
            <p className="transition-colors duration-300" style={{ color: 'var(--text-muted)' }}>{job.qualifications}</p>
          </div>
        )}

        <div className="mb-8">
          <h2 className="font-semibold mb-3 transition-colors duration-300" style={{ color: 'var(--text-primary)' }}>Required Skills</h2>
          <div className="flex flex-wrap gap-2">
            {job.requiredSkills.map((s) => (
              <span key={s} className="px-3 py-1 rounded-full text-sm font-medium transition-colors duration-300"
                style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{s}</span>
            ))}
          </div>
        </div>

        {user?.role === 'candidate' && (
          <>
            {deadlinePassed && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600 flex items-center gap-2">
                <Calendar size={14} /> The application deadline for this job has passed.
              </div>
            )}
            <button
              onClick={handleApplyClick}
              disabled={applied || isDisqualified || deadlinePassed}
              title={
                deadlinePassed ? 'Application deadline has passed'
                  : isDisqualified ? 'You do not meet the eligibility criteria'
                    : undefined
              }
              className={`w-full py-3 rounded-xl font-semibold transition-colors flex items-center justify-center gap-2 ${isDisqualified || deadlinePassed
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  : 'text-white hover:opacity-90 disabled:opacity-60'
                }`}
              style={!(isDisqualified || deadlinePassed) ? { background: 'var(--btn-gradient)' } : {}}
            >
              {applied
                ? <><CheckCircle size={18} /> Applied</>
                : deadlinePassed
                  ? 'Deadline Passed'
                  : isDisqualified
                    ? 'Not Eligible to Apply'
                    : <><Upload size={18} /> Apply with CV</>}
            </button>
          </>
        )}

        {!user && (
          <p className="text-center text-sm transition-colors duration-300" style={{ color: 'var(--text-muted)' }}>
            <a href="/login" className="font-medium hover:underline transition-colors duration-300" style={{ color: 'var(--accent)' }}>Sign in</a> to apply for this position.
          </p>
        )}
      </div>

      {/* ── CV Upload Modal ─────────────────────────────────────────────────── */}
      {showApplyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.5)' }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowApplyModal(false); }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 relative animate-in fade-in zoom-in-95 duration-200">
            {/* Close */}
            <button
              onClick={() => setShowApplyModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-gray-100 transition-colors text-gray-400"
            >
              <X size={18} />
            </button>

            <h2 className="text-lg font-bold text-gray-800 mb-1">Apply for {job?.title}</h2>
            <p className="text-sm text-gray-500 mb-5">
              Upload the CV you want to use for <span className="font-semibold text-indigo-600">{job?.companyName || 'this position'}</span>.
              This file is saved independently — updating your profile CV later won't affect this application.
            </p>

            {/* Drop zone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files[0];
                if (file) { setCvFile(file); setCvError(''); }
              }}
              className="border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors hover:border-indigo-400 hover:bg-indigo-50/30"
              style={{ borderColor: cvFile ? '#6366f1' : '#d1d5db' }}
            >
              {cvFile ? (
                <div className="flex items-center justify-center gap-3">
                  <FileText size={24} className="text-indigo-500 shrink-0" />
                  <div className="text-left">
                    <p className="text-sm font-semibold text-gray-800 truncate max-w-[220px]">{cvFile.name}</p>
                    <p className="text-xs text-gray-400">{(cvFile.size / 1024).toFixed(0)} KB</p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); setCvFile(null); }}
                    className="ml-auto p-1 rounded-full hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <>
                  <Upload size={28} className="mx-auto mb-2 text-gray-300" />
                  <p className="text-sm font-medium text-gray-600">Click or drag & drop your CV here</p>
                  <p className="text-xs text-gray-400 mt-1">PDF or DOCX · max 5 MB</p>
                </>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) { setCvFile(file); setCvError(''); }
              }}
            />

            {cvError && (
              <p className="mt-3 text-xs text-red-600 flex items-center gap-1.5">
                <AlertTriangle size={13} /> {cvError}
              </p>
            )}

            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setShowApplyModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleApply}
                disabled={applying || !cvFile}
                className="flex-1 py-2.5 rounded-xl text-white text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                style={{ background: 'var(--btn-gradient, #4f46e5)' }}
              >
                {applying
                  ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Submitting...</>
                  : <><CheckCircle size={16} /> Submit Application</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
