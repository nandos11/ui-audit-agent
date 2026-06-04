import { Download, FileJson, FileText } from "lucide-react";

import IssuesTable from "./IssuesTable.jsx";
import MockModeNotice from "./MockModeNotice.jsx";
import RecommendationsPanel from "./RecommendationsPanel.jsx";
import ScoreCard from "./ScoreCard.jsx";
import StrengthsWeaknesses from "./StrengthsWeaknesses.jsx";

export default function AuditReport({ result }) {
  if (!result) {
    return (
      <section className="panel flex min-h-64 items-center justify-center p-8 text-center">
        <div>
          <p className="text-sm font-semibold text-ink">Audit report will appear here</p>
          <p className="mt-2 text-sm text-slate-500">Upload a UI screen and run the audit to generate findings.</p>
        </div>
      </section>
    );
  }

  if (result.unsupported_fig_file) {
    return (
      <section className="panel p-6">
        <h2 className="section-title">Figma file placeholder</h2>
        <p className="mt-2 text-sm text-slate-600">{result.message}</p>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <MockModeNotice show={result.mock_mode} />
      {!result.mock_mode && result.agent_metadata?.structured_output_valid === false && (
        <section className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          A real local model completed this review, but its response was normalized because the small model did not return valid report JSON.
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
        <ScoreCard score={result.overall_score} />
        <section className="panel p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="section-title">Audit Summary</h2>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-700">{result.summary}</p>
            </div>
            <div className="flex gap-2">
              <button className="icon-button" onClick={() => exportJson(result)} title="Export JSON">
                <FileJson size={18} />
              </button>
              <button className="icon-button" onClick={() => exportMarkdown(result)} title="Export Markdown">
                <FileText size={18} />
              </button>
            </div>
          </div>
          <div className="mt-5 rounded-lg border border-line bg-mist p-4 text-xs text-slate-600">
            <p>
              Provider: <strong>{result.provider_metadata?.current_provider}</strong>
              {result.provider_metadata?.temporary_provider ? " - temporary provider until Forgie integration" : ""}
            </p>
            <p className="mt-1">Future provider: {result.provider_metadata?.future_provider}</p>
            <p className="mt-1">
              Team rules: {result.agent_metadata?.custom_rules_applied ? "Applied" : "Default audit criteria"}
            </p>
          </div>
        </section>
      </div>

      <StrengthsWeaknesses strengths={result.strengths} weaknesses={result.weaknesses} />
      <IssuesTable issues={result.issues} />
      <RecommendationsPanel recommendations={result.final_recommendations} />

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Download size={14} />
        Reports can be exported as JSON or Markdown for sharing with designers and reviewers.
      </div>
    </div>
  );
}

function exportJson(result) {
  downloadFile("ui-audit-agent-report.json", JSON.stringify(result, null, 2), "application/json");
}

function exportMarkdown(result) {
  const metadata = result.provider_metadata || {};
  const markdown = [
    "# UI Audit Agent Report",
    "",
    `## Overall score: ${result.overall_score}/100`,
    "",
    "## Summary",
    result.summary,
    "",
    "## Strengths",
    ...(result.strengths || []).map((item) => `- ${item}`),
    "",
    "## Weaknesses",
    ...(result.weaknesses || []).map((item) => `- ${item}`),
    "",
    "## Issues",
    "| Category | Severity | Issue | Explanation | Recommendation |",
    "| --- | --- | --- | --- | --- |",
    ...(result.issues || []).map(
      (issue) =>
        `| ${issue.category} | ${issue.severity} | ${issue.issue} | ${issue.explanation} | ${issue.recommendation} |`
    ),
    "",
    "## Final Recommendations",
    ...(result.final_recommendations || []).map((item) => `- ${item}`),
    "",
    "## Provider Metadata",
    `- Current provider: ${metadata.current_provider}`,
    `- Temporary provider: ${metadata.temporary_provider}`,
    `- Future provider: ${metadata.future_provider}`,
    `- Model: ${metadata.model}`,
    "",
    metadata.temporary_provider ? "Note: Hugging Face is the temporary provider and is designed to be replaced by Forgie." : ""
  ].join("\n");

  downloadFile("ui-audit-agent-report.md", markdown, "text/markdown");
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
