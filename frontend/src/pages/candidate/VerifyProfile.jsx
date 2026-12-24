import { useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Trash2,
  ExternalLink,
  Github,
  ShieldAlert,
  RefreshCw,
} from "lucide-react";
import api from "../../api/client";
import SkillChips from "../../components/SkillChips";

const CERT_BADGE = {
  verified: { label: "Verified", cls: "bg-emerald-100 text-emerald-800", icon: CheckCircle2 },
  needs_review: { label: "Needs Review", cls: "bg-amber-100 text-amber-800", icon: AlertTriangle },
  invalid_link: { label: "Invalid Link", cls: "bg-rose-100 text-rose-800", icon: XCircle },
  unverified: { label: "Unverified", cls: "bg-slate-100 text-slate-600", icon: AlertTriangle },
};

const RISK_BADGE = {
  clean: { label: "Clean", cls: "bg-emerald-100 text-emerald-800" },
  review: { label: "Needs Review", cls: "bg-amber-100 text-amber-800" },
  flagged: { label: "Flagged", cls: "bg-rose-100 text-rose-800" },
};

export default function VerifyProfile() {
  const [resumes, setResumes] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);

  // Certificate form
  const [certForm, setCertForm] = useState({
    title: "",
    issuer: "",
    credentialId: "",
    verificationUrl: "",
    issueDate: "",
  });
  const [verifyingCert, setVerifyingCert] = useState(false);

  // GitHub form
  const [ghUser, setGhUser] = useState("");
  const [checkingGh, setCheckingGh] = useState(false);

  // Integrity check
  const [checkingIntegrity, setCheckingIntegrity] = useState(false);

  const loadResumes = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/resumes/mine");
      const list = data.resumes || [];
      setResumes(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0]._id);
        setGhUser(list[0].githubUsername || "");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResumes();
  }, []);

  const current = resumes.find((r) => r._id === selectedId) || null;

  const replaceResumeInState = (updated) => {
    setResumes((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
  };

  const handleAddCert = async (e) => {
    e.preventDefault();
    if (!current) return;
    setMsg(null);
    setVerifyingCert(true);
    try {
      const { data } = await api.post(`/resumes/${current._id}/certificates`, certForm);
      replaceResumeInState(data.resume);
      setCertForm({ title: "", issuer: "", credentialId: "", verificationUrl: "", issueDate: "" });
      setMsg({ type: "success", text: "Certificate checked and added!" });
    } catch (err) {
      setMsg({ type: "error", text: err.response?.data?.message || "Certificate check failed." });
    } finally {
      setVerifyingCert(false);
    }
  };

  const handleDeleteCert = async (certId) => {
    if (!current) return;
    try {
      const { data } = await api.delete(`/resumes/${current._id}/certificates/${certId}`);
      replaceResumeInState(data.resume);
    } catch (err) {
      setMsg({ type: "error", text: err.response?.data?.message || "Could not remove certificate." });
    }
  };

  const handleGithubCheck = async (e) => {
    e.preventDefault();
    if (!current) return;
    setMsg(null);
    setCheckingGh(true);
    try {
      const { data } = await api.post(`/resumes/${current._id}/github`, { username: ghUser });
      replaceResumeInState(data.resume);
      setMsg({ type: "success", text: "GitHub skills verified successfully!" });
    } catch (err) {
      setMsg({ type: "error", text: err.response?.data?.message || "GitHub check failed." });
    } finally {
      setCheckingGh(false);
    }
  };

  const handleIntegrityCheck = async () => {
    if (!current) return;
    setMsg(null);
    setCheckingIntegrity(true);
    try {
      const { data } = await api.post(`/resumes/${current._id}/integrity`);
      replaceResumeInState(data.resume);
      setMsg({ type: "success", text: "Integrity scan updated!" });
    } catch (err) {
      setMsg({ type: "error", text: err.response?.data?.message || "Integrity scan failed." });
    } finally {
      setCheckingIntegrity(false);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-slate-500">Loading verification hub...</div>;
  }

  if (resumes.length === 0) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-800">
        Please upload or build a resume first before verifying certificates or GitHub skills.
      </div>
    );
  }

  const integrity = current?.integrityReport;
  const risk = RISK_BADGE[integrity?.riskLevel] || RISK_BADGE.clean;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Trust & Verification Hub</h1>
          <p className="text-sm text-slate-500">
            Verify your certificates, cross-check skills against GitHub, and run an integrity scan.
          </p>
        </div>

        <select
          value={selectedId}
          onChange={(e) => {
            setSelectedId(e.target.value);
            const found = resumes.find((r) => r._id === e.target.value);
            setGhUser(found?.githubUsername || "");
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          {resumes.map((r) => (
            <option key={r._id} value={r._id}>
              {r.originalFileName}
            </option>
          ))}
        </select>
      </div>

      {msg && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-sm ${
            msg.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* 1. Certificate Verification Checker */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-semibold text-slate-900">Certificate Verification Checker</h2>
        </div>
        <p className="text-xs text-slate-500">
          Checks trusted issuer domains (Coursera, NPTEL, Credly, AWS, Google, Microsoft, HackerRank, Udemy, MongoDB, etc.) and live link reachability.
        </p>

        <form onSubmit={handleAddCert} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
          <input
            type="text"
            required
            placeholder="Certificate Title (e.g. AWS Cloud Practitioner)"
            value={certForm.title}
            onChange={(e) => setCertForm({ ...certForm, title: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Issuer (e.g. Coursera, NPTEL, Credly)"
            value={certForm.issuer}
            onChange={(e) => setCertForm({ ...certForm, issuer: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Credential ID (optional)"
            value={certForm.credentialId}
            onChange={(e) => setCertForm({ ...certForm, credentialId: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Issue Date (e.g. Nov 2025)"
            value={certForm.issueDate}
            onChange={(e) => setCertForm({ ...certForm, issueDate: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="url"
            placeholder="Verification URL (https://www.coursera.org/verify/...)"
            value={certForm.verificationUrl}
            onChange={(e) => setCertForm({ ...certForm, verificationUrl: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2"
          />
          <button
            type="submit"
            disabled={verifyingCert}
            className="sm:col-span-2 rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {verifyingCert ? "Checking Certificate Link..." : "Verify & Add Certificate"}
          </button>
        </form>

        <div className="space-y-2.5">
          {(current?.certificates || []).length === 0 ? (
            <p className="text-sm italic text-slate-400">No certificates added to this resume yet.</p>
          ) : (
            current.certificates.map((cert) => {
              const badge = CERT_BADGE[cert.status] || CERT_BADGE.unverified;
              const Icon = badge.icon;
              return (
                <div key={cert._id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 p-4">
                  <div className="space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{cert.title}</span>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>
                        <Icon className="h-3.5 w-3.5" /> {badge.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Issuer: <strong>{cert.issuer}</strong>
                      {cert.issueDate ? ` • ${cert.issueDate}` : ""}
                      {cert.credentialId ? ` • ID: ${cert.credentialId}` : ""}
                    </p>
                    <p className="text-xs text-slate-500">{cert.statusReason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {cert.verificationUrl && (
                      <a
                        href={cert.verificationUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-slate-200 p-2 text-indigo-600 hover:bg-indigo-50"
                        title="Open Verification Link"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                    <button
                      onClick={() => handleDeleteCert(cert._id)}
                      className="rounded-lg border border-slate-200 p-2 text-rose-500 hover:bg-rose-50"
                      title="Delete Certificate"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 2. GitHub Skill Verification Analyzer */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Github className="h-5 w-5 text-slate-900" />
          <h2 className="text-lg font-semibold text-slate-900">GitHub Skill Verification</h2>
        </div>
        <p className="text-xs text-slate-500">
          Cross-checks the skills claimed on your resume against your public GitHub repositories & languages (free public GitHub API).
        </p>

        <form onSubmit={handleGithubCheck} className="flex flex-wrap gap-2">
          <input
            type="text"
            required
            placeholder="GitHub username (e.g. arpitadd)"
            value={ghUser}
            onChange={(e) => setGhUser(e.target.value)}
            className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={checkingGh}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {checkingGh ? "Scanning GitHub..." : "Analyze GitHub"}
          </button>
        </form>

        {current?.githubReport && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <a
                href={current.githubReport.profileUrl}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-indigo-700 hover:underline flex items-center gap-1"
              >
                @{current.githubReport.username} <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <div className="flex gap-4 text-xs text-slate-600">
                <span>Repos: <strong>{current.githubReport.publicRepos}</strong></span>
                <span>Stars: <strong>{current.githubReport.totalStars}</strong></span>
                <span>Followers: <strong>{current.githubReport.followers}</strong></span>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <div className="mb-1 text-xs font-semibold uppercase text-emerald-700">
                  Evidence Found ({current.githubReport.verifiedSkills?.length || 0})
                </div>
                <SkillChips skills={current.githubReport.verifiedSkills} variant="matched" emptyText="No matching public repos" />
              </div>
              <div>
                <div className="mb-1 text-xs font-semibold uppercase text-amber-700">
                  No Public Evidence ({current.githubReport.unverifiedSkills?.length || 0})
                </div>
                <SkillChips skills={current.githubReport.unverifiedSkills} variant="default" emptyText="All claimed skills have repo evidence!" />
                <p className="mt-1 text-[10px] text-slate-500">
                  Missing public code does not prove a candidate lied (work may be private or coursework).
                </p>
              </div>
            </div>

            {current.githubReport.sampleRepos?.length > 0 && (
              <div>
                <div className="mb-1.5 text-xs font-semibold uppercase text-slate-500">
                  Top Repositories
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {current.githubReport.sampleRepos.map((repo) => (
                    <a
                      key={repo.name}
                      href={repo.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs hover:border-indigo-300"
                    >
                      <div className="flex items-center justify-between font-semibold text-slate-800">
                        <span>{repo.name}</span>
                        <span className="text-amber-600">★ {repo.stars}</span>
                      </div>
                      <div className="text-[11px] text-indigo-600">{repo.language}</div>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Resume Integrity & Keyword-Stuffing Detector */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-600" />
            <h2 className="text-lg font-semibold text-slate-900">Resume Integrity Check</h2>
          </div>
          <button
            onClick={handleIntegrityCheck}
            disabled={checkingIntegrity}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingIntegrity ? "animate-spin" : ""}`} />
            Re-run Scan
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-4">
          <div className="text-3xl font-bold text-slate-900">
            {integrity?.score ?? 100}
            <span className="text-sm font-normal text-slate-500"> / 100</span>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${risk.cls}`}>
            {risk.label}
          </span>
          <span className="text-xs text-slate-500">
            Checks keyword stuffing, unbacked skill lists, overlapping dates, and missing sections.
          </span>
        </div>

        {(integrity?.flags || []).length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> No integrity warnings found! Your resume looks clean.
          </div>
        ) : (
          <ul className="space-y-2">
            {integrity.flags.map((flag, i) => (
              <li
                key={i}
                className={`rounded-lg border px-3 py-2 text-xs ${
                  flag.severity === "high"
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : flag.severity === "medium"
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                <strong className="uppercase mr-1.5">[{flag.severity}]</strong>
                {flag.message}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
