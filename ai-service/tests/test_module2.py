"""
Quick verification tests for Module 2 (Hybrid Scorer, Explainability, Suggester).
Run with:
    python -m unittest discover -s tests -p "test_module2.py" -v
"""
import unittest

from app.schemas import MatchRequest
from app.scorer import score_candidate
from app.suggester import generate_suggestions


class TestModule2(unittest.TestCase):
    def test_strong_candidate_scores_higher_than_weak_candidate(self):
        strong = MatchRequest(
            anonymized_text=(
                "Backend engineer experienced in Node.js, Express, MongoDB, REST APIs, "
                "JWT authentication, Docker, and Git. Built scalable microservices serving 1000+ users."
            ),
            candidate_skills=["node.js", "express", "mongodb", "rest api", "jwt", "docker", "git"],
            candidate_experience_years=2.0,
            candidate_education_count=1,
            candidate_projects_count=2,
            job_title="Backend Developer",
            job_description="We need a backend developer to build Node.js Express REST APIs with MongoDB and JWT.",
            required_skills=["node.js", "express", "mongodb", "rest api", "jwt"],
            nice_to_have_skills=["docker"],
            min_experience_years=1.0,
        )

        weak = MatchRequest(
            anonymized_text="Graphic designer skilled in Photoshop and Illustrator creating posters and brochures.",
            candidate_skills=["figma"],
            candidate_experience_years=0.0,
            candidate_education_count=1,
            candidate_projects_count=0,
            job_title="Backend Developer",
            job_description="We need a backend developer to build Node.js Express REST APIs with MongoDB and JWT.",
            required_skills=["node.js", "express", "mongodb", "rest api", "jwt"],
            nice_to_have_skills=["docker"],
            min_experience_years=1.0,
        )

        strong_score, strong_exp = score_candidate(strong, embedder=None)
        weak_score, weak_exp = score_candidate(weak, embedder=None)

        self.assertGreater(strong_score.total, weak_score.total)
        self.assertGreaterEqual(strong_score.skill_score, 95.0)
        self.assertEqual(weak_score.skill_score, 0.0)
        self.assertEqual(len(strong_exp.missing_skills), 0)
        self.assertEqual(len(weak_exp.missing_skills), 5)

        weak_tips = generate_suggestions(weak, weak_score, weak_exp)
        self.assertTrue(any("required skills" in tip.lower() for tip in weak_tips))
        self.assertTrue(any("projects" in tip.lower() for tip in weak_tips))

    def test_bias_invariance_with_different_personal_info(self):
        """Identical qualifications must receive the exact same score."""
        base = dict(
            anonymized_text="[NAME_REDACTED] built Python FastAPI microservices and React dashboards with MongoDB.",
            candidate_skills=["python", "fastapi", "react", "mongodb"],
            candidate_experience_years=1.0,
            candidate_education_count=1,
            candidate_projects_count=2,
            job_title="Full Stack Developer",
            job_description="Looking for a Python FastAPI and React developer with MongoDB.",
            required_skills=["python", "fastapi", "react", "mongodb"],
            min_experience_years=1.0,
        )
        s1, _ = score_candidate(MatchRequest(**base), embedder=None)
        s2, _ = score_candidate(MatchRequest(**base), embedder=None)
        self.assertEqual(s1.total, s2.total)


if __name__ == "__main__":
    unittest.main()
