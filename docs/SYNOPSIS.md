# Project Synopsis: AI-Powered Resume Screening System (FairScreen AI)

**Program:** B.Tech in Information Technology (Final Year Major Project)  
**Domain:** Natural Language Processing (NLP), Full-Stack Web Development, Responsible AI  

---

## 1. Abstract
Manual resume screening is slow, inconsistent, and vulnerable to unconscious human bias. Keyword-only Applicant Tracking Systems (ATS) often reject qualified candidates who describe their skills using different phrasing. **FairScreen AI** is a free, open-source, full-stack web application that parses PDF/DOCX resumes, removes bias-sensitive personal attributes before scoring, extracts structured qualifications (skills, education, experience, and projects), and ranks candidates using a transparent hybrid score combining skill overlap, semantic similarity (`Sentence-Transformers`), and experience match. Every score comes with clear explanations (matched/missing skills and score breakdown), candidates receive actionable improvement tips, and recruiters always make the final hiring decision.

## 2. Problem Statement
1. Recruiters receive high volumes of unstructured resumes, making manual shortlisting time-consuming.
2. Traditional ATS tools rely heavily on exact keyword matching, missing semantically relevant candidates.
3. Unredacted personal attributes (name, gender, age, photo, address) can introduce bias into automated and manual screening.
4. Black-box AI scores offer little explanation to recruiters and no constructive feedback to candidates.

## 3. Objectives
- Build a role-based web platform supporting **recruiter** and **candidate** workflows.
- Parse PDF and DOCX resumes into structured data (skills, education, experience, projects).
- Reduce bias by redacting name, gender, age/DOB, photo, address, email, and phone prior to scoring.
- Compute an explainable 0–100 hybrid match score combining skill overlap (40%), semantic similarity (40%), and experience (20%).
- Keep humans in the loop: the system never auto-rejects; recruiters record the final decision.
- Provide actionable resume improvement suggestions for candidates.
- Evaluate ranking quality against a manually labelled test set using `Precision@K` and `NDCG@K`, compared against a `TF-IDF` baseline.

## 4. Proposed Methodology & Architecture
The system follows a **3-tier + AI Microservice** architecture:
- **Presentation Tier (React + Tailwind CSS):** Role-protected dashboards for job posting, resume upload, ranked candidate lists, filters, CSV export, explainability reports, and improvement tips.
- **Application Tier (Node.js + Express + JWT):** Handles authentication, role-based access control, file upload (`Multer`), MongoDB persistence (`Mongoose`), filtering, CSV export, and communication with the AI service.
- **Data Tier (MongoDB):** Stores `users`, `jobs`, `resumes` (including `anonymizedText` and `removedPiiFields` audit log), and `applications`.
- **AI/NLP Microservice (Python + FastAPI):**
  1. **Parsing:** `PyMuPDF` (PDF) and `python-docx` (DOCX), ignoring embedded photos.
  2. **Anonymization:** Regex + header heuristic + spaCy `PERSON` NER redacts bias-sensitive fields.
  3. **Extraction:** Section detection, skill taxonomy with alias normalization, date-range experience calculation, and project parsing.
  4. **Hybrid Scoring:** `0.40 × Skill Overlap + 0.40 × Semantic Similarity (all-MiniLM-L6-v2) + 0.20 × Experience Match`.
  5. **Explainability & Suggestions:** Produces matched/missing skills, score breakdown bullets, and candidate feedback.

## 5. Hardware & Software Requirements (Free & Open-Source)
- **Hardware:** Standard laptop (8 GB RAM minimum, CPU-only inference supported)
- **Frontend:** React 18, Vite, Tailwind CSS, Axios, React Router
- **Backend:** Node.js 18+, Express 4, MongoDB Community / Atlas Free Tier, JWT, bcryptjs, Multer
- **AI Service:** Python 3.10+, FastAPI, Uvicorn, PyMuPDF, `python-docx`, spaCy (`en_core_web_sm`), Sentence-Transformers (`all-MiniLM-L6-v2`), scikit-learn

## 6. Ethical Considerations & Bias Mitigation
- Personal identifiers (**name, gender, age/DOB, photo, address, email, phone**) are removed before feature extraction and scoring.
- An audit field (`removedPiiFields`) shows both recruiters and candidates which categories were redacted.
- No automated rejection exists; all applications start as `under_review` until reviewed by a human recruiter.

## 7. Evaluation Plan
Using a manually labelled test dataset (`evaluation/data/test_dataset.json`) across multiple job roles and diverse resumes, the Hybrid AI scorer is compared against a **TF-IDF + Cosine Similarity baseline** using **Precision@K** (`K = 3, 5`) and **NDCG@K** (`K = 3, 5`).

## 8. Future Scope
- OCR support (Tesseract) for scanned image-only PDFs.
- Support for multi-language resumes.
- Expanded skill ontology and customizable scoring weights per job posting.
- Automated fairness auditing across controlled synthetic resume pairs.
- Real-time recruiter notifications and interview scheduling.
