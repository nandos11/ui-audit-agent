import { Lightbulb } from "lucide-react";

export default function RecommendationsPanel({ recommendations = [] }) {
  return (
    <section className="panel p-5">
      <div className="flex items-center gap-2">
        <span className="rounded-md bg-teal-50 p-2 text-brand">
          <Lightbulb size={18} />
        </span>
        <h2 className="section-title">Final Recommendations</h2>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {recommendations.map((recommendation, index) => (
          <div key={index} className="rounded-lg border border-line bg-white p-4 text-sm text-slate-700">
            {recommendation}
          </div>
        ))}
      </div>
    </section>
  );
}
