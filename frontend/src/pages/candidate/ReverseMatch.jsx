import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, MapPin, Clock, CheckCircle2 } from "lucide-react";
import api from "../../api/client";
import ScoreBadge from "../../components/ScoreBadge";
import SkillChips from "../../components/SkillChips";

export default function ReverseMatch() {
  const [resumes, setResumes] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [matching, setMatching] = useState(false);
  const [applyingId, setApplyingId] = useState(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get("/resumes/mine");
        const list = data.resumes || [];
        setResumes(list);
        if (list.length > 0) setSelectedId(list[0]._id);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const runReverseMatch = async (resumeId = selectedId) => {
    if (!resumeId) return;
    setMatching(true);
    setMsg("");
    try {
      const { data } = await api.post(`/resumes/${resumeId}/reverse-match`);
      setResults(data.rankedJobs || []);
    } finally {
      setMatching(false);
    }
  };

  const handleApply = async (jobId) => {
    setApplyingId(jobId);
    setMsg("");
    try {
      const { data } = await api.post("/applications", { jobId, resumeId: selectedId });
      setMsg(`Applied! Official AI score: ${data.application.score.total.toFixed(1)}/100.`);
    } catch (err) {
      setMsg(err.response?.data?.message || "Could not apply.");
    } finally {
      setApplyingId(null);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-slate-500">Loading resumes...</div>;
  }

  if (resumes.length === 0) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-800">
        Upload or build a resume first to discover your best-matching jobs.{" "}
        <Link to="/candidate/resume" className="font-semibold underline">Go to My Resume</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Reverse Job Matching</h1>
        <p className="text-sm text-slate-500">
          Pick one resume and instantly rank <strong>every open job</strong> by how well it fits you.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {resumes.map((r) => (
            <option key={r._id} value={r._id}>
              {r.originalFileName} ({r.parsedData?.skills?.length || 0} skills)
            </option>
          ))}
        </select>
        <button
          onClick={() => runReverseMatch()}
          disabled={matching}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          {matching ? "Ranking Jobs..." : "Rank All Open Jobs"}
        </button>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> {msg}
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-3">
          {results.map((job, idx) => (
            <div key={job.jobId} className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                    #{idx + 1}
                  </span>
                  <h2 className="text-base font-semibold text-slate-900">{job.title}</h2>
                  <span className="text-xs text-slate-500">• {job.company}</span>
                </div>

                <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {job.location}</span>
                  <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {job.minExperienceYears}+ yrs exp</span>
                  <span>Skill: <strong>{job.score.skillScore}</strong></span>
                  <span>Semantic: <strong>{job.score.semanticScore}</strong></span>
                  <span>Exp: <strong>{job.score.experienceScore}</strong></span>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase text-emerald-700">Matched</div>
                    <SkillChips skills={job.matchedSkills} variant="matched" />
                  </div>
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase text-rose-700">Missing</div>
                    <SkillChips skills={job.missingSkills} variant="missing" emptyText="All matched!" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 md:flex-col md:items-end">
                <ScoreBadge score={job.score.total} />
                <button
                  onClick={() => handleApply(job.jobId)}
                  disabled={applyingId === job.jobId}
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {applyingId === job.jobId ? "Applying..." : "Apply Now"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
