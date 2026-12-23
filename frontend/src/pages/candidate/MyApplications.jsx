import { useEffect, useState } from "react";
import { Lightbulb } from "lucide-react";
import api from "../../api/client";
import ScoreBadge from "../../components/ScoreBadge";
import SkillChips from "../../components/SkillChips";

const DECISION_LABELS = {
  under_review: { label: "Under Review", cls: "bg-slate-100 text-slate-700" },
  shortlisted: { label: "Shortlisted", cls: "bg-emerald-100 text-emerald-800" },
  interview: { label: "Interview", cls: "bg-indigo-100 text-indigo-800" },
  on_hold: { label: "On Hold", cls: "bg-amber-100 text-amber-800" },
  not_selected: { label: "Not Selected", cls: "bg-rose-100 text-rose-800" },
};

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
          See how your resume matched each job and get actionable tips to improve it.
        </p>
      </div>

      {applications.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-12 text-center text-slate-500">
          You haven&apos;t applied to any jobs yet.
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => {
            const dec = DECISION_LABELS[app.recruiterDecision] || DECISION_LABELS.under_review;
            return (
              <div key={app._id} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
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
