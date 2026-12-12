const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    companyName: { type: String, trim: true, default: '' },
    description: { type: String, required: true },
    requiredSkills: [{ type: String, trim: true }],
    experienceLevel: {
      type: String,
      enum: ['entry', 'mid', 'senior', 'lead'],
      default: 'mid',
    },
    qualifications: { type: String },
    location: { type: String, default: 'Remote' },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // ── New professional fields ────────────────────────────────────────────
    applicationDeadline: { type: Date, default: null },
    salary: {
      min:      { type: Number, default: null },
      max:      { type: Number, default: null },
      currency: { type: String, default: 'ETB', enum: ['ETB', 'USD', 'EUR', 'GBP'] },
    },
    genderPreference: {
      type: String,
      enum: ['any', 'male', 'female'],
      default: 'any',
    },
    numberOfOpenings: { type: Number, default: 1, min: 1 },

    // ── Hard eligibility criteria (knockout filters) ──────────────────────
    jobCategory: { type: String, enum: ['Software Engineering', 'IT', 'Healthcare', 'Finance', 'Other'], default: 'Other' },
    eligibilityCriteria: {
      graduationYearMin: { type: Number, default: null },
      graduationYearMax: { type: Number, default: null },
      ageMin:            { type: Number, default: null },
      ageMax:            { type: Number, default: null },
      minimumEducation:  {
        type: String,
        enum: ['none', 'certificate', 'diploma', 'degree', 'masters', 'phd'],
        default: 'none',
      },
    },
  },
  { timestamps: true }
);

// Auto-deactivate logic should be handled by a cron job or explicitly in the controller.
// Pre-find middleware breaks population and direct ID lookups for closed jobs.


module.exports = mongoose.model('Job', jobSchema);
