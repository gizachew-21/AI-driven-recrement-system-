/**
 * Recalculates all application scores using the Python AI service.
 * Run: node utils/fixApplications.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const axios = require('axios');
const Job = require('../models/Job');
const Resume = require('../models/Resume');
const Application = require('../models/Application');
const { calculateMatchScore } = require('./skillMatcher');

const AI_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

const callAI = async (resumeText, jobDesc, candidateSkills, requiredSkills) => {
  try {
    const { data } = await axios.post(`${AI_URL}/match`, {
      resume_text: resumeText || '',
      job_description: jobDesc || '',
      candidate_skills: candidateSkills || [],
      required_skills: requiredSkills || [],
    }, { timeout: 8000 });
    return data;
  } catch {
    return null;
  }
};

const fix = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB\n');

  const applications = await Application.find({});
  let fixed = 0;

  for (const app of applications) {
    const [job, resume] = await Promise.all([
      Job.findById(app.jobId),
      Resume.findOne({ userId: app.userId }),
    ]);

    if (!job || !resume) {
      console.log(`  Skipping app ${app._id} — missing job or resume`);
      continue;
    }

    // Try Python AI service first
    const aiResult = await callAI(
      resume.extractedText,
      job.description,
      resume.extractedSkills,
      job.requiredSkills
    );

    let score, matchedSkills, missingSkills;

    if (aiResult) {
      score = Math.round(aiResult.combined_score);
      matchedSkills = aiResult.matched_skills;
      missingSkills = aiResult.missing_skills;
    } else {
      // Fallback to local matcher
      ({ score, matchedSkills, missingSkills } = calculateMatchScore(
        resume.extractedSkills, job.requiredSkills,
        resume.extractedText, job.description
      ));
    }

    const old = app.matchScore;
    await Application.findByIdAndUpdate(app._id, { matchScore: score, matchedSkills, missingSkills });

    console.log(`  ${app._id}: ${old}% → ${score}%  |  file: ${resume.fileName}  |  matched: [${matchedSkills.join(', ')}]`);
    fixed++;
  }

  console.log(`\nDone. Recalculated ${fixed} application(s).`);
  process.exit(0);
};

fix().catch((err) => { console.error(err); process.exit(1); });
