export default function ScoreCard({ score = 0 }) {
  const normalized = Math.max(0, Math.min(100, Number(score) || 0));
  const tone =
    normalized >= 85
      ? "text-emerald-700"
      : normalized >= 70
        ? "text-amber-700"
        : "text-coral";

  return (
    <div className="panel p-5">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Overall UI score</p>
      <div className="mt-4 flex items-end gap-2">
        <span className={`text-6xl font-black leading-none ${tone}`}>{normalized}</span>
        <span className="pb-2 text-lg font-semibold text-slate-500">/100</span>
      </div>
      <div className="mt-5 h-3 rounded-full bg-slate-200">
        <div
          className="h-3 rounded-full bg-brand transition-all"
          style={{ width: `${normalized}%` }}
        />
      </div>
    </div>
  );
}
