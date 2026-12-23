# Final Report Outline & Viva Q&A Guide

## Part A: Chapter-by-Chapter Final Report Outline

1. **Chapter 1: Introduction**
   - Background on recruitment automation and ATS limitations
   - Problem statement, motivation, and objectives
   - Scope of the project (bias mitigation, explainability, human-in-the-loop)

2. **Chapter 2: Literature Survey**
   - Keyword matching & TF-IDF cosine similarity methods
   - Named Entity Recognition with spaCy
   - Dense semantic embeddings with Sentence-Transformers (`all-MiniLM-L6-v2`)
   - Algorithmic bias in hiring and explainable AI (XAI)

3. **Chapter 3: System Analysis & Design**
   - Functional & non-functional requirements
   - 3-tier + AI microservice architecture diagram (copy Mermaid diagram from Step 1)
   - Database ER / Schema design (`users`, `jobs`, `resumes`, `applications`)
   - REST API specification (Express + FastAPI)
   - Hybrid scoring formula & bias-mitigation pipeline

4. **Chapter 4: Implementation**
   - Module 1 & 2: FastAPI NLP microservice (parser, anonymizer, extractor, scorer, suggester)
   - Module 3 & 4: Node.js/Express backend, JWT auth, RBAC, Multer upload, CSV export
   - Module 5 & 6: React + Tailwind frontend (candidate & recruiter workflows)
   - Screenshots to include:
     1. Login / Register page
     2. Candidate Resume Upload showing redacted PII banner & extracted skills
     3. Candidate Applications showing match score breakdown & improvement suggestions
     4. Recruiter Post Job form
     5. Recruiter Ranked Candidates list with filters & CSV Export
     6. Recruiter Explain & Decide page showing anonymized preview & final decision

5. **Chapter 5: Testing & Evaluation**
   - Unit tests (`ai-service/tests/test_module1.py`, `test_module2.py`)
   - Functional API & UI test cases table
   - Offline ranking evaluation (`evaluation/evaluate.py`) against TF-IDF baseline:

   | Metric | Hybrid AI (current fallback run) | TF-IDF Baseline |
   |---|---:|---:|
   | P@3 | 1.0000 | 0.8889 |
   | P@5 | 0.6000 | 0.6000 |
   | NDCG@3 | 1.0000 | 0.9679 |
   | NDCG@5 | 1.0000 | 0.9959 |

   *(Re-run `python evaluation/evaluate.py` inside your `ai-service/venv` after installing `sentence-transformers` to update this table with the final `all-MiniLM-L6-v2` results.)*

6. **Chapter 6: Conclusion & Future Scope**
   - Summary of achievements
   - Limitations (e.g., scanned image PDFs require OCR; synthetic test set size)
   - Future enhancements (Tesseract OCR, multilingual support, recruiter-tunable weights)

---

## Part B: Top 12 Viva Questions & Answers

1. **Why did you use a hybrid score instead of only Sentence-Transformers?**
   Semantic embeddings capture meaning well, but can miss exact hard requirements (e.g., a job requiring `Docker` or `MongoDB`). Combining 40% skill overlap + 40% semantic similarity + 20% experience balances contextual fit, hard skills, and seniority while staying explainable.

2. **How does your project reduce bias?**
   Before extraction or scoring, `anonymizer.py` removes name, email, phone, gender labels/pronouns, age/DOB, address/PIN, marital status/nationality/religion, and ignores embedded photos/images. The `aiService.js` client never passes personal identifiers to `/match`, and an audit log (`removedPiiFields`) tracks what was redacted.

3. **Does the system reject candidates automatically?**
   No. Every application starts as `under_review`. The system only ranks and explains; a human recruiter must manually choose the final status (`shortlisted`, `interview`, `on_hold`, or `not_selected`).

4. **Why separate Node.js/Express and Python/FastAPI?**
   Node.js handles web APIs, JWT auth, MongoDB CRUD, and file uploads cleanly, while Python has mature open-source NLP libraries (`PyMuPDF`, `spaCy`, `sentence-transformers`, `scikit-learn`). Separating them creates a clean microservice architecture.

5. **Why `all-MiniLM-L6-v2`?**
   It is free, open-source, lightweight (~90 MB), produces high-quality 384-dimensional sentence embeddings, and runs fast on a standard laptop CPU without needing a paid GPU or external API key.

6. **How do you measure semantic similarity mathematically?**
   Using **cosine similarity** between the L2-normalized embedding vectors of the anonymized resume and the job description. Since both vectors are normalized, cosine similarity equals their dot product.

7. **Explain `Precision@K` and `NDCG@K`.**
   - `Precision@K` measures what fraction of the top `K` ranked candidates are relevant (`relevance >= 2`).
   - `NDCG@K` evaluates both relevance grade (`0–3`) and ranking position—rewarding the model more when top candidates appear at rank #1 than at rank #3.

8. **Why is `P@5` equal to `0.6000` in your sample evaluation?**
   Each job in `test_dataset.json` has 3 relevant resumes (`relevance >= 2`) out of 10. So even a perfect ranking can place at most 3 relevant resumes in the top 5 (`3 / 5 = 0.60`).

9. **How do you handle synonyms like `ReactJS` vs `React` or `DSA` vs `Data Structures`?**
   Using the `aliases` map inside `skills_list.json`. Both candidate skills and job required skills pass through `normalize_skill()` before overlap scoring.

10. **How do you handle two-column DOCX resumes?**
    Many DOCX templates use tables for columns. `python-docx` extracts text from both `doc.paragraphs` and `doc.tables`.

11. **Why use `bcrypt` and `JWT`?**
    `bcrypt` hashes passwords one-way with a salt so raw passwords are never stored. `JWT` provides stateless authentication by signing `{ id, role }` into a Bearer token verified by the `protect` middleware.

12. **How can your system be improved further?**
    By adding Tesseract OCR for scanned PDFs, supporting a larger manually labelled real-world dataset, allowing recruiters to tune scoring weights per job, and adding automated counterfactual fairness tests.
