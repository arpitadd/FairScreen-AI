from contextlib import asynccontextmanager
from typing import List, Optional

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .anonymizer import anonymize_resume
from .extractor import extract_resume_data
from .parser import parse_resume
from .schemas import HealthResponse, MatchRequest, MatchResponse, ParseResponse
from .scorer import score_candidate
from .suggester import generate_suggestions

MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
SPACY_MODEL_NAME = "en_core_web_sm"
EMBEDDING_MODEL_NAME = "all-MiniLM-L6-v2"

# Global holder for loaded NLP models
nlp_models = {
    "spacy": None,
    "embedder": None,
}


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load spaCy and Sentence-Transformers models once when FastAPI starts."""
    try:
        import spacy

        nlp_models["spacy"] = spacy.load(SPACY_MODEL_NAME)
        print(f"[AI Service] Loaded spaCy model: {SPACY_MODEL_NAME}")
    except Exception as exc:
        nlp_models["spacy"] = None
        print(
            f"[AI Service] Warning: Could not load spaCy model '{SPACY_MODEL_NAME}' ({exc}). "
            "Falling back to rule-based anonymization/extraction. "
            f"Run: python -m spacy download {SPACY_MODEL_NAME}"
        )

    try:
        from sentence_transformers import SentenceTransformer

        nlp_models["embedder"] = SentenceTransformer(EMBEDDING_MODEL_NAME)
        print(f"[AI Service] Loaded embedding model: {EMBEDDING_MODEL_NAME}")
    except Exception as exc:
        nlp_models["embedder"] = None
        print(
            f"[AI Service] Warning: Could not load '{EMBEDDING_MODEL_NAME}' ({exc}). "
            "Falling back to TF-IDF/token cosine similarity."
        )

    yield
    nlp_models["spacy"] = None
    nlp_models["embedder"] = None


app = FastAPI(
    title="AI Resume Screening Service",
    description="NLP microservice for resume parsing, bias-mitigated anonymization, extraction, and matching.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", response_model=HealthResponse)
def health_check():
    spacy_loaded = nlp_models["spacy"] is not None
    embedder_loaded = nlp_models["embedder"] is not None
    notes_parts = []
    if not spacy_loaded:
        notes_parts.append(f"Run 'python -m spacy download {SPACY_MODEL_NAME}' for full NER support.")
    if not embedder_loaded:
        notes_parts.append("Install sentence-transformers for neural semantic similarity.")
    return HealthResponse(
        status="ok",
        service="ai-resume-screening-service",
        spacy_model_loaded=spacy_loaded,
        spacy_model_name=SPACY_MODEL_NAME,
        embedding_model_loaded=embedder_loaded,
        embedding_model_name=EMBEDDING_MODEL_NAME,
        notes=" ".join(notes_parts) if notes_parts else None,
    )


@app.post("/parse", response_model=ParseResponse)
async def parse_resume_endpoint(file: UploadFile = File(...)):
    """
    Accept a PDF or DOCX resume, extract text, strip bias-sensitive PII
    (name, gender, age/DOB, address, email, phone, photos), and extract
    structured skills, education, experience, and projects.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename.")

    lower_name = file.filename.lower()
    if not (lower_name.endswith(".pdf") or lower_name.endswith(".docx")):
        raise HTTPException(
            status_code=400,
            detail="Unsupported file format. Please upload a PDF or DOCX file.",
        )

    file_bytes = await file.read()
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(file_bytes) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=413,
            detail="File too large. Maximum allowed size is 5 MB.",
        )

    try:
        raw_text, file_type, had_images = parse_resume(file_bytes, file.filename)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Failed to parse file: {exc}")

    if not raw_text.strip():
        raise HTTPException(
            status_code=422,
            detail="No readable text found in the uploaded file (it may be a scanned image PDF).",
        )

    warnings: List[str] = []
    if nlp_models["spacy"] is None:
        warnings.append(
            f"spaCy model '{SPACY_MODEL_NAME}' not loaded; using rule-based anonymization/extraction."
        )
    if had_images:
        warnings.append("Embedded image(s)/photo detected and ignored for bias reduction.")

    anonymized_text, removed_pii_fields = anonymize_resume(
        raw_text,
        had_images=had_images,
        nlp=nlp_models["spacy"],
    )

    parsed_data = extract_resume_data(anonymized_text)

    return ParseResponse(
        filename=file.filename,
        file_type=file_type,
        raw_text=raw_text,
        anonymized_text=anonymized_text,
        parsed_data=parsed_data,
        removed_pii_fields=removed_pii_fields,
        warnings=warnings,
    )


@app.post("/match", response_model=MatchResponse)
def match_resume_endpoint(payload: MatchRequest):
    """
    Score an ANONYMIZED resume against a job posting (0-100) using:
    - 40% Skill overlap (required + nice-to-have)
    - 40% Semantic similarity (Sentence-Transformers all-MiniLM-L6-v2)
    - 20% Experience match

    Returns explainable breakdown, matched/missing skills, and candidate suggestions.
    """
    score, explanation = score_candidate(payload, embedder=nlp_models["embedder"])
    suggestions = generate_suggestions(payload, score, explanation)

    return MatchResponse(
        score=score,
        explanation=explanation,
        suggestions=suggestions,
    )
