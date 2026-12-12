/**
 * rescoreApplications.js
 * ──────────────────────
 * One-shot migration script: re-calculates matchScore for every application
 * in the database using the latest Phase 1 AI (Sentence-BERT + spaCy via
 * FastAPI, with local skill-matcher fallback).
 *
 * Usage (from the /server directory):
 *   node utils/rescoreApplications.js
 *
 * Options (env vars):
 *   DRY_RUN=true   — print what would change without writing to DB
 *   CANDIDATE_ID=  — only rescore applications for one candidate (ObjectId)
 *   JOB_ID=        — only rescore applications for one job (ObjectId)
 *
 * Prerequisites:
 *   • MongoDB running (uses MONGO_URI from .env)
 *   • FastAPI service running on localhost:8000 (optional — falls back to
 *     local matcher if unavailable)
 */

'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const axios    = require('axios');

const Application = require('../models/Application');
const Resume      = require('../models/Resume');
const Job         = require('../models/Job');
const { calculateMatchScore } = require('./skillMatcher');

// ─── Config ───────────────────────────────────────────────────────────────────

const DRY_RUN      = process.env.DRY_RUN === 'true';
const CANDIDATE_ID = process.env.CANDIDATE_ID || null;
const JOB_ID       = process.env.JOB_ID       || null;
const AI_URL       = process.env.AI_SERVICE_URL || 'http://localhost:8000';
const CONCURRENCY  = 5;   // parallel DB+AI calls at a time

// ─── AI client (inline — no circular deps) ───────────────────────────────────

const aiHttp = axios.create({ baseURL: AI_URL, timeout: 20000 });

async function matchWithAI(resumeText, jobDescription, candidateSkills, requiredSkills) {
  try {
    const { data } = await aiHttp.post('/match', {
      resume_text:      resumeText      || '',
      job_description:  jobDescription  || '',
      candidate_skills: candidateSkills || [],
      required_skills:  requiredSkills  || [],
    });
    return data;
  } catch {
    return null;   // FastAPI unavailable — caller will use local fallback
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Run an array of async tasks with a max concurrency limit */
async function pLimit(tasks, limit) {
  const results = [];
  let idx = 0;

  async function worker() {
    while (idx < tasks.length) {
      const i = idx++;
      results[i] = await tasks[i]();
    }
  }

  const workers = Array.from({ length: Math.min(limit, tasks.length) }, worker);
  await Promise.all(workers);
  return results;
}

// ─── Core rescore logic ───────────────────────────────────────────────────────

async function rescoreOne(app, resumeCache, jobCache, stats) {
  const appId = app._id.toString();

  // ── Fetch resume (cached per candidate) ──────────────────────────────────
  const candidateId = app.userId.toString();
  if (!resumeCache.has(candidateId)) {
    const r = await Resume.findOne({ userId: app.userId }).lean();
    resumeCache.set(candidateId, r || null);
  }
  const resume = resumeCache.get(candidateId);

  if (!resume) {
    console.warn(`  ⚠  No resume for candidate ${candidateId} — skipping app ${appId}`);
    stats.skipped++;
    return;
  }

  // ── Fetch job (cached per job) ────────────────────────────────────────────
  const jobId = app.jobId.toString();
  if (!jobCache.has(jobId)) {
    const j = await Job.findById(app.jobId).lean();
    jobCache.set(jobId, j || null);
  }
  const job = jobCache.get(jobId);

  if (!job) {
    console.warn(`  ⚠  Job ${jobId} not found — skipping app ${appId}`);
    stats.skipped++;
    return;
  }

  // ── Score ─────────────────────────────────────────────────────────────────
  let newScore, matchedSkills, missingSkills;

  const aiResult = await matchWithAI(
    resume.extractedText,
    job.description,
    resume.extractedSkills,
    job.requiredSkills
  );

  if (aiResult) {
    newScore      = Math.round(aiResult.combined_score);
    matchedSkills = aiResult.matched_skills  || [];
    missingSkills = aiResult.missing_skills  || [];
  } else {
    ({ score: newScore, matchedSkills, missingSkills } = calculateMatchScore(
      resume.extractedSkills || [],
      job.requiredSkills     || [],
      resume.extractedText   || '',
      `${job.title} ${job.description || ''}`,
      (resume.extractedSkills || []).join(' ')
    ));
  }

  const oldScore = app.matchScore;
  const delta    = newScore - oldScore;
  const method   = aiResult ? 'AI' : 'local';

  console.log(
    `  ${delta > 0 ? '↑' : delta < 0 ? '↓' : '='} ` +
    `[${method}] ${job.title.padEnd(35)} ` +
    `${String(oldScore).padStart(3)}% → ${String(newScore).padStart(3)}%` +
    (delta !== 0 ? `  (${delta > 0 ? '+' : ''}${delta})` : '  (no change)')
  );

  if (delta === 0) { stats.unchanged++; return; }

  if (!DRY_RUN) {
    await Application.findByIdAndUpdate(app._id, {
      previousScore: oldScore,
      matchScore:    newScore,
      matchedSkills,
      missingSkills,
    });
  }

  stats.updated++;
  stats.totalDelta += delta;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n══════════════════════════════════════════════════════');
  console.log('  RecruitAI — Application Score Migration');
  console.log('  Phase 1 AI Core (Sentence-BERT + spaCy)');
  console.log('══════════════════════════════════════════════════════');
  if (DRY_RUN) console.log('  ⚡ DRY RUN — no changes will be written\n');

  // ── Connect ───────────────────────────────────────────────────────────────
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`  ✓ MongoDB connected: ${process.env.MONGO_URI}\n`);

  // ── Check AI service ──────────────────────────────────────────────────────
  let aiAvailable = false;
  try {
    await aiHttp.get('/health');
    aiAvailable = true;
    console.log('  ✓ FastAPI AI service reachable — using Sentence-BERT scoring\n');
  } catch {
    console.log('  ⚠  FastAPI not reachable — will use local skill-matcher fallback\n');
  }

  // ── Build query ───────────────────────────────────────────────────────────
  const query = {};
  if (CANDIDATE_ID) { query.userId = CANDIDATE_ID; console.log(`  Filter: candidate ${CANDIDATE_ID}`); }
  if (JOB_ID)       { query.jobId  = JOB_ID;       console.log(`  Filter: job ${JOB_ID}`); }

  const applications = await Application.find(query).lean();
  console.log(`  Found ${applications.length} application(s) to process\n`);

  if (applications.length === 0) {
    console.log('  Nothing to do.\n');
    await mongoose.disconnect();
    return;
  }

  // ── Process ───────────────────────────────────────────────────────────────
  const resumeCache = new Map();
  const jobCache    = new Map();
  const stats       = { updated: 0, unchanged: 0, skipped: 0, totalDelta: 0 };

  const tasks = applications.map((app) => () =>
    rescoreOne(app, resumeCache, jobCache, stats)
  );

  await pLimit(tasks, CONCURRENCY);

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log('\n══════════════════════════════════════════════════════');
  console.log('  Summary');
  console.log('══════════════════════════════════════════════════════');
  console.log(`  Total processed : ${applications.length}`);
  console.log(`  Updated         : ${stats.updated}${DRY_RUN ? ' (dry run — not written)' : ''}`);
  console.log(`  Unchanged       : ${stats.unchanged}`);
  console.log(`  Skipped         : ${stats.skipped}`);
  if (stats.updated > 0) {
    const avg = (stats.totalDelta / stats.updated).toFixed(1);
    console.log(`  Avg score delta : ${avg > 0 ? '+' : ''}${avg} pts`);
  }
  console.log(`  AI method       : ${aiAvailable ? 'Sentence-BERT (FastAPI)' : 'Local skill-matcher'}`);
  console.log('══════════════════════════════════════════════════════\n');

  await mongoose.disconnect();
  console.log('  ✓ Done.\n');
}

main().catch((err) => {
  console.error('\n  ✗ Fatal error:', err.message);
  mongoose.disconnect();
  process.exit(1);
});
