import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  Award,
  Github,
  ShieldAlert,
  Calendar,
  ExternalLink,
} from "lucide-react";
import api from "../../api/client";
import ScoreBadge from "../../components/ScoreBadge";
import SkillChips from "../../components/SkillChips";

export default function CandidateDetail() {
  const { id } = useParams();
  const [app, setApp] = useState(null);
  const [decision, setDecision] = useState("under_review");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  // Interview scheduler state
  const [interviewForm, setInterviewForm] = useState({
    scheduledAt: "",
    mode: "online",
    meetingLink: "",
    location: "",
    notes: "",
  });
  const [scheduling, setScheduling] = useState(false);
  const [interviewMsg, setInterviewMsg] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get(`/applications/${id}`);
        setApp(data.application);
        setDecision(data.application.recruiterDecision || "under_review");
        setNotes(data.application.recruiterNotes || "");
        if (data.application.interview?.scheduledAt) {
          const d = new Date(data.application.interview.scheduledAt);
          const localIso = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 16);
          setInterviewForm({
            scheduledAt: localIso,
            mode: data.application.interview.mode || "online",
            meetingLink: data.application.interview.meetingLink || "",
            location: data.application.interview.location || "",
            notes: data.application.interview.notes || "",
          });
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const handleScheduleInterview = async (e) => {
    e.preventDefault();
    setScheduling(true);
    setInterviewMsg("");
    try {
      const { data } = await api.patch(`/applications/${id}/interview`, interviewForm);
      setApp((prev) => ({
        ...prev,
        recruiterDecision: data.application.recruiterDecision,
        interview: data.application.interview,
      }));
      setDecision(data.application.recruiterDecision);
      setInterviewMsg("Interview scheduled and shared on candidate timeline!");
    } finally {
      setScheduling(false);
    }
  };

  const handleSaveDecision = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    try {
      const { data } = await api.patch(`/applications/${id}/decision`, { decision, notes });
      setApp((prev) => ({
        ...prev,
        recruiterDecision: data.application.recruiterDecision,
        recruiterNotes: data.application.recruiterNotes,
      }));
      setSavedMsg("Decision saved successfully.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-slate-500">Loading explainability report...</div>;
  }
  if (!app) {
    return <div className="py-12 text-center text-slate-500">Application not found.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to={`/recruiter/jobs/${app.jobId?._id}/candidates`}
            className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Ranked List
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            {app.candidateId?.name} — {app.jobId?.title}
          </h1>
          <p className="text-sm text-slate-500">{app.candidateId?.email}</p>
        </div>
        <ScoreBadge score={app.score?.total} />
      </div>

      {/* Explainability Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Why this score?</h2>
        <p className="text-sm text-slate-700">{app.explanation?.summary}</p>

        <ul className="space-y-1.5 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
          {(app.explanation?.breakdownText || []).map((line, i) => (
            <li key={i}>• {line}</li>
          ))}
        </ul>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <h3 className="mb-1.5 text-xs font-semibold uppercase text-emerald-700">
              Matched Required Skills
            </h3>
            <SkillChips skills={app.explanation?.matchedSkills} variant="matched" />
          </div>
          <div>
            <h3 className="mb-1.5 text-xs font-semibold uppercase text-rose-700">
              Missing Required Skills
            </h3>
            <SkillChips skills={app.explanation?.missingSkills} variant="missing" emptyText="None missing!" />
          </div>
          <div>
            <h3 className="mb-1.5 text-xs font-semibold uppercase text-indigo-700">
              Nice-to-Have Matched
            </h3>
            <SkillChips skills={app.explanation?.niceToHaveMatched} variant="bonus" />
          </div>
        </div>

        {app.resumeId?.removedPiiFields?.length > 0 && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              Bias mitigation audit: <strong>{app.resumeId.removedPiiFields.join(", ")}</strong> were removed before scoring.
            </span>
          </div>
        )}
      </div>

      {/* Trust & Verification Panel (Certificates + GitHub + Integrity) */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Certificates */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Award className="h-4 w-4 text-indigo-600" /> Certificates
          </div>
          {(app.resumeId?.certificates || []).length === 0 ? (
            <p className="text-xs italic text-slate-400">No certificates attached.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {app.resumeId.certificates.map((cert, i) => (
                <li key={i} className="rounded-lg border border-slate-100 bg-slate-50 p-2">
                  <div className="flex items-center justify-between gap-1 font-semibold text-slate-800">
                    <span className="truncate">{cert.title}</span>
                    {cert.verificationUrl && (
                      <a href={cert.verificationUrl} target="_blank" rel="noreferrer" className="text-indigo-600">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {cert.issuer} • <span className="font-semibold capitalize">{cert.status.replace("_", " ")}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* GitHub Verification */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Github className="h-4 w-4 text-slate-900" /> GitHub Verification
          </div>
          {!app.resumeId?.githubReport?.username ? (
            <p className="text-xs italic text-slate-400">Candidate has not linked GitHub yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              <a
                href={app.resumeId.githubReport.profileUrl}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-indigo-700 hover:underline flex items-center gap-1"
              >
                @{app.resumeId.githubReport.username} <ExternalLink className="h-3 w-3" />
              </a>
              <p className="text-slate-600">
                {app.resumeId.githubReport.publicRepos} repos • ★ {app.resumeId.githubReport.totalStars}
              </p>
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase text-emerald-700">Verified in code</div>
                <SkillChips skills={app.resumeId.githubReport.verifiedSkills} variant="matched" emptyText="None matched" />
              </div>
            </div>
          )}
        </div>

        {/* Integrity Report */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldAlert className="h-4 w-4 text-amber-600" /> Integrity Check
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {app.resumeId?.integrityReport?.score ?? 100}/100
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
              {app.resumeId?.integrityReport?.riskLevel || "clean"}
            </span>
          </div>
          {(app.resumeId?.integrityReport?.flags || []).length === 0 ? (
            <p className="text-xs text-emerald-700">No keyword stuffing or timeline anomalies detected.</p>
          ) : (
            <ul className="space-y-1 text-[11px] text-amber-800">
              {app.resumeId.integrityReport.flags.map((f, i) => (
                <li key={i}>• {f.message}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Interview Scheduler */}
      <form
        onSubmit={handleScheduleInterview}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-indigo-600" />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Schedule Interview</h2>
            <p className="text-xs text-slate-500">
              Automatically moves status to <strong>Interview</strong> and displays invite details on the candidate&apos;s timeline.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600">Date & Time</label>
            <input
              type="datetime-local"
              required
              value={interviewForm.scheduledAt}
              onChange={(e) => setInterviewForm({ ...interviewForm, scheduledAt: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Mode</label>
            <select
              value={interviewForm.mode}
              onChange={(e) => setInterviewForm({ ...interviewForm, mode: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="online">Online (Meet / Zoom)</option>
              <option value="in_person">In Person</option>
              <option value="phone">Phone Call</option>
            </select>
          </div>
          <input
            type="url"
            placeholder="Meeting link (https://meet.google.com/...)"
            value={interviewForm.meetingLink}
            onChange={(e) => setInterviewForm({ ...interviewForm, meetingLink: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Office location (if in-person)"
            value={interviewForm.location}
            onChange={(e) => setInterviewForm({ ...interviewForm, location: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Instructions for candidate (optional)"
            value={interviewForm.notes}
            onChange={(e) => setInterviewForm({ ...interviewForm, notes: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={scheduling}
            className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {scheduling ? "Scheduling..." : "Save Interview Invite"}
          </button>
          {interviewMsg && (
            <span className="inline-flex items-center gap-1 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> {interviewMsg}
            </span>
          )}
        </div>
      </form>

      {/* Human-in-the-loop Decision Panel */}
      <form
        onSubmit={handleSaveDecision}
        className="rounded-xl border border-indigo-200 bg-white p-6 shadow-sm space-y-4"
      >
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Recruiter Final Decision</h2>
          <p className="text-xs text-slate-500">
            AI only provides rankings and explanations. You make the final hiring decision.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">Status</label>
            <select
              value={decision}
              onChange={(e) => setDecision(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="under_review">Under Review</option>
              <option value="shortlisted">Shortlisted</option>
              <option value="interview">Interview</option>
              <option value="on_hold">On Hold</option>
              <option value="not_selected">Not Selected</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Notes (optional)</label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record interview notes or reason for decision..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Decision"}
          </button>
          {savedMsg && (
            <span className="inline-flex items-center gap-1 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> {savedMsg}
            </span>
          )}
        </div>
      </form>

      {/* Anonymized Resume Preview */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Anonymized Resume Preview</h2>
        <p className="text-xs text-slate-500">
          This is the exact redacted text passed to the AI scorer.
        </p>
        <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-xs text-slate-700">
          {app.resumeId?.anonymizedText || "No anonymized text available."}
        </pre>
      </div>
    </div>
  );
}
