import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Users, Trash2, MapPin, Clock } from "lucide-react";
import api from "../../api/client";
import SkillChips from "../../components/SkillChips";

export default function RecruiterDashboard() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/jobs", { params: { mine: "true" } });
      setJobs(data.jobs || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load your jobs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const toggleStatus = async (job) => {
    const nextStatus = job.status === "open" ? "closed" : "open";
    try {
      await api.patch(`/jobs/${job._id}`, { status: nextStatus });
      await fetchJobs();
    } catch (err) {
      setError(err.response?.data?.message || "Could not update job status.");
    }
  };

  const handleDelete = async (jobId) => {
    if (!window.confirm("Delete this job posting?")) return;
    try {
      await api.delete(`/jobs/${jobId}`);
      await fetchJobs();
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete job.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Recruiter Dashboard</h1>
          <p className="text-sm text-slate-500">
            Manage job postings and review bias-mitigated, ranked candidates. You always make the final decision.
          </p>
        </div>

        <Link
          to="/recruiter/jobs/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" /> Post New Job
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-500">Loading your jobs...</div>
      ) : jobs.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-12 text-center">
          <p className="text-slate-600">You haven&apos;t posted any jobs yet.</p>
          <Link
            to="/recruiter/jobs/new"
            className="mt-3 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Post Your First Job
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {jobs.map((job) => (
            <div key={job._id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-semibold text-slate-900">{job.title}</h2>
                  <button
                    onClick={() => toggleStatus(job)}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      job.status === "open"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                    title="Click to toggle Open/Closed"
                  >
                    {job.status}
                  </button>
                </div>

                <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {job.location}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {job.minExperienceYears}+ yrs exp
                  </span>
                </div>

                <p className="mt-3 line-clamp-2 text-sm text-slate-600">{job.description}</p>

                <div className="mt-3">
                  <SkillChips skills={job.requiredSkills} />
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2">
                <Link
                  to={`/recruiter/jobs/${job._id}/candidates`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  <Users className="h-4 w-4" /> View Ranked Candidates
                </Link>
                <button
                  onClick={() => handleDelete(job._id)}
                  className="rounded-lg border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                  title="Delete Job"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
