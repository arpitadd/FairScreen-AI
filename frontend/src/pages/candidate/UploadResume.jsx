import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { UploadCloud, ShieldCheck, FileText, ScanText } from "lucide-react";
import api from "../../api/client";
import SkillChips from "../../components/SkillChips";

const OCR_LANGUAGES = [
  { code: "eng", label: "English" },
  { code: "hin", label: "Hindi (हिन्दी)" },
  { code: "spa", label: "Spanish (Español)" },
  { code: "fra", label: "French (Français)" },
  { code: "deu", label: "German (Deutsch)" },
];

const loadTesseractScript = () =>
  new Promise((resolve, reject) => {
    if (window.Tesseract) return resolve(window.Tesseract);
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
    script.onload = () => resolve(window.Tesseract);
    script.onerror = () => reject(new Error("Could not load Tesseract OCR library."));
    document.head.appendChild(script);
  });

export default function UploadResume() {
  const [file, setFile] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // OCR / Multilingual state
  const [ocrFile, setOcrFile] = useState(null);
  const [ocrLang, setOcrLang] = useState("eng");
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState("");

  const handleOcrUpload = async (e) => {
    e.preventDefault();
    if (!ocrFile) {
      setError("Please select a JPG or PNG photo of your resume.");
      return;
    }
    setError("");
    setSuccess("");
    setOcrRunning(true);
    setOcrProgress("Loading OCR engine...");
    try {
      const Tesseract = await loadTesseractScript();
      setOcrProgress(`Reading text (${ocrLang.toUpperCase()})...`);
      const { data } = await Tesseract.recognize(ocrFile, ocrLang, {
        logger: (m) => {
          if (m.status === "recognizing text") {
            setOcrProgress(`Recognizing text: ${Math.round((m.progress || 0) * 100)}%`);
          }
        },
      });
      await api.post("/resumes/ocr", {
        text: data.text,
        originalFileName: ocrFile.name,
        language: ocrLang,
      });
      setSuccess(`Scanned resume (${ocrLang.toUpperCase()}) extracted via OCR and saved!`);
      setOcrFile(null);
      setOcrProgress("");
      await fetchResumes();
    } catch (err) {
      setError(err.response?.data?.message || err.message || "OCR extraction failed.");
      setOcrProgress("");
    } finally {
      setOcrRunning(false);
    }
  };

  const fetchResumes = async () => {
    try {
      const { data } = await api.get("/resumes/mine");
      setResumes(data.resumes || []);
    } catch {
      // Ignore initial empty error
    }
  };

  useEffect(() => {
    fetchResumes();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a PDF or DOCX file.");
      return;
    }
    setError("");
    setSuccess("");
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("resume", file);
      await api.post("/resumes/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setSuccess("Resume parsed, anonymized, and saved successfully!");
      setFile(null);
      await fetchResumes();
    } catch (err) {
      setError(err.response?.data?.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Upload Your Resume</h1>
          <p className="text-sm text-slate-500">
            Supported formats: PDF or DOCX (max 5 MB). Personal details are automatically redacted before AI scoring.
          </p>
        </div>
        <Link
          to="/candidate/builder"
          className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
        >
          Or Build Resume via Form →
        </Link>
      </div>

      <form
        onSubmit={handleUpload}
        className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-6 text-center"
      >
        <UploadCloud className="mx-auto h-10 w-10 text-indigo-500" />
        <p className="mt-2 text-sm text-slate-700">
          Choose your resume file to extract skills, education, experience, and projects.
        </p>
        <input
          type="file"
          accept=".pdf,.docx"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="mt-4 block w-full max-w-xs mx-auto text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
        />

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {success}
          </div>
        )}

        <button
          type="submit"
          disabled={uploading}
          className="mt-4 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {uploading ? "Parsing & Anonymizing..." : "Upload Resume"}
        </button>
      </form>

      {/* Scanned / Multilingual Photo Resume (Free Browser OCR) */}
      <form
        onSubmit={handleOcrUpload}
        className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-6 space-y-3"
      >
        <div className="flex items-center gap-2 text-indigo-900 font-semibold">
          <ScanText className="h-5 w-5 text-indigo-600" />
          Scanned or Non-English Resume? (Free OCR)
        </div>
        <p className="text-xs text-indigo-800">
          Upload a clear photo (JPG/PNG) of a printed resume in English, Hindi, Spanish, French, or German. Runs directly in your browser using open-source <strong>Tesseract.js</strong>.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.webp"
            onChange={(e) => setOcrFile(e.target.files?.[0] || null)}
            className="text-xs text-slate-700 file:mr-2 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
          />
          <select
            value={ocrLang}
            onChange={(e) => setOcrLang(e.target.value)}
            className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs"
          >
            {OCR_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
          <button
            type="submit"
            disabled={ocrRunning}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {ocrRunning ? ocrProgress || "Running OCR..." : "Extract & Save via OCR"}
          </button>
        </div>
      </form>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Your Parsed Resumes</h2>
        {resumes.length === 0 ? (
          <p className="text-sm text-slate-500">No resumes uploaded yet.</p>
        ) : (
          resumes.map((r) => (
            <div key={r._id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-indigo-600" />
                  <span className="font-semibold text-slate-900">{r.originalFileName}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs uppercase text-slate-600">
                    {r.fileType}
                  </span>
                </div>
                <span className="text-xs text-slate-500">
                  Exp: {r.parsedData?.totalExperienceYears || 0} yr(s)
                </span>
              </div>

              {r.removedPiiFields?.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>
                    Bias-protection redacted:{" "}
                    <strong>{r.removedPiiFields.join(", ")}</strong>
                  </span>
                </div>
              )}

              <div>
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Extracted Skills ({r.parsedData?.skills?.length || 0})
                </h3>
                <SkillChips skills={r.parsedData?.skills || []} variant="bonus" />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Education
                  </h3>
                  {r.parsedData?.education?.length ? (
                    <ul className="space-y-1 text-sm text-slate-700">
                      {r.parsedData.education.map((edu, i) => (
                        <li key={i}>• {edu.raw_line || edu.degree}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs italic text-slate-400">None detected</p>
                  )}
                </div>

                <div>
                  <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Projects ({r.parsedData?.projects?.length || 0})
                  </h3>
                  {r.parsedData?.projects?.length ? (
                    <ul className="space-y-1 text-sm text-slate-700">
                      {r.parsedData.projects.map((p, i) => (
                        <li key={i}>• <strong>{p.title}</strong></li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs italic text-slate-400">None detected</p>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
