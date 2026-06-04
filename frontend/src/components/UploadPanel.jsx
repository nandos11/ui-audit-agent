import { FileJson, FileUp, Image, Link2, TriangleAlert } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

const modes = [
  { id: "screenshot", label: "Screenshot", icon: Image, accept: ".png,.jpg,.jpeg" },
  { id: "figma-link", label: "Figma link", icon: Link2 },
  { id: "figma-export", label: "Figma export", icon: FileJson, accept: ".json,.fig" }
];

function getFileKind(file) {
  if (!file) return "none";
  const extension = `.${file.name.split(".").pop()?.toLowerCase()}`;
  if ([".png", ".jpg", ".jpeg"].includes(extension)) return "Screenshot";
  if (extension === ".json") return "Figma JSON";
  if (extension === ".fig") return "FIG placeholder";
  return "Unsupported";
}

export default function UploadPanel({
  mode,
  file,
  figmaUrl,
  onModeChange,
  onFigmaUrlChange,
  onFileSelect,
  error
}) {
  const [isDragging, setIsDragging] = useState(false);
  const fileKind = useMemo(() => getFileKind(file), [file]);
  const activeMode = modes.find((item) => item.id === mode);

  const acceptFile = useCallback(
    (nextFile) => {
      if (nextFile) onFileSelect(nextFile);
    },
    [onFileSelect]
  );

  return (
    <section className="panel p-5">
      <div className="flex items-center gap-2">
        <span className="step-number">1</span>
        <h2 className="section-title">Choose UI source</h2>
      </div>
      <p className="section-copy">Select one way to provide the screen you want to review.</p>

      <div className="mt-4 grid grid-cols-3 rounded-md bg-slate-100 p-1">
        {modes.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`source-tab ${mode === item.id ? "source-tab-active" : ""}`}
              onClick={() => onModeChange(item.id)}
            >
              <Icon size={15} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {mode === "figma-link" ? (
        <div className="mt-5">
          <label className="text-xs font-bold text-slate-700" htmlFor="figma-url">Figma screen link</label>
          <div className="relative mt-2">
            <Link2 className="absolute left-3 top-3 text-slate-400" size={17} />
            <input
              id="figma-url"
              className="text-input pl-10"
              value={figmaUrl}
              onChange={(event) => onFigmaUrlChange(event.target.value)}
              placeholder="https://www.figma.com/design/...?...node-id=..."
            />
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Link directly to a frame or screen. A Figma access token must be configured in `.env`.
          </p>
        </div>
      ) : (
        <>
          <label
            className={`mt-5 flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed px-5 py-7 text-center transition ${
              isDragging ? "border-brand bg-teal-50" : "border-line bg-slate-50 hover:border-brand hover:bg-teal-50"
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
              accept={activeMode?.accept}
              onChange={(event) => acceptFile(event.target.files?.[0])}
            />
            <span className="mb-3 grid h-11 w-11 place-items-center rounded-md bg-white text-brand shadow-sm">
              <FileUp size={21} />
            </span>
            <p className="text-sm font-bold text-ink">Drop file here or browse</p>
            <p className="mt-1 text-xs text-slate-500">
              {mode === "screenshot" ? "PNG, JPG, or JPEG" : "Figma-exported JSON or FIG placeholder"}
            </p>
          </label>

          {file && (
            <div className="mt-3 flex items-center gap-3 rounded-md border border-line bg-white p-3">
              {fileKind === "Screenshot" ? <Image className="text-brand" size={19} /> : <FileJson className="text-brand" size={19} />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">{file.name}</p>
                <p className="mt-0.5 text-xs text-slate-500">{fileKind} - {(file.size / 1024).toFixed(1)} KB</p>
              </div>
              {fileKind === "Unsupported" && <TriangleAlert className="text-coral" size={19} />}
            </div>
          )}
        </>
      )}

      {error && <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    </section>
  );
}
