const Job = require('../models/Job');
const Resume = require('../models/Resume');
const User = require('../models/User');
const { calculateMatchScore, extractSkillsFromText } = require('../utils/skillMatcher');
const { matchResume, explainMatch, extractSkills } = require('../utils/aiClient');

// POST /api/jobs
const createJob = async (req, res) => {
  try {
    const { title, description, requiredSkills, experienceLevel, qualifications, location } = req.body;
    if (!title || !description) {
      return res.status(400).json({ message: 'Title and description are required' });
    }
    if (!req.body.applicationDeadline) {
      return res.status(400).json({ message: 'Application deadline is required' });
    }

    // If HR left requiredSkills empty, auto-extract from the job description
    // using the FastAPI spaCy pipeline, with a local NLP fallback.
    let resolvedSkills = Array.isArray(requiredSkills) && requiredSkills.length > 0
      ? requiredSkills
      : [];

    if (resolvedSkills.length === 0) {
      const aiSkills = await extractSkills(description);
      if (aiSkills && aiSkills.length > 0) {
        resolvedSkills = aiSkills;
      } else {
        // FastAPI offline — fall back to local NLP matcher
        resolvedSkills = extractSkillsFromText(description);
      }
    }

    const job = await Job.create({
      title,
      description,
      requiredSkills: resolvedSkills,
      experienceLevel,
      qualifications,
      location,
      createdBy: req.user._id,
      companyName: req.user.companyName || '',
      jobCategory: req.body.jobCategory || 'Other',
      applicationDeadline: req.body.applicationDeadline || null,
      salary: req.body.salary || { min: null, max: null, currency: 'ETB' },
      genderPreference: req.body.genderPreference || 'any',
      numberOfOpenings: req.body.numberOfOpenings || 1,
      eligibilityCriteria: req.body.eligibilityCriteria || {},
    });

    res.status(201).json(job);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/jobs
const getJobs = async (req, res) => {
  try {
    const { search, experienceLevel, page = 1, limit = 10 } = req.query;
    const query = {};

    if (req.user && req.user.role === 'hr') {
      if (req.user.companyName) {
        // Scoped HR: only see their own company's jobs
        query.companyName = req.user.companyName;
      }
      // HR with no companyName sees all jobs (global/admin HR)
    } else if (req.user && req.user.role === 'system_admin') {
      // System admin sees all jobs
    } else {
      // Candidates and unauthenticated users: only active jobs with a non-expired deadline
      query.isActive = true;
      query.$or = [
        { applicationDeadline: null },
        { applicationDeadline: { $gte: new Date() } },
      ];
    }

    if (search) query.title = { $regex: search, $options: 'i' };
    if (experienceLevel) query.experienceLevel = experienceLevel;

    const total = await Job.countDocuments(query);
    const jobs = await Job.find(query)
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({ jobs, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/jobs/:id
const getJobById = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id).populate('createdBy', 'name email');
    if (!job) return res.status(404).json({ message: 'Job not found' });

    // Hide expired jobs from candidates and unauthenticated users
    const isPrivileged = req.user && (req.user.role === 'hr' || req.user.role === 'system_admin');
    if (!isPrivileged && job.applicationDeadline && new Date(job.applicationDeadline) < new Date()) {
      return res.status(404).json({ message: 'This job listing is no longer available.' });
    }

    res.json(job);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /api/jobs/:id
const updateJob = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ message: 'Job not found' });

    // Restrict scoped HR to their own company's jobs; HR with no companyName can update any
    if (req.user.role === 'hr' && req.user.companyName && job.companyName !== req.user.companyName) {
      return res.status(403).json({ message: 'Not authorized to update this job' });
    }

    // If requiredSkills is being cleared or was never set, auto-extract from description
    const incomingSkills = req.body.requiredSkills;
    const descriptionText = req.body.description || job.description;
    if (!Array.isArray(incomingSkills) || incomingSkills.length === 0) {
      const aiSkills = await extractSkills(descriptionText);
      req.body.requiredSkills = (aiSkills && aiSkills.length > 0)
        ? aiSkills
        : extractSkillsFromText(descriptionText);
    }

    const updated = await Job.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE /api/jobs/:id
const deleteJob = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ message: 'Job not found' });

    // Restrict scoped HR to their own company's jobs; HR with no companyName can delete any
    if (req.user.role === 'hr' && req.user.companyName && job.companyName !== req.user.companyName) {
      return res.status(403).json({ message: 'Not authorized to delete this job' });
    }

    await Job.findByIdAndDelete(req.params.id);
    res.json({ message: 'Job deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/jobs/recommendations  (candidate only)
// Returns top 5 active jobs ranked by match score against the candidate's resume.
const getRecommendations = async (req, res) => {
  try {
    const resume = await Resume.findOne({ userId: req.user._id });
    if (!resume) {
      return res.status(400).json({ message: 'Please upload your resume before getting recommendations' });
    }

    const jobs = await Job.find({
      isActive: true,
      $or: [{ applicationDeadline: null }, { applicationDeadline: { $gte: new Date() } }],
    }); // fetch ALL active, non-expired jobs — no limit cap
    if (jobs.length === 0) {
      return res.json({ recommendations: [], candidateSkills: resume.extractedSkills });
    }

    // Score every job — try AI service first, fall back to local matcher
    const scored = await Promise.all(
      jobs.map(async (job) => {
        let score, matchedSkills, missingSkills;

        const aiResult = await matchResume(
          resume.extractedText,
          job.description,
          resume.extractedSkills,
          job.requiredSkills
        );

        if (aiResult) {
          // Use Python's combined_score directly — it already applies the correct
          // 70/30 weighting, domain-penalty caps, and the empty-skills fallback
          // (extracting skills from job description when requiredSkills is empty).
          score         = Math.floor(Number(aiResult.combined_score ?? 0));
          matchedSkills = aiResult.matched_skills || [];
          missingSkills = aiResult.missing_skills || [];
        } else {
          // Fallback matcher — caps are applied inside calculateMatchScore for all categories
          const result = calculateMatchScore(
            resume.extractedSkills,
            job.requiredSkills,
            resume.extractedText,
            `${job.title} ${job.description}`,
            resume.extractedSkills.join(' '),
          );
          score = result.score;
          matchedSkills = result.matchedSkills;
          missingSkills = result.missingSkills;
        }

        // Generate "Why this job?" explanation
        const explanation = aiResult
          ? await explainMatch({
              resume_text:      resume.extractedText || '',
              job_title:        job.title,
              job_description:  job.description || '',
              required_skills:  job.requiredSkills || [],
              candidate_skills: resume.extractedSkills || [],
              match_score:      score,
              semantic_score:   aiResult.semantic_score || 0,
              skill_score:      aiResult.skill_score || 0,
              matched_skills:   matchedSkills,
              missing_skills:   missingSkills,
            })
          : null;

        return {
          job: {
            _id: job._id,
            title: job.title,
            companyName: job.companyName || '',
            description: job.description,
            requiredSkills: job.requiredSkills,
            experienceLevel: job.experienceLevel,
            location: job.location,
            createdAt: job.createdAt,
            applicationDeadline: job.applicationDeadline || null,
            salary: job.salary || null,
          },
          matchScore: score,
          semanticScore: aiResult ? Math.round(aiResult.semantic_score) : null,
          skillScore:    aiResult ? Math.round(aiResult.skill_score)    : null,
          matchedSkills,
          missingSkills,
          explanation:   explanation?.lines ?? null,
        };
      })
    );

    // Sort descending by score.
    // Require at least 50% match AND at least 1 hard technical skill matched.
    // Exception: if the job had no stored requiredSkills, Python scored it via
    // description extraction — trust the combined_score and skip the hard-skill
    // count gate (the domain-penalty logic in Python already guards cross-domain noise).
    const MIN_SCORE = 50;
    const MIN_HARD_SKILL_MATCHES = 1;

    const relevant = scored
      .filter((r) => {
        if (r.matchScore < MIN_SCORE) return false;

        // Jobs with no stored required skills: trust Python's score directly
        const hasStoredSkills = r.job.requiredSkills && r.job.requiredSkills.length > 0;
        if (!hasStoredSkills) return true;

        if (!r.matchedSkills || r.matchedSkills.length < MIN_HARD_SKILL_MATCHES) return false;
        // Require that matched skills are actual domain-relevant skills, not just
        // generic soft skills like "communication" or "team collaboration"
        const GENERIC_SKILLS = new Set([
          'communication', 'teamwork', 'team collaboration', 'leadership',
          'problem solving', 'time management', 'multitasking', 'adaptable',
          'organized', 'motivated', 'dedicated', 'hardworking', 'proactive',
          'collaborative', 'creative', 'analytical', 'research',
        ]);
        const hardMatches = r.matchedSkills.filter(
          (s) => !GENERIC_SKILLS.has(s.toLowerCase().trim())
        );
        return hardMatches.length >= MIN_HARD_SKILL_MATCHES;
      })
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 10);

    // If nothing passes the threshold, return empty — don't show irrelevant jobs
    res.json({ recommendations: relevant, candidateSkills: resume.extractedSkills });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/jobs/:id/save
const toggleSaveJob = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const jobId = req.params.id;
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: 'Job not found' });

    if (!user.savedJobs) {
      user.savedJobs = [];
    }

    const savedIndex = user.savedJobs.findIndex(id => id && id.toString() === jobId);
    let saved = false;

    if (savedIndex > -1) {
      user.savedJobs.splice(savedIndex, 1);
    } else {
      user.savedJobs.push(jobId);
      saved = true;
    }

    await user.save();
    res.json({ message: saved ? 'Job saved' : 'Job unsaved', saved });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/jobs/saved
const getSavedJobs = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate({
      path: 'savedJobs',
      populate: { path: 'createdBy', select: 'name email' }
    });
    if (!user) return res.status(404).json({ message: 'User not found' });

    const now = new Date();
    const validSavedJobs = (user.savedJobs || []).filter(
      (j) => j !== null && j.isActive && (
        !j.applicationDeadline || new Date(j.applicationDeadline) >= now
      )
    );
    res.json({ savedJobs: validSavedJobs });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/jobs/backfill-skills  (system_admin / hr only)
// One-time migration: finds all jobs with empty requiredSkills and
// auto-extracts skills from their description via FastAPI / local fallback.
const backfillJobSkills = async (req, res) => {
  try {
    const emptyJobs = await Job.find({
      $or: [
        { requiredSkills: { $exists: false } },
        { requiredSkills: { $size: 0 } },
      ],
    }).lean();

    if (emptyJobs.length === 0) {
      return res.json({ updated: 0, message: 'All jobs already have required skills.' });
    }

    let updated = 0;
    await Promise.all(
      emptyJobs.map(async (job) => {
        try {
          const aiSkills = await extractSkills(job.description);
          const resolvedSkills = (aiSkills && aiSkills.length > 0)
            ? aiSkills
            : extractSkillsFromText(job.description);

          if (resolvedSkills.length > 0) {
            await Job.findByIdAndUpdate(job._id, { requiredSkills: resolvedSkills });
            updated++;
          }
        } catch {
          // Skip individual failures silently
        }
      })
    );

    res.json({
      updated,
      total: emptyJobs.length,
      message: `Backfilled skills for ${updated} of ${emptyJobs.length} jobs.`,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  createJob,
  getJobs,
  getJobById,
  updateJob,
  deleteJob,
  getRecommendations,
  toggleSaveJob,
  getSavedJobs,
  backfillJobSkills,
};
