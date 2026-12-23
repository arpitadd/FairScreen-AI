"""
Quick verification tests for Module 1 (Parser, Anonymizer, Extractor).
Run with:
    python -m unittest tests/test_module1.py
or:
    pytest tests/test_module1.py
"""
import io
import unittest

from app.anonymizer import anonymize_resume
from app.extractor import extract_resume_data


SAMPLE_RESUME = """
Aarav Sharma
Email: aarav.sharma@example.com | Phone: +91 98765 43210
Address: 42 MG Road, Bengaluru, Karnataka 560001
Gender: Male
DOB: 15/08/2003
Age: 23 years old

Summary
Final year B.Tech IT student. He built scalable REST APIs and React dashboards.

Technical Skills
Python, Java, ReactJS, Next.js, Tailwind CSS, Node.js, Express, MongoDB, FastAPI, Git, Docker, DSA

Education
B.Tech in Information Technology - ABC Institute of Technology (2022 - 2026)

Experience
Backend Developer Intern | TechNova Solutions | Jan 2025 - Dec 2025
- Built REST APIs using Node.js, Express, and MongoDB with JWT authentication.

Projects
AI Resume Screener: Built a full-stack screening app using React, FastAPI, spaCy, and Sentence-Transformers.
- Implemented bias-free anonymization and explainable matching scores.
"""


class TestModule1(unittest.TestCase):
    def test_anonymizer_removes_bias_fields(self):
        anon, removed = anonymize_resume(SAMPLE_RESUME, had_images=True, nlp=None)

        # Sensitive values must be gone
        self.assertNotIn("Aarav Sharma", anon)
        self.assertNotIn("aarav.sharma@example.com", anon)
        self.assertNotIn("98765", anon)
        self.assertNotIn("560001", anon)
        self.assertNotIn("Male", anon)
        self.assertNotIn("15/08/2003", anon)
        self.assertNotIn("23 years old", anon)

        # Audit log should report removed categories
        for field in ["name", "email", "phone", "address", "gender", "age_dob", "photo"]:
            self.assertIn(field, removed, f"Expected '{field}' in removed_pii_fields")

    def test_extractor_extracts_sections(self):
        anon, _ = anonymize_resume(SAMPLE_RESUME, had_images=False, nlp=None)
        parsed = extract_resume_data(anon)

        # Skills normalized via aliases
        self.assertIn("react", parsed.skills)
        self.assertIn("python", parsed.skills)
        self.assertIn("mongodb", parsed.skills)
        self.assertIn("fastapi", parsed.skills)
        self.assertIn("data structures", parsed.skills)

        # Education, Experience, Projects
        self.assertGreaterEqual(len(parsed.education), 1)
        self.assertGreaterEqual(len(parsed.experience), 1)
        self.assertGreater(parsed.total_experience_years, 0.5)
        self.assertGreaterEqual(len(parsed.projects), 1)

    def test_docx_parsing_if_installed(self):
        try:
            from docx import Document
            from app.parser import parse_resume
        except ImportError:
            self.skipTest("python-docx not installed in this environment")

        doc = Document()
        for line in SAMPLE_RESUME.strip().split("\n"):
            doc.add_paragraph(line)
        buf = io.BytesIO()
        doc.save(buf)

        raw_text, file_type, had_images = parse_resume(buf.getvalue(), "sample.docx")
        self.assertEqual(file_type, "docx")
        self.assertFalse(had_images)
        self.assertIn("Python", raw_text)


if __name__ == "__main__":
    unittest.main()
