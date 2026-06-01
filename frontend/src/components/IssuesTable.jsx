const severityClass = {
  High: "bg-red-50 text-red-700 border-red-200",
  Medium: "bg-amber-50 text-amber-700 border-amber-200",
  Low: "bg-slate-100 text-slate-700 border-slate-200"
};

export default function IssuesTable({ issues = [] }) {
  return (
    <section className="panel overflow-hidden">
      <div className="border-b border-line p-5">
        <h2 className="section-title">Issues</h2>
        <p className="section-copy">Prioritized UX findings with Figma-ready recommendations.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-line text-left text-sm">
          <thead className="bg-mist text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3 font-bold">Category</th>
              <th className="px-5 py-3 font-bold">Severity</th>
              <th className="px-5 py-3 font-bold">Issue</th>
              <th className="px-5 py-3 font-bold">Recommendation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-white">
            {issues.map((issue, index) => (
              <tr key={`${issue.issue}-${index}`} className="align-top">
                <td className="whitespace-nowrap px-5 py-4 font-semibold text-ink">{issue.category}</td>
                <td className="px-5 py-4">
                  <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${severityClass[issue.severity] || severityClass.Low}`}>
                    {issue.severity}
                  </span>
                </td>
                <td className="max-w-md px-5 py-4">
                  <p className="font-semibold text-slate-800">{issue.issue}</p>
                  <p className="mt-1 text-slate-500">{issue.explanation}</p>
                </td>
                <td className="max-w-md px-5 py-4 text-slate-700">{issue.recommendation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
