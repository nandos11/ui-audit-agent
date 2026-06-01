# UI Audit Agent

UI Audit Agent is a desktop application for auditing UI/UX screens from Figma screenshots or Figma-exported JSON. It is built as an Electron desktop shell with a React dashboard and a standalone FastAPI backend.

Hugging Face is used only as a temporary demo provider. The app is structured so the model provider can later be switched to Forgie Core without rewriting the frontend, Electron app, upload flow, audit schema, or API routes.

## Architecture

The app has four replaceable layers:

1. Desktop UI Layer: Electron and React handle upload, preview, loading, errors, report display, and export.
2. API Layer: FastAPI accepts uploaded files and returns structured audit JSON. It does not depend on Electron.
3. Agent Logic Layer: `backend/services/ui_audit_agent.py` builds the audit prompt, normalizes model output, validates the schema, and calls only the generic provider factory.
4. Model Provider Layer: `BaseModelProvider` defines the contract. `HuggingFaceProvider` is temporary. `ForgieProvider` is a placeholder for the future real integration.

Current demo flow:

```text
User
-> Electron Desktop App
-> UI Audit Agent API
-> UI Audit Agent Logic
-> Hugging Face Provider
-> Audit Report
```

Future Forgie flow:

```text
User
-> Electron Desktop App
-> UI Audit Agent API
-> UI Audit Agent Logic
-> Forgie Provider
-> Forgie Core
-> Forgie Backend
-> Shared LLM Services / LLM
-> Audit Report
```

## Provider Design

Provider files live in `backend/services/model_providers/`:

- `base_provider.py`: defines `BaseModelProvider` with `analyze_ui_screenshot` and `analyze_ui_metadata`.
- `huggingface_provider.py`: temporary provider for the standalone demo. Reads `HUGGINGFACE_API_KEY` and `HUGGINGFACE_MODEL`.
- `forgie_provider.py`: placeholder for future Forgie Core/Forgie Backend calls.
- `provider_factory.py`: reads `MODEL_PROVIDER` and returns the selected provider. Defaults to `huggingface`.

The audit agent uses:

```python
provider = get_model_provider()
response = provider.analyze_ui_screenshot(image_path, prompt)
```

It does not import Hugging Face directly.

## Supported Inputs

- PNG, JPG, JPEG screenshots
- Figma-exported JSON files
- `.fig` placeholder support

Direct `.fig` parsing is not implemented in this first version. The app returns a friendly message asking for a screenshot or Figma-exported JSON.

## Install

From the project root:

```bash
npm install
python -m venv .venv
.venv\Scripts\activate
pip install -r backend/requirements.txt
```

If Electron's runtime binary is missing after install, run:

```powershell
$env:ELECTRON_RUN_AS_NODE=$null
npx install-electron
```

The project includes `electron/launch.js`, which clears `ELECTRON_RUN_AS_NODE` before launching the desktop shell. This helps on workstations where that environment variable is set globally.

Copy `.env.example` to `.env` and optionally add a Hugging Face key:

```bash
MODEL_PROVIDER=huggingface
HUGGINGFACE_API_KEY=your_key_here
HUGGINGFACE_MODEL=Qwen/Qwen2.5-VL-7B-Instruct
```

Without `HUGGINGFACE_API_KEY`, the backend returns a realistic mock audit result and sets `mock_mode: true`.

## Run Locally

Run backend, frontend, and Electron together:

```bash
npm run dev
```

Or run each layer separately:

```bash
python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173
npm run electron
```

Health check:

```bash
curl http://127.0.0.1:8000/api/health
```

Expected response:

```json
{
  "status": "ok",
  "service": "UI Audit Agent API"
}
```

## Export Reports

The React app can export audit results as:

- JSON
- Markdown

The Markdown export includes score, summary, strengths, weaknesses, issues, final recommendations, provider metadata, and a note when Hugging Face is the temporary provider.

## Replacing Hugging Face With Forgie

When Forgie integration is ready:

1. Implement request transport in `backend/services/model_providers/forgie_provider.py`.
2. Use `format_payload_for_forgie` to send audit input and task data to Forgie Core.
3. Let Forgie Core handle prompt engineering, context handling, backend governance, observability, model routing, and shared LLM service access.
4. Return a response shape that `UIAuditAgent` can normalize into `AuditResult`.
5. Set:

```bash
MODEL_PROVIDER=forgie
```

The frontend, Electron shell, audit API, upload logic, and report display should not need major changes.

## Backend API

`GET /api/health`

Returns service status.

`POST /api/audit-ui`

Accepts one uploaded file as `file`, detects its input type, calls `UIAuditAgent`, and returns structured audit JSON.

The API is standalone and can later be called directly by Forgie, another service, or a different client.
