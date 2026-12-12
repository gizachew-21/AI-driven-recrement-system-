import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../utils/api';
import toast from 'react-hot-toast';
import {
  X, LayoutDashboard, ClipboardList, Plus, FlaskConical,
  Sparkles, User, Calendar, DollarSign, Users, Briefcase,
} from 'lucide-react';
import DashboardLayout, { NavItem } from '../components/DashboardLayout';

const sidebarItems: NavItem[] = [
  { label: 'Dashboard',    path: '/hr',              icon: <LayoutDashboard size={18} /> },
  { label: 'Applications', path: '/hr/applications', icon: <ClipboardList size={18} /> },
  { label: 'Post Job',     path: '/hr/jobs/new',     icon: <Plus size={18} /> },
  { label: 'AI Analysis',  path: '/hr/ai-analysis',  icon: <Sparkles size={18} /> },
  { label: 'Evaluation',   path: '/hr/evaluation',   icon: <FlaskConical size={18} /> },
  { label: 'Profile',      path: '/hr/profile',      icon: <User size={18} /> },
];

const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500';
const labelCls = 'block text-sm font-medium text-gray-700 mb-1';

export default function JobForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({
    title:            '',
    companyName:      '',
    description:      '',
    qualifications:   '',
    location:         'Remote',
    experienceLevel:  'mid',
    isActive:         true as boolean,
    // New fields
    applicationDeadline: '',
    salaryMin:        '',
    salaryMax:        '',
    salaryCurrency:   'ETB',
    genderPreference: 'any',
    numberOfOpenings: '1',
  });

  const [skillInput, setSkillInput] = useState('');
  const [skills, setSkills]         = useState<string[]>([]);
  const [eligibility, setEligibility] = useState({
    graduationYearMin: '',
    graduationYearMax: '',
    ageMin: '',
    ageMax: '',
    minimumEducation: 'none',
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/jobs/${id}`).then(({ data }) => {
      setForm({
        title:           data.title,
        companyName:     data.companyName || '',
        description:     data.description,
        qualifications:  data.qualifications || '',
        location:        data.location,
        experienceLevel: data.experienceLevel,
        isActive:        data.isActive,
        applicationDeadline: data.applicationDeadline
          ? new Date(data.applicationDeadline).toISOString().split('T')[0]
          : '',
        salaryMin:       data.salary?.min  ?? '',
        salaryMax:       data.salary?.max  ?? '',
        salaryCurrency:  data.salary?.currency ?? 'ETB',
        genderPreference: data.genderPreference ?? 'any',
        numberOfOpenings: String(data.numberOfOpenings ?? 1),
      });
      setSkills(data.requiredSkills || []);
      if (data.eligibilityCriteria) {
        setEligibility({
          graduationYearMin: data.eligibilityCriteria.graduationYearMin ?? '',
          graduationYearMax: data.eligibilityCriteria.graduationYearMax ?? '',
          ageMin:            data.eligibilityCriteria.ageMin ?? '',
          ageMax:            data.eligibilityCriteria.ageMax ?? '',
          minimumEducation:  data.eligibilityCriteria.minimumEducation ?? 'none',
        });
      }
    });
  }, [id]);

  const addSkill = () => {
    const s = skillInput.trim();
    if (s && !skills.includes(s)) { setSkills([...skills, s]); setSkillInput(''); }
  };
  const removeSkill = (s: string) => setSkills(skills.filter((sk) => sk !== s));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Skills are now optional — AI will auto-extract from description if empty

    const gradMin = eligibility.graduationYearMin ? Number(eligibility.graduationYearMin) : null;
    const gradMax = eligibility.graduationYearMax ? Number(eligibility.graduationYearMax) : null;
    const ageMin  = eligibility.ageMin  ? Number(eligibility.ageMin)  : null;
    const ageMax  = eligibility.ageMax  ? Number(eligibility.ageMax)  : null;
    const salMin  = form.salaryMin  ? Number(form.salaryMin)  : null;
    const salMax  = form.salaryMax  ? Number(form.salaryMax)  : null;
    const openings = form.numberOfOpenings ? Number(form.numberOfOpenings) : 1;

    if (gradMin && gradMax && gradMin > gradMax)
      return toast.error('Graduation year min cannot be greater than max');
    if (ageMin && ageMax && ageMin > ageMax)
      return toast.error('Age min cannot be greater than max');
    if (salMin && salMax && salMin > salMax)
      return toast.error('Min salary cannot be greater than max salary');
    if (openings < 1)
      return toast.error('Number of openings must be at least 1');
    if (!form.applicationDeadline)
      return toast.error('Application deadline is required');

    setLoading(true);
    try {
      const payload = {
        title:           form.title,
        companyName:     form.companyName,
        description:     form.description,
        qualifications:  form.qualifications,
        location:        form.location,
        experienceLevel: form.experienceLevel,
        isActive:        form.isActive,
        applicationDeadline: form.applicationDeadline || null,
        salary: { min: salMin, max: salMax, currency: form.salaryCurrency },
        genderPreference: form.genderPreference,
        numberOfOpenings: openings,
        requiredSkills: skills,
        eligibilityCriteria: { graduationYearMin: gradMin, graduationYearMax: gradMax, ageMin, ageMax, minimumEducation: eligibility.minimumEducation || 'none' },
      };

      if (isEdit) {
        await api.put(`/jobs/${id}`, payload);
        toast.success('Job updated');
      } else {
        await api.post('/jobs', payload);
        toast.success('Job posted');
      }
      navigate('/hr/jobs');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const f = (key: keyof typeof form) => ({
    value: form[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm({ ...form, [key]: e.target.value }),
  });

  return (
    <DashboardLayout
      title={isEdit ? 'Edit Job' : 'Post New Job'}
      subtitle="Fill in the job details below"
      navItems={sidebarItems}
      accentColor="bg-[#1e2a4a]"
      profilePath="/hr/profile"
    >
      <div className="max-w-2xl mx-auto">
        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm p-6 space-y-5">

          {/* ── Title ── */}
          <div>
            <label className={labelCls}>Job Title *</label>
            <input required {...f('title')} className={inputCls} placeholder="e.g. Senior React Developer" />
          </div>

          {/* ── Company Name ── */}
          <div>
            <label className={labelCls}>Company Name</label>
            <input {...f('companyName')} className={inputCls} placeholder="e.g. Ethio Telecom, Safaricom, Google" />
          </div>

          {/* ── Description ── */}
          <div>
            <label className={labelCls}>Description *</label>
            <textarea required rows={4} {...f('description')}
              className={`${inputCls} resize-none`}
              placeholder="Describe the role and responsibilities..." />
          </div>

          {/* ── Experience + Location ── */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Experience Level</label>
              <select {...f('experienceLevel')} className={inputCls}>
                <option value="entry">Entry</option>
                <option value="mid">Mid</option>
                <option value="senior">Senior</option>
                <option value="lead">Lead</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Location</label>
              <input {...f('location')} className={inputCls} placeholder="Remote / Addis Ababa" />
            </div>
          </div>

          {/* ── Qualifications ── */}
          <div>
            <label className={labelCls}>Qualifications</label>
            <textarea rows={2} {...f('qualifications')}
              className={`${inputCls} resize-none`}
              placeholder="BSc in Computer Science or related field..." />
          </div>

          {/* ── Required Skills ── */}
          <div>
            <label className={`${labelCls} mb-1 flex items-center gap-1.5`}>
              <Sparkles size={13} className="text-indigo-400" />
              Required Skills
              <span className="font-normal text-gray-400 text-xs">(Optional)</span>
            </label>
            <p className="text-xs text-indigo-500 bg-indigo-50 border border-indigo-100 rounded-lg px-3 py-2 mb-2 flex items-start gap-1.5">
              <Sparkles size={11} className="mt-0.5 shrink-0" />
              Leave empty and our AI will automatically extract skills from your job description.
            </p>
            <div className="flex gap-2 mb-2">
              <input
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                className={inputCls}
                placeholder="Type a skill and press Enter, or leave empty for AI extraction"
              />
              <button type="button" onClick={addSkill}
                className="bg-indigo-100 text-indigo-700 px-4 py-2 rounded-lg hover:bg-indigo-200 transition-colors text-sm font-medium">
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {skills.map((s) => (
                <span key={s} className="flex items-center gap-1 bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full text-sm">
                  {s}
                  <button type="button" onClick={() => removeSkill(s)} className="hover:text-red-500"><X size={12} /></button>
                </span>
              ))}
            </div>
          </div>

          {/* ══ NEW FIELDS ══════════════════════════════════════════════════ */}

          {/* ── Application Deadline ── */}
          <div>
            <label className={`${labelCls} flex items-center gap-1.5`}>
              <Calendar size={14} className="text-indigo-500" /> Application Deadline *
            </label>
            <input
              type="date"
              required
              {...f('applicationDeadline')}
              min={new Date().toISOString().split('T')[0]}
              className={inputCls}
            />
            <p className="text-xs text-gray-400 mt-1">
              Applications will be closed after this date.
            </p>
          </div>

          {/* ── Salary Range ── */}
          <div>
            <label className={`${labelCls} flex items-center gap-1.5`}>
              <DollarSign size={14} className="text-indigo-500" /> Salary Range
            </label>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] text-gray-500 mb-1 block">Min</label>
                <input
                  type="number" min="0"
                  {...f('salaryMin')}
                  className={inputCls}
                  placeholder="e.g. 15000"
                />
              </div>
              <div>
                <label className="text-[11px] text-gray-500 mb-1 block">Max</label>
                <input
                  type="number" min="0"
                  {...f('salaryMax')}
                  className={inputCls}
                  placeholder="e.g. 30000"
                />
              </div>
              <div>
                <label className="text-[11px] text-gray-500 mb-1 block">Currency</label>
                <select {...f('salaryCurrency')} className={inputCls}>
                  <option value="ETB">ETB</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                </select>
              </div>
            </div>
            <p className="text-xs text-gray-400 mt-1">Leave blank to show "Negotiable".</p>
          </div>

          {/* ── Gender Preference + Number of Openings ── */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`${labelCls} flex items-center gap-1.5`}>
                <Users size={14} className="text-indigo-500" /> Gender Preference
              </label>
              <select {...f('genderPreference')} className={inputCls}>
                <option value="any">Any / Both</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div>
              <label className={`${labelCls} flex items-center gap-1.5`}>
                <Briefcase size={14} className="text-indigo-500" /> Number of Openings
              </label>
              <input
                type="number" min="1"
                {...f('numberOfOpenings')}
                className={inputCls}
                placeholder="e.g. 3"
              />
            </div>
          </div>

          {/* ══ END NEW FIELDS ══════════════════════════════════════════════ */}

          {/* ── Active toggle (edit only) ── */}
          {isEdit && (
            <div className="flex items-center gap-2">
              <input
                type="checkbox" id="isActive"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="rounded"
              />
              <label htmlFor="isActive" className="text-sm text-gray-700">Active (visible to candidates)</label>
            </div>
          )}

          {/* ── Eligibility Criteria ── */}
          <div className="border border-amber-200 bg-amber-50 rounded-xl p-4 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-amber-800 mb-0.5">
                Eligibility Criteria <span className="font-normal text-amber-600">(optional)</span>
              </h3>
              <p className="text-xs text-amber-600">
                Candidates who don't meet these criteria will be <strong>automatically disqualified</strong> regardless of skill match.
              </p>
            </div>

            {/* ── Minimum Education ── */}
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Minimum Education Level</label>
              <select
                value={eligibility.minimumEducation}
                onChange={(e) => setEligibility({ ...eligibility, minimumEducation: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                <option value="none">No requirement</option>
                <option value="certificate">Certificate</option>
                <option value="diploma">Diploma</option>
                <option value="degree">Bachelor's Degree</option>
                <option value="masters">Master's Degree</option>
                <option value="phd">PhD / Doctorate</option>
              </select>
              <p className="text-[11px] text-amber-600 mt-1">
                Candidates with a lower qualification will be disqualified even if they have all required skills.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Graduation Year Range</label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-gray-500 mb-1 block">From (min)</label>
                  <input type="number" min="1990" max="2030"
                    value={eligibility.graduationYearMin}
                    onChange={(e) => setEligibility({ ...eligibility, graduationYearMin: e.target.value })}
                    placeholder="e.g. 2020"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400" />
                </div>
                <div>
                  <label className="text-[11px] text-gray-500 mb-1 block">To (max)</label>
                  <input type="number" min="1990" max="2030"
                    value={eligibility.graduationYearMax}
                    onChange={(e) => setEligibility({ ...eligibility, graduationYearMax: e.target.value })}
                    placeholder="e.g. 2024"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400" />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Age Range</label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-gray-500 mb-1 block">Min age</label>
                  <input type="number" min="16" max="80"
                    value={eligibility.ageMin}
                    onChange={(e) => setEligibility({ ...eligibility, ageMin: e.target.value })}
                    placeholder="e.g. 22"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400" />
                </div>
                <div>
                  <label className="text-[11px] text-gray-500 mb-1 block">Max age</label>
                  <input type="number" min="16" max="80"
                    value={eligibility.ageMax}
                    onChange={(e) => setEligibility({ ...eligibility, ageMax: e.target.value })}
                    placeholder="e.g. 35"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400" />
                </div>
              </div>
            </div>
          </div>

          {/* ── Submit ── */}
          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={loading}
              className="flex-1 bg-indigo-600 text-white py-2.5 rounded-lg font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors">
              {loading ? 'Saving...' : isEdit ? 'Update Job' : 'Post Job'}
            </button>
            <button type="button" onClick={() => navigate('/hr/jobs')}
              className="px-4 py-2.5 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
