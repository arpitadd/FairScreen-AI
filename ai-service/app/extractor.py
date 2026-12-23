import json
import re
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from .schemas import EducationItem, ExperienceItem, ParsedResumeData, ProjectItem

SKILLS_PATH = Path(__file__).parent / "skills_list.json"

MONTH_MAP = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12,
}

SECTION_HEADERS = {
    "skills": [
        "skills", "technical skills", "core skills", "technologies",
        "tech stack", "tools & technologies", "programming languages",
    ],
    "education": [
        "education", "academic background", "academics", "qualifications",
        "educational qualifications",
    ],
    "experience": [
        "experience", "work experience", "employment", "internships",
        "internship", "professional experience", "work history",
    ],
    "projects": [
        "projects", "academic projects", "personal projects", "key projects",
        "major projects", "selected projects",
    ],
}

DEGREE_RE = re.compile(
    r"\b(b\.?\s?tech|b\.?\s?e\.?|m\.?\s?tech|m\.?\s?e\.?|b\.?\s?sc|m\.?\s?sc|"
    r"bca|mca|bba|mba|b\.?\s?com|ph\.?\s?d|diploma|bachelor|master|hsc|ssc|12th|10th)\b",
    re.IGNORECASE,
)

YEAR_RE = re.compile(r"\b(19\d{2}|20\d{2})\b")

DATE_RANGE_RE = re.compile(
    r"(?i)\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4})"
    r"\s*(?:-|–|—|to)\s*"
    r"(present|current|ongoing|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{4})\b"
)

MONTHS_DURATION_RE = re.compile(r"(?i)\b(\d{1,2})\s*(?:months?|mos?)\b")
YEARS_DURATION_RE = re.compile(r"(?i)\b(\d+(?:\.\d+)?)\s*(?:\+)?\s*(?:years?|yrs?)\b")


def load_skill_taxonomy() -> Tuple[List[str], Dict[str, str]]:
    """Load canonical skill list and alias map from skills_list.json."""
    with open(SKILLS_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    aliases = {k.lower(): v.lower() for k, v in data.get("aliases", {}).items()}
    skills: List[str] = []
    for key, val in data.items():
        if key == "aliases" or not isinstance(val, list):
            continue
        skills.extend(s.lower() for s in val)

    # Unique preserve order, sorted longest first for clean matching
    unique_skills = sorted(set(skills), key=len, reverse=True)
    return unique_skills, aliases


CANONICAL_SKILLS, SKILL_ALIASES = load_skill_taxonomy()


def _skill_pattern(skill: str) -> re.Pattern:
    """Build a safe regex pattern for a skill (handles symbols like c++, c#, node.js)."""
    escaped = re.escape(skill)
    # Single-letter languages ('c', 'r') need stricter context to avoid false positives
    if skill in {"c", "r"}:
        return re.compile(rf"(?:(?<=^)|(?<=[\s,;|/(])){escaped}(?:(?=$)|(?=[\s,;|/)]))")
    return re.compile(rf"(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])", re.IGNORECASE)


SKILL_PATTERNS: List[Tuple[str, re.Pattern]] = [
    (skill, _skill_pattern(skill)) for skill in CANONICAL_SKILLS
]
ALIAS_PATTERNS: List[Tuple[str, str, re.Pattern]] = [
    (alias, canonical, _skill_pattern(alias))
    for alias, canonical in sorted(SKILL_ALIASES.items(), key=lambda x: len(x[0]), reverse=True)
]


def extract_skills(text: str) -> List[str]:
    """Extract normalized skill names from text using the curated taxonomy + aliases."""
    found = set()
    lower_text = text.lower()

    for skill, pattern in SKILL_PATTERNS:
        if pattern.search(lower_text):
            found.add(skill)

    for _alias, canonical, pattern in ALIAS_PATTERNS:
        if pattern.search(lower_text):
            found.add(canonical)

    return sorted(found)


def split_sections(text: str) -> Dict[str, List[str]]:
    """Split resume text into named sections based on common headings."""
    sections: Dict[str, List[str]] = {
        "header": [],
        "skills": [],
        "education": [],
        "experience": [],
        "projects": [],
        "other": [],
    }
    current = "header"

    for raw_line in text.split("\n"):
        line = raw_line.strip()
        if not line:
            continue

        normalized_heading = re.sub(r"[:\-–—]+$", "", line).strip().lower()
        matched_section: Optional[str] = None
        if len(normalized_heading) <= 35:
            for sec_name, keywords in SECTION_HEADERS.items():
                if normalized_heading in keywords:
                    matched_section = sec_name
                    break

        if matched_section:
            current = matched_section
            continue

        sections[current].append(line)

    return sections


def _parse_date_token(token: str) -> Tuple[int, int]:
    """Convert 'Jan 2024', '2024', or 'Present' into (year, month)."""
    t = token.strip().lower().replace(".", "")
    if t in {"present", "current", "ongoing"}:
        now = datetime.now()
        return now.year, now.month

    parts = t.split()
    if len(parts) == 2 and parts[0] in MONTH_MAP and parts[1].isdigit():
        return int(parts[1]), MONTH_MAP[parts[0]]
    if len(parts) == 1 and parts[0].isdigit():
        return int(parts[0]), 6  # mid-year midpoint when month is missing
    return 0, 0


def _calculate_range_years(start_str: str, end_str: str) -> float:
    """Compute duration in years between two date tokens."""
    sy, sm = _parse_date_token(start_str)
    ey, em = _parse_date_token(end_str)
    if sy == 0 or ey == 0:
        return 0.0
    months = (ey - sy) * 12 + (em - sm)
    if months < 0:
        return 0.0
    return round(max(months, 1) / 12.0, 2)


def extract_education(lines: List[str], full_text: str) -> List[EducationItem]:
    """Extract education entries from the education section (or fallback to full text)."""
    source = lines if lines else full_text.split("\n")
    items: List[EducationItem] = []

    for line in source:
        if DEGREE_RE.search(line):
            deg_match = DEGREE_RE.search(line)
            yr_matches = YEAR_RE.findall(line)
            year = "-".join(yr_matches[-2:]) if len(yr_matches) >= 2 else (yr_matches[0] if yr_matches else "")
            institution = re.sub(r"[-–|,]+", " ", line).strip()
            items.append(
                EducationItem(
                    degree=deg_match.group(0).strip(),
                    institution=institution[:120],
                    year=year,
                    raw_line=line,
                )
            )
    return items[:6]


def extract_experience(lines: List[str], full_text: str) -> Tuple[List[ExperienceItem], float]:
    """Extract experience entries and estimate total years of experience."""
    items: List[ExperienceItem] = []
    total_years = 0.0

    for line in lines:
        date_match = DATE_RANGE_RE.search(line)
        months_match = MONTHS_DURATION_RE.search(line)
        years_match = YEARS_DURATION_RE.search(line)

        duration = ""
        yrs = 0.0

        if date_match:
            duration = date_match.group(0)
            yrs = _calculate_range_years(date_match.group(1), date_match.group(2))
        elif years_match:
            duration = years_match.group(0)
            yrs = float(years_match.group(1))
        elif months_match:
            duration = months_match.group(0)
            yrs = round(int(months_match.group(1)) / 12.0, 2)

        if yrs > 0 or re.search(r"\b(intern|engineer|developer|analyst|designer|manager|lead|consultant)\b", line, re.I):
            cleaned_title = DATE_RANGE_RE.sub("", line).strip(" -|–,")
            parts = [p.strip() for p in re.split(r"\s*[|–—@]\s*|\s+at\s+", cleaned_title) if p.strip()]
            role = parts[0] if parts else cleaned_title[:80]
            company = parts[1] if len(parts) > 1 else ""

            items.append(
                ExperienceItem(
                    role=role[:80],
                    company=company[:80],
                    duration=duration,
                    years=yrs,
                    raw_line=line,
                )
            )
            total_years += yrs

    # Fallback: look for explicit "X years of experience" anywhere in the resume
    if total_years == 0.0:
        exp_phrase = re.search(
            r"(?i)\b(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience\b",
            full_text,
        )
        if exp_phrase:
            total_years = float(exp_phrase.group(1))

    return items[:10], round(min(total_years, 40.0), 2)


def extract_projects(lines: List[str]) -> List[ProjectItem]:
    """Group lines inside the projects section into project items."""
    projects: List[ProjectItem] = []
    current_title = ""
    current_desc: List[str] = []

    def flush():
        if current_title:
            desc_text = " ".join(current_desc).strip()
            combined = f"{current_title} {desc_text}"
            projects.append(
                ProjectItem(
                    title=current_title[:100],
                    description=desc_text[:400],
                    tech_stack=extract_skills(combined),
                )
            )

    for line in lines:
        is_bullet = line.startswith(("-", "•", "*", "▪"))
        has_short_colon_title = ":" in line and len(line.split(":", 1)[0].strip()) <= 60
        looks_like_title = (
            not is_bullet
            and (
                has_short_colon_title
                or not current_title
                or (len(line) <= 95 and ("|" in line or len(current_desc) >= 2))
            )
        )
        if looks_like_title:
            flush()
            if ":" in line and len(line.split(":", 1)[0]) <= 60:
                title_part, rest = line.split(":", 1)
                current_title = title_part.strip()
                current_desc = [rest.strip()] if rest.strip() else []
            else:
                current_title = line.strip(" -•*")
                current_desc = []
        else:
            current_desc.append(line.lstrip("-•*▪ ").strip())

    flush()
    return projects[:8]


def extract_resume_data(anonymized_text: str) -> ParsedResumeData:
    """Run full structured extraction on ANONYMIZED resume text."""
    sections = split_sections(anonymized_text)

    skills = extract_skills(anonymized_text)
    education = extract_education(sections["education"], anonymized_text)
    experience, total_years = extract_experience(sections["experience"], anonymized_text)
    projects = extract_projects(sections["projects"])

    return ParsedResumeData(
        skills=skills,
        education=education,
        experience=experience,
        total_experience_years=total_years,
        projects=projects,
    )
