const Application = require('../models/Application');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const { getSkillGap, evaluateSystem } = require('../utils/aiClient');
const { calculateMatchScore } = require('../utils/skillMatcher');

// GET /api/analytics/skill-gap/:jobId  (candidate)
const getSkillGapForJob = async (req, res) => {
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job) return res.status(404).json({ message: 'Job not found' });

    const resume = await Resume.findOne({ userId: req.user._id });
    if (!resume) return res.status(400).json({ message: 'Upload your resume first' });

    // Try AI service
    const aiResult = await getSkillGap(
      resume.extractedSkills,
      job.requiredSkills,
      resume.extractedText
    );

    if (aiResult) return res.json({ ...aiResult, job_title: job.title });

    // Fallback
    const { matchedSkills, missingSkills, score } = calculateMatchScore(
      resume.extractedSkills, job.requiredSkills, resume.extractedText, job.description
    );
    res.json({
      matched_skills: matchedSkills,
      missing_skills: missingSkills,
      match_percentage: score,
      gap_severity: score >= 75 ? 'low' : score >= 40 ? 'medium' : 'high',
      learning_suggestions: missingSkills.map((s) => ({
        skill: s,
        platform: 'Coursera / Udemy',
        url: `https://www.coursera.org/search?query=${encodeURIComponent(s)}`,
      })),
      job_title: job.title,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/analytics/evaluation  (admin only)
// Builds test cases from existing applications and evaluates the system
const getEvaluation = async (req, res) => {
  try {
    const { threshold = 50 } = req.query;

    const query = {};
    if (req.user.role === 'hr') {
      const companyJobs = await Job.find({ companyName: req.user.companyName }).select('_id');
      const companyJobIds = companyJobs.map((j) => j._id);
      query.jobId = { $in: companyJobIds };
    }

    // Fetch applications with populated data
    const applications = await Application.find(query)
      .populate('userId', 'name email')
      .populate('jobId', 'title description requiredSkills');

    const filteredApps = applications.filter(app => app.userId && app.jobId);
if (filteredApps.length === 0) {
      return res.status(400).json({ message: 'No applications found to evaluate' });
    }

    // Build test cases: ground truth = shortlisted or reviewed (human-confirmed relevant)
    const testCases = [];
    for (const app of filteredApps) {
      const resume = await Resume.findOne({ userId: app.userId._id });
      if (!resume || !app.jobId) continue;

      testCases.push({
        resume_text: resume.extractedText || '',
        job_description: app.jobId.description || '',
        candidate_skills: resume.extractedSkills || [],
        required_skills: app.jobId.requiredSkills || [],
        // Ground truth: shortlisted = definitely relevant, rejected = not relevant
        // pending/reviewed = use match score > 60 as proxy
        relevant:
          app.status === 'shortlisted'
            ? true
            : app.status === 'rejected'
              ? false
              : app.matchScore >= 60,
      });
    }

    if (testCases.length === 0) {
      return res.status(400).json({ message: 'Not enough data to evaluate' });
    }

    // Try AI service evaluation
    const evalResult = await evaluateSystem(testCases, Number(threshold));

    if (evalResult) {
      return res.json({
        ...evalResult,
        threshold: Number(threshold),
        note: 'Evaluation uses TF-IDF cosine similarity scoring',
      });
    }

    // Fallback: compute locally
    let tp = 0, fp = 0, tn = 0, fn = 0;
    const details = testCases.map((tc) => {
      const { score } = calculateMatchScore(tc.candidate_skills, tc.required_skills, tc.resume_text, tc.job_description);
      const predicted = score >= Number(threshold);
      const gt = tc.relevant;
      if (predicted && gt) tp++;
      else if (predicted && !gt) fp++;
      else if (!predicted && !gt) tn++;
      else fn++;
      return { score, predicted_relevant: predicted, ground_truth: gt, outcome: predicted === gt ? (predicted ? 'TP' : 'TN') : (predicted ? 'FP' : 'FN') };
    });

    const precision = tp + fp > 0 ? +(tp / (tp + fp)).toFixed(4) : 0;
    const recall = tp + fn > 0 ? +(tp / (tp + fn)).toFixed(4) : 0;
    const f1 = precision + recall > 0 ? +(2 * precision * recall / (precision + recall)).toFixed(4) : 0;
    const accuracy = testCases.length > 0 ? +((tp + tn) / testCases.length).toFixed(4) : 0;

    res.json({ precision, recall, f1_score: f1, accuracy, true_positives: tp, false_positives: fp, true_negatives: tn, false_negatives: fn, total_cases: testCases.length, details, threshold: Number(threshold) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/analytics/public/recent-matches (public)
// Provides anonymized, live match activity to the landing page AI Illustration
const getPublicRecentMatches = async (req, res) => {
  try {
    // Fetch a larger pool so we still have 5 good entries after filtering
    const apps = (
      await Application.find({ matchScore: { $gt: 0 }, status: { $ne: 'rejected' } })
        .sort({ createdAt: -1 })
        .limit(20)
        .populate('userId', '_id')          // only need to confirm the user exists
        .populate('jobId', 'title requiredSkills experienceLevel')
    )
      // Drop orphan records (candidate was deleted) and any 0% stragglers
      .filter((app) => app.userId != null && app.jobId != null && app.matchScore > 0)
      .slice(0, 5);

    const results = apps.map((app) => {
      // Create random but score-anchored skill percentages for the illustration
      const baseScore = app.matchScore ?? 85;
      return {
        id: app._id,
        jobRole: app.jobId?.title || 'Software Engineer',
        experience: app.jobId?.experienceLevel ? `${app.jobId.experienceLevel} level` : 'Full-Stack · 4 yrs exp',
        matchScore: baseScore,
        skills: (app.jobId?.requiredSkills && app.jobId.requiredSkills.length > 0 ? app.jobId.requiredSkills : ['Frontend', 'Backend', 'Database']).slice(0, 3).map((name) => ({
          name,
          pct: baseScore
        }))
      };
    });

    res.json(results.length > 0 ? results : [{
      id: 'mock',
      jobRole: 'Software Engineer',
      experience: 'Full-Stack · 4 yrs exp',
      matchScore: 88,
      skills: [
        { name: 'React', pct: 92 },
        { name: 'Node.js', pct: 78 },
        { name: 'System Design', pct: 65 }
      ]
    }]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { getSkillGapForJob, getEvaluation, getPublicRecentMatches };
