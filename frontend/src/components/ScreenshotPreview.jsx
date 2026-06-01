import { FileText } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

export default function ScreenshotPreview({ file }) {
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
    <section className="panel overflow-hidden">
      <div className="border-b border-line p-5">
        <h2 className="section-title">Preview</h2>
        <p className="section-copy">Confirm the screen or export before running the audit.</p>
      </div>

      <div className="flex min-h-96 items-center justify-center bg-white p-5">
        {!file && <p className="text-sm text-slate-500">No file selected yet.</p>}

        {file && isImage && (
          <img
            src={previewUrl}
            alt="Uploaded UI screenshot preview"
            className="max-h-[620px] w-full rounded-lg border border-line object-contain shadow-sm"
          />
        )}

        {file && !isImage && (
          <div className="w-full rounded-lg border border-line bg-mist p-6">
            <div className="mb-4 inline-flex rounded-lg bg-white p-3 text-brand shadow-sm">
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
      </div>
    </section>
  );
}
