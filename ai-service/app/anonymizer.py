import re
from typing import List, Optional, Tuple


# Regex patterns for PII / bias-sensitive attributes
EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
PHONE_RE = re.compile(
    r"(?<!\d)(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}(?!\d)"
)

LABELED_NAME_RE = re.compile(r"(?im)^\s*(?:full\s+)?name\s*[:\-]\s*.+$")
LABELED_GENDER_RE = re.compile(
    r"(?im)^\s*(?:gender|sex)\s*[:\-]\s*(?:male|female|non-binary|other|prefer not to say|m|f)\b.*$"
)
INLINE_GENDER_RE = re.compile(
    r"(?i)\b(?:gender|sex)\s*[:\-]\s*(?:male|female|non-binary|other)\b"
)
PRONOUN_RE = re.compile(r"\b(?:he|she|him|her|his|hers|himself|herself)\b", re.IGNORECASE)

LABELED_DOB_AGE_RE = re.compile(
    r"(?im)^\s*(?:dob|date\s+of\s+birth|birth\s*date|age)\s*[:\-]\s*.+$"
)
INLINE_AGE_RE = re.compile(r"(?i)\b(?:age\s*[:\-]?\s*\d{2}|\d{2}\s*(?:years?\s*old|yrs?\s*old))\b")

LABELED_ADDRESS_RE = re.compile(
    r"(?im)^\s*(?:address|permanent\s+address|current\s+address|residential\s+address|location|city)\s*[:\-]\s*.+$"
)
# Typical Indian 6-digit PIN code or US 5-digit ZIP preceded by comma/space/PIN
PIN_ZIP_RE = re.compile(r"(?i)(?:\bpin(?:\s*code)?\s*[:\-]?\s*\d{6}\b|\b\d{6}\b)")

MARITAL_RELIGION_RE = re.compile(
    r"(?im)^\s*(?:marital\s+status|nationality|religion|father'?s?\s+name|mother'?s?\s+name)\s*[:\-]\s*.+$"
)


def _looks_like_name_header(line: str) -> bool:
    """
    Heuristic for the first 1-2 lines of a resume (usually the candidate's name).
    Checks that the line is short, alphabetic, and not a section heading.
    """
    cleaned = line.strip()
    if not cleaned or len(cleaned) > 45:
        return False

    headings = {
        "resume", "curriculum vitae", "cv", "summary", "profile",
        "objective", "skills", "education", "experience", "projects",
        "work experience", "technical skills", "contact", "certifications",
    }
    if cleaned.lower() in headings:
        return False

    # 2 to 4 capitalized/alphabetic words with no digits or colons
    words = cleaned.split()
    if 2 <= len(words) <= 4 and all(re.fullmatch(r"[A-Za-z.']+", w) for w in words):
        return True
    return False


def anonymize_resume(
    text: str,
    had_images: bool = False,
    nlp=None,
) -> Tuple[str, List[str]]:
    """
    Remove personally identifiable and bias-sensitive information before scoring:
    - Name (header heuristic + labeled field + spaCy PERSON NER in top block)
    - Gender (labels + pronouns)
    - Age / Date of Birth
    - Address / PIN code
    - Email, Phone
    - Marital status / Nationality / Religion / Parent names
    - Photo (images are already skipped by parser.py; logged here)

    Returns (anonymized_text, removed_pii_fields).
    """
    removed: List[str] = []
    anon = text

    if had_images:
        removed.append("photo")

    # 1. Labeled name & header line heuristic
    if LABELED_NAME_RE.search(anon):
        anon = LABELED_NAME_RE.sub("[NAME_REDACTED]", anon)
        removed.append("name")

    lines = anon.split("\n")
    for idx in range(min(3, len(lines))):
        line = lines[idx].strip()
        if line == "[NAME_REDACTED]":
            continue
        if _looks_like_name_header(line):
            lines[idx] = "[NAME_REDACTED]"
            if "name" not in removed:
                removed.append("name")
            break
    anon = "\n".join(lines)

    # 2. Optional spaCy PERSON NER on the top 400 characters (contact header area)
    if nlp is not None:
        header_chunk = anon[:400]
        doc = nlp(header_chunk)
        person_spans = sorted(
            [ent.text for ent in doc.ents if ent.label_ == "PERSON" and len(ent.text.strip()) >= 3],
            key=len,
            reverse=True,
        )
        for person_name in person_spans:
            if person_name not in {"[NAME_REDACTED]"}:
                anon = anon.replace(person_name, "[NAME_REDACTED]", 1)
                if "name" not in removed:
                    removed.append("name")

    # 3. Email
    if EMAIL_RE.search(anon):
        anon = EMAIL_RE.sub("[EMAIL_REDACTED]", anon)
        removed.append("email")

    # 4. Phone numbers (avoid matching short 4-digit years like 2024)
    if PHONE_RE.search(anon):
        anon = PHONE_RE.sub("[PHONE_REDACTED]", anon)
        removed.append("phone")

    # 5. Gender labels and pronouns
    gender_removed = False
    if LABELED_GENDER_RE.search(anon):
        anon = LABELED_GENDER_RE.sub("[GENDER_REDACTED]", anon)
        gender_removed = True
    if INLINE_GENDER_RE.search(anon):
        anon = INLINE_GENDER_RE.sub("[GENDER_REDACTED]", anon)
        gender_removed = True
    if PRONOUN_RE.search(anon):
        anon = PRONOUN_RE.sub("they", anon)
        gender_removed = True
    if gender_removed:
        removed.append("gender")

    # 6. Age / Date of Birth
    age_removed = False
    if LABELED_DOB_AGE_RE.search(anon):
        anon = LABELED_DOB_AGE_RE.sub("[AGE_DOB_REDACTED]", anon)
        age_removed = True
    if INLINE_AGE_RE.search(anon):
        anon = INLINE_AGE_RE.sub("[AGE_REDACTED]", anon)
        age_removed = True
    if age_removed:
        removed.append("age_dob")

    # 7. Address & PIN/ZIP codes
    address_removed = False
    if LABELED_ADDRESS_RE.search(anon):
        anon = LABELED_ADDRESS_RE.sub("[ADDRESS_REDACTED]", anon)
        address_removed = True
    if PIN_ZIP_RE.search(anon):
        anon = PIN_ZIP_RE.sub("[PIN_REDACTED]", anon)
        address_removed = True
    if address_removed:
        removed.append("address")

    # 8. Marital status / nationality / religion / parent names
    if MARITAL_RELIGION_RE.search(anon):
        anon = MARITAL_RELIGION_RE.sub("[PERSONAL_INFO_REDACTED]", anon)
        removed.append("personal_attributes")

    # Clean up repeated blank lines created by redaction
    anon = re.sub(r"\n{3,}", "\n\n", anon).strip()
    return anon, removed
