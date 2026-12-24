import { useEffect, useState } from "react";
import { Lightbulb, Calendar, Video, MapPin, CheckCircle2, Sparkles, Printer, HelpCircle } from "lucide-react";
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
  // Map of applicationId -> array of toggled "what-if" skills
  const [simulated, setSimulated] = useState({});
  // Map of applicationId -> "Ask Why Not Me" response
  const [whyMap, setWhyMap] = useState({});
  // Slot picker state for shortlisted candidates
  const [slotForm, setSlotForm] = useState({});
  const [slotMsg, setSlotMsg] = useState({});

  const handleRequestSlot = async (appId) => {
    const picked = slotForm[appId] || {};
    if (!picked.slotDate) return;
    const { data } = await api.post(`/applications/${appId}/request-slot`, {
      slotDate: picked.slotDate,
      mode: picked.mode || "online",
      notes: picked.notes || "",
    });
    setApplications((prev) => prev.map((a) => (a._id === appId ? { ...a, interview: data.application.interview } : a)));
    setSlotMsg((prev) => ({ ...prev, [appId]: "Preferred slot sent! Draft invite awaits recruiter approval." }));
  };

  const handleAskWhyNotMe = async (appId) => {
    const { data } = await api.get(`/applications/${appId}/why-not-me`);
    setWhyMap((prev) => ({ ...prev, [appId]: data }));
  };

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

  const toggleSimulatedSkill = (appId, skill) => {
    setSimulated((prev) => {
      const current = prev[appId] || [];
      const next = current.includes(skill)
        ? current.filter((s) => s !== skill)
        : [...current, skill];
      return { ...prev, [appId]: next };
    });
  };

  const computeWhatIf = (app) => {
    const added = simulated[app._id] || [];
    const matched = app.explanation?.matchedSkills || [];
    const missing = app.explanation?.missingSkills || [];
    const totalReq = matched.length + missing.length;
    if (added.length === 0 || totalReq === 0) {
      return { projectedTotal: app.score?.total ?? 0, projectedSkill: app.score?.skillScore ?? 0, delta: 0 };
    }
    const newSkillScore = Math.min(100, ((matched.length + added.length) / totalReq) * 100);
    // Learning a skill boosts both skill overlap (40%) and modest semantic fit (+2 pts per skill, capped)
    const boostedSemantic = Math.min(100, (app.score?.semanticScore ?? 0) + added.length * 3.5);
    const projectedTotal =
      0.4 * newSkillScore + 0.4 * boostedSemantic + 0.2 * (app.score?.experienceScore ?? 0);
    const rounded = Math.round(projectedTotal * 10) / 10;
    return {
      projectedTotal: rounded,
      projectedSkill: Math.round(newSkillScore * 10) / 10,
      delta: Math.round((rounded - (app.score?.total ?? 0)) * 10) / 10,
    };
  };

  const printFeedbackReport = (app) => {
    const win = window.open("", "_blank", "width=800,height=900");
    if (!win) return;
    const matched = (app.explanation?.matchedSkills || []).join(", ") || "None";
    const missing = (app.explanation?.missingSkills || []).join(", ") || "None";
    const tips = (app.suggestions || []).map((t) => `<li>${t}</li>`).join("");
    win.document.write(`
      <html><head><title>Feedback Report - ${app.jobId?.title || "Job"}</title>
      <style>body{font-family:Arial,sans-serif;padding:36px;color:#1e293b;line-height:1.5}
      h1{color:#4338ca;margin-bottom:4px} .box{background:#f8fafc;border:1px solid #e2e8f0;padding:14px;border-radius:8px;margin:14px 0}
      .grid{display:flex;gap:14px} .card{flex:1;background:#f1f5f9;padding:10px;border-radius:6px;text-align:center}
      </style></head><body>
      <h1>FairScreen AI — Candidate Feedback Report</h1>
      <p><strong>Role:</strong> ${app.jobId?.title || "Role"} &nbsp;|&nbsp; <strong>Resume:</strong> ${app.resumeId?.originalFileName || ""}</p>
      <div class="grid">
        <div class="card"><div>Overall Match</div><h2>${app.score?.total?.toFixed(1)}/100</h2></div>
        <div class="card"><div>Skills (40%)</div><h2>${app.score?.skillScore?.toFixed(1)}</h2></div>
        <div class="card"><div>Semantic (40%)</div><h2>${app.score?.semanticScore?.toFixed(1)}</h2></div>
        <div class="card"><div>Experience (20%)</div><h2>${app.score?.experienceScore?.toFixed(1)}</h2></div>
      </div>
      <div class="box"><strong>Summary:</strong><p>${app.explanation?.summary || ""}</p></div>
      <div class="box"><strong>Strengths (Matched Skills):</strong><p>${matched}</p></div>
      <div class="box"><strong>Gaps (Missing Skills):</strong><p>${missing}</p></div>
      <div class="box"><strong>Recommended Learning Plan & Tips:</strong><ul>${tips}</ul></div>
      <p style="font-size:11px;color:#64748b;margin-top:24px">Generated by FairScreen AI (bias-mitigated scoring — personal identifiers excluded). Final hiring decisions are made by humans.</p>
      <script>window.print()</script></body></html>
    `);
    win.document.close();
  };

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

                {/* Candidate Self-Serve Slot Picker (when shortlisted!) */}
                {app.recruiterDecision === "shortlisted" && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5 text-xs">
                    <div className="font-semibold text-emerald-900 flex items-center gap-1.5">
                      <Calendar className="h-4 w-4" /> You&apos;re Shortlisted! Pick Your Preferred Interview Slot
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="datetime-local"
                        value={slotForm[app._id]?.slotDate || ""}
                        onChange={(e) =>
                          setSlotForm((prev) => ({
                            ...prev,
                            [app._id]: { ...(prev[app._id] || {}), slotDate: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <select
                        value={slotForm[app._id]?.mode || "online"}
                        onChange={(e) =>
                          setSlotForm((prev) => ({
                            ...prev,
                            [app._id]: { ...(prev[app._id] || {}), mode: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="online">Online</option>
                        <option value="in_person">In Person</option>
                        <option value="phone">Phone</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleRequestSlot(app._id)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                      >
                        Send Slot Request
                      </button>
                    </div>
                    {slotMsg[app._id] && (
                      <p className="text-emerald-800 font-medium">{slotMsg[app._id]}</p>
                    )}
                    {app.interview?.candidateRequestedSlot && !app.interview?.inviteApproved && (
                      <p className="text-amber-800">
                        Pending recruiter approval for:{" "}
                        <strong>{new Date(app.interview.candidateRequestedSlot).toLocaleString()}</strong>
                      </p>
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

                {app.explanation?.missingSkills?.length > 0 && (() => {
                  const whatIf = computeWhatIf(app);
                  const picked = simulated[app._id] || [];
                  return (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-900">
                          <Sparkles className="h-4 w-4" /> What-If Score Simulator
                        </div>
                        <div className="text-sm font-bold text-emerald-800">
                          {app.score?.total?.toFixed(1)} →{" "}
                          <span className="text-emerald-700">{whatIf.projectedTotal.toFixed(1)}</span>
                          {whatIf.delta > 0 && (
                            <span className="ml-1.5 rounded-full bg-emerald-200 px-2 py-0.5 text-xs">
                              +{whatIf.delta.toFixed(1)} pts
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-emerald-800">
                        Click missing skills you plan to learn to see how your match score improves:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {app.explanation.missingSkills.map((sk) => {
                          const active = picked.includes(sk);
                          return (
                            <button
                              type="button"
                              key={sk}
                              onClick={() => toggleSimulatedSkill(app._id, sk)}
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize transition ${
                                active
                                  ? "bg-emerald-600 text-white"
                                  : "bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-100"
                              }`}
                            >
                              {active ? "✓ " : "+ "}{sk}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => printFeedbackReport(app)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" /> Download Feedback PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAskWhyNotMe(app._id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    <HelpCircle className="h-3.5 w-3.5" /> Ask Why Not Me?
                  </button>
                </div>

                {whyMap[app._id] && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs space-y-2">
                    <div className="font-bold text-amber-900">
                      Evidence-Based Feedback (Your Data Only)
                    </div>
                    <p className="text-[11px] text-amber-700 italic">
                      {whyMap[app._id].privacyGuarantee}
                    </p>
                    <ul className="space-y-1 text-slate-800">
                      {whyMap[app._id].evidenceBasedReasons.map((r, i) => (
                        <li key={i}>• {r}</li>
                      ))}
                    </ul>
                  </div>
                )}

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
