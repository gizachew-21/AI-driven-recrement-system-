const Application = require('../models/Application');
const Job  = require('../models/Job');
const Resume = require('../models/Resume');
const User = require('../models/User');
const path = require('path');
const fs   = require('fs');
const { extractTextFromFile } = require('../utils/fileParser');
const { extractSkillsWithAI, generateResumeSummary } = require('../utils/aiService');
const { calculateMatchScore } = require('../utils/skillMatcher');
const { matchResume, getSkillGap, evaluateSystem } = require('../utils/aiClient');
const { checkEligibility } = require('../utils/eligibilityChecker');
const { sendShortlistEmail } = require('../utils/emailService');

/**
 * Normalize a skills array — splits any legacy bullet- or comma-separated
 * single strings into individual skill entries.
 * Safe to call on every save/update path.
 */
function normalizeSkills(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.flatMap((s) => {
    if (typeof s !== 'string') return [];
    if (s.includes('•')) return s.split('•').map((x) => x.trim()).filter(Boolean);
    if (s.includes(',')) return s.split(',').map((x) => x.trim()).filter(Boolean);
    return s.trim() ? [s.trim()] : [];
  });
}

/**
 * Hierarchical tie-breaking comparator — 5 cascading levels.
 *
 * Level 1 — matchScore (rounded integer, DESC)
 *   Primary sort: overall AI match score.
 *
 * Level 2 — rawSkillCount (matchedSkills.length, DESC)
 *   First tie-breaker: candidate with more absolute matched technical skills wins.
 *
 * Level 3 — semanticProximity (semanticScore float, DESC)
 *   Second tie-breaker: raw unrounded Sentence-BERT cosine similarity.
 *   Higher decimal precision wins (e.g. 84.73 beats 84.21).
 *
 * Level 4 — createdAt (ASC — FIFO)
 *   Third tie-breaker: earlier applicant is ranked higher.
 *
 * Level 5 — _id (ASC — alphanumeric ObjectId)
 *   Absolute fail-safe for stable pagination rendering.
 *
 * @param {Object} a
 * @param {Object} b
 * @returns {number}
 */
function compareApplications(a, b) {
  // L1: matchScore DESC
  const scoreDiff = (b.matchScore ?? 0) - (a.matchScore ?? 0);
  if (scoreDiff !== 0) return scoreDiff;

  // L2: matched skill count DESC
  const aSkills = Array.isArray(a.matchedSkills) ? a.matchedSkills.length : 0;
  const bSkills = Array.isArray(b.matchedSkills) ? b.matchedSkills.length : 0;
  const skillDiff = bSkills - aSkills;
  if (skillDiff !== 0) return skillDiff;

  // L3: raw semantic score float DESC
  const aSemantic = a.semanticScore ?? 0;
  const bSemantic = b.semanticScore ?? 0;
  if (bSemantic !== aSemantic) return bSemantic - aSemantic;

  // L4: createdAt ASC (FIFO — earlier applicant wins)
  const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
  const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
  if (aTime !== bTime) return aTime - bTime;

  // L5: _id alphanumeric ASC (stable pagination fail-safe)
  const aId = String(a._id ?? '');
  const bId = String(b._id ?? '');
  return aId < bId ? -1 : aId > bId ? 1 : 0;
}

/**
 * Sort an array of applications using the hierarchical tie-breaking comparator.
 * Returns a new sorted array — does not mutate the input.
 *
 * @param {Array} apps
 * @returns {Array}
 */
function sortApplications(apps) {
  return [...apps].sort(compareApplications);
}

/**
 * Assign dense ranks to an array of applications.
 * Sorts internally via the 5-level comparator before assigning ranks so
 * callers do not need to pre-sort.
 *
 * Dense ranking: tied matchScores share the same rank; next rank is consecutive.
 * e.g. scores [90, 90, 70, 60] → ranks [1, 1, 2, 3]
 *
 * Also computes rankTrend per application:
 *   'up'   — score improved since last recalculation
 *   'down' — score dropped
 *   'same' — unchanged or no history
 *
 * @param {Array} apps  — plain objects with matchScore, matchedSkills, semanticScore,
 *                        previousScore, createdAt, _id
 * @returns {Array}     — sorted array with rank, totalApplicants, isTied, rankTrend added
 */
function assignRanks(apps) {
  const sorted = sortApplications(apps);
  const total  = sorted.length;
  let currentRank = 1;

  return sorted.map((app, idx) => {
    // Dense ranking: only advance rank when matchScore changes
    if (idx > 0 && app.matchScore < sorted[idx - 1].matchScore) {
      currentRank = idx + 1;
    }

    // Tie detection: any neighbour sharing the same matchScore
    const isTied =
      (idx > 0       && sorted[idx - 1].matchScore === app.matchScore) ||
      (idx < total - 1 && sorted[idx + 1].matchScore === app.matchScore);

    // Trend: compare current score to previousScore
    let rankTrend = 'same';
    if (app.previousScore !== null && app.previousScore !== undefined) {
      if (app.matchScore > app.previousScore)      rankTrend = 'up';
      else if (app.matchScore < app.previousScore) rankTrend = 'down';
    }

    return { ...app, rank: currentRank, totalApplicants: total, isTied, rankTrend };
  });
}
// POST /api/applications/apply  (candidate)
// Accepts multipart/form-data with fields: jobId (text) + cv (file).
// The uploaded CV is parsed independently and its path is stored on the
// Application document — completely isolated from the candidate's profile CV.
// Updating the profile resume later will NEVER touch this snapshot.
const applyToJob = async (req, res) => {
  // Track the uploaded file path so we can clean it up on any error
  const uploadedFilePath = req.file?.path ?? null;

  try {
    const { jobId } = req.body;
    if (!jobId) return res.status(400).json({ message: 'jobId is required' });

    // ── CV file is mandatory ──────────────────────────────────────────────
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload your CV for this position.' });
    }

    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: 'Job not found' });
    if (!job.isActive) return res.status(400).json({ message: 'This job is no longer accepting applications.' });
    if (job.applicationDeadline && new Date(job.applicationDeadline) < new Date()) {
      return res.status(400).json({ message: 'The application deadline for this job has passed.' });
    }

    // ── Hard eligibility check (knockout filter) ──────────────────────────
    const user = await User.findById(req.user._id);
    const { eligible, reasons } = checkEligibility(user, job);
    if (!eligible) {
      // Clean up the uploaded file — application is rejected before scoring
      fs.unlink(uploadedFilePath, () => {});
      return res.status(400).json({
        message: 'You do not meet the eligibility criteria for this job.',
        eligibilityFailures: reasons,
        disqualified: true,
      });
    }

    // ── Parse the job-specific CV ─────────────────────────────────────────
    let cvText;
    try {
      cvText = await extractTextFromFile(uploadedFilePath, req.file.mimetype);
    } catch (parseErr) {
      fs.unlink(uploadedFilePath, () => {});
      return res.status(422).json({ message: `CV parsing failed: ${parseErr.message}` });
    }

    if (!cvText || cvText.trim().length < 50) {
      fs.unlink(uploadedFilePath, () => {});
      return res.status(422).json({ message: 'Could not extract readable text from the uploaded CV. Please upload a text-based PDF or DOCX.' });
    }

    // ── Extract skills & generate summary from the job-specific CV ───────────
    // NOTE: We do NOT call /analyze separately here. The /match endpoint
    // runs spaCy skill extraction internally on resume_text and merges it
    // with any candidate_skills we pass. Calling /analyze first and passing
    // its output as candidate_skills would double-extract and could produce
    // different results if /analyze times out (falling back to the weaker
    // local matcher). Passing [] lets Python own the extraction consistently.
    const aiSummary = await generateResumeSummary(cvText);

    // ── Score this CV against the job ─────────────────────────────────────
    // Pass empty candidate_skills — the FastAPI /match endpoint extracts
    // skills from resume_text via spaCy internally, same as the profile
    // resume upload pipeline. This guarantees identical scoring behaviour.
    const aiResult = await matchResume(cvText, job.description, [], job.requiredSkills, job.title);

    let score, matchedSkills, missingSkills, semanticScore, skillScore, cvSkills;
    if (aiResult) {
      skillScore    = parseFloat(Number(aiResult.skill_score ?? 0).toFixed(2));
      semanticScore = parseFloat(Number(aiResult.semantic_score ?? aiResult.cosine_score ?? 0).toFixed(2));
      score         = Math.floor(Number(aiResult.combined_score ?? 0));
      matchedSkills = aiResult.matched_skills;
      missingSkills = aiResult.missing_skills;
      cvSkills      = aiResult.spacy_skills || [];
    } else {
      // FastAPI offline — use local skill matcher
      cvSkills = await extractSkillsWithAI(cvText);
      ({ score, matchedSkills, missingSkills } = calculateMatchScore(
        cvSkills,
        job.requiredSkills,
        cvText,
        `${job.title} ${job.description}`,
        cvSkills.join(' '),
      ));
      semanticScore = null;
      skillScore    = score;
    }

    // ── Persist the application with the CV snapshot ──────────────────────
    // appliedCVPath is the permanent record of which file was used.
    // appliedCVText and appliedCVSkills are stored so HR can re-run analysis
    // without needing to re-parse the file.
    const application = await Application.create({
      userId:        req.user._id,
      jobId,
      appliedCVPath:   uploadedFilePath,
      appliedCVText:   cvText,
      appliedCVSkills: cvSkills,
      matchScore:    score,
      semanticScore,
      skillScore,
      matchedSkills: normalizeSkills(matchedSkills),
      missingSkills: normalizeSkills(missingSkills),
      aiSummary,
    });

    res.status(201).json(application);
  } catch (err) {
    // Clean up orphaned upload on unexpected errors
    if (uploadedFilePath) fs.unlink(uploadedFilePath, () => {});
    if (err.code === 11000) {
      return res.status(400).json({ message: 'You have already applied to this job' });
    }
    res.status(500).json({ message: err.message });
  }
};

// POST /api/applications/:id/recalculate  — re-run scoring on an existing application
// Uses the snapshotted CV text stored on the application, NOT the candidate's
// current profile resume, so scores remain tied to the original submission.
const recalculateScore = async (req, res) => {
  try {
    const application = await Application.findById(req.params.id);
    if (!application) return res.status(404).json({ message: 'Application not found' });

    // Authorization check
    let isAuthorized = false;
    if (req.user.role === 'admin' || req.user.role === 'system_admin') {
      isAuthorized = true;
    } else if (req.user.role === 'candidate') {
      isAuthorized = application.userId.toString() === req.user._id.toString();
    } else if (req.user.role === 'hr') {
      const job = await Job.findById(application.jobId);
      if (job && job.companyName === req.user.companyName) isAuthorized = true;
    }
    if (!isAuthorized) return res.status(403).json({ message: 'Not authorized' });

    const job = await Job.findById(application.jobId);
    if (!job) return res.status(404).json({ message: 'Job not found' });

    // Use the snapshotted CV data — fall back to global resume only for legacy
    // applications that pre-date the snapshot architecture.
    let cvText   = application.appliedCVText;
    let cvSkills = application.appliedCVSkills?.length ? application.appliedCVSkills : null;

    if (!cvText) {
      // Legacy fallback: application was created before the snapshot system
      const resume = await Resume.findOne({ userId: application.userId });
      if (!resume) return res.status(404).json({ message: 'No CV snapshot and no profile resume found' });
      cvText   = resume.extractedText;
      cvSkills = resume.extractedSkills;
    }

    const aiResult = await matchResume(cvText, job.description, cvSkills || [], job.requiredSkills, job.title);

    let score, matchedSkills, missingSkills, semanticScore, skillScore;
    if (aiResult) {
      skillScore    = parseFloat(Number(aiResult.skill_score ?? 0).toFixed(2));
      semanticScore = parseFloat(Number(aiResult.semantic_score ?? aiResult.cosine_score ?? 0).toFixed(2));
      score         = Math.floor(Number(aiResult.combined_score ?? 0));
      matchedSkills = aiResult.matched_skills;
      missingSkills = aiResult.missing_skills;
    } else {
      ({ score, matchedSkills, missingSkills } = calculateMatchScore(
        cvSkills || [],
        job.requiredSkills,
        cvText,
        `${job.title} ${job.description}`,
        (cvSkills || []).join(' '),
      ));
      semanticScore = null;
      skillScore    = score;
    }

    const updated = await Application.findByIdAndUpdate(
      req.params.id,
      {
        previousScore: application.matchScore,
        matchScore:    score,
        semanticScore,
        skillScore,
        matchedSkills: normalizeSkills(matchedSkills),
        missingSkills: normalizeSkills(missingSkills),
      },
      { new: true },
    );

    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/applications  (admin/hr: all; candidate: own)
const getApplications = async (req, res) => {
  try {
    const { page = 1, limit = 15, status, minScore, jobId } = req.query;
    const pageNum  = Math.max(1, Number(page));
    const limitNum = Math.max(1, Number(limit));
    const query = {};

    if (req.user.role === 'candidate') {
      query.userId = req.user._id;
    } else if (req.user.role === 'hr') {
      const companyJobs = await Job.find({ companyName: req.user.companyName }).select('_id');
      const companyJobIds = companyJobs.map((j) => j._id);
      if (jobId) {
        const companyJobIdStrings = companyJobIds.map((id) => id.toString());
        if (companyJobIdStrings.includes(jobId.toString())) {
          query.jobId = jobId;
        } else {
          query.jobId = null;
        }
      } else {
        query.jobId = { $in: companyJobIds };
      }
    } else if (jobId) {
      query.jobId = jobId;
    }

    if (status)   query.status = status;
    if (minScore) query.matchScore = { $gte: Number(minScore) };

    const total = await Application.countDocuments(query);
    const applications = (
      await Application.find(query)
        .populate('userId', 'name email')
        .populate('jobId', 'title requiredSkills experienceLevel description')
        .sort({ matchScore: -1, semanticScore: -1, createdAt: 1, _id: 1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean()   // plain JS objects — no ObjectId surprises
    ).filter((a) => a.userId != null && a.jobId != null); // exclude orphan records

    // Collect unique job IDs present in this page
    const jobIdSet = [...new Set(
      applications.map((a) => String(a.jobId?._id ?? '')).filter(Boolean)
    )];

    // For each job, fetch all applicants and assign dense ranks
    // key: `${jobIdStr}:${appIdStr}` → { rank, totalApplicants, isTied, rankTrend }
    const rankMap = new Map();

    await Promise.all(
      jobIdSet.map(async (jid) => {
        // Populate userId so we can filter out orphaned applications (deleted users)
        // — same filter applied to the main query — so totalApplicants stays consistent.
        const allForJobRaw = await Application.find({ jobId: jid })
          .populate('userId', '_id')
          .select('_id matchScore matchedSkills semanticScore previousScore createdAt userId')
          .lean();
        const allForJob = allForJobRaw.filter((a) => a.userId != null);
        const ranked = assignRanks(allForJob);
        ranked.forEach((a) => {
          rankMap.set(`${jid}:${String(a._id)}`, {
            rank: a.rank,
            totalApplicants: a.totalApplicants,
            isTied: a.isTied,
            rankTrend: a.rankTrend,
          });
        });
      })
    );

    const withRanks = applications.map((app) => {
      const jid = String(app.jobId?._id ?? '');
      const aid = String(app._id ?? '');
      const rankInfo = rankMap.get(`${jid}:${aid}`) ?? {
        rank: null, totalApplicants: null, isTied: false, rankTrend: 'same',
      };
      return { ...app, ...rankInfo };
    });

    res.json({
      applications: withRanks,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/applications/job/:jobId  (hr / system_admin - ranked candidates for a job)
const getApplicationsByJob = async (req, res) => {
  try {
    const { page = 1, limit = 15, status, minScore } = req.query;
    const pageNum  = Math.max(1, Number(page));
    const limitNum = Math.max(1, Number(limit));

    // Restrict HR to their own company's jobs
    if (req.user.role === 'hr') {
      const job = await Job.findById(req.params.jobId);
      if (!job || job.companyName !== req.user.companyName) {
        return res.status(403).json({ message: 'Not authorized to access applications for this job' });
      }
    }

    // Fetch ALL applicants for this job (unfiltered) to compute stable ranks.
    // No DB-level sort needed — assignRanks applies the full 5-level comparator.
    // Filter out orphan records where the candidate user no longer exists.
    const allForJob = (
      await Application.find({ jobId: req.params.jobId })
        .populate('userId', 'name email')
        .populate('jobId', 'title requiredSkills')
        .lean()
    ).filter((a) => a.userId != null);

    // Assign dense ranks across the full unfiltered set
    const allRanked = assignRanks(allForJob);

    // Apply status / score filters AFTER ranking so rank numbers stay stable
    let filtered = allRanked;
    if (status)   filtered = filtered.filter((a) => a.status === status);
    if (minScore) filtered = filtered.filter((a) => a.matchScore >= Number(minScore));

    const total     = filtered.length;
    const paginated = filtered.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    res.json({
      applications: paginated,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      totalApplicants: allForJob.length,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /api/applications/:id/status  (admin only)
const updateApplicationStatus = async (req, res) => {
  try {
    const { status } = req.body;

    // Restrict HR to their own company's applications
    if (req.user.role === 'hr') {
      const app = await Application.findById(req.params.id).populate('jobId');
      if (!app || !app.jobId || app.jobId.companyName !== req.user.companyName) {
        return res.status(403).json({ message: 'Not authorized to update this application' });
      }
    }

    const application = await Application.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!application) return res.status(404).json({ message: 'Application not found' });

    // Send email notification if status is updated to shortlisted
    if (status && status.toLowerCase() === 'shortlisted') {
      try {
        const populatedApp = await Application.findById(application._id)
          .populate('userId', 'name email')
          .populate({
            path: 'jobId',
            select: 'title companyName createdBy',
            populate: {
              path: 'createdBy',
              select: 'email name'
            }
          });

        if (populatedApp && populatedApp.userId && populatedApp.jobId) {
          const candidateName = populatedApp.userId.name;
          const candidateEmail = populatedApp.userId.email;
          const jobTitle = populatedApp.jobId.title;
          const companyName = populatedApp.jobId.companyName || 'the Company';
          const hrEmail = populatedApp.jobId.createdBy ? populatedApp.jobId.createdBy.email : null;

          await sendShortlistEmail({
            candidateEmail,
            candidateName,
            jobTitle,
            companyName,
            hrEmail
          });
        }
      } catch (emailErr) {
        console.error('Error sending shortlist email notification:', emailErr);
      }
    }

    res.json(application);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/applications/recommendations  (candidate)
// Uses the FastAPI /match pipeline (Sentence-BERT + spaCy) — same as apply —
// so recommendation scores are consistent with stored application scores.
const getRecommendations = async (req, res) => {
  try {
    const resume = await Resume.findOne({ userId: req.user._id });
    if (!resume) return res.status(400).json({ message: 'Upload your resume first' });

    const jobs = await Job.find({ isActive: true }).lean();
    if (!jobs.length) return res.json({ recommendations: [], skills: resume.extractedSkills });

    // Score each job using the same FastAPI pipeline used at apply-time.
    // Run all /match calls in parallel for speed.
    const scored = await Promise.all(
      jobs.map(async (job) => {
        try {
          const aiResult = await matchResume(
            resume.extractedText,
            job.description,
            [],                    // let spaCy extract from resume_text internally
            job.requiredSkills,
          );

          let matchScore, matchedSkills, missingSkills;
          if (aiResult) {
            const skillScore    = parseFloat(Number(aiResult.skill_score ?? 0).toFixed(2));
            const rawSemantic   = parseFloat(Number(aiResult.semantic_score ?? aiResult.cosine_score ?? 0).toFixed(2));
            const matchedCount  = (aiResult.matched_skills || []).length;
            const requiredCount = (job.requiredSkills || []).length;
            const semanticScore = rawSemantic;
            // Use Python's combined_score (includes domain-penalty caps) floored
            // to an integer — consistent with applyToJob and aiMatch.
            matchScore    = Math.floor(Number(aiResult.combined_score ?? 0));
            matchedSkills = aiResult.matched_skills || [];
            missingSkills = aiResult.missing_skills || [];
          } else {
            // FastAPI offline — local fallback
            const result = calculateMatchScore(
              resume.extractedSkills,
              job.requiredSkills,
              resume.extractedText,
              `${job.title} ${job.description}`,
              resume.extractedSkills.join(' '),
            );
            matchScore    = result.score;
            matchedSkills = result.matchedSkills;
            missingSkills = result.missingSkills;
          }

          return { job, matchScore, matchedSkills, missingSkills };
        } catch {
          return null;
        }
      })
    );

    const recommendations = scored
      .filter(Boolean)
      .filter((r) => r.matchScore > 0)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 10);

    res.json({ recommendations, skills: resume.extractedSkills });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/applications/recalculate-all  (candidate)
// Recalculates scores for all of the candidate's legacy applications
// (those created before the CV snapshot system that have no appliedCVText).
// Uses the candidate's current profile resume as the CV source for legacy apps.
const recalculateAll = async (req, res) => {
  try {
    const resume = await Resume.findOne({ userId: req.user._id });
    if (!resume) return res.status(400).json({ message: 'No profile resume found' });

    // Only recalculate legacy applications (no CV snapshot)
    const legacyApps = await Application.find({
      userId: req.user._id,
      appliedCVText: { $in: [null, undefined, ''] },
    }).lean();

    if (!legacyApps.length) {
      return res.json({ updated: 0, message: 'No legacy applications to recalculate.' });
    }

    let updated = 0;
    await Promise.all(
      legacyApps.map(async (app) => {
        try {
          const job = await Job.findById(app.jobId).lean();
          if (!job) return;

          const aiResult = await matchResume(
            resume.extractedText,
            job.description,
            [],
            job.requiredSkills,
            job.title,
          );

          let score, matchedSkills, missingSkills, semanticScore, skillScore;
          if (aiResult) {
            skillScore    = parseFloat(Number(aiResult.skill_score ?? 0).toFixed(2));
            semanticScore = parseFloat(Number(aiResult.semantic_score ?? aiResult.cosine_score ?? 0).toFixed(2));
            score         = Math.floor(Number(aiResult.combined_score ?? 0));
            matchedSkills = aiResult.matched_skills;
            missingSkills = aiResult.missing_skills;
          } else {
            const result = calculateMatchScore(
              resume.extractedSkills,
              job.requiredSkills,
              resume.extractedText,
              `${job.title} ${job.description}`,
              resume.extractedSkills.join(' '),
            );
            score         = result.score;
            matchedSkills = result.matchedSkills;
            missingSkills = result.missingSkills;
            semanticScore = null;
            skillScore    = score;
          }

          await Application.findByIdAndUpdate(app._id, {
            previousScore:   app.matchScore,
            matchScore:      score,
            semanticScore,
            skillScore,
            matchedSkills:   normalizeSkills(matchedSkills),
            missingSkills:   normalizeSkills(missingSkills),
            // Snapshot the profile resume text so future recalculates use it
            appliedCVText:   resume.extractedText,
            appliedCVSkills: aiResult?.spacy_skills || resume.extractedSkills,
          });
          updated++;
        } catch {
          // Skip individual failures — don't abort the whole batch
        }
      })
    );

    res.json({ updated, message: `${updated} application${updated !== 1 ? 's' : ''} recalculated.` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/applications/cv-snapshot/:userId/:jobId  (hr / system_admin / admin)
// Returns the CV snapshot (text + skills) stored on an existing application.
// Used by the AI Analysis page to re-run scoring with the exact same CV that
// was used at apply-time, ensuring the modal score matches the stored matchScore.
const getCVSnapshot = async (req, res) => {
  try {
    const application = await Application.findOne({
      userId: req.params.userId,
      jobId:  req.params.jobId,
    }).select('appliedCVText appliedCVSkills matchScore matchedSkills missingSkills').lean();

    if (!application) {
      return res.status(404).json({ message: 'No application found for this candidate and job' });
    }

    res.json({
      appliedCVText:   application.appliedCVText   || '',
      appliedCVSkills: application.appliedCVSkills || [],
      // Also return the stored scores so the frontend can display them
      // without re-running the AI if desired
      matchScore:      application.matchScore,
      matchedSkills:   application.matchedSkills   || [],
      missingSkills:   application.missingSkills   || [],
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/applications/:id/cv  (hr / system_admin / admin)
// Streams the raw CV file (PDF or DOCX) that was uploaded at apply-time.
const downloadApplicationCV = async (req, res) => {
  try {
    const application = await Application.findById(req.params.id)
      .populate('jobId', 'companyName')
      .lean();

    if (!application) return res.status(404).json({ message: 'Application not found' });

    // HR can only access CVs for their own company's jobs
    if (req.user.role === 'hr') {
      if (!application.jobId || application.jobId.companyName !== req.user.companyName) {
        return res.status(403).json({ message: 'Not authorized to access this CV' });
      }
    }

    const cvPath = application.appliedCVPath;
    if (!cvPath || !fs.existsSync(cvPath)) {
      return res.status(404).json({ message: 'CV file not found on server' });
    }

    const ext = path.extname(cvPath).toLowerCase();
    const mimeTypes = {
      '.pdf':  'application/pdf',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.doc':  'application/msword',
    };
    const contentType = mimeTypes[ext] || 'application/octet-stream';

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="cv${ext}"`);
    fs.createReadStream(cvPath).pipe(res);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/applications/ai-match  (hr / system_admin / admin)
const aiMatch = async (req, res) => {
  try {
    const { resume_text, job_description, candidate_skills, required_skills, job_title } = req.body;

    if (!resume_text || !resume_text.trim()) {
      return res.status(400).json({ message: 'No resume text provided' });
    }

    const aiResult = await matchResume(
      resume_text,
      job_description,
      candidate_skills || [],
      required_skills || [],
      job_title || '',
    );

    if (!aiResult) {
      // ── FastAPI unavailable — local skill-matcher fallback ────────────────
      const { score, matchedSkills, missingSkills } = calculateMatchScore(
        candidate_skills || [],
        required_skills || [],
        resume_text,
        job_description || '',
        (candidate_skills || []).join(' '),
      );

      const skillScore    = Number(score) || 0;
      const semanticScore = 0; // unavailable without SBERT
      const combinedScore = parseFloat((skillScore * 0.70).toFixed(2));

      return res.json({
        skill_score:    skillScore,
        semantic_score: semanticScore,
        combined_score: combinedScore,
        cosine_score:   semanticScore,
        matched_skills: matchedSkills,
        missing_skills: missingSkills,
        spacy_skills:   [],
        domain_penalty: false,
        tfidf_details:  { note: 'AI service unavailable — local fallback used' },
      });
    }

    // ── FastAPI responded — use scores exactly as Python computed them ───────
    const skillScore    = parseFloat(Number(aiResult.skill_score    ?? 0).toFixed(2));
    const semanticScore = parseFloat(Number(aiResult.semantic_score ?? aiResult.cosine_score ?? 0).toFixed(2));
    const combinedScore = Math.floor(Number(aiResult.combined_score ?? 0));

    res.json({
      ...aiResult,
      skill_score:    skillScore,
      semantic_score: semanticScore,
      combined_score: combinedScore,
      cosine_score:   semanticScore,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  applyToJob,
  getApplications,
  getApplicationsByJob,
  updateApplicationStatus,
  getRecommendations,
  recalculateScore,
  recalculateAll,
  getCVSnapshot,
  aiMatch,
  downloadApplicationCV,
};
