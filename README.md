# RecruitAI — AI-Driven Recruitment & Job Recommendation System

A full-stack intelligent recruitment platform built with the **MERN stack** and a **Python-based NLP microservice**. It uses Sentence-BERT semantic matching and spaCy NLP to go beyond keyword matching — understanding context, experience, and fit.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Client (React + TypeScript)           │
│  Candidate Dashboard · HR Dashboard · System Admin Dashboard │
│  Job Recommendations · Resume Upload · Skill Gap Analysis    │
└────────────────────┬────────────────────────────────────────┘
                     │ REST API (Axios)
┌────────────────────▼────────────────────────────────────────┐
│                   Node.js / Express Backend                  │
│  Auth (JWT) · Jobs · Resume · Applications · Analytics       │
│  Role-based middleware: candidate | hr | system_admin        │
└──────────┬──────────────────────────────┬───────────────────┘
           │ Mongoose ODM                  │ HTTP (axios)
┌──────────▼──────────┐        ┌──────────▼───────────────────┐
│   MongoDB Database  │        │  Python FastAPI AI Service    │
│  Users · Jobs       │        │  Sentence-BERT (all-MiniLM)  │
│  Resumes · Apps     │        │  spaCy (en_core_web_sm)       │
└─────────────────────┘        │  /match · /skill-gap          │
                                │  /analyze · /explain          │
                                │  /evaluate · /extract-skills  │
                                └──────────────────────────────┘
```

---

## Tech Stack

| Layer       | Technology                                      |
|-------------|------------------------------------------------|
| Frontend    | React 18, TypeScript, Vite, Tailwind CSS        |
| Backend     | Node.js, Express 5, Mongoose, JWT, Multer       |
| Database    | MongoDB                                         |
| AI Service  | Python 3.11, FastAPI, Sentence-BERT, spaCy      |
| NLP Models  | `all-MiniLM-L6-v2` (SBERT), `en_core_web_sm`   |
| File Parse  | pdf-parse (PDF), mammoth (DOCX)                 |

---

## AI / NLP Pipeline

### Scoring Formula
```
combined_score = skill_score × 0.70 + semantic_score × 0.30
```

### How it works
1. **Resume Upload** — PDF/DOCX parsed, text cleaned, skills extracted via spaCy + vocabulary matching
2. **Advanced Analysis** — experience level (junior/mid/senior), years of experience, job roles, education extracted
3. **Semantic Matching** — Sentence-BERT embeds resume text and job description; cosine similarity computed
4. **Skill Overlap** — candidate skills matched against required skills with disambiguation (Java ≠ JavaScript)
5. **Combined Score** — weighted formula with hard caps for zero-skill matches
6. **Explanation** — `/explain` endpoint generates human-readable "Why this job?" reasoning

### Contextual Disambiguation
Known ambiguous pairs are explicitly handled so substring matching doesn't cause false positives:
- `java` ≠ `javascript`
- `c` ≠ `c++` ≠ `c#`
- `python` ≠ `pytorch`
- `r` ≠ `ruby` ≠ `rust`

---

## Features by Role

### Candidate
- Register, upload resume (PDF/DOCX), get AI skill extraction
- Browse and apply to jobs — score calculated at apply-time
- **Jobs for You** — AI-ranked job recommendations on dashboard
- **Recommended Jobs** page — top 10 matches with "Why this job?" explanation
- Skill gap analysis with learning resource links
- Score auto-updates when resume is re-uploaded

### HR
- Post, edit, delete job listings
- View all applications with per-job ranking (dense ranking, tie handling)
- 🥇🥈🥉 Top-3 podium cards per job
- Sortable columns: rank, score, name, date
- Filters: job, status, min score, top-3 only
- AI Summary panel per candidate (expandable row)
- AI Analysis page — manually re-run match for any candidate/job pair
- Evaluation page — Precision/Recall/F1/Accuracy metrics

### System Admin
- Manage all users (activate/deactivate, role assignment)
- Full visibility across all data

---

## Setup Instructions

### Prerequisites
- Node.js 18+
- Python 3.11+
- MongoDB (local or Atlas)

---

### 1. Backend (Node.js)

```bash
cd server
npm install
```

`server/.env`:
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/resume_screening
JWT_SECRET=your_super_secret_jwt_key_change_in_production
AI_SERVICE_URL=http://localhost:8000
NODE_ENV=development
```

Seed default users:
```bash
node utils/seed.js
```

Start:
```bash
npm run dev
```

---

### 2. AI Service (Python FastAPI)

```bash
cd ai-service
pip install -r requirements.txt
python -m spacy download en_core_web_sm
uvicorn main:app --reload --port 8000
```

Or use the setup script:
```bash
bash setup.sh
```

The AI service runs on `http://localhost:8000`. The Node.js backend falls back to a local skill-matcher if FastAPI is unavailable.

---

### 3. Frontend (React)

```bash
cd client
npm install
npm run dev
```

Frontend: `http://localhost:3000`  
Backend: `http://localhost:5000`  
AI Service: `http://localhost:8000`

---

## Default Credentials

| Role         | Email                    | Password   |
|--------------|--------------------------|------------|
| System Admin | admin@recruitai.com      | Admin@123  |
| HR           | hr@recruitai.com         | Hr@123     |
| Candidate    | Register via UI          | —          |

---

## API Reference

### Auth
| Method | Endpoint              | Auth    | Description          |
|--------|-----------------------|---------|----------------------|
| POST   | /api/auth/register    | Public  | Register (candidate/hr) |
| POST   | /api/auth/login       | Public  | Login, returns JWT   |
| GET    | /api/auth/me          | Any     | Current user info    |
| PUT    | /api/auth/profile     | Any     | Update name/password |

### Jobs
| Method | Endpoint                    | Auth         | Description              |
|--------|-----------------------------|--------------|--------------------------|
| GET    | /api/jobs                   | Public       | List jobs (search/filter/page) |
| GET    | /api/jobs/:id               | Public       | Job detail               |
| POST   | /api/jobs                   | HR/Admin     | Create job               |
| PUT    | /api/jobs/:id               | HR/Admin     | Update job               |
| DELETE | /api/jobs/:id               | HR/Admin     | Delete job               |
| GET    | /api/jobs/recommendations   | Candidate    | AI-ranked job matches    |

### Resume
| Method | Endpoint              | Auth         | Description                        |
|--------|-----------------------|--------------|------------------------------------|
| POST   | /api/resume/upload    | Candidate    | Upload PDF/DOCX, triggers AI parse |
| GET    | /api/resume/me        | Candidate    | My resume + extracted data         |
| GET    | /api/resume/:userId   | HR/Admin     | Any candidate's resume             |

### Applications
| Method | Endpoint                          | Auth         | Description                    |
|--------|-----------------------------------|--------------|--------------------------------|
| POST   | /api/applications/apply           | Candidate    | Apply to job (AI scored)       |
| GET    | /api/applications                 | Any          | List (candidate: own; HR: all) |
| GET    | /api/applications/job/:jobId      | HR/Admin     | Ranked candidates for a job    |
| PUT    | /api/applications/:id/status      | HR/Admin     | Update status                  |
| POST   | /api/applications/ai-match        | HR/Admin     | Re-run AI match manually       |
| POST   | /api/applications/:id/recalculate | Any          | Recalculate one application    |

### Analytics
| Method | Endpoint                        | Auth      | Description              |
|--------|---------------------------------|-----------|--------------------------|
| GET    | /api/analytics/skill-gap/:jobId | Candidate | Skill gap for a job      |
| GET    | /api/analytics/evaluation       | HR/Admin  | System evaluation metrics|

---

## AI Service Endpoints (FastAPI — port 8000)

| Method | Endpoint        | Description                                      |
|--------|-----------------|--------------------------------------------------|
| GET    | /health         | Service status + loaded models                   |
| POST   | /match          | Semantic + skill match score                     |
| POST   | /skill-gap      | Skill gap analysis with learning suggestions     |
| POST   | /analyze        | Structured resume analysis (level, roles, edu)   |
| POST   | /explain        | "Why this job?" human-readable explanation       |
| POST   | /extract-skills | Extract skills from any text                     |
| POST   | /evaluate       | Precision/Recall/F1/Accuracy evaluation          |

---

## Utility Scripts

```bash
# Re-score all applications with latest AI (run from /server)
node utils/rescoreApplications.js

# Dry run (preview without writing)
DRY_RUN=true node utils/rescoreApplications.js

# Re-score one candidate
CANDIDATE_ID=<objectId> node utils/rescoreApplications.js

# npm shortcuts
npm run rescore
npm run rescore:dry
```

---

## Project Structure

```
/
├── ai-service/
│   ├── main.py              FastAPI app (SBERT + spaCy)
│   ├── requirements.txt
│   └── setup.sh
│
├── server/
│   ├── controllers/         Route handlers
│   ├── middleware/           JWT auth + role guard
│   ├── models/              Mongoose schemas
│   │   ├── User.js
│   │   ├── Job.js
│   │   ├── Resume.js        + experienceLevel, roles, education
│   │   └── Application.js   + previousScore, aiSummary
│   ├── routes/              Express routers
│   ├── utils/
│   │   ├── aiClient.js      HTTP client for FastAPI
│   │   ├── aiService.js     Local NLP fallback
│   │   ├── fileParser.js    PDF/DOCX + structured analysis
│   │   ├── skillMatcher.js  Skill matching with disambiguation
│   │   ├── rescoreApplications.js  Migration script
│   │   └── seed.js
│   ├── uploads/             Uploaded resume files
│   └── server.js
│
└── client/src/
    ├── components/          Navbar, DashboardLayout, ScoreBadge, StatusBadge
    ├── context/             AuthContext (JWT state)
    ├── pages/
    │   ├── Home.tsx
    │   ├── About.tsx
    │   ├── Login.tsx / Register.tsx
    │   ├── Jobs.tsx / JobDetail.tsx / JobForm.tsx
    │   ├── CandidateDashboard.tsx
    │   ├── ResumeUpload.tsx
    │   ├── RecommendedJobs.tsx
    │   ├── MyApplicationsPage.tsx
    │   ├── SkillGap.tsx
    │   ├── AdminDashboard.tsx (HR)
    │   ├── HRApplicationsPage.tsx
    │   ├── HRJobsPage.tsx
    │   ├── AIAnalysisPage.tsx
    │   ├── Evaluation.tsx
    │   └── SystemAdminDashboard.tsx
    └── utils/               Axios instance
```
