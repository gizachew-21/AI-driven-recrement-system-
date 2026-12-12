const path = require('path');
const fs = require('fs');
const Resume = require('../models/Resume');
const { extractTextFromFile, analyzeResume: analyzeResumeLocal } = require('../utils/fileParser');
const { extractSkillsWithAI, generateResumeSummary } = require('../utils/aiService');
const { analyzeResume: analyzeResumeAI } = require('../utils/aiClient');

// POST /api/resume/upload
const uploadResume = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    const filePath = req.file.path;
    const fileUrl = `/uploads/${req.file.filename}`;

    // Extract and clean text from PDF or DOCX
    const extractedText = await extractTextFromFile(filePath, req.file.mimetype);

    // Run skill extraction, summary, and structured analysis in parallel
    const [localExtractedSkills, summary, aiAnalysis] = await Promise.all([
      extractSkillsWithAI(extractedText),
      generateResumeSummary(extractedText),
      analyzeResumeAI(extractedText),   // FastAPI /analyze — may return null if unavailable
    ]);

    // Final skill set: prefer AI service extracted skills, fallback to local string-matcher
    const extractedSkills = aiAnalysis?.skills || localExtractedSkills;

    // Structured fields — prefer AI analysis, fall back to local regex parser
    const localAnalysis = analyzeResumeLocal(extractedText);
    const roles           = aiAnalysis?.roles           ?? localAnalysis.roles;
    const totalYearsExp   = aiAnalysis?.total_years_exp ?? localAnalysis.totalYearsExp;
    const experienceLevel = aiAnalysis?.experience_level ?? localAnalysis.experienceLevel;
    const education       = aiAnalysis?.education       ?? localAnalysis.education;

    // Upsert resume (one resume per user)
    const resume = await Resume.findOneAndUpdate(
      { userId: req.user._id },
      {
        userId: req.user._id,
        fileUrl,
        fileName: req.file.originalname,
        extractedText,
        extractedSkills,
        summary,
        roles,
        totalYearsExp,
        experienceLevel,
        education,
        analysisVersion: 2,
      },
      { upsert: true, new: true }
    );

    // ── Profile CV updated — do NOT re-score existing applications ──────────
    // Each application holds its own CV snapshot (appliedCVText / appliedCVPath).
    // Updating the profile resume must never mutate previously submitted
    // application scores, matched skills, or statuses.
    // Candidates can manually trigger a recalculate on any individual application
    // if they want to re-score it with a newer CV.

    res.status(201).json(resume);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/resume/:userId
const getResume = async (req, res) => {
  try {
    const resume = await Resume.findOne({ userId: req.params.userId }).populate('userId', 'name email');
    if (!resume) return res.status(404).json({ message: 'Resume not found' });

    // Candidates can only view their own resume; HR, system_admin, and admin can view any
    const privilegedRoles = ['admin', 'hr', 'system_admin'];
    if (!privilegedRoles.includes(req.user.role) && resume.userId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    res.json(resume);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/resume/me
const getMyResume = async (req, res) => {
  try {
    const resume = await Resume.findOne({ userId: req.user._id });
    if (!resume) return res.status(404).json({ message: 'No resume uploaded yet' });
    res.json(resume);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { uploadResume, getResume, getMyResume };
