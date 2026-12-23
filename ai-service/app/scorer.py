import math
import re
from collections import Counter
from typing import List, Tuple

from .extractor import SKILL_ALIASES
from .schemas import MatchExplanation, MatchRequest, ScoreBreakdown

# Hybrid scoring weights (sum to 1.0)
WEIGHT_SKILL = 0.40
WEIGHT_SEMANTIC = 0.40
WEIGHT_EXPERIENCE = 0.20

STOPWORDS = {
    "a", "an", "the", "and", "or", "in", "on", "at", "to", "for", "of", "with",
    "by", "is", "are", "was", "were", "be", "been", "as", "that", "this", "it",
    "from", "using", "will", "should", "must", "have", "has", "our", "we", "you",
}


def normalize_skill(skill: str) -> str:
    s = skill.strip().lower()
    return SKILL_ALIASES.get(s, s)


def compute_skill_score(
    candidate_skills: List[str],
    required_skills: List[str],
    nice_to_have_skills: List[str],
) -> Tuple[float, List[str], List[str], List[str]]:
    """
    Compute skill overlap score in [0, 1].
    If nice_to_have_skills are present: 85% required + 15% nice-to-have.
    Returns (score_0_to_1, matched_required, missing_required, matched_nice).
    """
    cand_set = {normalize_skill(s) for s in candidate_skills if s.strip()}
    req_list = list(dict.fromkeys(normalize_skill(s) for s in required_skills if s.strip()))
    nice_list = list(dict.fromkeys(normalize_skill(s) for s in nice_to_have_skills if s.strip()))

    matched_req = [s for s in req_list if s in cand_set]
    missing_req = [s for s in req_list if s not in cand_set]
    matched_nice = [s for s in nice_list if s in cand_set]

    if not req_list and not nice_list:
        return 0.5, [], [], []

    if req_list and not nice_list:
        score = len(matched_req) / len(req_list)
    elif not req_list and nice_list:
        score = len(matched_nice) / len(nice_list)
    else:
        req_ratio = len(matched_req) / len(req_list)
        nice_ratio = len(matched_nice) / len(nice_list)
        score = 0.85 * req_ratio + 0.15 * nice_ratio

    return round(min(max(score, 0.0), 1.0), 4), matched_req, missing_req, matched_nice


def _token_cosine_similarity(text_a: str, text_b: str) -> float:
    """Lightweight pure-Python cosine similarity fallback (no extra deps required)."""
    tokens_a = [t for t in re.findall(r"[a-z0-9+#.]+", text_a.lower()) if t not in STOPWORDS and len(t) > 1]
    tokens_b = [t for t in re.findall(r"[a-z0-9+#.]+", text_b.lower()) if t not in STOPWORDS and len(t) > 1]
    if not tokens_a or not tokens_b:
        return 0.0

    ca, cb = Counter(tokens_a), Counter(tokens_b)
    common = set(ca.keys()) & set(cb.keys())
    dot = sum(ca[k] * cb[k] for k in common)
    norm_a = math.sqrt(sum(v * v for v in ca.values()))
    norm_b = math.sqrt(sum(v * v for v in cb.values()))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return max(0.0, min(1.0, dot / (norm_a * norm_b)))


def compute_semantic_similarity(
    resume_text: str,
    job_text: str,
    embedder=None,
) -> Tuple[float, str]:
    """
    Compute semantic similarity in [0, 1] between anonymized resume text and job description.
    Preferred: Sentence-Transformers ('all-MiniLM-L6-v2').
    Fallback 1: scikit-learn TF-IDF cosine similarity.
    Fallback 2: pure-Python token cosine similarity.
    """
    if not resume_text.strip() or not job_text.strip():
        return 0.0, "empty-input"

    if embedder is not None:
        try:
            embeddings = embedder.encode([resume_text, job_text], normalize_embeddings=True)
            # Dot product of L2-normalized vectors equals cosine similarity
            sim = float(sum(a * b for a, b in zip(embeddings[0], embeddings[1])))
            # Clamp to [0, 1] because cosine similarity can occasionally be slightly negative
            return round(max(0.0, min(1.0, sim)), 4), "sentence-transformers"
        except Exception:
            pass

    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity

        vec = TfidfVectorizer(stop_words="english")
        matrix = vec.fit_transform([resume_text, job_text])
        sim = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
        return round(max(0.0, min(1.0, sim)), 4), "tfidf-fallback"
    except Exception:
        sim = _token_cosine_similarity(resume_text, job_text)
        return round(sim, 4), "token-cosine-fallback"


def compute_experience_score(candidate_years: float, min_required_years: float) -> float:
    """
    Compute experience match in [0, 1].
    If the job requires 0 years (fresher role), score is 1.0.
    """
    if min_required_years <= 0:
        return 1.0
    if candidate_years <= 0:
        return 0.0
    ratio = candidate_years / min_required_years
    return round(min(ratio, 1.0), 4)


def build_explanation(
    total: float,
    skill_pct: float,
    semantic_pct: float,
    exp_pct: float,
    matched_req: List[str],
    missing_req: List[str],
    matched_nice: List[str],
    req_count: int,
    candidate_years: float,
    min_years: float,
    semantic_method: str,
) -> MatchExplanation:
    """Create human-readable explainability summary and score breakdown bullets."""
    if total >= 75:
        tier = "Strong match"
    elif total >= 55:
        tier = "Moderate match"
    else:
        tier = "Partial match"

    summary = (
        f"{tier} ({total:.1f}/100). "
        f"Matched {len(matched_req)} of {req_count} required skills, "
        f"with {semantic_pct:.1f}% semantic similarity "
        f"and {candidate_years:.1f} yrs experience vs {min_years:.1f} yrs requested. "
        "Note: Final decision is always made by the recruiter."
    )

    breakdown_text = [
        (
            f"Skill Match ({skill_pct:.1f}/100 × 40%): "
            f"Matched {len(matched_req)}/{req_count} required skills"
            + (f" and {len(matched_nice)} bonus skill(s)." if matched_nice else ".")
        ),
        (
            f"Semantic Similarity ({semantic_pct:.1f}/100 × 40%): "
            f"Measured contextual fit between anonymized resume and job description using {semantic_method}."
        ),
        (
            f"Experience Match ({exp_pct:.1f}/100 × 20%): "
            f"Candidate has {candidate_years:.1f} yr(s) vs {min_years:.1f} yr(s) minimum requirement."
        ),
        "Bias Mitigation: Scoring used anonymized text only (name, gender, age, photo, and address excluded).",
    ]

    return MatchExplanation(
        matched_skills=matched_req,
        missing_skills=missing_req,
        nice_to_have_matched=matched_nice,
        summary=summary,
        breakdown_text=breakdown_text,
        semantic_method=semantic_method,
    )


def score_candidate(req: MatchRequest, embedder=None) -> Tuple[ScoreBreakdown, MatchExplanation]:
    """Run hybrid scoring (skill + semantic + experience) on anonymized candidate data."""
    job_full_text = f"{req.job_title}\n{req.job_description}\nRequired skills: {', '.join(req.required_skills)}"

    s_skill, matched_req, missing_req, matched_nice = compute_skill_score(
        req.candidate_skills,
        req.required_skills,
        req.nice_to_have_skills,
    )
    s_semantic, semantic_method = compute_semantic_similarity(
        req.anonymized_text,
        job_full_text,
        embedder=embedder,
    )
    s_exp = compute_experience_score(
        req.candidate_experience_years,
        req.min_experience_years,
    )

    total = round(
        100.0 * (WEIGHT_SKILL * s_skill + WEIGHT_SEMANTIC * s_semantic + WEIGHT_EXPERIENCE * s_exp),
        1,
    )
    skill_pct = round(s_skill * 100.0, 1)
    semantic_pct = round(s_semantic * 100.0, 1)
    exp_pct = round(s_exp * 100.0, 1)

    score = ScoreBreakdown(
        total=total,
        skill_score=skill_pct,
        semantic_score=semantic_pct,
        experience_score=exp_pct,
    )

    explanation = build_explanation(
        total=total,
        skill_pct=skill_pct,
        semantic_pct=semantic_pct,
        exp_pct=exp_pct,
        matched_req=matched_req,
        missing_req=missing_req,
        matched_nice=matched_nice,
        req_count=len(list(dict.fromkeys(normalize_skill(s) for s in req.required_skills if s.strip()))),
        candidate_years=req.candidate_experience_years,
        min_years=req.min_experience_years,
        semantic_method=semantic_method,
    )

    return score, explanation
