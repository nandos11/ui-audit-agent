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
    const error = new Error(payload.detail || "Unable to run the UI audit.");
    error.status = response.status;
    if (response.status === 401) {
      window.dispatchEvent(new Event("forgie-auth-rejected"));
    }
    throw error;
  }

  return payload;
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}

async function parseApiResponse(response, fallbackMessage) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.detail || fallbackMessage);
    error.status = response.status;
    throw error;
  }
  return payload;
}

export async function getForgieStatus() {
  const response = await fetch(`${API_BASE_URL}/api/forgie/session`);
  return parseApiResponse(response, "Unable to check the Forgie connection.");
}

export async function connectForgieSession(token) {
  const response = await fetch(`${API_BASE_URL}/api/forgie/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token })
  });
  return parseApiResponse(response, "Unable to connect the Forgie session.");
}

export async function disconnectForgieSession() {
  const response = await fetch(`${API_BASE_URL}/api/forgie/session`, {
    method: "DELETE"
  });
  return parseApiResponse(response, "Unable to disconnect the Forgie session.");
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
