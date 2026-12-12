require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Job = require('../models/Job');
const Application = require('../models/Application');
const Resume = require('../models/Resume');
const axios = require('axios');
const { calculateMatchScore } = require('./skillMatcher');

const AI_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

const fix = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected\n');

  // Fix "full stack web developer" job — replace generic title-as-skill with real skills
  const updated = await Job.findOneAndUpdate(
    { title: /full stack web developer/i },
    {
      $set: {
        requiredSkills: ['React', 'Node.js', 'MongoDB', 'JavaScript', 'HTML', 'CSS', 'REST API', 'Git'],
        description: 'We are looking for a Full Stack Web Developer proficient in React, Node.js, MongoDB, JavaScript, HTML, CSS, REST API design and Git version control.',
      }
    },
    { new: true }
  );

  if (updated) {
    console.log(`Fixed job: "${updated.title}"`);
    console.log(`New skills: ${JSON.stringify(updated.requiredSkills)}\n`);
  }

  // Recalculate all applications with the fixed job data
  const applications = await Application.find({});
  for (const app of applications) {
    const [job, resume] = await Promise.all([
      Job.findById(app.jobId),
      Resume.findOne({ userId: app.userId }),
    ]);
    if (!job || !resume) continue;

    let score, matchedSkills, missingSkills;
    try {
      const { data } = await axios.post(`${AI_URL}/match`, {
        resume_text: resume.extractedText || '',
        job_description: job.description || '',
        candidate_skills: resume.extractedSkills || [],
        required_skills: job.requiredSkills || [],
      }, { timeout: 8000 });
      score = Math.round(data.combined_score);
      matchedSkills = data.matched_skills;
      missingSkills = data.missing_skills;
    } catch {
      ({ score, matchedSkills, missingSkills } = calculateMatchScore(
        resume.extractedSkills, job.requiredSkills, resume.extractedText, job.description
      ));
    }

    await Application.findByIdAndUpdate(app._id, { matchScore: score, matchedSkills, missingSkills });
    console.log(`  App ${app._id}: ${app.matchScore}% → ${score}%  |  ${resume.fileName}  |  matched: [${matchedSkills.join(', ')}]`);
  }

  console.log('\nDone.');
  process.exit(0);
};

fix().catch(e => { console.error(e); process.exit(1); });
