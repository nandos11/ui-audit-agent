# UI Audit Agent

UI Audit Agent is the first working module in a broader UI/UX team workspace. The workspace home is designed to grow into UI Audit, Market Research, UI Design, and Design Assistant workflows. UI Audit currently reviews screenshots, Figma screen links, or Figma-exported JSON against default UX criteria and optional team rules.

The app supports PwC Forgie through desktop SSO and its OpenAI-compatible chat proxy. Hugging Face and a small local Transformers model remain available for development.

## Architecture

The app has four replaceable layers:

1. Desktop UI Layer: Electron and React handle upload, preview, loading, errors, report display, and export.
2. API Layer: FastAPI accepts uploaded files and returns structured audit JSON. It does not depend on Electron.
3. Agent Logic Layer: `backend/services/ui_audit_agent.py` builds the audit prompt, normalizes model output, validates the schema, and calls only the generic provider factory.
4. Model Provider Layer: `BaseModelProvider` defines the contract. `ForgieProvider` calls the PwC chat proxy, while Hugging Face and local Transformers are development alternatives.

Forgie flow:

```text
User
-> Electron Desktop App
-> UI Audit Agent API
-> UI Audit Agent Logic
-> Forgie Provider
-> PwC Forgie Chat Proxy
-> Audit Report
```

## Provider Design

Provider files live in `backend/services/model_providers/`:

- `base_provider.py`: defines `BaseModelProvider`, its two audit methods, and actionable provider error types.
- `huggingface_provider.py`: temporary provider for the standalone demo. Reads `HUGGINGFACE_API_KEY` and `HUGGINGFACE_MODEL`.
- `forgie_provider.py`: sends Bearer-authenticated OpenAI-compatible requests to the Forgie `/chat/completions` endpoint.
- `provider_factory.py`: reads `MODEL_PROVIDER` and returns the selected provider. Defaults to `huggingface`.

The audit agent uses:

```python
provider = get_model_provider()
response = provider.analyze_ui_screenshot(image_path, prompt)
```

It does not import Hugging Face directly.

## Supported Inputs

- PNG, JPG, JPEG screenshots
- Figma screen/frame links that include a `node-id`
- Figma-exported JSON files
- `.fig` placeholder support
- Optional team audit rules in a Word `.docx` document

Direct `.fig` parsing is not implemented in this first version. The app returns a friendly message asking for a screenshot, Figma screen link, or Figma-exported JSON.

Figma links use the Figma REST API and require `FIGMA_ACCESS_TOKEN` in `.env`. The linked file must be accessible to the account that owns the token.

## Team Audit Rules

The audit setup includes an optional Word rules upload. Download the standard `.docx` template from the app and add one testable rule at a time using this structure:

```text
Rule ID: A11Y-001
Category: Accessibility
Priority: High
Rule: Text and controls must meet WCAG contrast requirements.
Pass criteria: Normal text reaches 4.5:1 and large text reaches 3:1.
Failure example: Light gray body text on a white background.
Recommendation guidance: Adjust foreground or background color tokens.
```

The backend extracts the document text and adds it to the model prompt as required team criteria. Audit response metadata indicates whether custom rules were applied.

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
FIGMA_ACCESS_TOKEN=your_figma_personal_access_token
```

Without `HUGGINGFACE_API_KEY`, the backend returns a realistic mock audit result and sets `mock_mode: true`.

## PwC Forgie Connection

Run the Electron desktop app. PwC SSO starts automatically when the frontend
loads. The sidebar button remains available to retry a failed login or disconnect.
The app:

1. Opens `https://dev.packagepreparationprocess.mer.pwc.com/code-generation?userLoginStateId=<configured-state-id>` in the system browser.
2. Polls `/code-generation/api/token` every two seconds using the same `userLoginStateId`.
3. Prefers the returned `idToken` and falls back to `token`.
4. Checks an existing in-memory token through `/code-generation/api/auth-check` before reusing it.
5. Keeps the returned token only in Electron and FastAPI process memory.
6. Selects `MODEL_PROVIDER=forgie` for the running backend session.
7. Sends audit requests to `https://dev.packagepreparationprocess.mer.pwc.com/forgie-dev/proxy/chat/completions`.

The proxy request uses `Authorization: Bearer <SSO token>`. Screenshots are sent using the standard OpenAI `image_url` data-URL content format. If the configured Forgie model or proxy does not support image input, the app returns a clear error instead of mock audit data.

Relevant optional settings:

```env
FORGIE_PROXY_URL=https://dev.packagepreparationprocess.mer.pwc.com/forgie-dev/proxy
FORGIE_MODEL=azure.gpt-5.5
FORGIE_SSO_LOGIN_URL=https://dev.packagepreparationprocess.mer.pwc.com/code-generation
FORGIE_SSO_TOKEN_URL=https://dev.packagepreparationprocess.mer.pwc.com/code-generation/api/token
FORGIE_SSO_AUTH_CHECK_URL=https://dev.packagepreparationprocess.mer.pwc.com/code-generation/api/auth-check
FORGIE_USER_LOGIN_STATE_ID=199b164e-8d42-fsbfehb3h6-ssasa
FORGIE_SSO_HASH=
FORGIE_TIMEOUT_SECONDS=120
FORGIE_AUTO_SELECT_ON_LOGIN=true
```

Electron loads these values from the root `.env` through `electron/launch.js`.
When the login service requires a `hash`, place the supplied value in
`FORGIE_SSO_HASH`; the app adds it to the login and token-poll URLs. Do not
invent a hash because it must match the login service.

For non-desktop development only, `FORGIE_ID_TOKEN` or `CUSTOM_LLM_API_KEY` can provide a token through the backend environment. Do not commit either value.

For a real local CPU test without an API key, install the optional local-model dependencies:

```powershell
pip install -r backend/requirements-local-transformers.txt
```

Then set `MODEL_PROVIDER=local_transformers`. The default local model is
`HuggingFaceTB/SmolVLM2-256M-Video-Instruct`, a small vision-language model suitable
for testing the real provider flow on CPU. It is useful for development validation,
but its audit quality is lower than a production-grade model. Keep
`LOCAL_TRANSFORMERS_TORCH_DTYPE=float32` when running it on CPU.

The first local-model audit downloads the model checkpoint. On a CPU-only laptop,
each screenshot audit may take around one minute. If the small model cannot return
valid report JSON, the app preserves its real visual observations, marks
`structured_output_valid: false`, and does not replace them with mock findings.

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

## Selecting Forgie Manually

Desktop SSO selects Forgie automatically. For a backend-only run with a token supplied through the environment, set:

```bash
MODEL_PROVIDER=forgie
```

## Backend API

`GET /api/health`

Returns service status.

`POST /api/audit-ui`

Accepts one UI source as uploaded `file` or `figma_url`, plus an optional `.docx` file as `rules_file`. It calls `UIAuditAgent` and returns structured audit JSON.

`GET /api/rules-template`

Downloads the standard UI audit rules Word template.

`GET /api/forgie/session`

Returns Forgie connection status without exposing the token.

`POST /api/forgie/session`

Stores an SSO token in backend process memory and selects Forgie.

`DELETE /api/forgie/session`

Clears the in-memory Forgie session and restores the previous provider.

The API is standalone and can later be called directly by Forgie, another service, or a different client.
