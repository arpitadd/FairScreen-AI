# AI-Powered Resume Screening System (FairScreen AI)

A full-stack, bias-mitigated, explainable resume screening system built as a B.Tech IT Final Year Major Project using **100% free and open-source tools**.

## Tech Stack
- **Frontend:** React (Vite) + Tailwind CSS + Axios + React Router
- **Backend:** Node.js + Express + JWT + bcrypt + Multer
- **Database:** MongoDB (Mongoose)
- **AI / NLP Service:** Python + FastAPI
- **NLP Libraries:** PyMuPDF (`fitz`), `python-docx`, spaCy (`en_core_web_sm`), Sentence-Transformers (`all-MiniLM-L6-v2`), scikit-learn

## Key Features
- Role-based authentication for **Recruiter** and **Candidate**
- Job posting management (required & nice-to-have skills, min experience, location)
- PDF/DOCX resume upload with automatic extraction of **skills, education, experience, and projects**
- **Bias mitigation:** Name, gender (labels & pronouns), age/DOB, photo/images, address/PIN, email, and phone are stripped *before* scoring, with an audit log (`removedPiiFields`)
- **Hybrid Match Score (0–100):** 40% Skill Overlap + 40% Semantic Similarity + 20% Experience Match
- **Explainable results:** Sub-score breakdown, matched/missing skills, plain-English summary
- **Human-in-the-loop:** Recruiters always make the final decision; the system never auto-rejects
- **Candidate suggestions:** Actionable tips to improve the resume for each job
- **Filters & CSV Export:** Filter ranked candidates by min score, skill, min experience, and decision, and export as CSV
- **Offline Evaluation:** Compares the Hybrid AI scorer against a TF-IDF baseline using `Precision@K` and `NDCG@K`

## Project Structure
```text
AI-RESUME-SCREENING/
├── ai-service/      # Python + FastAPI + NLP microservice (port 8000)
├── backend/         # Node.js + Express + MongoDB API (port 5000)
├── frontend/        # React + Vite + Tailwind CSS UI (port 5173)
├── evaluation/      # Labelled test dataset, evaluate.py, saved metrics
└── docs/            # Project Synopsis, Report Outline, and Viva Q&A
```

## Quick Start (3 Terminals)

### 1. Start AI Service (Port 8000)
```powershell
cd ai-service
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m spacy download en_core_web_sm
uvicorn app.main:app --reload --port 8000
```
API docs: http://localhost:8000/docs

### 2. Start Backend API (Port 5000)
```powershell
cd backend
Copy-Item .env.example .env
# Update MONGO_URI (local MongoDB or Atlas free tier) and JWT_SECRET in .env
npm install
npm run dev
```
Health check: http://localhost:5000/api/health

### 3. Start Frontend (Port 5173)
```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```
Open: http://localhost:5173

## Running Tests & Evaluation
- **AI Service unit tests:**
  ```powershell
  cd ai-service
  python -m unittest discover -s tests -p "test_module*.py" -v
  ```
- **Ranking evaluation (Hybrid AI vs. TF-IDF baseline):**
  ```powershell
  python evaluation/evaluate.py
  ```
  Outputs saved to `evaluation/results/evaluation_metrics.json` and `evaluation/results/detailed_scores.csv`.
