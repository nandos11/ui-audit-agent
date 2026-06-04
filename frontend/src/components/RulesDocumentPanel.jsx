import { Download, FileCheck2, FileText, Trash2, Upload } from "lucide-react";
import { useState } from "react";

import { downloadRulesTemplate } from "../services/auditApi.js";

export default function RulesDocumentPanel({ rulesFile, onRulesFileChange }) {
  const [downloadError, setDownloadError] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);

  async function handleDownload() {
    setDownloadError("");
    setIsDownloading(true);
    try {
      await downloadRulesTemplate();
    } catch (error) {
      setDownloadError(error.message || "Unable to download the rules template.");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <section className="panel p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="step-number">2</span>
            <h2 className="section-title">Team audit rules</h2>
          </div>
          <p className="section-copy">Optional: apply your standards and acceptance criteria.</p>
        </div>
        <button className="icon-button" disabled={isDownloading} onClick={handleDownload} title="Download rules template">
          <Download size={17} />
        </button>
      </div>

      {!rulesFile ? (
        <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-line bg-slate-50 p-4 transition hover:border-brand hover:bg-teal-50">
          <input
            className="sr-only"
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(event) => onRulesFileChange(event.target.files?.[0] || null)}
          />
          <span className="grid h-10 w-10 place-items-center rounded-md bg-white text-brand shadow-sm">
            <Upload size={18} />
          </span>
          <span className="min-w-0">
            <strong className="block text-sm text-ink">Upload rules document</strong>
            <span className="mt-1 block text-xs text-slate-500">Word `.docx`, using the standard template</span>
          </span>
        </label>
      ) : (
        <div className="mt-4 flex items-center gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-4">
          <FileCheck2 size={20} className="text-emerald-700" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-emerald-900">{rulesFile.name}</p>
            <p className="mt-1 text-xs text-emerald-700">Rules will be applied to this audit</p>
          </div>
          <button className="icon-button" onClick={() => onRulesFileChange(null)} title="Remove rules document">
            <Trash2 size={16} />
          </button>
        </div>
      )}

      <button className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-brand hover:underline disabled:text-slate-400" disabled={isDownloading} onClick={handleDownload}>
        <FileText size={14} /> {isDownloading ? "Preparing template..." : "Download the approved rules structure"}
      </button>

      {downloadError && (
        <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {downloadError} Restart the backend and try again.
        </div>
      )}
    </section>
  );
}
