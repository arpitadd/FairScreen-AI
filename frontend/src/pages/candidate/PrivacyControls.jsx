import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Trash2, Clock, CheckCircle2 } from "lucide-react";
import api from "../../api/client";
import { useAuth } from "../../context/AuthContext";

const RETENTION_OPTIONS = [30, 90, 180, 365];

export default function PrivacyControls() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [days, setDays] = useState(user?.dataRetentionDays || 90);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSaveRetention = async () => {
    setSaving(true);
    setMsg("");
    setError("");
    try {
      const { data } = await api.patch("/auth/me/retention", { days });
      setMsg(
        `Auto-delete retention updated to ${days} days. Existing resumes will expire on ${new Date(
          data.resumesExpireAt
        ).toLocaleDateString()}.`
      );
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update retention policy.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteResumes = async () => {
    if (!window.confirm("Permanently delete ALL your uploaded resumes?")) return;
    setMsg("");
    setError("");
    try {
      const { data } = await api.delete("/auth/me/data?scope=resumes");
      setMsg(data.message);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete resumes.");
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm("PERMANENTLY delete your account, resumes, and all applications? This cannot be undone.")) return;
    try {
      await api.delete("/auth/me/data?scope=account");
      logout();
      navigate("/login");
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete account.");
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <ShieldCheck className="h-6 w-6 text-emerald-600" /> Privacy & Data Controls
        </h1>
        <p className="text-sm text-slate-500">
          You own your data. Set how long old resumes are kept or permanently wipe everything at any time.
        </p>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {msg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Auto-delete retention policy */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <Clock className="h-5 w-5 text-indigo-600" /> Auto-Delete Old Resumes
        </div>
        <p className="text-xs text-slate-600">
          Automatically schedule uploaded resumes to be removed after your chosen retention period:
        </p>
        <div className="flex flex-wrap gap-2">
          {RETENTION_OPTIONS.map((opt) => (
            <button
              type="button"
              key={opt}
              onClick={() => setDays(opt)}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                days === opt
                  ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {opt} days
            </button>
          ))}
        </div>
        <button
          onClick={handleSaveRetention}
          disabled={saving}
          className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Retention Policy"}
        </button>
      </section>

      {/* Danger Zone: Delete Data */}
      <section className="rounded-2xl border border-rose-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 font-semibold text-rose-800">
          <Trash2 className="h-5 w-5" /> Delete Your Data
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
          <div>
            <div className="text-sm font-semibold text-slate-800">Delete All Resumes</div>
            <div className="text-xs text-slate-500">Removes every uploaded & built resume while keeping your account.</div>
          </div>
          <button
            onClick={handleDeleteResumes}
            className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            Delete Resumes
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50 p-4">
          <div>
            <div className="text-sm font-semibold text-rose-900">Delete Account & All Data</div>
            <div className="text-xs text-rose-700">Permanently erases your profile, resumes, and applications.</div>
          </div>
          <button
            onClick={handleDeleteAccount}
            className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Delete Everything
          </button>
        </div>
      </section>
    </div>
  );
}
