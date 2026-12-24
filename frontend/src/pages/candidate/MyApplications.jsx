import { useEffect, useState } from "react";
import { Lightbulb, Calendar, Video, MapPin, CheckCircle2 } from "lucide-react";
import api from "../../api/client";
import ScoreBadge from "../../components/ScoreBadge";
import SkillChips from "../../components/SkillChips";

const DECISION_LABELS = {
  under_review: { label: "Under Review", cls: "bg-slate-100 text-slate-700" },
  shortlisted: { label: "Shortlisted", cls: "bg-emerald-100 text-emerald-800" },
  interview: { label: "Interview Scheduled", cls: "bg-indigo-100 text-indigo-800" },
  on_hold: { label: "On Hold", cls: "bg-amber-100 text-amber-800" },
  not_selected: { label: "Not Selected", cls: "bg-rose-100 text-rose-800" },
};

const TIMELINE_STEPS = [
  { key: "applied", label: "Applied" },
  { key: "under_review", label: "Under Review" },
  { key: "shortlisted", label: "Shortlisted" },
  { key: "interview", label: "Interview" },
  { key: "final", label: "Decision" },
];

function getStepIndex(decision) {
  if (decision === "under_review") return 1;
  if (decision === "shortlisted") return 2;
  if (decision === "interview") return 3;
  if (decision === "on_hold") return 2;
  if (decision === "not_selected") return 4;
  return 1;
}

export default function MyApplications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get("/applications/mine");
        setApplications(data.applications || []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return <div className="py-12 text-center text-slate-500">Loading applications...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Applications & Feedback</h1>
        <p className="text-sm text-slate-500">
          Track live application status, upcoming interviews, score breakdowns, and improvement tips.
        </p>
      </div>

      {applications.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-12 text-center text-slate-500">
          You haven&apos;t applied to any jobs yet.
        </div>
      ) : (
        <div className="space-y-5">
          {applications.map((app) => {
            const dec = DECISION_LABELS[app.recruiterDecision] || DECISION_LABELS.under_review;
            const currentStep = getStepIndex(app.recruiterDecision);
            const hasInterview = Boolean(app.interview?.scheduledAt);

            return (
              <div key={app._id} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {app.jobId?.title || "Job"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Resume: {app.resumeId?.originalFileName}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${dec.cls}`}>
                      {dec.label}
                    </span>
                    <ScoreBadge score={app.score?.total} />
                  </div>
                </div>

                {/* Live Status Timeline */}
                <div className="rounded-xl bg-slate-50 px-4 py-3">
                  <div className="grid grid-cols-5 gap-1">
                    {TIMELINE_STEPS.map((step, i) => {
                      const done = i <= currentStep;
                      return (
                        <div key={step.key} className="flex flex-col items-center text-center">
                          <div
                            className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                              done
                                ? "bg-indigo-600 text-white"
                                : "bg-slate-200 text-slate-500"
                            }`}
                          >
                            {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}
                          </div>
                          <span className={`mt-1 text-[10px] font-medium ${done ? "text-indigo-700" : "text-slate-400"}`}>
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Interview Invite Card */}
                {hasInterview && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 space-y-1.5 text-sm text-indigo-900">
                    <div className="flex items-center gap-2 font-semibold text-indigo-800">
                      <Calendar className="h-4 w-4" /> Interview Scheduled
                    </div>
                    <p className="text-xs">
                      <strong>When:</strong> {new Date(app.interview.scheduledAt).toLocaleString()}
                      {" • "}
                      <strong className="capitalize">Mode: {app.interview.mode?.replace("_", " ")}</strong>
                    </p>
                    {app.interview.meetingLink && (
                      <p className="flex items-center gap-1 text-xs">
                        <Video className="h-3.5 w-3.5" />
                        <a
                          href={app.interview.meetingLink}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold underline"
                        >
                          Join Meeting Link
                        </a>
                      </p>
                    )}
                    {app.interview.location && (
                      <p className="flex items-center gap-1 text-xs">
                        <MapPin className="h-3.5 w-3.5" /> {app.interview.location}
                      </p>
                    )}
                    {app.interview.notes && (
                      <p className="text-xs text-indigo-700">{app.interview.notes}</p>
                    )}
                  </div>
                )}

                <p className="text-sm text-slate-600">{app.explanation?.summary}</p>

                <div className="grid gap-3 sm:grid-cols-3 text-center">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">Skill Match (40%)</div>
                    <div className="mt-1 text-lg font-bold text-slate-900">
                      {app.score?.skillScore?.toFixed(1)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">Semantic Match (40%)</div>
                    <div className="mt-1 text-lg font-bold text-slate-900">
                      {app.score?.semanticScore?.toFixed(1)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-xs text-slate-500">Experience (20%)</div>
                    <div className="mt-1 text-lg font-bold text-slate-900">
                      {app.score?.experienceScore?.toFixed(1)}
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Matched Skills
                    </div>
                    <SkillChips skills={app.explanation?.matchedSkills} variant="matched" />
                  </div>
                  <div>
                    <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Missing Skills
                    </div>
                    <SkillChips skills={app.explanation?.missingSkills} variant="missing" emptyText="All required skills matched!" />
                  </div>
                </div>

                {app.suggestions?.length > 0 && (
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4">
                    <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-indigo-800">
                      <Lightbulb className="h-4 w-4" /> Suggestions to Improve Your Resume
                    </div>
                    <ul className="space-y-1.5 text-sm text-indigo-900">
                      {app.suggestions.map((tip, i) => (
                        <li key={i}>• {tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
