import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2, Printer, Save, ShieldCheck, CheckCircle2 } from "lucide-react";
import api from "../../api/client";
import { useAuth } from "../../context/AuthContext";

export default function ResumeBuilder() {
  const { user } = useAuth();
  const [title, setTitle] = useState("My Built Resume");
  const [fullName, setFullName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [githubUsername, setGithubUsername] = useState("");
  const [summary, setSummary] = useState("");
  const [skillsText, setSkillsText] = useState("");

  const [education, setEducation] = useState([
    { degree: "B.Tech in Information Technology", institution: "", year: "2022 - 2026" },
  ]);
  const [experience, setExperience] = useState([
    { role: "", company: "", duration: "", years: "", highlights: "" },
  ]);
  const [projects, setProjects] = useState([
    { title: "", techStack: "", description: "" },
  ]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedResume, setSavedResume] = useState(null);

  const skillList = skillsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const updateRow = (setter, list, index, field, value) => {
    const next = [...list];
    next[index] = { ...next[index], [field]: value };
    setter(next);
  };

  const addRow = (setter, list, emptyObj) => setter([...list, emptyObj]);
  const removeRow = (setter, list, index) => {
    if (list.length === 1) return;
    setter(list.filter((_, i) => i !== index));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setSavedResume(null);
    setSaving(true);
    try {
      const { data } = await api.post("/resumes/build", {
        title,
        fullName,
        email,
        phone,
        location,
        githubUsername,
        summary,
        skills: skillList,
        education,
        experience,
        projects,
      });
      setSavedResume(data.resume);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save resume.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Guided Resume Builder</h1>
          <p className="text-sm text-slate-500">
            Type your details once — preview live, download as PDF, and save directly for AI job matching.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Printer className="h-4 w-4" /> Download / Print PDF
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {savedResume && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>
              Saved <strong>{savedResume.originalFileName}</strong> (
              {savedResume.parsedData?.skills?.length || 0} skills detected,{" "}
              {savedResume.removedPiiFields?.length || 0} PII fields excluded from AI scoring).
            </span>
          </div>
          <Link to="/candidate" className="font-semibold underline">
            Apply to Jobs →
          </Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* LEFT: Structured Form */}
        <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Resume Title (internal label)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Backend Developer Resume"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Name, email, phone, and location appear on your PDF but are <strong>excluded from AI scoring</strong>.</span>
          </div>

          {/* Personal Details */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-800">Personal Info</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Phone (+91 ...)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="City, State"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="GitHub username (optional)"
                value={githubUsername}
                onChange={(e) => setGithubUsername(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
            </div>
          </div>

          {/* Summary */}
          <div>
            <h2 className="mb-1.5 text-sm font-bold text-slate-800">Professional Summary</h2>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g., Final year B.Tech IT student building scalable REST APIs and React web apps..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Skills */}
          <div>
            <h2 className="mb-1.5 text-sm font-bold text-slate-800">Technical Skills (comma-separated)</h2>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React, Node.js, Express, MongoDB, Python, FastAPI, Git, Docker"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Education */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800">Education</h2>
              <button
                type="button"
                onClick={() => addRow(setEducation, education, { degree: "", institution: "", year: "" })}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Education
              </button>
            </div>
            {education.map((edu, idx) => (
              <div key={idx} className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Degree (e.g. B.Tech IT)"
                  value={edu.degree}
                  onChange={(e) => updateRow(setEducation, education, idx, "degree", e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="College / University"
                  value={edu.institution}
                  onChange={(e) => updateRow(setEducation, education, idx, "institution", e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Year (2022-2026)"
                    value={edu.year}
                    onChange={(e) => updateRow(setEducation, education, idx, "year", e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  {education.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRow(setEducation, education, idx)}
                      className="rounded p-1.5 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Experience */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800">Experience / Internships</h2>
              <button
                type="button"
                onClick={() =>
                  addRow(setExperience, experience, {
                    role: "",
                    company: "",
                    duration: "",
                    years: "",
                    highlights: "",
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Experience
              </button>
            </div>
            {experience.map((exp, idx) => (
              <div key={idx} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Role (e.g. Backend Intern)"
                    value={exp.role}
                    onChange={(e) => updateRow(setExperience, experience, idx, "role", e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Company"
                    value={exp.company}
                    onChange={(e) => updateRow(setExperience, experience, idx, "company", e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Duration (Jan 2025 - Jun 2025)"
                    value={exp.duration}
                    onChange={(e) => updateRow(setExperience, experience, idx, "duration", e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min={0}
                      step={0.1}
                      placeholder="Years (e.g. 0.5)"
                      value={exp.years}
                      onChange={(e) => updateRow(setExperience, experience, idx, "years", e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    {experience.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(setExperience, experience, idx)}
                        className="rounded p-1.5 text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  rows={2}
                  placeholder="Key achievements (e.g. Reduced API latency by 30% using Redis)"
                  value={exp.highlights}
                  onChange={(e) => updateRow(setExperience, experience, idx, "highlights", e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          {/* Projects */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800">Projects</h2>
              <button
                type="button"
                onClick={() =>
                  addRow(setProjects, projects, { title: "", techStack: "", description: "" })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Project
              </button>
            </div>
            {projects.map((proj, idx) => (
              <div key={idx} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Project Title"
                    value={proj.title}
                    onChange={(e) => updateRow(setProjects, projects, idx, "title", e.target.value)}
                    className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  {projects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRow(setProjects, projects, idx)}
                      className="rounded p-1.5 text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="Tech Stack (comma-separated, e.g. React, FastAPI, MongoDB)"
                  value={proj.techStack}
                  onChange={(e) => updateRow(setProjects, projects, idx, "techStack", e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <textarea
                  rows={2}
                  placeholder="What did you build and what impact did it have?"
                  value={proj.description}
                  onChange={(e) => updateRow(setProjects, projects, idx, "description", e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving Resume..." : "Save Resume for AI Matching"}
          </button>
        </form>

        {/* RIGHT: Live Printable Resume Preview */}
        <div className="lg:sticky lg:top-6 lg:self-start">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Live ATS-Friendly Preview
          </div>
          <div
            id="resume-print-preview"
            className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-slate-800 space-y-5"
          >
            <div className="border-b border-slate-300 pb-3 text-center">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                {fullName || "Your Name"}
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                {[email, phone, location, githubUsername ? `github.com/${githubUsername.replace(/^@/, "")}` : ""]
                  .filter(Boolean)
                  .join("  •  ") || "email@example.com  •  +91 XXXXX XXXXX  •  City"}
              </p>
            </div>

            {summary && (
              <section>
                <h3 className="border-b border-slate-200 pb-0.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Summary
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{summary}</p>
              </section>
            )}

            {skillList.length > 0 && (
              <section>
                <h3 className="border-b border-slate-200 pb-0.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Technical Skills
                </h3>
                <p className="mt-1.5 text-xs text-slate-700">{skillList.join(", ")}</p>
              </section>
            )}

            {education.some((e) => e.degree || e.institution) && (
              <section>
                <h3 className="border-b border-slate-200 pb-0.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Education
                </h3>
                <div className="mt-1.5 space-y-1.5">
                  {education
                    .filter((e) => e.degree || e.institution)
                    .map((edu, i) => (
                      <div key={i} className="flex justify-between text-xs">
                        <div>
                          <span className="font-semibold text-slate-900">{edu.degree}</span>
                          {edu.institution && <span className="text-slate-600"> — {edu.institution}</span>}
                        </div>
                        <span className="text-slate-500 shrink-0 ml-2">{edu.year}</span>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {experience.some((e) => e.role || e.company) && (
              <section>
                <h3 className="border-b border-slate-200 pb-0.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Experience
                </h3>
                <div className="mt-2 space-y-2.5">
                  {experience
                    .filter((e) => e.role || e.company)
                    .map((exp, i) => (
                      <div key={i} className="text-xs">
                        <div className="flex justify-between font-semibold text-slate-900">
                          <span>
                            {exp.role}
                            {exp.company ? ` | ${exp.company}` : ""}
                          </span>
                          <span className="text-slate-500 font-normal">{exp.duration}</span>
                        </div>
                        {exp.highlights && (
                          <p className="mt-0.5 text-slate-700 leading-relaxed">{exp.highlights}</p>
                        )}
                      </div>
                    ))}
                </div>
              </section>
            )}

            {projects.some((p) => p.title || p.description) && (
              <section>
                <h3 className="border-b border-slate-200 pb-0.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Projects
                </h3>
                <div className="mt-2 space-y-2.5">
                  {projects
                    .filter((p) => p.title || p.description)
                    .map((proj, i) => (
                      <div key={i} className="text-xs">
                        <div className="font-semibold text-slate-900">
                          {proj.title}
                          {proj.techStack && (
                            <span className="font-normal text-slate-500"> ({proj.techStack})</span>
                          )}
                        </div>
                        {proj.description && (
                          <p className="mt-0.5 text-slate-700 leading-relaxed">{proj.description}</p>
                        )}
                      </div>
                    ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
