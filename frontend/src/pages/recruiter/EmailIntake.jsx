import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Inbox, CheckCircle2 } from "lucide-react";
import api from "../../api/client";
import SkillChips from "../../components/SkillChips";

const SAMPLE_EMAIL = {
  senderName: "Karan Patel",
  senderEmail: "karan.inbox.demo@example.com",
  subject: "Application for Full Stack Developer",
  body: `Hi Hiring Team,
I am applying for the Full Stack Developer role.

Skills: React, Node.js, Express, MongoDB, REST API, JWT, Git, Docker, Tailwind CSS
Education: B.Tech in Information Technology (2022 - 2026)
Projects:
- TaskFlow Pro: Built a real-time task board using React, Node.js, Express, and MongoDB. Deployed on Vercel and Render.
- API Gateway Lab: Implemented JWT authentication, rate limiting, and Docker containers.`,
};

export default function EmailIntake() {
  const [jobs, setJobs] = useState([]);
  const [form, setForm] = useState({
    jobId: "",
    senderName: "",
    senderEmail: "",
    subject: "",
    body: "",
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get("/jobs", { params: { mine: "true" } });
        const list = data.jobs || [];
        setJobs(list);
        if (list.length > 0) setForm((f) => ({ ...f, jobId: list[0]._id }));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleLoadSample = () => {
    setForm((f) => ({ ...f, ...SAMPLE_EMAIL }));
    setResult(null);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setResult(null);
    setSubmitting(true);
    try {
      const { data } = await api.post("/applications/email-intake", form);
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.message || "Email screening failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-slate-500">Loading test inbox...</div>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Inbox className="h-6 w-6 text-indigo-600" /> Email Intake (Test Inbox)
          </h1>
          <p className="text-sm text-slate-500">
            Pull incoming resume emails, auto-strip PII, extract skills, and score them straight into your ranked list.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLoadSample}
          className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
        >
          Load Sample Incoming Email
        </button>
      </div>

      {jobs.length === 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-800">
          Post a job first before pulling resumes from the test inbox.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500">Target Job</label>
            <select
              value={form.jobId}
              onChange={(e) => setForm({ ...form, jobId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {jobs.map((j) => (
                <option key={j._id} value={j._id}>{j.title}</option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              placeholder="Sender Name"
              value={form.senderName}
              onChange={(e) => setForm({ ...form, senderName: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Sender Email (applicant@example.com)"
              value={form.senderEmail}
              onChange={(e) => setForm({ ...form, senderEmail: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <input
            type="text"
            placeholder="Email Subject"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <textarea
            rows={8}
            required
            placeholder="Paste incoming email body / resume text..."
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
          />

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Mail className="h-4 w-4" />
            {submitting ? "Pulling & Screening..." : "Pull Email & Screen Automatically"}
          </button>
        </form>
      )}

      {result && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-emerald-900">
              <CheckCircle2 className="h-5 w-5" />
              Screened! Match Score: {result.application.score.total.toFixed(1)}/100
            </div>
            <Link
              to={`/recruiter/jobs/${form.jobId}/candidates`}
              className="text-xs font-semibold text-indigo-700 underline"
            >
              View on Ranked List →
            </Link>
          </div>
          <div className="text-xs text-emerald-800">Extracted skills:</div>
          <SkillChips skills={result.extractedSkills} variant="matched" />
        </div>
      )}
    </div>
  );
}
