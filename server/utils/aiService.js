const { extractSkillsFromText, generateSummary, calculateMatchScore } = require('./skillMatcher');

/**
 * Extract skills from resume text using local NLP (natural + string-similarity)
 * @param {string} resumeText
 * @returns {Promise<string[]>}
 */
const extractSkillsWithAI = async (resumeText) => {
  return extractSkillsFromText(resumeText);
};

/**
 * Generate an extractive resume summary using TF-IDF
 * @param {string} resumeText
 * @returns {Promise<string>}
 */
const generateResumeSummary = async (resumeText) => {
  return generateSummary(resumeText);
};

/**
 * Recommend jobs for a candidate based on skill overlap scores
 * @param {string[]} candidateSkills
 * @param {Array} availableJobs
 * @returns {Promise<string>}
 */
const getJobRecommendations = async (candidateSkills, availableJobs) => {
  if (!availableJobs || availableJobs.length === 0) {
    return 'No jobs available to match against.';
  }

  // Score each job using the same match algorithm
  const scored = availableJobs
    .map((job) => {
      const { score, matchedSkills } = calculateMatchScore(candidateSkills, job.requiredSkills);
      return { title: job.title, score, matchedSkills };
    })
    .filter((j) => j.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  if (scored.length === 0) {
    return 'No strong matches found. Consider adding more skills to your resume.';
  }

  const lines = scored.map(
    (j, i) =>
      `${i + 1}. ${j.title} — ${j.score}% match (matched: ${j.matchedSkills.join(', ')})`
  );

  return `Top job matches based on your skills:\n\n${lines.join('\n')}`;
};

module.exports = { extractSkillsWithAI, generateResumeSummary, getJobRecommendations };
