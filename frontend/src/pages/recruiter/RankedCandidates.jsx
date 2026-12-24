import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Download, ArrowLeft, Eye, EyeOff, MessageSquare, Swords, X, UsersRound, Gem, CopyCheck } from "lucide-react";
import api from "../../api/client";
import ScoreBadge from "../../components/ScoreBadge";
import SkillChips from "../../components/SkillChips";
import RadarChart from "../../components/RadarChart";

const DECISION_OPTIONS = [
  { value: "", label: "All Decisions" },
  { value: "under_review", label: "Under Review" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "interview", label: "Interview" },
  { value: "on_hold", label: "On Hold" },
  { value: "not_selected", label: "Not Selected" },
];

export default function RankedCandidates() {
  const { jobId } = useParams();
  const [job, setJob] = useState(null);
  const [applications, setApplications] = useState([]);
  const [filters, setFilters] = useState({ minScore: "", skill: "", minExp: "", decision: "" });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  // Blind Screening Mode (hide name, email & college until shortlisted/interview)
  const [blindMode, setBlindMode] = useState(false);

  // Recruiter Chat ("Ask My Candidate Pool")
  const [chatQuery, setChatQuery] = useState("");
  const [chatResult, setChatResult] = useState(null);
  const [chatLoading, setChatLoading] = useState(false);

  // Candidate Battle (pick 2 candidates)
  const [selectedIds, setSelectedIds] = useState([]);
  const [showBattle, setShowBattle] = useState(false);

  // Team Builder & Hidden Gems
  const [teamResult, setTeamResult] = useState(null);
  const [buildingTeam, setBuildingTeam] = useState(false);
  const [gemResult, setGemResult] = useState(null);
  const [loadingGems, setLoadingGems] = useState(false);
  const [dupResult, setDupResult] = useState(null);
  const [loadingDups, setLoadingDups] = useState(false);

  const handleCheckDuplicates = async () => {
    setLoadingDups(true);
    try {
      const { data } = await api.get(`/applications/job/${jobId}/duplicates`);
      setDupResult(data);
    } finally {
      setLoadingDups(false);
    }
  };

  const handleBuildTeam = async (teamSize = 3) => {
    setBuildingTeam(true);
    try {
      const { data } = await api.post(`/applications/job/${jobId}/team-builder`, { teamSize });
      setTeamResult(data);
    } finally {
      setBuildingTeam(false);
    }
  };

  const handleFindGems = async () => {
    setLoadingGems(true);
    try {
      const { data } = await api.get(`/applications/job/${jobId}/hidden-gems`);
      setGemResult(data);
    } finally {
      setLoadingGems(false);
    }
  };

  const fetchCandidates = async (activeFilters = filters) => {
    setLoading(true);
    try {
      const params = {};
      Object.entries(activeFilters).forEach(([k, v]) => {
        if (v !== "") params[k] = v;
      });
      const { data } = await api.get(`/applications/job/${jobId}`, { params });
      setJob(data.job);
      setApplications(data.applications || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCandidates();
  }, [jobId]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== "") params[k] = v;
      });
      const res = await api.get(`/applications/job/${jobId}/export`, {
        params,
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `ranked-candidates-${jobId}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const handleAskPool = async (e) => {
    e.preventDefault();
    if (!chatQuery.trim()) return;
    setChatLoading(true);
    try {
      const { data } = await api.post(`/applications/job/${jobId}/query`, { question: chatQuery });
      setChatResult(data);
    } finally {
      setChatLoading(false);
    }
  };

  const toggleBattleCandidate = (appId) => {
    setSelectedIds((prev) => {
      if (prev.includes(appId)) return prev.filter((id) => id !== appId);
      if (prev.length >= 2) return [prev[1], appId];
      return [...prev, appId];
    });
  };

  const isRevealed = (app) =>
    !blindMode || ["shortlisted", "interview"].includes(app.recruiterDecision);

  const displayName = (app, idx) =>
    isRevealed(app) ? app.candidateId?.name || "Candidate" : `Blind Candidate #${idx + 1}`;

  const toBattleStats = (app, idx) => ({
    name: displayName(app, idx),
    total: app.score?.total ?? 0,
    matched: app.explanation?.matchedSkills || [],
    missing: app.explanation?.missingSkills || [],
    expYears: app.resumeId?.parsedData?.totalExperienceYears ?? 0,
    stats: {
      skill: app.score?.skillScore ?? 0,
      semantic: app.score?.semanticScore ?? 0,
      experience: app.score?.experienceScore ?? 0,
      projects: Math.min(100, (app.resumeId?.parsedData?.projects?.length || 0) * 35),
      integrity: app.resumeId?.integrityReport?.score ?? 100,
    },
  });

  const battlePair =
    selectedIds.length === 2
      ? selectedIds
          .map((id) => {
            const idx = applications.findIndex((a) => a._id === id);
            return idx >= 0 ? toBattleStats(applications[idx], idx) : null;
          })
          .filter(Boolean)
      : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/recruiter" className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            {job ? job.title : "Ranked Candidates"}
          </h1>
          <p className="text-sm text-slate-500">
            Sorted by hybrid match score (40% skills, 40% semantic fit, 20% experience). The system never auto-rejects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setBlindMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-semibold transition ${
              blindMode
                ? "border-purple-600 bg-purple-600 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {blindMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {blindMode ? "Blind Mode ON" : "Blind Mode"}
          </button>

          <button
            onClick={() => setShowBattle(true)}
            disabled={selectedIds.length !== 2}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
          >
            <Swords className="h-4 w-4" /> Battle ({selectedIds.length}/2)
          </button>

          <button
            onClick={() => handleBuildTeam(3)}
            disabled={buildingTeam || applications.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            <UsersRound className="h-4 w-4" /> {buildingTeam ? "Building..." : "Build Team (3)"}
          </button>

          <button
            onClick={handleFindGems}
            disabled={loadingGems || applications.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-40"
          >
            <Gem className="h-4 w-4" /> {loadingGems ? "Scanning..." : "Hidden Gems"}
          </button>

          <button
            onClick={handleCheckDuplicates}
            disabled={loadingDups || applications.length < 2}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
          >
            <CopyCheck className="h-4 w-4" /> {loadingDups ? "Checking..." : "Duplicates"}
          </button>

          <button
            onClick={handleExportCsv}
            disabled={exporting || applications.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {exporting ? "Exporting..." : "Export CSV"}
          </button>
        </div>
      </div>

      {/* Recruiter Chat ("Ask My Candidate Pool") */}
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
        <form onSubmit={handleAskPool} className="flex flex-wrap items-center gap-2">
          <MessageSquare className="h-4 w-4 text-indigo-600 shrink-0" />
          <input
            type="text"
            value={chatQuery}
            onChange={(e) => setChatQuery(e.target.value)}
            placeholder='Ask your pool: "Who knows React and has deployed a project?" or "Who has GitHub verified Python?"'
            className="flex-1 min-w-[240px] rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={chatLoading}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {chatLoading ? "Searching..." : "Ask AI"}
          </button>
        </form>

        {chatResult && (
          <div className="rounded-lg bg-white p-3 border border-indigo-100 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                Found <strong>{chatResult.totalMatches}</strong> matching candidate(s) with evidence
              </span>
              <button onClick={() => setChatResult(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            {chatResult.matches.length === 0 ? (
              <p className="text-xs italic text-slate-500">No resumes matched that query.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {chatResult.matches.map((m) => (
                  <li key={m.applicationId} className="rounded bg-slate-50 p-2 border border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {blindMode ? "Blind Candidate" : m.candidateName} ({m.score.toFixed(1)}/100)
                      </span>
                      <Link to={`/recruiter/applications/${m.applicationId}`} className="text-indigo-600 font-semibold hover:underline">
                        Open →
                      </Link>
                    </div>
                    {m.evidence?.length > 0 && (
                      <ul className="mt-1 space-y-0.5 text-slate-600">
                        {m.evidence.map((ev, i) => (
                          <li key={i}>• &quot;{ev}&quot;</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Team Builder Results */}
      {teamResult && (
        <div className="rounded-xl border border-indigo-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <UsersRound className="h-5 w-5 text-indigo-600" />
              Optimal Team of {teamResult.teamSize} — {teamResult.coveragePct}% Skill Coverage
            </h2>
            <button onClick={() => setTeamResult(null)} className="text-slate-400 hover:text-slate-700">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {teamResult.team.map((member, i) => (
              <div key={member.applicationId} className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-3 text-xs space-y-1.5">
                <div className="font-bold text-slate-900">
                  #{i + 1} {blindMode ? "Blind Candidate" : member.candidateName}
                </div>
                <div className="text-slate-600">Score: <strong>{member.score.toFixed(1)}/100</strong></div>
                <div className="text-[11px] font-semibold text-indigo-700">Adds Unique Skills:</div>
                <SkillChips skills={member.uniqueSkillsAdded} variant="bonus" emptyText="Reinforces core skills" />
              </div>
            ))}
          </div>
          {teamResult.uncoveredSkills?.length > 0 && (
            <p className="text-xs text-rose-700">
              Still uncovered: <strong>{teamResult.uncoveredSkills.join(", ")}</strong>
            </p>
          )}
        </div>
      )}

      {/* Rejected Gem Finder Results */}
      {gemResult && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-amber-900 flex items-center gap-2">
              <Gem className="h-5 w-5 text-amber-600" />
              Hidden Gems Found ({gemResult.totalGems})
            </h2>
            <button onClick={() => setGemResult(null)} className="text-amber-700 hover:text-amber-900">
              <X className="h-4 w-4" />
            </button>
          </div>
          {gemResult.gems.length === 0 ? (
            <p className="text-xs text-amber-800">
              No low-ranked hidden gems found right now (all strong-project candidates are already ranked well!).
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {gemResult.gems.map((g) => (
                <li key={g.applicationId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white border border-amber-200 p-3">
                  <div>
                    <div className="font-bold text-slate-900">
                      {blindMode ? "Blind Candidate" : g.candidateName} (Score: {g.score.toFixed(1)})
                    </div>
                    <p className="text-slate-600">{g.reason}</p>
                  </div>
                  <Link to={`/recruiter/applications/${g.applicationId}`} className="font-semibold text-indigo-600 hover:underline">
                    Review →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Duplicate & Plagiarism Detector Results */}
      {dupResult && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-5 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-rose-900 flex items-center gap-2">
              <CopyCheck className="h-5 w-5 text-rose-600" />
              Duplicate & Near-Identical Content Check ({dupResult.totalFlags})
            </h2>
            <button onClick={() => setDupResult(null)} className="text-rose-700 hover:text-rose-900">
              <X className="h-4 w-4" />
            </button>
          </div>
          {dupResult.duplicates.length === 0 ? (
            <p className="text-xs text-emerald-800">No repeat emails or near-identical project descriptions detected.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {dupResult.duplicates.map((d, i) => (
                <li key={i} className="rounded-lg bg-white border border-rose-200 p-3 text-slate-800">
                  <strong>[{d.severity.toUpperCase()}] {d.candidateA} vs {d.candidateB}:</strong> {d.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchCandidates(filters);
        }}
        className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-5"
      >
        <input
          type="number"
          min={0}
          max={100}
          placeholder="Min score (e.g. 60)"
          value={filters.minScore}
          onChange={(e) => setFilters({ ...filters, minScore: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="Skill (e.g. react)"
          value={filters.skill}
          onChange={(e) => setFilters({ ...filters, skill: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="number"
          min={0}
          step={0.5}
          placeholder="Min exp (yrs)"
          value={filters.minExp}
          onChange={(e) => setFilters({ ...filters, minExp: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={filters.decision}
          onChange={(e) => setFilters({ ...filters, decision: e.target.value })}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {DECISION_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Apply Filters
        </button>
      </form>

      {loading ? (
        <div className="py-12 text-center text-slate-500">Loading ranked candidates...</div>
      ) : applications.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-12 text-center text-slate-500">
          No candidates match your current filters.
        </div>
      ) : (
        <div className="space-y-3">
          {applications.map((app, idx) => (
            <div
              key={app._id}
              className={`flex flex-col gap-4 rounded-xl border bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between ${
                selectedIds.includes(app._id) ? "border-emerald-500 ring-1 ring-emerald-300" : "border-slate-200"
              }`}
            >
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(app._id)}
                    onChange={() => toggleBattleCandidate(app._id)}
                    className="h-4 w-4 accent-emerald-600"
                    title="Select for Candidate Battle comparison"
                  />
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                    #{idx + 1}
                  </span>
                  <h2 className="text-base font-semibold text-slate-900">
                    {displayName(app, idx)}
                  </h2>
                  <span className="text-xs text-slate-500">
                    • {app.resumeId?.parsedData?.totalExperienceYears ?? 0} yr(s) exp
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                    {(app.recruiterDecision || "under_review").replace("_", " ")}
                  </span>
                  {blindMode && !isRevealed(app) && (
                    <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                      Identity Masked
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                  <span>Skill: <strong>{app.score?.skillScore?.toFixed(1)}</strong></span>
                  <span>Semantic: <strong>{app.score?.semanticScore?.toFixed(1)}</strong></span>
                  <span>Exp: <strong>{app.score?.experienceScore?.toFixed(1)}</strong></span>
                </div>

                {/* Trust & Verification Badges */}
                <div className="flex flex-wrap gap-1.5">
                  {app.resumeId?.certificates?.length > 0 && (
                    <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                      Certs: {app.resumeId.certificates.filter((c) => c.status === "verified").length}/
                      {app.resumeId.certificates.length} verified
                    </span>
                  )}
                  {app.resumeId?.githubReport?.username && (
                    <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      GitHub: {app.resumeId.githubReport.verifiedSkills?.length || 0} skills verified
                    </span>
                  )}
                  {app.resumeId?.integrityReport && (
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${
                        app.resumeId.integrityReport.riskLevel === "clean"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : app.resumeId.integrityReport.riskLevel === "review"
                          ? "bg-amber-50 border-amber-200 text-amber-700"
                          : "bg-rose-50 border-rose-200 text-rose-700"
                      }`}
                    >
                      Integrity: {app.resumeId.integrityReport.score}/100
                    </span>
                  )}
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <span className="mb-1 block text-[11px] font-semibold uppercase text-emerald-700">
                      Matched
                    </span>
                    <SkillChips skills={app.explanation?.matchedSkills} variant="matched" />
                  </div>
                  <div>
                    <span className="mb-1 block text-[11px] font-semibold uppercase text-rose-700">
                      Missing
                    </span>
                    <SkillChips skills={app.explanation?.missingSkills} variant="missing" emptyText="None" />
                  </div>
                </div>
              </div>

              <div className="flex flex-row items-center gap-3 md:flex-col md:items-end">
                <ScoreBadge score={app.score?.total} />
                <Link
                  to={`/recruiter/applications/${app._id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Eye className="h-3.5 w-3.5" /> Explain & Decide
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Candidate Battle Modal */}
      {showBattle && battlePair.length === 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Swords className="h-5 w-5 text-emerald-600" /> Candidate Battle
              </h2>
              <button onClick={() => setShowBattle(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <RadarChart candidateA={battlePair[0]} candidateB={battlePair[1]} />

            <div className="grid gap-4 sm:grid-cols-2 text-xs">
              {battlePair.map((c, i) => (
                <div key={i} className={`rounded-xl border p-4 space-y-2 ${i === 0 ? "border-indigo-200 bg-indigo-50/40" : "border-emerald-200 bg-emerald-50/40"}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">{c.name}</span>
                    <span className="font-bold text-slate-800">{c.total.toFixed(1)}/100</span>
                  </div>
                  <p className="text-slate-600">Experience: <strong>{c.expYears} yr(s)</strong></p>
                  <div>
                    <div className="font-semibold text-emerald-700 mb-1">Matched ({c.matched.length})</div>
                    <SkillChips skills={c.matched} variant="matched" />
                  </div>
                  <div>
                    <div className="font-semibold text-rose-700 mb-1">Missing ({c.missing.length})</div>
                    <SkillChips skills={c.missing} variant="missing" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
