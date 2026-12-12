const natural = require('natural');
const stringSimilarity = require('string-similarity');

const tokenizer = new natural.WordTokenizer();
const stemmer = natural.PorterStemmer;

/** Stem + normalize a string for comparison */
const normalize = (str) =>
  stemmer.stem(str.toLowerCase().trim().replace(/[^a-z0-9+#.]/g, ' ').trim());

// ─── Contextual disambiguation pairs ─────────────────────────────────────────
const DISAMBIGUATION_PAIRS = new Set([
  'java|javascript', 'javascript|java',
  'c|c++', 'c|c#', 'c++|c#',
  'r|ruby', 'r|rust',
  'go|graphql',
  'scala|scala.js',
  'python|pytorch',
  'node|node.js',
]);

const isAmbiguousPair = (a, b) => {
  const key    = a.toLowerCase() + '|' + b.toLowerCase();
  const keyRev = b.toLowerCase() + '|' + a.toLowerCase();
  return DISAMBIGUATION_PAIRS.has(key) || DISAMBIGUATION_PAIRS.has(keyRev);
};

// ─── Role-mismatch detection (Node.js fallback) ───────────────────────────────
// The Python AI service uses Sentence-BERT for role similarity.
// This fallback uses a lightweight keyword approach for the same purpose.
// It works for ANY job type — no hardcoded domain pairs needed.

// Role title keyword groups — each group is a distinct role family.
// A job title and CV title in DIFFERENT groups = role mismatch → penalty.
const ROLE_GROUPS = [
  // Medical doctors / physicians
  ['doctor', 'physician', 'surgeon', 'md', 'mbbs', 'doctor of medicine',
   'medicine graduate', 'medical officer', 'medical intern', 'resident', 'gp',
   'general practitioner', 'specialist', 'pediatrician', 'cardiologist',
   'neurologist', 'gynecologist', 'dermatologist', 'psychiatrist'],
  // Nursing
  ['nurse', 'registered nurse', 'rn', 'lpn', 'nursing', 'nurse practitioner',
   'clinical nurse', 'staff nurse', 'midwife', 'paramedic', 'emt'],
  // Software / tech
  ['software engineer', 'software developer', 'web developer', 'frontend developer',
   'backend developer', 'full stack developer', 'data scientist', 'data engineer',
   'devops engineer', 'mobile developer', 'programmer', 'cloud engineer'],
  // Finance
  ['accountant', 'auditor', 'financial analyst', 'banker', 'cpa', 'cfa',
   'tax consultant', 'bookkeeper'],
  // Education
  ['teacher', 'lecturer', 'professor', 'tutor', 'instructor'],
  // Marketing / creative
  ['digital marketer', 'content creator', 'graphic designer', 'copywriter',
   'seo specialist', 'social media manager', 'art director'],
  // Legal
  ['lawyer', 'attorney', 'legal counsel', 'paralegal', 'advocate'],
  // Hospitality
  ['chef', 'cook', 'waiter', 'barista', 'hotel manager', 'bartender'],
  // Logistics / transport
  ['driver', 'logistics coordinator', 'warehouse manager', 'delivery'],
  // Childcare
  ['nanny', 'babysitter', 'childcare worker', 'daycare'],
];

/**
 * Find which role group index a text belongs to (-1 if none matched).
 */
const detectRoleGroup = (text) => {
  const lower = text.toLowerCase();
  for (let i = 0; i < ROLE_GROUPS.length; i++) {
    if (ROLE_GROUPS[i].some((kw) => lower.includes(kw))) return i;
  }
  return -1;
};

/**
 * Detect the role group index of a text (-1 if unknown).
 * Exported for use in other modules if needed.
 */
const detectDomain = detectRoleGroup; // backward-compat alias

// ─── Soft skills that should NOT drive high scores ────────────────────────────
// These are generic traits that appear in almost every CV and job description.
// Matching only on these should not produce a high score.

const SOFT_SKILLS = new Set([
  'communication', 'leadership', 'teamwork', 'problem solving', 'creativity',
  'self-starter', 'creative', 'strategic thinker', 'organized', 'motivated',
  'passionate', 'detail-oriented', 'fast learner', 'adaptable', 'flexible',
  'proactive', 'collaborative', 'innovative', 'results-driven', 'hardworking',
  'dedicated', 'enthusiastic', 'positive attitude', 'time management',
  'multitasking', 'interpersonal', 'verbal communication', 'written communication',
  'critical thinking', 'analytical', 'research', 'presentation', 'negotiation',
]);

const isSoftSkill = (skill) => SOFT_SKILLS.has(skill.toLowerCase().trim());

const AMBIGUOUS_WORDS = new Set([
  'go', 'react', 'express', 'ruby', 'rust', 'swift', 'dart', 
  'spring', 'flask', 'rails', 'agile', 'scrum', 'oracle', 'r', 'c',
  'angular', 'vue', 'tableau', 'bootstrap'
]);


/**
 * Check if two skill strings match via:
 * 1. Exact / stem match
 * 2. Substring containment (skipped for known ambiguous pairs)
 * 3. Token-level stem match (multi-word skills only)
 * 4. Fuzzy similarity >= 0.75
 */
const skillsMatch = (candidateSkill, requiredSkill) => {
  const c = candidateSkill.toLowerCase().trim();
  const r = requiredSkill.toLowerCase().trim();

  if (c === r) return true;
  if (normalize(c) === normalize(r)) return true;

  // Single-character skills must NEVER use substring matching
  if (c.length === 1 || r.length === 1) return false;

  if (!isAmbiguousPair(c, r)) {
    if (c.includes(r) || r.includes(c)) return true;
  }

  const cTokens = tokenizer.tokenize(c);
  const rTokens = tokenizer.tokenize(r);
  if (cTokens.length > 1 || rTokens.length > 1) {
    const shorter = cTokens.length <= rTokens.length ? cTokens : rTokens;
    const longer  = cTokens.length <= rTokens.length ? rTokens : cTokens;
    if (shorter.every((st) => longer.some((lt) => normalize(st) === normalize(lt)))) {
      return true;
    }
  }

  return stringSimilarity.compareTwoStrings(c, r) >= 0.75;
};

/**
 * Check if a required skill appears in resume text using word-boundary matching.
 */
const skillInText = (requiredSkill, resumeText) => {
  if (!resumeText || !requiredSkill) return false;
  const text  = resumeText.toLowerCase();
  const skill = requiredSkill.toLowerCase().trim();

  // Skip raw text boundary matching for extremely common words to avoid noise (e.g. 'go' as a verb)
  // For these, we rely on the pre-extracted candidateSkills which have passed POS/capitalization checks.
  if (AMBIGUOUS_WORDS.has(skill)) return false;

  const chars = skill.split('');
  const escaped = chars.map((ch) => {
    if ('-[]/{}()*+?.\\^$|'.indexOf(ch) !== -1) return '\\' + ch;
    return ch;
  }).join('');

  try {
    const pattern = new RegExp('\\b' + escaped + '\\b');
    return pattern.test(text);
  } catch (_) {
    return text.indexOf(' ' + skill + ' ') !== -1
      || text.startsWith(skill + ' ')
      || text.endsWith(' ' + skill);
  }
};

/**
 * Calculate match score with domain-mismatch penalty and soft-skill cap.
 *
 * Rules:
 * 1. No required skills → 0 (cannot score without knowing what the job needs)
 * 2. All required skills are soft skills → cap at 25% (soft skills alone ≠ fit)
 * 3. Domain mismatch (e.g. Engineering CV vs Creative/Marketing job) → 50% penalty
 * 4. Fewer than 2 hard technical skills matched → cap at 40%
 *
 * @param {string[]} candidateSkills
 * @param {string[]} requiredSkills
 * @param {string}   resumeText
 * @param {string}   jobContext  — job title + description (for domain detection)
 * @param {string}   cvContext   — candidate's role/summary text (for domain detection)
 */
const calculateMatchScore = (
  candidateSkills,
  requiredSkills,
  resumeText = '',
  jobContext = '',
  cvContext = ''
) => {
  if (!requiredSkills || requiredSkills.length === 0) {
    return { score: 0, matchedSkills: [], missingSkills: [], domainPenalty: false };
  }

  const matchedSkills = [];
  const missingSkills = [];

  for (const required of requiredSkills) {
    const matchedBySkills = candidateSkills.some((cs) => skillsMatch(cs, required));
    const matchedByText   = !matchedBySkills && skillInText(required, resumeText);

    if (matchedBySkills || matchedByText) {
      matchedSkills.push(required);
    } else {
      missingSkills.push(required);
    }
  }

  let score = Math.round((matchedSkills.length / requiredSkills.length) * 100);

  // ── Rule 2: Soft-skill-only cap ───────────────────────────────────────────
  // If ALL required skills are soft skills, cap at 25.
  // Matching only "creative", "self-starter", "organized" is not a real match.
  const hardRequired = requiredSkills.filter((s) => !isSoftSkill(s));
  const hardMatched  = matchedSkills.filter((s) => !isSoftSkill(s));

  if (hardRequired.length === 0) {
    // Job only lists soft skills — cap at 25 regardless of match count
    score = Math.min(score, 25);
  } else if (hardMatched.length === 0) {
    // Zero hard technical skills matched — cap at 15
    // This is the key guard against cross-domain false positives in the fallback.
    score = Math.min(score, 15);
  } else if (hardMatched.length < 2 && hardRequired.length >= 2) {
    // Job has hard skills but candidate matched fewer than 2 — cap at 40
    score = Math.min(score, 40);
  }

  // ── Rule 3: Role-mismatch penalty ────────────────────────────────────────
  // Compare the job's target role vs the candidate's CV role using role groups.
  // If they belong to different known role groups, apply a hard cap.
  // Works for any job type — no hardcoded domain pairs needed.
  const jobRoleGroup = detectRoleGroup(jobContext);
  const cvRoleGroup  = detectRoleGroup(cvContext);
  let domainPenalty = false;

  if (jobRoleGroup !== -1 && cvRoleGroup !== -1 && jobRoleGroup !== cvRoleGroup) {
    score = Math.min(score, 15);
    domainPenalty = true;
  }

  return { score, matchedSkills, missingSkills, domainPenalty };
};

/**
 * Extract skills from raw resume text using vocabulary matching + NLP stemming.
 */
const extractSkillsFromText = (text) => {
  const skillsVocabulary = [
    // ── Software / Tech ───────────────────────────────────────────────────
    'javascript', 'python', 'java', 'c++', 'c#', 'typescript', 'php', 'ruby', 'go',
    'rust', 'swift', 'kotlin', 'scala', 'r', 'matlab', 'perl', 'dart',
    'react', 'angular', 'vue', 'next.js', 'nuxt', 'svelte', 'html', 'css',
    'tailwind', 'bootstrap', 'sass', 'webpack', 'vite', 'redux',
    'node.js', 'express', 'django', 'flask', 'fastapi', 'spring', 'laravel',
    'rails', 'asp.net', 'graphql', 'rest api', 'microservices', 'socket.io',
    'mongodb', 'mysql', 'postgresql', 'redis', 'sqlite', 'oracle', 'firebase',
    'elasticsearch', 'cassandra', 'dynamodb',
    'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'terraform', 'ansible',
    'ci/cd', 'jenkins', 'github actions', 'linux', 'nginx',
    'machine learning', 'deep learning', 'tensorflow', 'pytorch', 'keras',
    'pandas', 'numpy', 'scikit-learn', 'data analysis', 'nlp', 'computer vision',
    'tableau', 'power bi',
    'git', 'github', 'jira', 'agile', 'scrum', 'tdd', 'unit testing',
    'project management', 'communication', 'leadership', 'problem solving',
    'full-stack', 'fullstack', 'full stack', 'backend', 'frontend', 'devops',

    // ── Healthcare / Nursing ──────────────────────────────────────────────
    'patient care', 'patient assessment', 'patient education', 'patient advocacy',
    'patient safety', 'patient monitoring', 'patient triage',
    'vital signs', 'vital signs monitoring',
    'medication administration', 'medication management', 'drug administration',
    'electronic health records', 'ehr', 'emr', 'electronic medical records',
    'emergency triage', 'triage', 'emergency care', 'emergency medicine',
    'clinical documentation', 'clinical documentation reporting', 'medical documentation',
    'critical care', 'icu', 'intensive care', 'icu monitoring',
    'wound care', 'iv therapy', 'phlebotomy', 'catheterization',
    'nursing', 'registered nurse', 'rn', 'licensed practical nurse', 'lpn',
    'healthcare management', 'healthcare', 'clinical care', 'clinical skills',
    'infection control', 'sterile technique', 'aseptic technique',
    'cpr', 'bls', 'acls', 'first aid', 'life support',
    'post-operative care', 'pre-operative care', 'surgical nursing',
    'pediatric care', 'geriatric care', 'obstetric care', 'midwifery',
    'mental health', 'psychiatric nursing', 'counseling',
    'physical assessment', 'health assessment', 'diagnostic testing',
    'laboratory', 'lab technician', 'specimen collection',
    'radiology', 'imaging', 'x-ray', 'mri', 'ct scan',
    'pharmacy', 'pharmacology', 'drug interactions',
    'team collaboration', 'interdisciplinary team', 'multidisciplinary',
    'family education', 'health education', 'discharge planning',
    'case management', 'care coordination', 'care planning',
    'medical records', 'charting', 'documentation',
    'infection prevention', 'hygiene', 'sanitation',
    'dialysis', 'oncology', 'cardiology', 'neurology', 'orthopedics',

    // ── Finance / Accounting ──────────────────────────────────────────────
    'accounting', 'bookkeeping', 'financial analysis', 'financial reporting',
    'budgeting', 'forecasting', 'auditing', 'tax preparation', 'payroll',
    'accounts payable', 'accounts receivable', 'general ledger',
    'quickbooks', 'sap', 'excel', 'financial modeling', 'risk management',
    'compliance', 'ifrs', 'gaap', 'cpa', 'cfa',

    // ── Marketing / Creative ──────────────────────────────────────────────
    'content creation', 'social media', 'seo', 'sem', 'google analytics',
    'email marketing', 'copywriting', 'graphic design', 'video editing',
    'adobe photoshop', 'adobe illustrator', 'canva', 'figma',
    'brand management', 'digital marketing', 'campaign management',

    // ── Education ─────────────────────────────────────────────────────────
    'curriculum development', 'lesson planning', 'classroom management',
    'teaching', 'tutoring', 'e-learning', 'lms',

    // ── Childcare ─────────────────────────────────────────────────────────
    'childcare', 'child development', 'early childhood education',
    'babysitting', 'nanny', 'first aid', 'cpr',

    // ── General Professional ──────────────────────────────────────────────
    'microsoft office', 'word', 'powerpoint', 'data entry',
    'customer service', 'sales', 'negotiation', 'public speaking',
    'research', 'report writing', 'time management',
  ];

  const found = new Set();
  const lowerText = text.toLowerCase();

  for (const skill of skillsVocabulary) {
    // Use regex with word boundaries to avoid 'r' matching in 'car'
    // (?<!\w) and (?!\w) handle boundaries including symbols like C++
    const escaped = skill.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
    const pattern = new RegExp(`(?<!\\w)${escaped}(?!\\w)`, 'i');
    
    if (pattern.test(text)) {
      // Noise filter for common short words: require capitalization in original text
      if (AMBIGUOUS_WORDS.has(skill)) {
        // For short ambiguous words, require capitalization and ensure it's not followed by a dot (initials)
        const lookahead = (skill.length === 1) ? '(?![\\w.])' : '(?!\\w)';
        const capPattern = new RegExp(`(?<!\\w)${skill.toUpperCase()}${lookahead}`);
        if (capPattern.test(text)) {
          found.add(skill);
        }
      } else {
        found.add(skill);
      }
    }
  }

  const tokens = tokenizer.tokenize(lowerText);
  const stemmedTokens = tokens.map((t) => stemmer.stem(t));
  for (const skill of skillsVocabulary) {
    if (found.has(skill)) continue;
    const words = skill.split(/\s+/);
    if (words.length === 1 && stemmedTokens.includes(stemmer.stem(words[0]))) {
      found.add(skill);
    }
  }

  return Array.from(found);
};

/**
 * Extractive summary using TF-IDF sentence scoring.
 * Prioritises sentences containing technical terms over generic soft-skill sentences.
 */
const generateSummary = (text) => {
  const sentences = text
    .replace(/\n+/g, ' ')
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 30 && s.length < 300);

  if (sentences.length === 0) return text.substring(0, 300).trim();

  const tfidf = new natural.TfIdf();
  sentences.forEach((s) => tfidf.addDocument(s));

  const scores = sentences.map((sentence, i) => {
    let score = 0;
    tfidf.listTerms(i).slice(0, 10).forEach((item) => { score += item.tfidf; });

    // Boost sentences that contain technical tool names (not just soft skills)
    const lower = sentence.toLowerCase();
    const techBoost = extractSkillsFromText(lower)
      .filter((s) => !isSoftSkill(s)).length * 2;
    score += techBoost;

    // Penalise sentences that are purely soft-skill descriptions
    const softCount = Array.from(SOFT_SKILLS).filter((s) => lower.includes(s)).length;
    if (softCount > 2) score *= 0.5;

    return score;
  });

  const topIndices = scores
    .map((score, i) => ({ score, i }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.i)
    .sort((a, b) => a - b);

  return topIndices.map((i) => sentences[i]).join('. ') + '.';
};

module.exports = {
  calculateMatchScore,
  extractSkillsFromText,
  generateSummary,
  skillsMatch,
  detectDomain,
  isSoftSkill,
};
