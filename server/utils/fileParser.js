const { PDFParse } = require('pdf-parse');
const mammoth = require('mammoth');
const fs = require('fs');

/**
 * Clean raw extracted text:
 * - Collapse excessive whitespace / blank lines
 * - Remove non-printable characters
 * - Preserve section structure with single newlines
 */
const cleanText = (raw) => {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[^\x20-\x7E\n]/g, ' ')   // strip non-ASCII / non-printable
    .replace(/[ \t]{2,}/g, ' ')          // collapse horizontal whitespace
    .replace(/\n{3,}/g, '\n\n')          // max 2 consecutive blank lines
    .trim();
};

/**
 * Extract plain text from a PDF or DOCX file.
 * @param {string} filePath - absolute path to the file
 * @param {string} mimetype - file MIME type
 * @returns {Promise<string>} cleaned extracted text
 */
const extractTextFromFile = async (filePath, mimetype) => {
  try {
    let raw = '';

    if (mimetype === 'application/pdf') {
      const dataBuffer = fs.readFileSync(filePath);
      const parser = new PDFParse({ data: dataBuffer });
      const result = await parser.getText();
      raw = result.text;
    } else if (
      mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimetype === 'application/msword'
    ) {
      const result = await mammoth.extractRawText({ path: filePath });
      raw = result.value;
    } else {
      throw new Error('Unsupported file type. Please upload PDF or DOCX.');
    }

    return cleanText(raw);
  } catch (err) {
    throw new Error(`File parsing failed: ${err.message}`);
  }
};

// ─── Structured Resume Analysis ───────────────────────────────────────────────

const DEGREE_PATTERNS = [
  { re: /\b(ph\.?d|doctor of philosophy)\b/i,                    degree: 'PhD' },
  { re: /\b(m\.?sc?|master of science|master'?s?)\b/i,           degree: 'MSc' },
  { re: /\b(m\.?b\.?a|master of business)\b/i,                   degree: 'MBA' },
  { re: /\b(b\.?sc?|bachelor of science|bachelor'?s?)\b/i,       degree: 'BSc' },
  { re: /\b(b\.?a\.?|bachelor of arts)\b/i,                      degree: 'BA' },
  { re: /\b(b\.?eng?|bachelor of engineering)\b/i,               degree: 'BEng' },
  { re: /\b(associate'?s?|a\.?a\.?|a\.?s\.?)\b/i,               degree: 'Associate' },
  { re: /\b(diploma|certificate|certification)\b/i,              degree: 'Diploma/Cert' },
];

const FIELD_KEYWORDS = [
  'computer science', 'software engineering', 'information technology',
  'information systems', 'data science', 'electrical engineering',
  'mathematics', 'physics', 'business administration', 'management',
  'economics', 'finance', 'accounting', 'marketing', 'design',
];

const ROLE_PATTERNS = [
  /\b(senior|lead|principal|staff|junior|associate|mid[\s-]?level)?\s*(software|full[\s-]?stack|frontend|back[\s-]?end|mobile|ios|android|devops|cloud|data|ml|ai|machine learning|site reliability)\s*(engineer|developer|architect|scientist|analyst|specialist|consultant|manager|lead)\b/gi,
  /\b(product|project|engineering|technical|it|systems?)\s*(manager|lead|director|head|officer)\b/gi,
  /\b(ui\/ux|ux|ui)\s*(designer|developer|engineer|researcher)\b/gi,
  /\b(database|network|security|systems?)\s*(administrator|engineer|analyst)\b/gi,
  /\b(cto|ceo|coo|vp of engineering|director of engineering)\b/gi,
];

const EXPERIENCE_YEAR_RE = /(\d+)\+?\s*years?\s*(of\s*)?(experience|exp\.?|work)/gi;
const DATE_RANGE_RE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{4}\s*[-–—to]+\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{4}\b/gi;
const YEAR_ONLY_RE = /\b(20\d{2}|19\d{2})\s*[-–—to]+\s*(20\d{2}|19\d{2}|present|current|now)\b/gi;

/**
 * Estimate total years of experience from resume text.
 * Strategy: explicit "X years of experience" > count date ranges > fallback null.
 */
const estimateYearsExperience = (text) => {
  // Explicit statement
  const explicit = [...text.matchAll(EXPERIENCE_YEAR_RE)];
  if (explicit.length > 0) {
    return Math.max(...explicit.map((m) => parseInt(m[1], 10)));
  }

  // Count date ranges (each range ≈ one job)
  const ranges = [...text.matchAll(DATE_RANGE_RE), ...text.matchAll(YEAR_ONLY_RE)];
  if (ranges.length > 0) {
    // Rough heuristic: each role averages ~2 years
    return Math.min(ranges.length * 2, 20);
  }

  return null;
};

/**
 * Classify experience level from years + title signals.
 */
const classifyExperienceLevel = (years, roles) => {
  const rolesLower = roles.join(' ').toLowerCase();
  if (rolesLower.includes('senior') || rolesLower.includes('lead') || rolesLower.includes('principal')) return 'senior';
  if (rolesLower.includes('junior') || rolesLower.includes('associate') || rolesLower.includes('intern')) return 'junior';
  if (years === null) return '';
  if (years >= 7) return 'senior';
  if (years >= 3) return 'mid';
  return 'junior';
};

/**
 * Extract education entries from resume text.
 */
const extractEducation = (text) => {
  const education = [];
  const lines = text.split('\n');

  for (const line of lines) {
    for (const { re, degree } of DEGREE_PATTERNS) {
      if (re.test(line)) {
        const field = FIELD_KEYWORDS.find((f) => line.toLowerCase().includes(f)) || '';
        // Try to find institution name: look for capitalised words near the degree
        const instMatch = line.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,4})\b/);
        education.push({
          degree,
          field,
          institution: instMatch ? instMatch[1] : '',
        });
        break; // one degree per line
      }
    }
  }

  // Deduplicate by degree+field
  const seen = new Set();
  return education.filter(({ degree, field }) => {
    const key = `${degree}:${field}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/**
 * Extract job roles/titles from resume text.
 */
const extractRoles = (text) => {
  const found = new Set();
  for (const pattern of ROLE_PATTERNS) {
    const matches = [...text.matchAll(pattern)];
    for (const m of matches) {
      found.add(m[0].trim().replace(/\s+/g, ' '));
    }
  }
  return [...found].slice(0, 10); // cap at 10 roles
};

/**
 * Full structured analysis of resume text.
 * Returns skills, experience level, years, education, and roles.
 */
const analyzeResume = (text) => {
  const roles = extractRoles(text);
  const years = estimateYearsExperience(text);
  const experienceLevel = classifyExperienceLevel(years, roles);
  const education = extractEducation(text);
  return { roles, totalYearsExp: years, experienceLevel, education };
};

module.exports = { extractTextFromFile, analyzeResume };
