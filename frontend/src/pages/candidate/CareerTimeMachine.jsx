import { useEffect, useState } from "react";
import { Compass, ArrowRight, CheckCircle2 } from "lucide-react";
import api from "../../api/client";
import SkillChips from "../../components/SkillChips";

export default function CareerTimeMachine() {
  const [resumes, setResumes] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("/resumes/mine");
        const list = res.data.resumes || [];
        setResumes(list);
        if (list.length > 0) setSelectedId(list[0]._id);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const runPrediction = async (resumeId = selectedId) => {
    if (!resumeId) return;
    setRunning(true);
    try {
      const res = await api.get(`/resumes/${resumeId}/career-paths`);
      setData(res.data);
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    if (selectedId) runPrediction(selectedId);
  }, [selectedId]);

  if (loading) {
    return <div className="py-12 text-center text-slate-500">Loading career time machine...</div>;
  }

  if (resumes.length === 0) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-800">
        Upload or build a resume first to explore your possible career paths.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Compass className="h-6 w-6 text-indigo-600" /> Career Time Machine
          </h1>
          <p className="text-sm text-slate-500">
            Explore your top 3 realistic career paths, current readiness %, and the exact skills to unlock each one.
          </p>
        </div>

        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          {resumes.map((r) => (
            <option key={r._id} value={r._id}>
              {r.originalFileName}
            </option>
          ))}
        </select>
      </div>

      {running && <div className="py-8 text-center text-slate-500">Projecting your future paths...</div>}

      {data && !running && (
        <div className="grid gap-5 md:grid-cols-3">
          {data.paths.map((path, idx) => (
            <div
              key={path.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                    Path #{idx + 1}
                  </span>
                  <span className="text-xs text-slate-500">{path.timeline}</span>
                </div>

                <h2 className="text-lg font-bold text-slate-900">{path.title}</h2>

                {/* Readiness progress bar */}
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-slate-600">Current Readiness</span>
                    <span className="text-indigo-700">{path.readiness}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all"
                      style={{ width: `${path.readiness}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 text-[11px] font-semibold uppercase text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Already Have ({path.matchedSkills.length})
                  </div>
                  <SkillChips skills={path.matchedSkills} variant="matched" emptyText="Start building basics" />
                </div>

                <div>
                  <div className="mb-1 text-[11px] font-semibold uppercase text-rose-700">
                    Skills to Unlock ({path.missingSkills.length})
                  </div>
                  <SkillChips skills={path.missingSkills} variant="missing" emptyText="Role-ready!" />
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 border border-slate-100">
                <div className="font-semibold text-slate-900 flex items-center gap-1 mb-0.5">
                  <ArrowRight className="h-3.5 w-3.5 text-indigo-600" /> Next Milestone
                </div>
                {path.milestone}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
