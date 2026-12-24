import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/client";

export default function PostJob() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: "",
    description: "",
    requiredSkills: "",
    niceToHaveSkills: "",
    minExperienceYears: 0,
    educationLevel: "Any",
    location: "Remote",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [biasReport, setBiasReport] = useState(null);
  const [checkingBias, setCheckingBias] = useState(false);

  const handleCheckBias = async () => {
    setCheckingBias(true);
    setBiasReport(null);
    try {
      const { data } = await api.post("/jobs/check-bias", {
        title: form.title,
        description: form.description,
        minExperienceYears: Number(form.minExperienceYears) || 0,
        requiredSkills: form.requiredSkills,
      });
      setBiasReport(data);
    } finally {
      setCheckingBias(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        minExperienceYears: Number(form.minExperienceYears) || 0,
        requiredSkills: form.requiredSkills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        niceToHaveSkills: form.niceToHaveSkills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      await api.post("/jobs", payload);
      navigate("/recruiter");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to post job.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-bold text-slate-900">Post a New Job</h1>
      <p className="mt-1 text-sm text-slate-500">
        Define the role clearly—our AI matches candidates on skills, semantic fit, and experience.
      </p>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700">Job Title</label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g., Junior Full Stack Developer"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Job Description</label>
          <textarea
            required
            rows={5}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe responsibilities, tech stack, and what success looks like..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Required Skills (comma-separated)
          </label>
          <input
            type="text"
            required
            value={form.requiredSkills}
            onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })}
            placeholder="react, node.js, express, mongodb, rest api"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Nice-to-Have Skills (comma-separated, optional)
          </label>
          <input
            type="text"
            value={form.niceToHaveSkills}
            onChange={(e) => setForm({ ...form, niceToHaveSkills: e.target.value })}
            placeholder="docker, git, tailwind css"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-slate-700">Min Experience (yrs)</label>
            <input
              type="number"
              min={0}
              step={0.5}
              value={form.minExperienceYears}
              onChange={(e) => setForm({ ...form, minExperienceYears: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Education</label>
            <select
              value={form.educationLevel}
              onChange={(e) => setForm({ ...form, educationLevel: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="Any">Any</option>
              <option value="B.Tech / B.E.">B.Tech / B.E.</option>
              <option value="M.Tech / M.S.">M.Tech / M.S.</option>
              <option value="MCA / BCA">MCA / BCA</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Location</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Job Description Bias Checker */}
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-indigo-900">Job Description Bias Checker</h2>
              <p className="text-xs text-indigo-700">
                Flags gendered/exclusionary phrasing and unrealistic experience before publishing.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCheckBias}
              disabled={checkingBias || (!form.title && !form.description)}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {checkingBias ? "Scanning..." : "Check JD for Bias"}
            </button>
          </div>

          {biasReport && (
            <div className="space-y-2 rounded-lg bg-white p-3 border border-indigo-100">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-slate-900">
                  Fairness Score: {biasReport.fairnessScore}/100
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold capitalize ${
                    biasReport.status === "inclusive"
                      ? "bg-emerald-100 text-emerald-800"
                      : biasReport.status === "needs_review"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {biasReport.status.replace("_", " ")}
                </span>
              </div>
              {biasReport.issues.length === 0 ? (
                <p className="text-xs text-emerald-700">
                  Great! No exclusionary language or unrealistic requirements found.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {biasReport.issues.map((issue, idx) => (
                    <li key={idx} className="rounded bg-amber-50 border border-amber-200 p-2 text-amber-900">
                      <strong>[{issue.severity.toUpperCase()}] {issue.category}:</strong>{" "}
                      &quot;{issue.phrase}&quot; — {issue.suggestion}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate("/recruiter")}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting ? "Posting..." : "Publish Job"}
          </button>
        </div>
      </form>
    </div>
  );
}
