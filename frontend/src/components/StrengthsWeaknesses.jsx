import { CheckCircle2, CircleAlert } from "lucide-react";

export default function StrengthsWeaknesses({ strengths = [], weaknesses = [] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ListBlock title="Strengths" items={strengths} icon={<CheckCircle2 size={18} />} tone="green" />
      <ListBlock title="Weaknesses" items={weaknesses} icon={<CircleAlert size={18} />} tone="amber" />
    </div>
  );
}

function ListBlock({ title, items, icon, tone }) {
  const color = tone === "green" ? "text-emerald-700 bg-emerald-50" : "text-amber-700 bg-amber-50";

  return (
    <section className="panel p-5">
      <div className="flex items-center gap-2">
        <span className={`rounded-md p-2 ${color}`}>{icon}</span>
        <h2 className="section-title">{title}</h2>
      </div>
      <ul className="mt-4 space-y-3">
        {items.map((item, index) => (
          <li key={`${title}-${index}`} className="rounded-lg border border-line bg-white p-3 text-sm text-slate-700">
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
