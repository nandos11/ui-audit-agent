import { FileJson, FileUp, Image, TriangleAlert } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

const SUPPORTED_EXTENSIONS = [".png", ".jpg", ".jpeg", ".json", ".fig"];

function getFileKind(file) {
  if (!file) return "none";
  const extension = `.${file.name.split(".").pop()?.toLowerCase()}`;
  if ([".png", ".jpg", ".jpeg"].includes(extension)) return "Screenshot";
  if (extension === ".json") return "Figma JSON";
  if (extension === ".fig") return "FIG placeholder";
  return "Unsupported";
}

export default function UploadPanel({ file, onFileSelect, error }) {
  const [isDragging, setIsDragging] = useState(false);

  const fileKind = useMemo(() => getFileKind(file), [file]);
  const isUnsupported = fileKind === "Unsupported";

  const acceptFile = useCallback(
    (nextFile) => {
      if (nextFile) onFileSelect(nextFile);
    },
    [onFileSelect]
  );

  return (
    <section className="panel p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="section-title">Input</h2>
          <p className="section-copy">Upload a Figma screen screenshot or exported JSON.</p>
        </div>
        <span className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-slate-600">
          PNG JPG JPEG JSON FIG
        </span>
      </div>

      <label
        className={`mt-5 flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 text-center transition ${
          isDragging
            ? "border-brand bg-teal-50"
            : "border-line bg-white hover:border-brand hover:bg-slate-50"
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          acceptFile(event.dataTransfer.files?.[0]);
        }}
      >
        <input
          className="sr-only"
          type="file"
          accept={SUPPORTED_EXTENSIONS.join(",")}
          onChange={(event) => acceptFile(event.target.files?.[0])}
        />
        <div className="mb-4 rounded-lg bg-teal-700 p-3 text-white">
          <FileUp size={28} />
        </div>
        <p className="text-sm font-semibold text-ink">Drop a file here or choose one</p>
        <p className="mt-2 max-w-sm text-sm text-slate-500">
          Images are audited visually. JSON exports are summarized into screen metadata for the agent.
        </p>
      </label>

      {file && (
        <div className="mt-4 flex items-center gap-3 rounded-lg border border-line bg-mist p-4">
          {fileKind === "Screenshot" ? <Image className="text-brand" /> : <FileJson className="text-brand" />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{file.name}</p>
            <p className="text-xs text-slate-500">
              {fileKind} - {(file.size / 1024).toFixed(1)} KB
            </p>
          </div>
          {isUnsupported && <TriangleAlert className="text-coral" />}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
    </section>
  );
}
