import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Download, ArrowLeft, Eye } from "lucide-react";
import api from "../../api/client";
import ScoreBadge from "../../components/ScoreBadge";
import SkillChips from "../../components/SkillChips";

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
  const [filters, setFilters] = useState({
    minScore: "",
    skill: "",
    minExp: "",
    decision: "",
  });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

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

        <button
          onClick={handleExportCsv}
          disabled={exporting || applications.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {exporting ? "Exporting..." : "Export CSV"}
        </button>
      </div>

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
              className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between"
            >
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                    #{idx + 1}
                  </span>
                  <h2 className="text-base font-semibold text-slate-900">
                    {app.candidateId?.name || "Candidate"}
                  </h2>
                  <span className="text-xs text-slate-500">
                    • {app.resumeId?.parsedData?.totalExperienceYears ?? 0} yr(s) exp
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                    {(app.recruiterDecision || "under_review").replace("_", " ")}
                  </span>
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
    </div>
  );
}
