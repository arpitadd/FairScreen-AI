import re
from typing import List

from .schemas import MatchExplanation, MatchRequest, ScoreBreakdown


def generate_suggestions(
    req: MatchRequest,
    score: ScoreBreakdown,
    explanation: MatchExplanation,
) -> List[str]:
    """
    Generate clear, actionable resume improvement tips for the candidate.
    """
    tips: List[str] = []

    # 1. Missing required skills (highest impact)
    if explanation.missing_skills:
        top_missing = ", ".join(explanation.missing_skills[:5])
        tips.append(
            f"Add or highlight experience with these required skills: {top_missing}. "
            "Only include skills you genuinely know and have used."
        )

    # 2. Missing nice-to-have skills
    normalized_matched_nice = {s.lower() for s in explanation.nice_to_have_matched}
    missing_nice = [
        s.strip()
        for s in req.nice_to_have_skills
        if s.strip() and s.strip().lower() not in normalized_matched_nice
    ]
    if missing_nice:
        tips.append(
            f"To stand out further, consider learning or mentioning bonus skills such as: "
            f"{', '.join(missing_nice[:4])}."
        )

    # 3. Quantified achievements check
    has_metrics = bool(re.search(r"\b\d+\s*(?:%|ms|s|x|\+|users|requests|records|hours|days)\b", req.anonymized_text, re.I))
    if not has_metrics:
        tips.append(
            "Quantify your impact in experience/project bullets using numbers "
            "(e.g., 'reduced API latency by 30%' or 'served 500+ users')."
        )

    # 4. Projects section feedback
    if req.candidate_projects_count == 0:
        tips.append(
            "Add a dedicated 'Projects' section with 2–3 relevant projects, their tech stack, "
            "and what problem each project solved."
        )

    # 5. Education section feedback
    if req.candidate_education_count == 0:
        tips.append(
            "Include a clear 'Education' section listing your degree, institution, and graduation year."
        )

    # 6. Experience gap feedback
    if req.min_experience_years > 0 and req.candidate_experience_years < req.min_experience_years:
        tips.append(
            f"This role asks for {req.min_experience_years:.1f} yr(s) of experience. "
            "Highlight internships, open-source contributions, or major academic projects to bridge the gap."
        )

    # 7. Low semantic similarity feedback
    if score.semantic_score < 55:
        tips.append(
            f"Tailor your summary and project descriptions closer to the '{req.job_title}' role "
            "by using clear action verbs and describing relevant domain problems you solved."
        )

    if not tips:
        tips.append(
            "Your resume aligns well with this role. Double-check formatting, links (GitHub/portfolio), "
            "and make sure your top achievements appear near the top."
        )

    return tips
