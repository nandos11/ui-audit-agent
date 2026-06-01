import { Activity, Gauge, Loader2, Play, Server } from "lucide-react";
import { useMemo, useState } from "react";

import AuditReport from "./components/AuditReport.jsx";
import ScreenshotPreview from "./components/ScreenshotPreview.jsx";
import UploadPanel from "./components/UploadPanel.jsx";
import { getApiBaseUrl, runUiAudit } from "./services/auditApi.js";

const SUPPORTED = [".png", ".jpg", ".jpeg", ".json", ".fig"];

export default function App() {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const fileError = useMemo(() => {
    if (!file) return "";
    const extension = `.${file.name.split(".").pop()?.toLowerCase()}`;
    return SUPPORTED.includes(extension)
      ? ""
      : "Unsupported file type. Please upload PNG, JPG, JPEG, JSON, or FIG.";
  }, [file]);

  async function handleRunAudit() {
    setError("");
    if (!file) {
      setError("Choose a screenshot or Figma export before running the audit.");
      return;
    }
    if (fileError) {
      setError(fileError);
      return;
    }

    setIsLoading(true);
    try {
      const audit = await runUiAudit(file);
      setResult(audit);
    } catch (nextError) {
      setError(nextError.message || "The audit could not be completed.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-mist text-ink">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-ink p-2 text-white">
              <Gauge size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-black">UI Audit Agent</h1>
              <p className="text-sm text-slate-500">
                Audits Figma screens, screenshots, and exported UI metadata.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="status-pill">
              <Activity size={14} /> Forgie-ready provider layer
            </span>
            <span className="status-pill">
              <Server size={14} /> {getApiBaseUrl()}
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-6 py-6 xl:grid-cols-[420px_1fr]">
        <div className="space-y-5">
          <UploadPanel
            file={file}
            error={error || fileError}
            onFileSelect={(nextFile) => {
              setFile(nextFile);
              setError("");
              setResult(null);
            }}
          />

          <button
            className="primary-button"
            disabled={!file || isLoading || Boolean(fileError)}
            onClick={handleRunAudit}
          >
            {isLoading ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />}
            {isLoading ? "Running UI Audit" : "Run UI Audit"}
          </button>
        </div>

        <ScreenshotPreview file={file} />
      </div>

      <section className="mx-auto max-w-7xl px-6 pb-10">
        <AuditReport result={result} />
      </section>
    </main>
  );
}
