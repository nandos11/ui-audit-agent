import {
  Activity,
  ArrowLeft,
  ChevronRight,
  Gauge,
  Home,
  LayoutDashboard,
  Loader2,
  Menu,
  Play,
  Search,
  Sparkles,
  X
} from "lucide-react";
import { useMemo, useState } from "react";

import AuditReport from "./components/AuditReport.jsx";
import RulesDocumentPanel from "./components/RulesDocumentPanel.jsx";
import ScreenshotPreview from "./components/ScreenshotPreview.jsx";
import UploadPanel from "./components/UploadPanel.jsx";
import WorkspaceHome from "./components/WorkspaceHome.jsx";
import { runUiAudit } from "./services/auditApi.js";

const SUPPORTED = [".png", ".jpg", ".jpeg", ".json", ".fig"];

const modules = [
  {
    id: "audit",
    name: "UI Audit",
    description: "Review screens against UX standards and your team's rules.",
    icon: Gauge,
    active: true,
    color: "bg-teal-50 text-brand"
  },
  {
    id: "research",
    name: "Market Research",
    description: "Compare patterns, competitors, and user expectations.",
    icon: Search,
    color: "bg-blue-50 text-blue-700"
  },
  {
    id: "design",
    name: "UI Design",
    description: "Turn product requirements into structured design directions.",
    icon: LayoutDashboard,
    color: "bg-rose-50 text-rose-700"
  },
  {
    id: "ideas",
    name: "Design Assistant",
    description: "Explore flows, content, and interface improvements.",
    icon: Sparkles,
    color: "bg-amber-50 text-amber-700"
  }
];

export default function App() {
  const [view, setView] = useState("home");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState("screenshot");
  const [file, setFile] = useState(null);
  const [figmaUrl, setFigmaUrl] = useState("");
  const [rulesFile, setRulesFile] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const fileError = useMemo(() => {
    if (!file) return "";
    const extension = `.${file.name.split(".").pop()?.toLowerCase()}`;
    return SUPPORTED.includes(extension)
      ? ""
      : "Unsupported file type. Choose PNG, JPG, JPEG, JSON, or FIG.";
  }, [file]);

  const canRun =
    !isLoading &&
    !fileError &&
    ((sourceMode === "figma-link" && figmaUrl.trim()) ||
      (sourceMode !== "figma-link" && file));

  function openModule(moduleId) {
    if (moduleId !== "audit") return;
    setView("audit");
    setSidebarOpen(false);
  }

  function changeSource(nextMode) {
    setSourceMode(nextMode);
    setFile(null);
    setFigmaUrl("");
    setError("");
    setResult(null);
  }

  async function handleRunAudit() {
    setError("");
    if (!canRun) {
      setError("Choose one UI source before running the audit.");
      return;
    }

    setIsLoading(true);
    try {
      const audit = await runUiAudit({ file, figmaUrl, rulesFile });
      setResult(audit);
    } catch (nextError) {
      setError(nextError.message || "The audit could not be completed.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-mist text-ink">
      <aside className={`workspace-sidebar ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}>
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
          <button className="flex items-center gap-3 text-left" onClick={() => setView("home")}>
            <span className="grid h-9 w-9 place-items-center rounded-md bg-brand text-white">
              <Sparkles size={18} />
            </span>
            <span>
              <strong className="block text-sm text-white">Design Workspace</strong>
              <span className="block text-xs text-slate-400">UI/UX team tools</span>
            </span>
          </button>
          <button className="icon-button-dark lg:hidden" onClick={() => setSidebarOpen(false)} title="Close menu">
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5">
          <p className="nav-label">Workspace</p>
          <button className={`nav-item ${view === "home" ? "nav-item-active" : ""}`} onClick={() => setView("home")}>
            <Home size={17} /> Home
          </button>

          <p className="nav-label mt-7">Tools</p>
          {modules.map((module) => {
            const Icon = module.icon;
            return (
              <button
                key={module.id}
                className={`nav-item ${view === module.id ? "nav-item-active" : ""}`}
                onClick={() => openModule(module.id)}
                disabled={!module.active}
              >
                <Icon size={17} />
                <span className="flex-1 text-left">{module.name}</span>
                {!module.active && <span className="text-[10px] font-bold uppercase text-slate-500">Soon</span>}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Activity size={14} className="text-emerald-400" />
            Forgie-ready provider layer
          </div>
        </div>
      </aside>

      {sidebarOpen && <button className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button className="icon-button lg:hidden" onClick={() => setSidebarOpen(true)} title="Open menu">
              <Menu size={19} />
            </button>
            {view === "audit" && (
              <button className="icon-button" onClick={() => setView("home")} title="Back to workspace">
                <ArrowLeft size={18} />
              </button>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-ink">
                {view === "home" ? "Workspace Home" : "UI Audit"}
              </p>
              <p className="truncate text-xs text-slate-500">
                {view === "home" ? "Choose a tool to begin" : "Evidence-based screen review"}
              </p>
            </div>
          </div>
          <span className="hidden rounded-md border border-line bg-mist px-3 py-1.5 text-xs font-bold text-slate-600 sm:inline-flex">
            Team workspace
          </span>
        </header>

        {view === "home" ? (
          <WorkspaceHome modules={modules} onOpenModule={openModule} />
        ) : (
          <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:py-8">
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-2 text-xs font-bold uppercase text-brand">UI Audit</p>
                <h1 className="text-2xl font-black text-ink sm:text-3xl">Review a screen with confidence</h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                  Choose a source, add your team's rules, and generate prioritized findings for design review.
                </p>
              </div>
              {result && (
                <button className="secondary-button" onClick={() => setResult(null)}>
                  Start new audit <ChevronRight size={16} />
                </button>
              )}
            </div>

            <div className="grid gap-5 xl:grid-cols-[440px_minmax(0,1fr)]">
              <div className="space-y-5">
                <UploadPanel
                  mode={sourceMode}
                  file={file}
                  figmaUrl={figmaUrl}
                  error={error || fileError}
                  onModeChange={changeSource}
                  onFigmaUrlChange={(value) => {
                    setFigmaUrl(value);
                    setError("");
                    setResult(null);
                  }}
                  onFileSelect={(nextFile) => {
                    setFile(nextFile);
                    setError("");
                    setResult(null);
                  }}
                />
                <RulesDocumentPanel rulesFile={rulesFile} onRulesFileChange={setRulesFile} />
                <button className="primary-button" disabled={!canRun} onClick={handleRunAudit}>
                  {isLoading ? <Loader2 className="animate-spin" size={18} /> : <Play size={18} />}
                  {isLoading ? "Reviewing screen..." : "Run UI audit"}
                </button>
              </div>

              <ScreenshotPreview file={file} figmaUrl={sourceMode === "figma-link" ? figmaUrl : ""} />
            </div>

            <section className="mt-6">
              <AuditReport result={result} />
            </section>
          </main>
        )}
      </div>
    </div>
  );
}
