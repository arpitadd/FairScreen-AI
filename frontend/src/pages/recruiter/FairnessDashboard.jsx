import { useEffect, useState } from "react";
import { Scale, Info } from "lucide-react";
import api from "../../api/client";

export default function FairnessDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("/applications/fairness-dashboard");
        setData(res.data);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return <div className="py-12 text-center text-slate-500">Loading fairness dashboard...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Scale className="h-6 w-6 text-indigo-600" /> Fairness Audit Dashboard
        </h1>
        <p className="text-sm text-slate-500">
          Comparing shortlisting rates between a naive biased ATS and FairScreen AI&apos;s anonymized pipeline.
        </p>
      </div>

      {data && (
        <>
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              <strong>Synthetic Test Data:</strong> {data.disclaimer}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-center">
              <div className="text-xs font-semibold uppercase text-rose-700">
                Legacy ATS Disparity Gap
              </div>
              <div className="mt-1 text-4xl font-bold text-rose-700">
                {data.overallDisparity.legacyAtsGapPct}%
              </div>
              <p className="mt-1 text-xs text-rose-600">
                Large gap across college tier, gender & age
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
              <div className="text-xs font-semibold uppercase text-emerald-700">
                FairScreen AI Disparity Gap
              </div>
              <div className="mt-1 text-4xl font-bold text-emerald-700">
                {data.overallDisparity.fairScreenGapPct}%
              </div>
              <p className="mt-1 text-xs text-emerald-600">
                Near-equal rates after PII & bias anonymization
              </p>
            </div>
          </div>

          <div className="space-y-5">
            {data.groups.map((group) => (
              <div key={group.category} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">{group.category}</h2>
                  <div className="flex gap-4 text-xs font-medium">
                    <span className="flex items-center gap-1.5 text-rose-600">
                      <span className="h-2.5 w-2.5 rounded-sm bg-rose-400" /> Legacy ATS
                    </span>
                    <span className="flex items-center gap-1.5 text-emerald-700">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> FairScreen AI
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  {group.rows.map((row) => (
                    <div key={row.label} className="space-y-1">
                      <div className="text-xs font-medium text-slate-700">{row.label}</div>
                      <div className="flex items-center gap-2 text-[11px]">
                        <div className="flex-1 h-3 rounded bg-slate-100 overflow-hidden">
                          <div className="h-full bg-rose-400 rounded" style={{ width: `${row.legacyRate}%` }} />
                        </div>
                        <span className="w-10 text-right font-semibold text-rose-700">{row.legacyRate}%</span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px]">
                        <div className="flex-1 h-3 rounded bg-slate-100 overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded" style={{ width: `${row.fairScreenRate}%` }} />
                        </div>
                        <span className="w-10 text-right font-semibold text-emerald-700">{row.fairScreenRate}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
