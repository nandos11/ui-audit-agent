import { ArrowRight, Clock3, Gauge, Layers3 } from "lucide-react";

export default function WorkspaceHome({ modules, onOpenModule }) {
  return (
    <main className="mx-auto max-w-[1500px] px-4 py-7 sm:px-6 lg:py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="mb-2 text-xs font-bold uppercase text-brand">Design operations</p>
          <h1 className="text-3xl font-black text-ink sm:text-4xl">What are you working on?</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
            A shared workspace for research, interface design, and quality review across the UI/UX team.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-line bg-white px-3 py-2 text-xs font-semibold text-slate-600">
          <Layers3 size={15} className="text-brand" /> 1 tool ready, 3 in progress
        </div>
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-black text-ink">Team tools</h2>
          <span className="text-xs text-slate-500">Select a workflow</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {modules.map((module) => {
            const Icon = module.icon;
            return (
              <button
                key={module.id}
                className="module-card"
                disabled={!module.active}
                onClick={() => onOpenModule(module.id)}
              >
                <div className={`grid h-11 w-11 place-items-center rounded-md ${module.color}`}>
                  <Icon size={21} />
                </div>
                <div className="mt-6 text-left">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-base font-black text-ink">{module.name}</h3>
                    {module.active ? (
                      <ArrowRight size={17} className="text-brand" />
                    ) : (
                      <span className="rounded bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase text-slate-500">
                        Coming soon
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{module.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-10 border-t border-line pt-7">
        <div className="mb-4 flex items-center gap-2">
          <Clock3 size={16} className="text-slate-500" />
          <h2 className="text-sm font-black text-ink">Ready to use</h2>
        </div>
        <button className="flex w-full items-center gap-4 border-y border-line bg-white px-1 py-5 text-left transition hover:bg-slate-50" onClick={() => onOpenModule("audit")}>
          <span className="grid h-10 w-10 place-items-center rounded-md bg-teal-50 text-brand">
            <Gauge size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <strong className="block text-sm text-ink">Start a UI audit</strong>
            <span className="mt-1 block truncate text-xs text-slate-500">
              Audit a screenshot, Figma link, or export against team standards
            </span>
          </span>
          <ArrowRight size={17} className="text-slate-400" />
        </button>
      </section>
    </main>
  );
}
