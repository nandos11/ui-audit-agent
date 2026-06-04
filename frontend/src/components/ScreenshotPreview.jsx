import { ExternalLink, FileText, Link2, ScanSearch } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

export default function ScreenshotPreview({ file, figmaUrl }) {
  const [previewUrl, setPreviewUrl] = useState("");

  const isImage = useMemo(() => file?.type?.startsWith("image/"), [file]);

  useEffect(() => {
    if (!file || !isImage) {
      setPreviewUrl("");
      return undefined;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file, isImage]);

  return (
    <section className="panel min-h-[520px] overflow-hidden">
      <div className="border-b border-line p-5">
        <div className="flex items-center gap-2">
          <span className="step-number">3</span>
          <h2 className="section-title">Review input</h2>
        </div>
        <p className="section-copy">Confirm the selected evidence before running the audit.</p>
      </div>

      <div className="flex min-h-[440px] items-center justify-center bg-slate-50 p-5">
        {!file && !figmaUrl && (
          <div className="text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-md bg-white text-slate-400 shadow-sm">
              <ScanSearch size={22} />
            </span>
            <p className="mt-4 text-sm font-bold text-ink">Your screen preview will appear here</p>
            <p className="mt-1 text-xs text-slate-500">Choose an input source to prepare the audit.</p>
          </div>
        )}

        {file && isImage && (
          <img
            src={previewUrl}
            alt="Uploaded UI screenshot preview"
            className="max-h-[660px] w-full rounded-md border border-line bg-white object-contain shadow-sm"
          />
        )}

        {file && !isImage && (
          <div className="w-full max-w-xl rounded-md border border-line bg-white p-6">
            <div className="mb-4 inline-flex rounded-md bg-teal-50 p-3 text-brand">
              <FileText size={30} />
            </div>
            <p className="text-sm font-semibold text-ink">{file.name}</p>
            <p className="mt-2 text-sm text-slate-600">
              {file.name.toLowerCase().endsWith(".fig")
                ? "Direct .fig parsing is a placeholder in this demo. The backend will ask for a screenshot or Figma-exported JSON."
                : "This file will be parsed as structured Figma metadata."}
            </p>
          </div>
        )}

        {!file && figmaUrl && (
          <div className="w-full max-w-xl rounded-md border border-line bg-white p-6">
            <div className="mb-4 inline-flex rounded-md bg-blue-50 p-3 text-blue-700">
              <Link2 size={28} />
            </div>
            <p className="text-sm font-bold text-ink">Figma screen link ready</p>
            <p className="mt-2 break-all text-xs leading-5 text-slate-500">{figmaUrl}</p>
            <a className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-brand hover:underline" href={figmaUrl} target="_blank" rel="noreferrer">
              Open in Figma <ExternalLink size={13} />
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
