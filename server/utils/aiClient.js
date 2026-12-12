/**
 * HTTP client for the Python FastAPI AI service (v2 — Sentence-BERT + spaCy).
 * Falls back gracefully if the AI service is unavailable.
 *
 * Response fields from /match:
 *   combined_score  — final score (skill 70% + semantic 30%)
 *   semantic_score  — Sentence-BERT cosine similarity
 *   skill_score     — skill overlap score
 *   matched_skills  — skills found in both resume and job
 *   missing_skills  — required skills not found in resume
 *   spacy_skills    — skills extracted by spaCy from resume text
 *   cosine_score    — alias for semantic_score (backward compat)
 */
const axios = require('axios');
const { notifyAdmin } = require('./notification');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

const aiClient = axios.create({
  baseURL: AI_SERVICE_URL,
  timeout: 15000, // increased — SBERT inference takes longer than TF-IDF
});

/**
 * Run Sentence-BERT semantic matching + spaCy skill extraction
 */
const matchResume = async (resumeText, jobDescription, candidateSkills, requiredSkills, jobTitle = '') => {
  try {
    const { data } = await aiClient.post('/match', {
      resume_text:      resumeText      || '',
      job_description:  jobDescription  || '',
      candidate_skills: candidateSkills || [],
      required_skills:  requiredSkills  || [],
      job_title:        jobTitle        || '',
    });
    return data;
  } catch (err) {
    console.warn('AI service unavailable, using fallback matcher:', err.message);
    // Notify admin about AI outage
    notifyAdmin('AI Service Unavailable', `matchResume failed: ${err.message}`);
    return null;
  }
};

/**
 * Run skill gap analysis (spaCy-augmented)
 */
const getSkillGap = async (candidateSkills, requiredSkills, resumeText = '') => {
  try {
    const { data } = await aiClient.post('/skill-gap', {
      candidate_skills: candidateSkills || [],
      required_skills: requiredSkills || [],
      resume_text: resumeText || '',
    });
    return data;
  } catch (err) {
    console.warn('AI service unavailable for skill gap:', err.message);
    notifyAdmin('AI Service Unavailable', `getSkillGap failed: ${err.message}`);
    return null;
  }
};

/**
 * Extract skills from text using spaCy
 */
const extractSkills = async (text) => {
  try {
    const { data } = await aiClient.post('/extract-skills', { text: text || '' });
    return data.skills || [];
  } catch (err) {
    console.warn('AI service unavailable for skill extraction:', err.message);
    notifyAdmin('AI Service Unavailable', `extractSkills failed: ${err.message}`);
    return [];
  }
};

/**
 * Run structured resume analysis (experience, roles, education)
 */
const analyzeResume = async (resumeText) => {
  try {
    const { data } = await aiClient.post('/analyze', { resume_text: resumeText || '' });
    return data;
  } catch (err) {
    console.warn('AI service unavailable for resume analysis:', err.message);
    notifyAdmin('AI Service Unavailable', `analyzeResume failed: ${err.message}`);
    return null;
  }
};

/**
 * Generate a "Why this job?" explanation for a candidate-job pair
 */
const explainMatch = async (payload) => {
  try {
    const { data } = await aiClient.post('/explain', payload);
    return data;
  } catch (err) {
    console.warn('AI service unavailable for match explanation:', err.message);
    notifyAdmin('AI Service Unavailable', `explainMatch failed: ${err.message}`);
    return null;
  }
};
const evaluateSystem = async (testCases, threshold = 50) => {
  try {
    const { data } = await aiClient.post('/evaluate', {
      test_cases: testCases,
      threshold,
    });
    return data;
  } catch (err) {
    console.warn('AI service unavailable for evaluation:', err.message);
    notifyAdmin('AI Service Unavailable', `evaluateSystem failed: ${err.message}`);
    return null;
  }
};

module.exports = { matchResume, getSkillGap, extractSkills, analyzeResume, explainMatch, evaluateSystem };
