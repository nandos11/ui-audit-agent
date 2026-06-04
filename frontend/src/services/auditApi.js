const API_BASE_URL =
  import.meta.env.VITE_FRONTEND_API_BASE_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8000";

export async function runUiAudit({ file, figmaUrl, rulesFile }) {
  const formData = new FormData();
  if (file) formData.append("file", file);
  if (figmaUrl) formData.append("figma_url", figmaUrl);
  if (rulesFile) formData.append("rules_file", rulesFile);

  const response = await fetch(`${API_BASE_URL}/api/audit-ui`, {
    method: "POST",
    body: formData
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.detail || "Unable to run the UI audit.");
  }

  return payload;
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export async function downloadRulesTemplate() {
  const response = await fetch(`${API_BASE_URL}/api/rules-template`);
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.detail || "Unable to download the rules template.");
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ui-audit-rules-template.docx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
