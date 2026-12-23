import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ShieldCheck, CheckCircle2 } from "lucide-react";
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

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get(`/applications/${id}`);
        setApp(data.application);
        setDecision(data.application.recruiterDecision || "under_review");
        setNotes(data.application.recruiterNotes || "");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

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
