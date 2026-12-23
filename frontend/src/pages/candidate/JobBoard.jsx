import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Search, Clock } from "lucide-react";
import api from "../../api/client";
import SkillChips from "../../components/SkillChips";

export default function JobBoard() {
  const [jobs, setJobs] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [applyingId, setApplyingId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const loadData = async (query = "") => {
    setLoading(true);
    try {
      const [jobsRes, resumesRes] = await Promise.all([
        api.get("/jobs", { params: query ? { search: query } : {} }),
        api.get("/resumes/mine"),
      ]);
      setJobs(jobsRes.data.jobs || []);
      const list = resumesRes.data.resumes || [];
      setResumes(list);
      if (list.length > 0 && !selectedResumeId) {
        setSelectedResumeId(list[0]._id);
      }
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load jobs." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApply = async (jobId) => {
    if (resumes.length === 0) {
      setFeedback({ type: "error", text: "Please upload a resume first before applying." });
      return;
    }
    setApplyingId(jobId);
    setFeedback(null);
    try {
      const { data } = await api.post("/applications", {
        jobId,
        resumeId: selectedResumeId || resumes[0]._id,
      });
      setFeedback({
        type: "success",
        text: `Applied! Match Score: ${data.application.score.total.toFixed(1)}/100. View full breakdown & tips in Applications.`,
      });
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Could not submit application." });
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Open Positions</h1>
          <p className="text-sm text-slate-500">
            Personal identifiers (name, gender, age, photo, address) are excluded before scoring.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadData(search);
          }}
          className="flex items-center gap-2"
        >
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or skill..."
              className="rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Search
          </button>
        </form>
      </div>

      {resumes.length === 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          You haven&apos;t uploaded a resume yet.{" "}
          <Link to="/candidate/resume" className="font-semibold underline">
            Upload your PDF/DOCX resume
          </Link>{" "}
          to apply and receive personalized suggestions.
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <span className="font-medium text-slate-700">Apply using resume:</span>
          <select
            value={selectedResumeId}
            onChange={(e) => setSelectedResumeId(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
          >
            {resumes.map((r) => (
              <option key={r._id} value={r._id}>
                {r.originalFileName} ({r.parsedData?.skills?.length || 0} skills)
              </option>
            ))}
          </select>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {feedback.text}{" "}
          {feedback.type === "success" && (
            <Link to="/candidate/applications" className="font-semibold underline">
              Go to Applications
            </Link>
          )}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-500">Loading open jobs...</div>
      ) : jobs.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-12 text-center text-slate-500">
          No open jobs found.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {jobs.map((job) => (
            <div key={job._id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{job.title}</h2>
                    <p className="text-xs text-slate-500">
                      {job.recruiterId?.company || "Company"}
                    </p>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {job.location}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {job.minExperienceYears}+ yrs exp
                  </span>
                </div>

                <p className="mt-3 line-clamp-3 text-sm text-slate-600">{job.description}</p>

                <div className="mt-4">
                  <div className="mb-1 text-xs font-medium text-slate-500">Required Skills</div>
                  <SkillChips skills={job.requiredSkills} variant="default" />
                </div>
              </div>

              <button
                onClick={() => handleApply(job._id)}
                disabled={applyingId === job._id}
                className="mt-5 w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {applyingId === job._id ? "Analyzing & Applying..." : "Apply with AI Match"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
