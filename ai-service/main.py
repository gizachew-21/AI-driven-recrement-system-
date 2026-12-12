"""
AI Service — FastAPI  v2.0
Upgraded from TF-IDF to:
  - spaCy (en_core_web_sm)  for NLP-based skill & entity extraction
  - Sentence-BERT (all-MiniLM-L6-v2) for semantic similarity

Scoring formula (when required_skills are provided):
  combined = skill_score * 0.70 + semantic_score * 0.30

All existing endpoints (/match, /skill-gap, /evaluate) are preserved
with the same request/response shapes so the Node.js backend needs
no changes.
"""

from __future__ import annotations

import re
import logging
from typing import List, Optional

import numpy as np
import spacy
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity

# ─── Logging ─────────────────────────────────────────────────────────────────

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ─── App ─────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Resume Screening AI Service",
    version="2.0.0",
    description="Sentence-BERT + spaCy powered resume screening",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Model Loading (once at startup) ─────────────────────────────────────────

logger.info("Loading spaCy model...")
try:
    nlp = spacy.load("en_core_web_sm")
    logger.info("spaCy model loaded.")
except OSError:
    raise RuntimeError(
        "spaCy model 'en_core_web_sm' not found. "
        "Run: python -m spacy download en_core_web_sm"
    )

logger.info("Loading Sentence-BERT model...")
sbert_model = SentenceTransformer("all-MiniLM-L6-v2")
logger.info("Sentence-BERT model loaded.")

# ─── Tech Skills Vocabulary ───────────────────────────────────────────────────
# Used as a lookup set to filter spaCy tokens into recognised skills.

SKILLS_VOCAB: set[str] = {
    # Languages
    "python", "javascript", "typescript", "java", "c++", "c#", "go", "rust",
    "swift", "kotlin", "scala", "ruby", "php", "r", "matlab", "dart", "perl",
    # Frontend
    "react", "angular", "vue", "next.js", "nuxt", "svelte", "html", "css",
    "tailwind", "bootstrap", "sass", "webpack", "vite", "redux",
    # Backend
    "node.js", "express", "django", "flask", "fastapi", "spring", "laravel",
    "rails", "asp.net", "graphql", "rest api", "microservices", "socket.io",
    # Databases
    "mongodb", "mysql", "postgresql", "redis", "sqlite", "oracle", "firebase",
    "elasticsearch", "cassandra", "dynamodb",
    # Cloud & DevOps
    "aws", "azure", "gcp", "docker", "kubernetes", "terraform", "ansible",
    "ci/cd", "jenkins", "github actions", "linux", "nginx",
    # Data & AI
    "machine learning", "deep learning", "tensorflow", "pytorch", "keras",
    "pandas", "numpy", "scikit-learn", "data analysis", "nlp",
    "computer vision", "tableau", "power bi",
    # Tools & practices
    "git", "github", "jira", "agile", "scrum", "tdd", "unit testing",
    "project management", "communication", "leadership", "problem solving",
    "full-stack", "fullstack", "full stack", "backend", "frontend", "devops",
}

AMBIGUOUS_WORDS: set[str] = {
    "go", "react", "express", "ruby", "rust", "swift", "dart", 
    "spring", "flask", "rails", "agile", "scrum", "oracle", "r", "c",
    "angular", "vue", "tableau", "bootstrap"
}


# ─── Learning Resources ───────────────────────────────────────────────────────

LEARNING_RESOURCES: dict[str, dict] = {
    "react":            {"platform": "freeCodeCamp",          "url": "https://www.freecodecamp.org/learn/front-end-development-libraries/"},
    "node.js":          {"platform": "The Odin Project",      "url": "https://www.theodinproject.com/paths/full-stack-javascript"},
    "python":           {"platform": "Python.org",            "url": "https://docs.python.org/3/tutorial/"},
    "machine learning": {"platform": "Coursera (Andrew Ng)",  "url": "https://www.coursera.org/learn/machine-learning"},
    "docker":           {"platform": "Docker Docs",           "url": "https://docs.docker.com/get-started/"},
    "aws":              {"platform": "AWS Training",          "url": "https://aws.amazon.com/training/"},
    "mongodb":          {"platform": "MongoDB University",    "url": "https://university.mongodb.com/"},
    "postgresql":       {"platform": "PostgreSQL Tutorial",   "url": "https://www.postgresqltutorial.com/"},
    "typescript":       {"platform": "TypeScript Handbook",   "url": "https://www.typescriptlang.org/docs/handbook/"},
    "kubernetes":       {"platform": "Kubernetes Docs",       "url": "https://kubernetes.io/docs/tutorials/"},
    "graphql":          {"platform": "GraphQL.org",           "url": "https://graphql.org/learn/"},
    "git":              {"platform": "Git SCM",               "url": "https://git-scm.com/book/en/v2"},
    "agile":            {"platform": "Atlassian",             "url": "https://www.atlassian.com/agile"},
    "data analysis":    {"platform": "Kaggle",                "url": "https://www.kaggle.com/learn/pandas"},
    "deep learning":    {"platform": "fast.ai",               "url": "https://www.fast.ai/"},
}

# ─── Domain classification ────────────────────────────────────────────────────

DOMAIN_SIGNALS: dict[str, list[str]] = {
    "engineering": [
        "software", "developer", "engineer", "programming", "coding", "backend",
        "frontend", "full stack", "fullstack", "devops", "cloud", "database",
        "api", "react", "node", "python", "java", "typescript", "javascript",
        "machine learning", "data science", "ai", "ml", "deep learning",
        "mobile", "ios", "android", "web development", "system design",
    ],
    "creative_marketing": [
        "content creator", "digital marketer", "social media", "copywriter",
        "graphic design", "video editing", "photography", "branding", "seo",
        "influencer", "creative director", "art director", "marketing manager",
        "campaign", "advertising", "public relations", "pr", "content strategy",
        "adobe", "photoshop", "illustrator", "premiere", "canva",
        "brand", "storytelling", "viral", "engagement", "audience",
    ],
    "healthcare": [
        "nurse", "doctor", "physician", "medical", "clinical", "patient care",
        "healthcare", "hospital", "pharmacy", "dentist", "therapist", "surgeon",
    ],
    "finance": [
        "accountant", "auditor", "financial analyst", "banker", "investment",
        "portfolio", "tax", "bookkeeping", "cpa", "cfa", "actuary",
    ],
    "childcare": [
        "nanny", "babysitter", "childcare", "nursery", "daycare",
        "child development", "early childhood", "parenting support",
    ],
}

INCOMPATIBLE_DOMAINS: list[tuple[str, str]] = [
    ("engineering", "creative_marketing"),
    ("engineering", "healthcare"),
    ("engineering", "childcare"),
    ("creative_marketing", "engineering"),
    ("creative_marketing", "healthcare"),
    ("creative_marketing", "childcare"),
    ("healthcare", "engineering"),
    ("healthcare", "creative_marketing"),
    ("childcare", "engineering"),
    ("childcare", "creative_marketing"),
    ("finance", "childcare"),
    ("finance", "healthcare"),
]

# Generic soft skills that should NOT drive high scores
SOFT_SKILLS: set[str] = {
    "communication", "leadership", "teamwork", "problem solving", "creativity",
    "self-starter", "creative", "strategic thinker", "organized", "motivated",
    "passionate", "detail-oriented", "fast learner", "adaptable", "flexible",
    "proactive", "collaborative", "innovative", "results-driven", "hardworking",
    "dedicated", "enthusiastic", "positive attitude", "time management",
    "multitasking", "interpersonal", "critical thinking", "analytical",
    "research", "presentation", "negotiation",
}


def detect_domain(text: str) -> Optional[str]:
    text_lower = text.lower()
    scores = {d: sum(1 for s in signals if s in text_lower)
              for d, signals in DOMAIN_SIGNALS.items()}
    best = max(scores.items(), key=lambda x: x[1])
    return best[0] if best[1] >= 1 else None


def is_soft_skill(skill: str) -> bool:
    return skill.lower().strip() in SOFT_SKILLS

class MatchRequest(BaseModel):
    resume_text: str
    job_description: str
    required_skills: List[str] = []
    candidate_skills: List[str] = []
    job_title: Optional[str] = ""        # used for domain detection
    cv_context: Optional[str] = ""       # candidate's role/skills summary

class MatchResponse(BaseModel):
    # v2 fields
    semantic_score: float
    skill_score: float
    combined_score: float
    matched_skills: List[str]
    missing_skills: List[str]
    spacy_skills: List[str]
    domain_penalty: bool         # True if a domain-mismatch penalty was applied
    # v1 backward-compat aliases
    cosine_score: float
    tfidf_details: dict

class SkillGapRequest(BaseModel):
    candidate_skills: List[str]
    required_skills: List[str]
    resume_text: Optional[str] = ""

class SkillGapResponse(BaseModel):
    matched_skills: List[str]
    missing_skills: List[str]
    match_percentage: float
    gap_severity: str
    learning_suggestions: List[dict]

class EvaluationRequest(BaseModel):
    test_cases: List[dict]
    threshold: float = 50.0

class EvaluationResponse(BaseModel):
    precision: float
    recall: float
    f1_score: float
    accuracy: float
    true_positives: int
    false_positives: int
    true_negatives: int
    false_negatives: int
    total_cases: int
    details: List[dict]

# ─── Core NLP Functions ───────────────────────────────────────────────────────

def extract_skills_spacy(text: str) -> List[str]:
    """
    Extract tech skills from text using spaCy tokenisation + vocabulary lookup.
    Upgraded to use regex word boundaries and POS tagging to prevent NLP noise 
    from common English words like 'go', 'react', 'r'.
    """
    if not text or not text.strip():
        return []

    found: set[str] = set()
    text_lower = text.lower()

    # Pass 1 — unambiguous and multi-word skills via regex word boundaries
    for skill in SKILLS_VOCAB:
        if skill not in AMBIGUOUS_WORDS:
            # (?<!\w) and (?!\w) handle boundaries including symbols like C++
            pattern = r'(?<!\w)' + re.escape(skill) + r'(?!\w)'
            if re.search(pattern, text_lower):
                found.add(skill)

    # Pass 2 — spaCy for precise POS tagging of ambiguous single-word skills
    # Do NOT lowercase before spaCy to preserve POS tags (e.g. PROPN for "Go")
    doc = nlp(text[:100_000])  # cap at 100k chars to avoid memory issues
    
    for token in doc:
        word = token.text.lower().strip()
        lemma = token.lemma_.lower().strip()
        
        match = None
        if word in AMBIGUOUS_WORDS and word in SKILLS_VOCAB:
            match = word
        elif lemma in AMBIGUOUS_WORDS and lemma in SKILLS_VOCAB:
            match = lemma
            
        if match:
            # Filter 1: Verbs are usually noise (e.g., "I go", "to react")
            if token.pos_ == "VERB":
                continue
                
            # Filter 2: Single-letter skills ('r', 'c') should be capitalized or explicitly PROPN
            if match in {"r", "c"}:
                if token.text not in {"R", "C"} and token.pos_ != "PROPN":
                    continue
                # Exclude if followed by a dot (likely a name initial like "Mittal, R.")
                if token.i + 1 < len(doc) and doc[token.i + 1].text == ".":
                    continue
                    
            # Filter 3: Extreme noise word 'go'. Must be capitalized "Go" or PROPN.
            if match == "go":
                if token.text not in {"Go", "GO"} and token.pos_ != "PROPN":
                    continue
                    
            found.add(match)

    return sorted(found)


def normalize_skill(skill: str) -> str:
    return skill.lower().strip()


# Skills that are substrings of each other but are DIFFERENT technologies.
# Substring containment must NOT count as a match for these pairs.
AMBIGUOUS_PAIRS: set[frozenset] = {
    frozenset({"java", "javascript"}),
    frozenset({"c", "c++"}),
    frozenset({"c", "c#"}),
    frozenset({"c++", "c#"}),
    frozenset({"r", "ruby"}),
    frozenset({"r", "rust"}),
    frozenset({"python", "pytorch"}),
    frozenset({"go", "graphql"}),
}


def is_ambiguous_pair(a: str, b: str) -> bool:
    return frozenset({a.lower().strip(), b.lower().strip()}) in AMBIGUOUS_PAIRS


def match_skills(
    candidate_skills: List[str],
    required_skills: List[str],
    resume_text: str = "",
) -> dict:
    """
    Match candidate skills against required skills.
    Returns score=0 when required_skills is empty — cannot score without
    knowing what the job needs.
    """
    if not required_skills:
        return {"score": 0.0, "matched": [], "missing": []}

    matched: List[str] = []
    missing: List[str] = []
    resume_lower = resume_text.lower()

    for req in required_skills:
        req_norm = normalize_skill(req)
        found = False

        for cs in candidate_skills:
            cs_norm = normalize_skill(cs)
            if cs_norm == req_norm:
                found = True
                break
            # Substring only if not a known ambiguous pair
            if not is_ambiguous_pair(cs_norm, req_norm):
                # Avoid substring matches for ambiguous words to prevent 'go' matching 'django' etc.
                if req_norm not in AMBIGUOUS_WORDS and cs_norm not in AMBIGUOUS_WORDS:
                    if req_norm in cs_norm or cs_norm in req_norm:
                        found = True
                        break

        # Raw text fallback — use word-boundary check to avoid java/javascript confusion.
        # Skip this fallback for AMBIGUOUS_WORDS to avoid false positives (e.g. 'go' as a verb).
        # We trust extract_skills_spacy to have caught these if they were actual skills.
        if not found and resume_lower and req_norm not in AMBIGUOUS_WORDS:
            import re as _re
            pattern = r'\b' + _re.escape(req_norm) + r'\b'
            if _re.search(pattern, resume_lower):
                found = True

        (matched if found else missing).append(req)

    score = round(len(matched) / len(required_skills) * 100, 2)
    return {"score": score, "matched": matched, "missing": missing}


def compute_semantic_similarity(text_a: str, text_b: str) -> float:
    """
    Compute semantic similarity between two texts using Sentence-BERT.
    Returns a score in [0, 100].
    """
    if not text_a.strip() or not text_b.strip():
        return 0.0

    try:
        # Truncate to avoid excessive memory use (SBERT handles up to ~512 tokens)
        embeddings = sbert_model.encode(
            [text_a[:4096], text_b[:4096]],
            convert_to_numpy=True,
            show_progress_bar=False,
        )
        sim = cosine_similarity(embeddings[0:1], embeddings[1:2])[0][0]
        return round(float(np.clip(sim, 0.0, 1.0)) * 100, 2)
    except Exception as exc:
        logger.warning("Sentence-BERT error: %s", exc)
        return 0.0


def get_learning_suggestion(skill: str) -> dict:
    skill_lower = skill.lower()
    for key, resource in LEARNING_RESOURCES.items():
        if key in skill_lower or skill_lower in key:
            return {"skill": skill, "platform": resource["platform"], "url": resource["url"]}
    return {
        "skill": skill,
        "platform": "Coursera / Udemy",
        "url": f"https://www.coursera.org/search?query={skill.replace(' ', '+')}",
    }

# ─── Scoring Engine ───────────────────────────────────────────────────────────

def compute_combined_score(
    skill_score: float,
    semantic_score: float,
    matched_count: int,
    has_required_skills: bool,
    matched_skills: List[str] = [],
    required_skills: List[str] = [],
    job_context: str = "",
    cv_context: str = "",
) -> tuple[float, bool]:
    """
    Combine skill and semantic scores with domain-mismatch penalty and soft-skill cap.

    Returns (combined_score, domain_penalty_applied).

    Rules:
    1. No required skills → 0
    2. Zero skill matches → hard cap at 10
    3. All required skills are soft skills → cap at 25
    4. Fewer than 2 hard technical skills matched (when job has ≥2) → cap at 40
    5. Domain mismatch (Engineering CV vs Creative job) → 50% penalty
    6. Skill score < 30 → penalty multiplier
    7. Semantic capped at 20 pts contribution
    """
    if not has_required_skills:
        return 0.0, False

    if matched_count == 0:
        return round(min(semantic_score * 0.10, 10.0), 2), False

    # ── Rule 3: Soft-skill-only cap ───────────────────────────────────────────
    hard_required = [s for s in required_skills if not is_soft_skill(s)]
    hard_matched  = [s for s in matched_skills  if not is_soft_skill(s)]

    if len(hard_required) == 0:
        # Job only lists soft skills — cap at 25
        raw = skill_score * 0.7 + min(semantic_score * 0.3, 20.0)
        return round(min(raw, 25.0), 2), False

    # ── Rule 4: Mandatory hard-skill check ────────────────────────────────────
    if len(hard_matched) < 2 and len(hard_required) >= 2:
        raw = skill_score * 0.7 + min(semantic_score * 0.3, 20.0)
        return round(min(raw, 40.0), 2), False

    # ── Base score ────────────────────────────────────────────────────────────
    MIN_SKILL_THRESHOLD = 30.0
    if skill_score < MIN_SKILL_THRESHOLD:
        penalty = skill_score / MIN_SKILL_THRESHOLD
        raw = semantic_score * 0.3 + skill_score * 0.7
        base = round(raw * penalty, 2)
    else:
        semantic_contribution = min(semantic_score * 0.3, 20.0)
        base = round(max(0.0, min(100.0, skill_score * 0.7 + semantic_contribution)), 2)

    # ── Rule 5: Domain mismatch penalty ──────────────────────────────────────
    domain_penalty = False
    job_domain = detect_domain(job_context)
    cv_domain  = detect_domain(cv_context)

    if job_domain and cv_domain and job_domain != cv_domain:
        if (job_domain, cv_domain) in INCOMPATIBLE_DOMAINS:
            base = round(base * 0.5, 2)
            domain_penalty = True

    return base, domain_penalty

# ─── API Endpoints ────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "AI Resume Screening",
        "version": "2.0.0",
        "models": {
            "semantic": "sentence-transformers/all-MiniLM-L6-v2",
            "ner": "spacy/en_core_web_sm",
        },
    }


@app.post("/match", response_model=MatchResponse)
def match_resume(req: MatchRequest):
    """
    Main matching endpoint — upgraded to Sentence-BERT + spaCy.

    1. Extract skills from resume text using spaCy (augments candidate_skills).
    2. Compute semantic similarity via Sentence-BERT embeddings.
    3. Compute skill overlap score (exact + substring + text fallback).
    4. Combine: final = skill_score * 0.70 + semantic_score * 0.30
    """
    # 1. spaCy skill extraction from resume text
    spacy_skills = extract_skills_spacy(req.resume_text)

    # Merge provided candidate_skills with spaCy-extracted skills (deduplicated)
    all_candidate_skills = list({normalize_skill(s) for s in req.candidate_skills + spacy_skills})

    # 2. Sentence-BERT semantic similarity
    semantic_score = compute_semantic_similarity(req.resume_text, req.job_description)

    # 3. Skill overlap
    skill_result = match_skills(all_candidate_skills, req.required_skills, req.resume_text)
    skill_score = skill_result["score"]

    # 4. Combined score
    job_context = f"{req.job_title or ''} {req.job_description}"
    cv_context  = f"{' '.join(req.candidate_skills)} {req.resume_text[:1000]}"

    # Key rule: job posted with NO required_skills -> use pure semantic score.
    # We cannot penalise the candidate for skill-overlap = 0 when the HR never
    # specified what skills are needed. Domain-mismatch penalty still applies.
    if not req.required_skills:
        job_domain = detect_domain(job_context)
        cv_domain  = detect_domain(cv_context)
        domain_penalty = False
        if job_domain and cv_domain and job_domain != cv_domain:
            if (job_domain, cv_domain) in INCOMPATIBLE_DOMAINS:
                semantic_score = round(semantic_score * 0.5, 2)
                domain_penalty = True
        # Cap at 70 so vague jobs never outrank well-described ones
        combined = round(min(semantic_score, 70.0), 2)
    else:
        combined, domain_penalty = compute_combined_score(
            skill_score=skill_score,
            semantic_score=semantic_score,
            matched_count=len(skill_result["matched"]),
            has_required_skills=True,
            matched_skills=skill_result["matched"],
            required_skills=req.required_skills,
            job_context=job_context,
            cv_context=cv_context,
        )

    return MatchResponse(
        semantic_score=semantic_score,
        skill_score=skill_score,
        combined_score=combined,
        matched_skills=skill_result["matched"],
        missing_skills=skill_result["missing"],
        spacy_skills=spacy_skills,
        domain_penalty=domain_penalty,
        cosine_score=semantic_score,
        tfidf_details={"note": "Upgraded to Sentence-BERT; TF-IDF no longer used"},
    )


@app.post("/skill-gap", response_model=SkillGapResponse)
def skill_gap_analysis(req: SkillGapRequest):
    """
    Skill Gap Analysis — now augments candidate skills with spaCy extraction
    when resume_text is provided.
    """
    # Augment with spaCy if resume text is available
    spacy_skills = extract_skills_spacy(req.resume_text) if req.resume_text else []
    all_candidate_skills = list({normalize_skill(s) for s in req.candidate_skills + spacy_skills})

    result = match_skills(all_candidate_skills, req.required_skills, req.resume_text)
    match_pct = result["score"]

    severity = "low" if match_pct >= 75 else "medium" if match_pct >= 40 else "high"
    suggestions = [get_learning_suggestion(s) for s in result["missing"]]

    return SkillGapResponse(
        matched_skills=result["matched"],
        missing_skills=result["missing"],
        match_percentage=match_pct,
        gap_severity=severity,
        learning_suggestions=suggestions,
    )


@app.post("/extract-skills")
def extract_skills_endpoint(body: dict):
    """
    Utility endpoint: extract skills from any text using spaCy.
    Body: { "text": "..." }
    """
    text = body.get("text", "")
    skills = extract_skills_spacy(text)
    return {"skills": skills, "count": len(skills)}


class AnalyzeRequest(BaseModel):
    resume_text: str

class AnalyzeResponse(BaseModel):
    skills: List[str]
    experience_level: str          # junior / mid / senior / lead / ""
    total_years_exp: Optional[int]
    roles: List[str]
    education: List[dict]
    summary_sentences: List[str]   # top 3 extractive sentences


@app.post("/analyze", response_model=AnalyzeResponse)
def analyze_resume(req: AnalyzeRequest):
    """
    Advanced resume analysis — extracts structured data beyond skills:
    - Experience level (junior/mid/senior/lead)
    - Estimated years of experience
    - Job roles / titles found
    - Education (degree, field, institution)
    - Top 3 summary sentences
    """
    import re as _re

    text = req.resume_text
    text_lower = text.lower()

    # ── Skills ────────────────────────────────────────────────────────────────
    skills = extract_skills_spacy(text)

    # ── Years of experience ───────────────────────────────────────────────────
    exp_re = _re.compile(r'(\d+)\+?\s*years?\s*(of\s*)?(experience|exp\.?|work)', _re.I)
    explicit = exp_re.findall(text)
    if explicit:
        total_years = max(int(m[0]) for m in explicit)
    else:
        # Count date ranges as a proxy
        range_re = _re.compile(
            r'\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{4}'
            r'\s*[-–—to]+\s*'
            r'(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{4}\b',
            _re.I
        )
        year_re = _re.compile(
            r'\b(20\d{2}|19\d{2})\s*[-–—to]+\s*(20\d{2}|19\d{2}|present|current|now)\b',
            _re.I
        )
        ranges = range_re.findall(text) + year_re.findall(text)
        total_years = min(len(ranges) * 2, 20) if ranges else None

    # ── Experience level ──────────────────────────────────────────────────────
    level_signals = {
        "senior": ["senior", "lead", "principal", "staff engineer", "architect", "head of"],
        "mid":    ["mid-level", "mid level", "intermediate"],
        "junior": ["junior", "associate", "intern", "entry level", "entry-level", "graduate"],
        "lead":   ["engineering manager", "tech lead", "team lead", "director", "vp of"],
    }
    experience_level = ""
    for level, signals in level_signals.items():
        if any(s in text_lower for s in signals):
            experience_level = level
            break
    if not experience_level and total_years is not None:
        if total_years >= 8:   experience_level = "senior"
        elif total_years >= 3: experience_level = "mid"
        else:                  experience_level = "junior"

    # ── Roles ─────────────────────────────────────────────────────────────────
    role_patterns = [
        r'\b(?:senior|lead|principal|staff|junior|associate|mid[\s-]?level)?\s*'
        r'(?:software|full[\s-]?stack|frontend|back[\s-]?end|mobile|ios|android|devops|cloud|data|ml|ai|site reliability)\s*'
        r'(?:engineer|developer|architect|scientist|analyst|specialist|consultant|manager|lead)\b',
        r'\b(?:product|project|engineering|technical|it|systems?)\s*(?:manager|lead|director|head|officer)\b',
        r'\b(?:ui\/ux|ux|ui)\s*(?:designer|developer|engineer|researcher)\b',
        r'\b(?:cto|ceo|coo|vp of engineering|director of engineering)\b',
    ]
    roles: List[str] = []
    seen_roles: set[str] = set()
    for pat in role_patterns:
        for m in _re.finditer(pat, text, _re.I):
            role = m.group(0).strip().lower()
            if role not in seen_roles:
                seen_roles.add(role)
                roles.append(m.group(0).strip())
    roles = roles[:8]

    # ── Education ─────────────────────────────────────────────────────────────
    degree_patterns = [
        (r'\bph\.?d\b|\bdoctor of philosophy\b', "PhD"),
        (r'\bm\.?sc?\b|\bmaster of science\b|\bmaster\'?s?\b', "MSc"),
        (r'\bm\.?b\.?a\b|\bmaster of business\b', "MBA"),
        (r'\bb\.?sc?\b|\bbachelor of science\b|\bbachelor\'?s?\b', "BSc"),
        (r'\bb\.?a\.?\b|\bbachelor of arts\b', "BA"),
        (r'\bb\.?eng?\b|\bbachelor of engineering\b', "BEng"),
        (r'\bassociate\'?s?\b|\ba\.?a\.?\b|\ba\.?s\.?\b', "Associate"),
        (r'\bdiploma\b|\bcertificate\b|\bcertification\b', "Diploma/Cert"),
    ]
    field_keywords = [
        "computer science", "software engineering", "information technology",
        "information systems", "data science", "electrical engineering",
        "mathematics", "physics", "business administration",
    ]
    education: List[dict] = []
    seen_edu: set[str] = set()
    for line in text.split('\n'):
        line_lower = line.lower()
        for pat, degree in degree_patterns:
            if _re.search(pat, line_lower):
                field = next((f for f in field_keywords if f in line_lower), "")
                key = f"{degree}:{field}"
                if key not in seen_edu:
                    seen_edu.add(key)
                    inst_m = _re.search(r'\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,4})\b', line)
                    education.append({
                        "degree": degree,
                        "field": field,
                        "institution": inst_m.group(1) if inst_m else "",
                    })
                break

    # ── Summary sentences (top 3 by TF-IDF proxy: sentence length + keyword density) ──
    sentences = [s.strip() for s in _re.split(r'[.!?\n]+', text) if 30 < len(s.strip()) < 300]
    skill_set = set(skills)
    def sentence_score(s: str) -> float:
        words = s.lower().split()
        hits = sum(1 for w in words if w in skill_set)
        return hits / max(len(words), 1)
    top_sentences = sorted(sentences, key=sentence_score, reverse=True)[:3]

    return AnalyzeResponse(
        skills=skills,
        experience_level=experience_level,
        total_years_exp=total_years,
        roles=roles,
        education=education,
        summary_sentences=top_sentences,
    )


class ExplainRequest(BaseModel):
    resume_text: str
    job_title: str
    job_description: str
    required_skills: List[str] = []
    candidate_skills: List[str] = []
    match_score: float = 0.0
    semantic_score: float = 0.0
    skill_score: float = 0.0
    matched_skills: List[str] = []
    missing_skills: List[str] = []


@app.post("/explain")
def explain_match(req: ExplainRequest):
    """
    Generate a human-readable explanation of why a candidate matches (or doesn't)
    a job — used for the 'Why this job?' tooltip on recommendation cards.
    """
    lines: List[str] = []

    total = req.match_score
    if total >= 75:
        lines.append(f"Strong match ({total:.0f}%) — your profile aligns well with this role.")
    elif total >= 40:
        lines.append(f"Partial match ({total:.0f}%) — you meet several key requirements.")
    else:
        lines.append(f"Low match ({total:.0f}%) — significant skill gaps exist for this role.")

    if req.matched_skills:
        top = req.matched_skills[:5]
        lines.append(f"✅ You have {len(req.matched_skills)} required skill{'s' if len(req.matched_skills) != 1 else ''}: {', '.join(top)}" +
                     (f" and {len(req.matched_skills) - 5} more." if len(req.matched_skills) > 5 else "."))

    if req.missing_skills:
        top_missing = req.missing_skills[:3]
        lines.append(f"⚠️ Key gaps: {', '.join(top_missing)}" +
                     (f" (+{len(req.missing_skills) - 3} more)." if len(req.missing_skills) > 3 else "."))

    if req.semantic_score >= 60:
        lines.append(f"🧠 Semantic similarity is high ({req.semantic_score:.0f}%) — your experience context matches the job description.")
    elif req.semantic_score >= 30:
        lines.append(f"🧠 Moderate semantic overlap ({req.semantic_score:.0f}%) with the job description.")

    return {"explanation": " ".join(lines), "lines": lines}


@app.post("/evaluate", response_model=EvaluationResponse)
def evaluate_system(req: EvaluationRequest):
    """
    Evaluation endpoint — now uses Sentence-BERT + spaCy for scoring.
    Computes Precision, Recall, F1, Accuracy against labeled test cases.
    """
    tp = fp = tn = fn = 0
    details = []

    for case in req.test_cases:
        resume_text       = case.get("resume_text", "")
        job_description   = case.get("job_description", "")
        candidate_skills  = case.get("candidate_skills", [])
        required_skills   = case.get("required_skills", [])
        ground_truth      = bool(case.get("relevant", False))

        # Augment skills with spaCy
        spacy_skills = extract_skills_spacy(resume_text)
        all_skills = list({normalize_skill(s) for s in candidate_skills + spacy_skills})

        semantic_score = compute_semantic_similarity(resume_text, job_description)
        skill_result   = match_skills(all_skills, required_skills, resume_text)
        skill_score    = skill_result["score"]

        score, _ = compute_combined_score(
            skill_score=skill_score,
            semantic_score=semantic_score,
            matched_count=len(skill_result["matched"]),
            has_required_skills=bool(required_skills),
            matched_skills=skill_result["matched"],
            required_skills=required_skills,
        )

        predicted = score >= req.threshold

        if predicted and ground_truth:
            tp += 1; outcome = "TP"
        elif predicted and not ground_truth:
            fp += 1; outcome = "FP"
        elif not predicted and not ground_truth:
            tn += 1; outcome = "TN"
        else:
            fn += 1; outcome = "FN"

        details.append({
            "score": round(score, 2),
            "semantic_score": semantic_score,
            "skill_score": skill_score,
            "predicted_relevant": predicted,
            "ground_truth": ground_truth,
            "outcome": outcome,
        })

    total     = tp + fp + tn + fn
    precision = round(tp / (tp + fp), 4) if (tp + fp) > 0 else 0.0
    recall    = round(tp / (tp + fn), 4) if (tp + fn) > 0 else 0.0
    f1        = round(2 * precision * recall / (precision + recall), 4) if (precision + recall) > 0 else 0.0
    accuracy  = round((tp + tn) / total, 4) if total > 0 else 0.0

    return EvaluationResponse(
        precision=precision,
        recall=recall,
        f1_score=f1,
        accuracy=accuracy,
        true_positives=tp,
        false_positives=fp,
        true_negatives=tn,
        false_negatives=fn,
        total_cases=total,
        details=details,
    )
