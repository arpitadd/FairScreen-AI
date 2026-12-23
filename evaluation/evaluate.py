"""
Offline Evaluation Script for AI-Powered Resume Screening System.

Compares:
  1. Hybrid AI Scorer (40% Skill Overlap + 40% Semantic Similarity + 20% Experience)
  2. TF-IDF + Cosine Similarity Baseline

Metrics (averaged across jobs in evaluation/data/test_dataset.json):
  - Precision@K (K = 3, 5)  [relevant if manual label >= 2]
  - NDCG@K      (K = 3, 5)  [graded relevance 0..3]

Run from project root:
    python evaluation/evaluate.py
"""
import csv
import json
import math
import sys
from pathlib import Path
from typing import Dict, List, Tuple

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "ai-service"))

from app.schemas import MatchRequest  # noqa: E402
from app.scorer import score_candidate  # noqa: E402

DATA_PATH = Path(__file__).resolve().parent / "data" / "test_dataset.json"
RESULTS_DIR = Path(__file__).resolve().parent / "results"


def precision_at_k(ranked_ids: List[str], labels: Dict[str, int], k: int, rel_threshold: int = 2) -> float:
    top_k = ranked_ids[:k]
    if not top_k:
        return 0.0
    hits = sum(1 for rid in top_k if labels.get(rid, 0) >= rel_threshold)
    return hits / k


def dcg_at_k(relevances: List[int], k: int) -> float:
    dcg = 0.0
    for idx, rel in enumerate(relevances[:k]):
        dcg += (2 ** rel - 1) / math.log2(idx + 2)
    return dcg


def ndcg_at_k(ranked_ids: List[str], labels: Dict[str, int], k: int) -> float:
    actual_rels = [labels.get(rid, 0) for rid in ranked_ids]
    ideal_rels = sorted(labels.values(), reverse=True)
    idcg = dcg_at_k(ideal_rels, k)
    if idcg == 0:
        return 0.0
    return dcg_at_k(actual_rels, k) / idcg


def tfidf_baseline_scores(job: dict, resumes: List[dict]) -> Dict[str, float]:
    """Compute pure TF-IDF + Cosine Similarity scores for the baseline comparison."""
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity

    job_text = f"{job['title']} {job['description']} {' '.join(job['required_skills'])}"
    docs = [job_text] + [r["anonymized_text"] for r in resumes]

    vectorizer = TfidfVectorizer(stop_words="english")
    matrix = vectorizer.fit_transform(docs)
    sims = cosine_similarity(matrix[0:1], matrix[1:]).flatten()

    return {
        resumes[i]["id"]: round(float(sims[i]) * 100.0, 2)
        for i in range(len(resumes))
    }


def load_embedder():
    try:
        from sentence_transformers import SentenceTransformer

        model = SentenceTransformer("all-MiniLM-L6-v2")
        print("[Eval] Using Sentence-Transformers ('all-MiniLM-L6-v2') for Hybrid AI model.")
        return model
    except Exception as exc:
        print(
            f"[Eval] Note: sentence-transformers not available ({exc}). "
            "Running Hybrid AI scorer with TF-IDF semantic fallback."
        )
        return None


def main():
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    with open(DATA_PATH, "r", encoding="utf-8") as f:
        dataset = json.load(f)

    jobs = dataset["jobs"]
    resumes = dataset["resumes"]
    labels_by_job = dataset["relevance_labels"]

    embedder = load_embedder()
    ks = [3, 5]

    summary = {
        "semantic_model": "all-MiniLM-L6-v2" if embedder is not None else "tfidf-fallback",
        "jobs_evaluated": len(jobs),
        "resumes_per_job": len(resumes),
        "hybrid": {},
        "tfidf_baseline": {},
        "per_job": [],
    }

    hybrid_metrics = {f"P@{k}": [] for k in ks} | {f"NDCG@{k}": [] for k in ks}
    tfidf_metrics = {f"P@{k}": [] for k in ks} | {f"NDCG@{k}": [] for k in ks}

    csv_rows: List[Tuple] = []

    for job in jobs:
        job_id = job["id"]
        labels = labels_by_job[job_id]

        # 1. Hybrid AI scores
        hybrid_scores = {}
        for r in resumes:
            req = MatchRequest(
                anonymized_text=r["anonymized_text"],
                candidate_skills=r["skills"],
                candidate_experience_years=r["experience_years"],
                candidate_education_count=1,
                candidate_projects_count=1,
                job_title=job["title"],
                job_description=job["description"],
                required_skills=job["required_skills"],
                nice_to_have_skills=job.get("nice_to_have_skills", []),
                min_experience_years=job.get("min_experience_years", 0.0),
            )
            score_obj, _ = score_candidate(req, embedder=embedder)
            hybrid_scores[r["id"]] = score_obj.total

        # 2. TF-IDF baseline scores
        tfidf_scores = tfidf_baseline_scores(job, resumes)

        hybrid_ranked = sorted(hybrid_scores.keys(), key=lambda rid: hybrid_scores[rid], reverse=True)
        tfidf_ranked = sorted(tfidf_scores.keys(), key=lambda rid: tfidf_scores[rid], reverse=True)

        job_entry = {"job_id": job_id, "title": job["title"], "hybrid": {}, "tfidf_baseline": {}}

        for k in ks:
            hp = precision_at_k(hybrid_ranked, labels, k)
            hn = ndcg_at_k(hybrid_ranked, labels, k)
            tp = precision_at_k(tfidf_ranked, labels, k)
            tn = ndcg_at_k(tfidf_ranked, labels, k)

            hybrid_metrics[f"P@{k}"].append(hp)
            hybrid_metrics[f"NDCG@{k}"].append(hn)
            tfidf_metrics[f"P@{k}"].append(tp)
            tfidf_metrics[f"NDCG@{k}"].append(tn)

            job_entry["hybrid"][f"P@{k}"] = round(hp, 4)
            job_entry["hybrid"][f"NDCG@{k}"] = round(hn, 4)
            job_entry["tfidf_baseline"][f"P@{k}"] = round(tp, 4)
            job_entry["tfidf_baseline"][f"NDCG@{k}"] = round(tn, 4)

        summary["per_job"].append(job_entry)

        for r in resumes:
            csv_rows.append((
                job_id,
                job["title"],
                r["id"],
                r["label"],
                labels[r["id"]],
                hybrid_scores[r["id"]],
                tfidf_scores[r["id"]],
            ))

    for metric_name in hybrid_metrics:
        summary["hybrid"][metric_name] = round(sum(hybrid_metrics[metric_name]) / len(jobs), 4)
        summary["tfidf_baseline"][metric_name] = round(sum(tfidf_metrics[metric_name]) / len(jobs), 4)

    # Save JSON and CSV reports
    json_out = RESULTS_DIR / "evaluation_metrics.json"
    csv_out = RESULTS_DIR / "detailed_scores.csv"
    with open(json_out, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)
    with open(csv_out, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["job_id", "job_title", "resume_id", "resume_label", "manual_relevance", "hybrid_score", "tfidf_score"])
        writer.writerows(csv_rows)

    # Pretty console summary
    print("\n=== Evaluation Summary (Averaged across jobs) ===")
    print(f"{'Metric':<12} {'Hybrid AI':>12} {'TF-IDF Base':>14}")
    print("-" * 40)
    for m in ["P@3", "P@5", "NDCG@3", "NDCG@5"]:
        print(f"{m:<12} {summary['hybrid'][m]:>12.4f} {summary['tfidf_baseline'][m]:>14.4f}")
    print(f"\nSaved metrics to: {json_out}")
    print(f"Saved detailed scores to: {csv_out}")


if __name__ == "__main__":
    main()
