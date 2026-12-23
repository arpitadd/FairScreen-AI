from typing import List, Optional
from pydantic import BaseModel, Field


class EducationItem(BaseModel):
    degree: str = ""
    institution: str = ""
    year: str = ""
    raw_line: str = ""


class ExperienceItem(BaseModel):
    role: str = ""
    company: str = ""
    duration: str = ""
    years: float = 0.0
    raw_line: str = ""


class ProjectItem(BaseModel):
    title: str = ""
    description: str = ""
    tech_stack: List[str] = Field(default_factory=list)


class ParsedResumeData(BaseModel):
    skills: List[str] = Field(default_factory=list)
    education: List[EducationItem] = Field(default_factory=list)
    experience: List[ExperienceItem] = Field(default_factory=list)
    total_experience_years: float = 0.0
    projects: List[ProjectItem] = Field(default_factory=list)


class ParseResponse(BaseModel):
    filename: str
    file_type: str
    raw_text: str
    anonymized_text: str
    parsed_data: ParsedResumeData
    removed_pii_fields: List[str] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)


class HealthResponse(BaseModel):
    status: str
    service: str
    spacy_model_loaded: bool
    spacy_model_name: str
    embedding_model_loaded: bool = False
    embedding_model_name: str = "all-MiniLM-L6-v2"
    notes: Optional[str] = None


class MatchRequest(BaseModel):
    # Candidate side (ANONYMIZED only — no name, gender, age, photo, address)
    anonymized_text: str
    candidate_skills: List[str] = Field(default_factory=list)
    candidate_experience_years: float = 0.0
    candidate_education_count: int = 0
    candidate_projects_count: int = 0

    # Job side
    job_title: str
    job_description: str
    required_skills: List[str] = Field(default_factory=list)
    nice_to_have_skills: List[str] = Field(default_factory=list)
    min_experience_years: float = 0.0


class ScoreBreakdown(BaseModel):
    total: float  # 0 to 100
    skill_score: float  # 0 to 100
    semantic_score: float  # 0 to 100
    experience_score: float  # 0 to 100
    weights: dict = Field(
        default_factory=lambda: {"skill": 0.40, "semantic": 0.40, "experience": 0.20}
    )


class MatchExplanation(BaseModel):
    matched_skills: List[str] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    nice_to_have_matched: List[str] = Field(default_factory=list)
    summary: str = ""
    breakdown_text: List[str] = Field(default_factory=list)
    semantic_method: str = "sentence-transformers"


class MatchResponse(BaseModel):
    score: ScoreBreakdown
    explanation: MatchExplanation
    suggestions: List[str] = Field(default_factory=list)
