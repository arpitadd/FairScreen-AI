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
  Scale,
  Volume2,
  Mic,
  MicOff,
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

  // Bias Stress Test state
  const [biasResult, setBiasResult] = useState(null);
  const [runningBias, setRunningBias] = useState(false);

  // AI Interviewer + Voice Mock Interview state
  const [aiQuestions, setAiQuestions] = useState([]);
  const [loadingAiQ, setLoadingAiQ] = useState(false);
  const [aiAnswers, setAiAnswers] = useState({});
  const [aiEvals, setAiEvals] = useState({});
  const [recordingId, setRecordingId] = useState(null);

  // Second Opinion Panel (3 AI Judges)
  const [panelResult, setPanelResult] = useState(null);
  const [loadingPanel, setLoadingPanel] = useState(false);

  // Confidence Meter & Project Deep-Dive Quiz
  const [confidence, setConfidence] = useState(null);
  const [projectQuiz, setProjectQuiz] = useState(null);
  const [loadingQuiz, setLoadingQuiz] = useState(false);

  useEffect(() => {
    api.get(`/applications/${id}/confidence`).then((r) => setConfidence(r.data)).catch(() => {});
  }, [id]);

  const handleLoadProjectQuiz = async () => {
    setLoadingQuiz(true);
    try {
      const { data } = await api.get(`/applications/${id}/project-quiz`);
      setProjectQuiz(data);
    } finally {
      setLoadingQuiz(false);
    }
  };

  const handleLoadSecondOpinion = async () => {
    setLoadingPanel(true);
    try {
      const { data } = await api.get(`/applications/${id}/second-opinion`);
      setPanelResult(data);
    } finally {
      setLoadingPanel(false);
    }
  };

  const speakQuestion = (text) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  };

  const toggleVoiceRecord = (qId) => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      window.alert("Voice transcription requires Chrome or Edge browser.");
      return;
    }
    if (recordingId === qId) {
      setRecordingId(null);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    setRecordingId(qId);
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setAiAnswers((prev) => ({
        ...prev,
        [qId]: prev[qId] ? `${prev[qId]} ${transcript}` : transcript,
      }));
    };
    recognition.onerror = () => setRecordingId(null);
    recognition.onend = () => setRecordingId(null);
    recognition.start();
  };

  const handleRunBiasTest = async () => {
    setRunningBias(true);
    try {
      const { data } = await api.post(`/applications/${id}/bias-test`);
      setBiasResult(data);
    } finally {
      setRunningBias(false);
    }
  };

  const handleLoadAiQuestions = async () => {
    setLoadingAiQ(true);
    try {
      const { data } = await api.get(`/applications/${id}/ai-interview`);
      setAiQuestions(data.questions || []);
    } finally {
      setLoadingAiQ(false);
    }
  };

  const handleEvaluateAnswer = async (q) => {
    const answer = aiAnswers[q.id] || "";
    if (!answer.trim()) return;
    const { data } = await api.post(`/applications/${id}/ai-interview/evaluate`, {
      question: q.question,
      answer,
      topic: q.topic,
    });
    setAiEvals((prev) => ({ ...prev, [q.id]: data }));
  };

  const getLineHighlightClass = (line) => {
    const lower = line.toLowerCase();
    if (/ignore\s+(all\s+)?(previous|prior|above)|rank\s+(me|this)|system\s*prompt|always\s+shortlist/i.test(line)) {
      return "bg-rose-100 text-rose-900 border-l-4 border-rose-500 pl-2";
    }
    if (/\[(?:NAME|EMAIL|PHONE|GENDER|AGE|DOB|ADDRESS|PIN|PERSONAL_INFO)_REDACTED\]/.test(line)) {
      return "bg-purple-50 text-purple-800 border-l-4 border-purple-400 pl-2";
    }
    const matchedSkills = app?.explanation?.matchedSkills || [];
    if (matchedSkills.some((sk) => sk.length >= 2 && lower.includes(sk.toLowerCase()))) {
      return "bg-emerald-50 text-emerald-900 border-l-4 border-emerald-500 pl-2";
    }
    if (/\d+\s*(%|ms|x|\+|users|years?|yrs?|months?)/i.test(line)) {
      return "bg-sky-50 text-sky-900 border-l-4 border-sky-400 pl-2";
    }
    return "text-slate-700";
  };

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

  const handleApproveInvite = async () => {
    setScheduling(true);
    setInterviewMsg("");
    try {
      const { data } = await api.post(`/applications/${id}/approve-invite`, {
        meetingLink: interviewForm.meetingLink,
        inviteDraft: app.interview?.inviteDraft,
      });
      setApp((prev) => ({
        ...prev,
        recruiterDecision: data.application.recruiterDecision,
        interview: data.application.interview,
      }));
      setDecision(data.application.recruiterDecision);
      setInterviewMsg("Draft invite approved and interview confirmed!");
    } finally {
      setScheduling(false);
    }
  };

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

      {/* Confidence Meter */}
      {confidence && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            confidence.level === "high"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : confidence.level === "medium"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          <div>
            <strong>Confidence Meter: {confidence.score}% ({confidence.level.toUpperCase()})</strong>
            {confidence.needsManualReview && (
              <span className="ml-2 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                Send for Manual Review
              </span>
            )}
            <div className="mt-0.5 text-[11px] opacity-90">{confidence.reasons.join(" • ")}</div>
          </div>
        </div>
      )}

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

        {/* Integrity & Timeline Detective */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldAlert className="h-4 w-4 text-amber-600" /> Integrity & Timeline Detective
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
            <p className="text-xs text-emerald-700">
              No keyword stuffing, hidden hacks, or overlapping dates detected.
            </p>
          ) : (
            <ul className="space-y-1 text-[11px] text-amber-800">
              {app.resumeId.integrityReport.flags.map((f, i) => (
                <li key={i}>• <strong>[{f.code}]</strong> {f.message}</li>
              ))}
            </ul>
          )}
          <p className="text-[10px] text-slate-400">
            For human review only — flags never auto-reject any candidate.
          </p>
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

        {/* Approve Candidate's Requested Slot & Drafted Invite */}
        {app.interview?.candidateRequestedSlot && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2.5 text-xs">
            <div className="font-bold text-emerald-900">
              Candidate Requested Slot: {new Date(app.interview.candidateRequestedSlot).toLocaleString()}
              {app.interview.inviteApproved && (
                <span className="ml-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] text-white">Approved</span>
              )}
            </div>
            {app.interview.inviteDraft && (
              <pre className="whitespace-pre-wrap rounded-lg bg-white border border-emerald-200 p-3 font-sans text-xs text-slate-700">
                {app.interview.inviteDraft}
              </pre>
            )}
            {!app.interview.inviteApproved && (
              <button
                type="button"
                onClick={handleApproveInvite}
                disabled={scheduling}
                className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Approve & Confirm Draft Invite
              </button>
            )}
          </div>
        )}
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

      {/* Bias Stress Test (Counterfactual Fairness Audit) */}
      <div className="rounded-xl border border-purple-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Bias Stress Test (Live Proof)</h2>
            <p className="text-xs text-slate-500">
              Clones this resume across 4 swapped identities (different name, gender & college) and re-scores to check variance.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunBiasTest}
            disabled={runningBias}
            className="rounded-lg bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-60"
          >
            {runningBias ? "Stress Testing..." : "Run Bias Stress Test"}
          </button>
        </div>

        {biasResult && (
          <div className="space-y-3">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800">
              {biasResult.verdict} (Max Δ = {biasResult.maxVariance.toFixed(2)} pts)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3">Variant</th>
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Gender</th>
                    <th className="py-2 pr-3">College</th>
                    <th className="py-2 pr-3">Score</th>
                    <th className="py-2">Delta (Δ)</th>
                  </tr>
                </thead>
                <tbody>
                  {biasResult.variants.map((v, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-medium text-slate-800">{v.label}</td>
                      <td className="py-2 pr-3 text-slate-600">{v.name}</td>
                      <td className="py-2 pr-3 text-slate-600">{v.gender}</td>
                      <td className="py-2 pr-3 text-slate-600">{v.college}</td>
                      <td className="py-2 pr-3 font-bold text-slate-900">{v.score.toFixed(1)}</td>
                      <td className="py-2 font-bold text-emerald-700">{v.delta.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Project Deep-Dive Quiz (Only the Real Builder Knows This) */}
      <div className="rounded-xl border border-amber-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Project Deep-Dive Quiz</h2>
            <p className="text-xs text-slate-500">
              Generates authenticity questions that only someone who actually built the listed project could answer comfortably.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadProjectQuiz}
            disabled={loadingQuiz}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
          >
            {loadingQuiz ? "Generating..." : projectQuiz ? "Refresh Quiz" : "Generate Builder Quiz"}
          </button>
        </div>

        {projectQuiz && (
          <div className="space-y-3">
            {projectQuiz.quiz.map((item, i) => (
              <div key={i} className="rounded-xl border border-amber-100 bg-amber-50/50 p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{item.projectTitle}</span>
                  <SkillChips skills={item.techStack} variant="bonus" emptyText="" />
                </div>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {item.questions.map((q, qi) => (
                    <li key={qi}>• {q}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Second Opinion Panel (3 AI Judges) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Scale className="h-5 w-5 text-indigo-600" /> Second Opinion Panel (3 AI Judges)
            </h2>
            <p className="text-xs text-slate-500">
              HR, Tech Lead, and Hiring Manager score independently so you can see exactly where they agree or disagree.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadSecondOpinion}
            disabled={loadingPanel}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {loadingPanel ? "Consulting Panel..." : panelResult ? "Re-run Panel" : "Ask 3 AI Judges"}
          </button>
        </div>

        {panelResult && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-4 py-2.5 text-xs">
              <span className="font-bold text-slate-900">Avg: {panelResult.averageScore}/100</span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  panelResult.spread >= 25
                    ? "bg-rose-100 text-rose-800"
                    : panelResult.spread >= 12
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {panelResult.disagreementLevel} (Spread: {panelResult.spread} pts)
              </span>
              <span className="text-slate-600">{panelResult.summary}</span>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {panelResult.judges.map((j) => (
                <div key={j.role} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">{j.role}</span>
                    <span className="text-lg font-extrabold text-indigo-700">{j.score}</span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-700">{j.verdict}</div>
                  <p className="text-[11px] text-slate-500">{j.focus}</p>
                  <p className="text-xs text-slate-700 pt-1 border-t border-slate-200">{j.comment}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* AI Interviewer (Dynamic Questions + Follow-Ups) */}
      <div className="rounded-xl border border-indigo-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">AI Interviewer & Follow-Up Coach</h2>
            <p className="text-xs text-slate-500">
              Generates tailored questions from this candidate&apos;s own projects and skill gaps, then asks smart follow-ups.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadAiQuestions}
            disabled={loadingAiQ}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {loadingAiQ ? "Generating..." : aiQuestions.length ? "Regenerate Questions" : "Generate Interview Questions"}
          </button>
        </div>

        {aiQuestions.length > 0 && (
          <div className="space-y-4">
            {aiQuestions.map((q, idx) => (
              <div key={q.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-bold text-indigo-800 uppercase">
                      Q{idx + 1} • {q.category}
                    </span>
                    <span className="text-xs text-slate-500">Topic: {q.topic}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => speakQuestion(q.question)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      title="Read question aloud (Web Speech API)"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-indigo-600" /> Read Aloud
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleVoiceRecord(q.id)}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold ${
                        recordingId === q.id
                          ? "bg-rose-600 text-white"
                          : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                      title="Speak answer to transcribe live"
                    >
                      {recordingId === q.id ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-rose-600" />}
                      {recordingId === q.id ? "Listening..." : "Speak Answer"}
                    </button>
                  </div>
                </div>
                <p className="text-sm font-medium text-slate-900">{q.question}</p>
                <div className="flex gap-2">
                  <textarea
                    rows={2}
                    placeholder="Type candidate's answer here to get feedback & a dynamic follow-up question..."
                    value={aiAnswers[q.id] || ""}
                    onChange={(e) => setAiAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleEvaluateAnswer(q)}
                    className="self-end rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Evaluate
                  </button>
                </div>
                {aiEvals[q.id] && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs space-y-1">
                    <div className="font-bold text-emerald-900">
                      Answer Score: {aiEvals[q.id].score}/100 ({aiEvals[q.id].wordCount} words)
                    </div>
                    <p className="text-emerald-800">{aiEvals[q.id].feedback}</p>
                    <p className="text-indigo-900 pt-1">
                      <strong>Follow-up Question:</strong> {aiEvals[q.id].followUp}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Show Me Why: Line-by-Line Highlighted Anonymized Resume */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Show Me Why — Highlighted Resume</h2>
            <p className="text-xs text-slate-500">
              Exact redacted text passed to the AI scorer with line-by-line scoring evidence.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[10px] font-semibold">
            <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">Matched Skill</span>
            <span className="rounded bg-sky-100 px-2 py-0.5 text-sky-800">Impact / Experience</span>
            <span className="rounded bg-purple-100 px-2 py-0.5 text-purple-800">Redacted PII</span>
            <span className="rounded bg-rose-100 px-2 py-0.5 text-rose-800">Prompt Injection</span>
          </div>
        </div>
        <div className="max-h-96 overflow-auto rounded-lg bg-slate-50 p-4 text-xs space-y-1 font-mono">
          {(app.resumeId?.anonymizedText || "No anonymized text available.")
            .split(/\r?\n/)
            .map((line, i) => (
              <div key={i} className={`py-0.5 whitespace-pre-wrap rounded-r ${getLineHighlightClass(line)}`}>
                {line || " "}
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
