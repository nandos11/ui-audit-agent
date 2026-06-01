const API_BASE_URL =
  import.meta.env.VITE_FRONTEND_API_BASE_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8000";

export async function runUiAudit(file) {
  const formData = new FormData();
  formData.append("file", file);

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
