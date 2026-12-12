const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    jobId:  { type: mongoose.Schema.Types.ObjectId, ref: 'Job',  required: true },

    // ── Job-specific CV snapshot ──────────────────────────────────────────────
    // Each application stores its own independent CV so that updating the
    // profile resume never mutates previously submitted applications.
    appliedCVPath:   { type: String,   default: null }, // file path on disk
    appliedCVText:   { type: String,   default: null }, // extracted plain text
    appliedCVSkills: [{ type: String }],                // skills extracted from this CV

    // ── Scores ───────────────────────────────────────────────────────────────
    matchScore:    { type: Number, default: 0, min: 0, max: 100 },
    previousScore: { type: Number, default: null }, // score before last recalculation
    // Raw unrounded floats — used for tie-breaking and the AI Analysis breakdown.
    semanticScore: { type: Number, default: null },
    skillScore:    { type: Number, default: null },

    matchedSkills: [{ type: String }],
    missingSkills: [{ type: String }],
    status: {
      type: String,
      enum: ['pending', 'reviewed', 'shortlisted', 'rejected'],
      default: 'pending',
    },
    aiSummary: { type: String },
  },
  { timestamps: true }
);

/**
 * Sanitize matchedSkills / missingSkills before every save.
 * Handles legacy records where the AI returned a single bullet-separated
 * string ("• Patient Care • Clinical Documentation") instead of a string[].
 */
function splitSkillString(arr) {
  if (!Array.isArray(arr)) return arr;
  return arr.flatMap((s) => {
    if (typeof s !== 'string') return [s];
    if (s.includes('•')) return s.split('•').map((x) => x.trim()).filter(Boolean);
    if (s.includes(',')) return s.split(',').map((x) => x.trim()).filter(Boolean);
    return [s];
  });
}

applicationSchema.pre('save', async function () {
  this.matchedSkills = splitSkillString(this.matchedSkills);
  this.missingSkills = splitSkillString(this.missingSkills);
});

// Prevent duplicate applications
applicationSchema.index({ userId: 1, jobId: 1 }, { unique: true });

module.exports = mongoose.model('Application', applicationSchema);
