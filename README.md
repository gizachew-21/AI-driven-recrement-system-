<div align="center">

# RecruitAI — AI-Driven Recruitment & Job Recommendation System

### Intelligent Hiring, Semantic Resume Matching & Skill-Gap Platform

**Semantic Screening | Candidate Ranking | Skill Gap Analysis | Role-Based Dashboards**

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)

</div>

---

## 📌 Project Overview

**RecruitAI** is a full-stack AI-driven recruitment and job recommendation platform built with the **MERN stack** (`MongoDB`, `Express`, `React`, `Node.js`) and a **Python FastAPI NLP microservice**.

The application focuses on automated resume parsing, semantic candidate-to-job matching, skill-gap analysis, explainable job recommendations, and candidate ranking workflows.

It uses **Sentence-BERT (`all-MiniLM-L6-v2`)** and **spaCy (`en_core_web_sm`)** to go beyond basic keyword matching—understanding context, experience level, and role fit—while using **JWT authentication** and **role-based access control** for Candidates, HR, and System Administrators.

The project demonstrates the integration of modern web engineering and applied NLP microservices to streamline end-to-end talent screening and job discovery.

---

## 🎯 Project Objectives

- Automate PDF and DOCX resume parsing and structured skill, experience, and education extraction.
- Replace brittle keyword matching with semantic similarity (`Sentence-BERT`) combined with disambiguated skill matching.
- Provide candidates with ranked job recommendations, human-readable `"Why this job?"` explanations, and actionable skill-gap insights.
- Empower HR teams with per-job dense candidate ranking, top-3 podium highlights, score filtering, AI summaries, and model evaluation metrics (`Precision`, `Recall`, `F1`, `Accuracy`).
- Enforce secure multi-role workflows across **Candidate**, **HR**, and **System Admin** portals.

---

## 🛠️ Technology Stack

### Programming Languages

<img src="https://skillicons.dev/icons?i=ts,js,py" alt="TypeScript, JavaScript, Python" />

- TypeScript
- JavaScript (ES6+ / CommonJS)
- Python 3.11+

### Frontend / Web Presentation

<img src="https://skillicons.dev/icons?i=react,tailwind,vite" alt="React, Tailwind CSS, Vite" />

- React 19 + TypeScript
- Vite
- Tailwind CSS
- React Router DOM, Axios, Recharts, Lucide React

### Backend Framework & Security

<img src="https://skillicons.dev/icons?i=nodejs,express" alt="Node.js, Express" />

- Node.js & Express 5
- JWT Authentication & Role-Based Access Control (`candidate` | `hr` | `system_admin`)
- Helmet, CORS, bcryptjs, Multer, Nodemailer
- `pdf-parse` (PDF) & `mammoth` (DOCX)

### AI / NLP Microservice

<img src="https://skillicons.dev/icons?i=fastapi" alt="FastAPI" />

- FastAPI & Uvicorn
- Sentence-BERT (`all-MiniLM-L6-v2` via `sentence-transformers`)
- spaCy (`en_core_web_sm`)
- scikit-learn, PyTorch, NumPy, Pydantic

### Database

<img src="https://skillicons.dev/icons?i=mongodb" alt="MongoDB" />

- MongoDB
- Mongoose ODM

---

## 🏗️ System Architecture

```text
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
           │ Mongoose ODM                  │ HTTP (Axios)
┌──────────▼──────────┐        ┌──────────▼───────────────────┐
│   MongoDB Database  │        │  Python FastAPI AI Service    │
│  Users · Jobs       │        │  Sentence-BERT (all-MiniLM)  │
│  Resumes · Apps     │        │  spaCy (en_core_web_sm)       │
└─────────────────────┘        │  /match · /skill-gap          │
                               │  /analyze · /explain          │
                               │  /extract-skills · /evaluate  │
                               └──────────────────────────────┘
```

---

## 🧠 AI / NLP Pipeline

### Scoring Formula

```text
combined_score = skill_score × 0.70 + semantic_score × 0.30
```

### How It Works

1. **Resume Upload** — PDF/DOCX parsed, text cleaned, and skills extracted via spaCy + vocabulary matching.
2. **Structured Analysis** — Experience level (`junior`/`mid`/`senior`), years of experience, job roles, and education extracted.
3. **Semantic Matching** — Sentence-BERT embeds resume text and job description to compute cosine similarity.
4. **Skill Overlap & Disambiguation** — Candidate skills are matched against required skills with explicit disambiguation so substring overlap does not cause false positives:
   - `java` ≠ `javascript`
   - `c` ≠ `c++` ≠ `c#`
   - `python` ≠ `pytorch`
   - `r` ≠ `ruby` ≠ `rust`
5. **Combined Score** — Weighted score with hard caps for zero-skill matches (plus a local Node.js fallback if FastAPI is offline).
6. **Explainability** — `/explain` generates human-readable `"Why this job?"` reasoning.

---

## ✨ Features by Role

### 👤 Candidate
- Register, upload resume (`PDF`/`DOCX`), and receive automated AI skill extraction.
- Browse and apply to jobs with AI match scoring calculated at apply-time.
- **Jobs for You** — AI-ranked job recommendations directly on the dashboard.
- **Recommended Jobs** — Top 10 job matches with `"Why this job?"` explanations.
- **Skill Gap Analysis** — Missing skills breakdown with learning resource suggestions.
- Application scores automatically recalculate when a resume is re-uploaded.

### 🧑‍💼 HR
- Create, edit, and delete job listings.
- View all applications with per-job dense ranking and tie handling.
- 🥇🥈🥉 Top-3 podium cards per job.
- Sortable columns (`rank`, `score`, `name`, `date`) and filters (`job`, `status`, `min score`, `top-3 only`).
- Expandable AI Summary panel per candidate.
- **AI Analysis** — Manually re-run match scoring for any candidate/job pair.
- **Evaluation** — System evaluation metrics (`Precision`, `Recall`, `F1`, `Accuracy`).

### 🛡️ System Admin
- Manage all users (activate/deactivate accounts and assign roles).
- Full platform visibility across jobs, applications, and testimonials.

---

## ⚙️ Setup & Installation

### Prerequisites
- **Node.js** 18+
- **Python** 3.11+
- **MongoDB** (local instance or MongoDB Atlas)

### 1. Backend (`server`)

```bash
cd server
npm install
```

Create `server/.env` (see `server/.env.example`):

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/resume_screening
JWT_SECRET=your_super_secret_jwt_key_change_in_production
AI_SERVICE_URL=http://localhost:8000
NODE_ENV=development
```

Seed default users and start the backend:

```bash
node utils/seed.js
npm run dev
```

### 2. AI Service (`ai-service`)

```bash
cd ai-service
pip install -r requirements.txt
python -m spacy download en_core_web_sm
uvicorn main:app --reload --port 8000
```

Or run the setup script:

```bash
bash setup.sh
```

> The AI service runs on `http://localhost:8000`. The Node.js backend falls back to a local skill-matcher if FastAPI is unavailable.

### 3. Frontend (`client`)

```bash
cd client
npm install
npm run dev
```

| Service    | Default URL               |
|------------|---------------------------|
| Frontend   | `http://localhost:3000`   |
| Backend    | `http://localhost:5000`   |
| AI Service | `http://localhost:8000`   |

---

## 🔐 Default Credentials

| Role         | Email               | Password   |
|--------------|---------------------|------------|
| System Admin | admin@recruitai.com | Admin@123  |
| HR           | hr@recruitai.com    | Hr@123     |
| Candidate    | Register via UI     | —          |

---

## 📡 API Reference

### Auth (`/api/auth`)
| Method | Endpoint            | Auth   | Description              |
|--------|---------------------|--------|--------------------------|
| POST   | `/api/auth/register`| Public | Register (`candidate`/`hr`)|
| POST   | `/api/auth/login`   | Public | Login, returns JWT       |
| GET    | `/api/auth/me`      | Any    | Current user info        |
| PUT    | `/api/auth/profile` | Any    | Update name/password     |

### Jobs (`/api/jobs`)
| Method | Endpoint                  | Auth      | Description                   |
|--------|---------------------------|-----------|-------------------------------|
| GET    | `/api/jobs`               | Public    | List jobs (search/filter/page)|
| GET    | `/api/jobs/:id`           | Public    | Job detail                    |
| POST   | `/api/jobs`               | HR/Admin  | Create job                    |
| PUT    | `/api/jobs/:id`           | HR/Admin  | Update job                    |
| DELETE | `/api/jobs/:id`           | HR/Admin  | Delete job                    |
| GET    | `/api/jobs/recommendations`| Candidate| AI-ranked job matches         |

### Resume (`/api/resume`)
| Method | Endpoint            | Auth      | Description                         |
|--------|---------------------|-----------|-------------------------------------|
| POST   | `/api/resume/upload`| Candidate | Upload PDF/DOCX, triggers AI parse  |
| GET    | `/api/resume/me`    | Candidate | My resume + extracted data          |
| GET    | `/api/resume/:userId`| HR/Admin | Any candidate's resume              |

### Applications (`/api/applications`)
| Method | Endpoint                            | Auth     | Description                   |
|--------|-------------------------------------|----------|-------------------------------|
| POST   | `/api/applications/apply`           | Candidate| Apply to job (AI scored)      |
| GET    | `/api/applications`                 | Any      | List (candidate: own; HR: all)|
| GET    | `/api/applications/job/:jobId`      | HR/Admin | Ranked candidates for a job   |
| PUT    | `/api/applications/:id/status`      | HR/Admin | Update status                 |
| POST   | `/api/applications/ai-match`        | HR/Admin | Re-run AI match manually      |
| POST   | `/api/applications/:id/recalculate` | Any      | Recalculate one application   |

### Analytics (`/api/analytics`)
| Method | Endpoint                        | Auth      | Description               |
|--------|---------------------------------|-----------|---------------------------|
| GET    | `/api/analytics/skill-gap/:jobId`| Candidate| Skill gap for a job       |
| GET    | `/api/analytics/evaluation`     | HR/Admin  | System evaluation metrics |

### AI Service Endpoints (FastAPI — port `8000`)
| Method | Endpoint         | Description                                     |
|--------|------------------|-------------------------------------------------|
| GET    | `/health`        | Service status + loaded models                  |
| POST   | `/match`         | Semantic + skill match score                    |
| POST   | `/skill-gap`     | Skill gap analysis with learning suggestions    |
| POST   | `/analyze`       | Structured resume analysis (level, roles, edu)  |
| POST   | `/explain`       | `"Why this job?"` human-readable explanation    |
| POST   | `/extract-skills`| Extract skills from any text                    |
| POST   | `/evaluate`      | Precision/Recall/F1/Accuracy evaluation         |

---

## 🧰 Utility Scripts

Run from the `server/` directory:

```bash
# Re-score all applications with latest AI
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

## 📁 Project Structure

```text
/
├── ai-service/
│   ├── main.py              # FastAPI app (SBERT + spaCy)
│   ├── requirements.txt
│   └── setup.sh
│
├── server/
│   ├── controllers/         # Route handlers
│   ├── middleware/          # JWT auth + role guard
│   ├── models/              # Mongoose schemas (User, Job, Resume, Application, etc.)
│   ├── routes/              # Express routers
│   ├── utils/
│   │   ├── aiClient.js      # HTTP client for FastAPI
│   │   ├── aiService.js     # Local NLP fallback
│   │   ├── fileParser.js    # PDF/DOCX + structured analysis
│   │   ├── skillMatcher.js  # Skill matching with disambiguation
│   │   ├── rescoreApplications.js
│   │   └── seed.js
│   └── server.js
│
└── client/src/
    ├── components/          # Navbar, DashboardLayout, ScoreBadge, StatusBadge
    ├── context/             # AuthContext, ThemeContext
    ├── pages/               # Candidate, HR, and System Admin pages
    └── utils/               # Axios instance
```
