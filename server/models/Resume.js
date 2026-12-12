const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    fileUrl: { type: String, required: true },
    fileName: { type: String },
    extractedText: { type: String },
    extractedSkills: [{ type: String }],
    summary: { type: String },
    // ── Advanced analysis fields (Phase 1 Item 3) ──
    experienceLevel: { type: String, default: '' },   // junior / mid / senior / lead
    totalYearsExp:   { type: Number, default: null },  // estimated years
    education: [{ degree: String, field: String, institution: String }],
    roles: [{ type: String }],                         // job titles found in resume
    analysisVersion: { type: Number, default: 2 },     // bump when schema changes
  },
  { timestamps: true }
);

module.exports = mongoose.model('Resume', resumeSchema);
