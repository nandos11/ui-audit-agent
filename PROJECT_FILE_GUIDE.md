# UI Audit Agent Project File Guide

This document explains what each project-owned file does, how it is used, and how
the main parts of the application communicate. Generated folders such as
`node_modules/`, `.venv/`, and `frontend/dist/` are intentionally excluded.

## How The Application Works

The application has four main layers:

1. **Electron desktop shell** opens the application as a desktop window.
2. **React frontend** collects the UI source and optional rules document, then
   displays the audit report.
3. **FastAPI backend** validates uploads, parses Figma data and Word rules, and
   calls the audit agent.
4. **Model provider layer** sends the audit request to the selected model. It
   currently supports a small local Transformers model, Hugging Face, and a
   real PwC Forgie chat-proxy integration.

### Forgie SSO And Audit Flow

```text
Electron frontend starts
-> frontend/src/components/ForgieConnection.jsx
-> electron/preload.js
-> electron/sso.js generates a userLoginStateId
-> electron/sso.js opens the PwC login URL with userLoginStateId
-> PwC page shows its email sign-in popup
-> electron/sso.js polls the token endpoint for idToken or token
-> POST /api/forgie/session stores it in FastAPI process memory
-> ForgieProvider sends Bearer-authenticated /chat/completions requests
```

### Screenshot Audit Flow

```text
User selects screenshot and optional rules document
-> frontend/src/App.jsx
-> frontend/src/services/auditApi.js
-> POST /api/audit-ui
-> backend/routes/audit_routes.py
-> backend/services/rules_document.py
-> backend/services/ui_audit_agent.py
-> backend/services/model_providers/provider_factory.py
-> selected model provider
-> backend/models/audit_schema.py validation
-> frontend/src/components/AuditReport.jsx
```

### Figma Link Audit Flow

```text
User pastes a Figma screen link
-> POST /api/audit-ui
-> backend/services/figma_client.py fetches the selected node
-> backend/services/figma_parser.py creates a compact metadata summary
-> UIAuditAgent sends the metadata to the selected model provider
-> structured audit report returns to the frontend
```

## Root Files

### `.env.example`

Example environment configuration that can safely be committed to GitHub. Users
copy it to `.env` and add local settings or private credentials.

Important settings:

- `MODEL_PROVIDER`: selects `huggingface`, `local_transformers`, or `forgie`.
- `HUGGINGFACE_API_KEY`: optional Hugging Face API credential.
- `FIGMA_ACCESS_TOKEN`: required when auditing a Figma screen link.
- `FORGIE_PROXY_URL`: base URL for the OpenAI-compatible Forgie proxy.
- `FORGIE_MODEL`: model name sent to the proxy.
- `FORGIE_SSO_LOGIN_URL`: browser SSO entry point used by Electron.
- `FORGIE_SSO_MODE`: defaults to `user_login_state`; set `callback_port` for the local callback flow.
- `FORGIE_SSO_TOKEN_URL`: endpoint Electron polls after opening the browser.
- `FORGIE_SSO_AUTH_CHECK_URL`: validates an existing token before reuse.
- `FORGIE_SSO_STATE_PARAM`: query parameter name, normally `userLoginStateId`.
- `FORGIE_USER_LOGIN_STATE_ID`: optional fixed state ID. Leave empty to generate one per login.
- `LOCAL_TRANSFORMERS_MODEL`: selects the local model.
- `LOCAL_TRANSFORMERS_TORCH_DTYPE`: controls local model precision.

The real `.env` file is private and ignored by Git.

### `.gitignore`

Prevents private or generated files from being committed. It excludes `.env`,
virtual environments, dependency folders, logs, builds, and `node_modules.zip`.

### `README.md`

Main setup and usage guide. It explains installation, running the app, supported
inputs, rules documents, model providers, and backend API endpoints.

### `PROJECT_FILE_GUIDE.md`

This file. It is the detailed architecture and file reference for developers.

### `package.json`

Root Node.js project configuration. It defines the Electron entry point, the
frontend workspace, development dependencies, and commands used to run the app.

Important commands:

- `npm run dev`: starts backend, frontend, and Electron together.
- `npm run backend`: starts FastAPI with Uvicorn.
- `npm run frontend`: starts the Vite frontend.
- `npm run electron:dev`: waits for services and opens Electron.
- `npm run build`: creates a production frontend build.

### `package-lock.json`

Locks exact Node.js dependency versions so installations are consistent across
machines. It is generated and updated by `npm install`.

## Electron Desktop Shell

### `electron/main.js`

Electron's main process. It creates the desktop window, sets its dimensions and
security options, removes the default menu, and loads either:

- the Vite development URL during development, or
- the built frontend files in production.

External links are opened in the user's normal browser.

It also registers the SSO IPC handlers and clears the in-memory SSO token when
the desktop app exits.

### `electron/launch.js`

Starts Electron safely. It removes `ELECTRON_RUN_AS_NODE`, which can prevent
Electron from opening correctly on some Windows machines. It also sets the
development frontend URL when running in dev mode and loads root `.env` values
before launching Electron.

### `electron/preload.js`

Provides a small, secure bridge between Electron and the frontend through
`window.uiAuditAgent`. It exposes login, token restoration, and logout commands
without giving the frontend direct Node.js access.

### `electron/sso.js`

Implements the PwC browser SSO flow. By default it generates a
`userLoginStateId`, opens the configured login URL with that query parameter,
polls the token endpoint, prefers `idToken`, falls back to `token`, checks JWT
expiry, and keeps the token only in Electron memory. It also keeps a
`callback_port` mode for the local callback-server variant.

## Backend Application

### `backend/__init__.py`

Marks `backend` as a Python package.

### `backend/main.py`

Creates the FastAPI application, loads `.env`, configures CORS, and registers the
audit routes. Uvicorn starts the backend from `backend.main:app`.

### `backend/requirements.txt`

Lists the core backend dependencies, including FastAPI, Uvicorn, Pydantic,
Requests, multipart upload support, and dotenv.

### `backend/requirements-local-transformers.txt`

Lists optional dependencies required for real local-model inference. It pins a
compatible Transformers version and includes Torch, Torchvision, Pillow,
Accelerate, and related model-processing packages.

## Backend Routes

### `backend/routes/__init__.py`

Marks the routes directory as a Python package.

### `backend/routes/audit_routes.py`

Defines the backend's public API endpoints:

- `GET /api/health`: confirms the backend is running.
- `POST /api/audit-ui`: accepts one UI source and an optional rules document.
- `GET /api/rules-template`: downloads the standard Word rules template.
- `GET /api/forgie/session`: returns safe connection status.
- `POST /api/forgie/session`: stores the SSO token in process memory.
- `DELETE /api/forgie/session`: clears the Forgie session.

This file coordinates uploads and services. It does not contain model-specific
logic.

## Backend Models

### `backend/models/__init__.py`

Marks the models directory as a Python package.

### `backend/models/audit_schema.py`

Defines the Pydantic response schema used by the backend and frontend. It
validates scores, issue categories, severity levels, report sections, provider
metadata, and agent metadata.

Important metadata fields:

- `mock_mode`: true only when model inference fails.
- `custom_rules_applied`: shows whether a Word rules document was used.
- `structured_output_valid`: shows whether the model returned the requested JSON
  format.

## Backend Services

### `backend/services/__init__.py`

Marks the services directory as a Python package.

### `backend/services/ui_audit_agent.py`

The central audit orchestration service. It:

- defines the standard UI/UX audit prompt,
- adds uploaded team rules to the prompt,
- asks the provider factory for the active model provider,
- sends screenshots or metadata to that provider,
- parses and validates model responses,
- preserves real unstructured output from small models, and
- generates mock output only if model inference fails.

This service depends on the generic provider interface and does not directly
depend on Hugging Face, local Transformers, or Forgie. Actionable Forgie
authentication and proxy errors are returned to the frontend instead of being
replaced with mock results.

### `backend/services/forgie_session.py`

Keeps the Forgie SSO token and decoded expiration time in FastAPI process
memory. Connecting automatically selects Forgie by default; disconnecting
restores the previously selected provider. It never returns the token in status
responses.

### `backend/services/figma_client.py`

Handles Figma screen links. It validates the URL, extracts the file key and
`node-id`, calls the Figma REST API using `FIGMA_ACCESS_TOKEN`, and returns the
selected Figma node.

### `backend/services/figma_parser.py`

Converts Figma-exported JSON or Figma API data into a compact summary suitable
for a model prompt. It extracts layers, frames, text, colors, button-like
components, dimensions, and a simplified hierarchy.

### `backend/services/rules_document.py`

Handles team audit rules in Word `.docx` format. It:

- extracts readable text from an uploaded Word document,
- validates that the document contains rules, and
- generates the downloadable standard rules template.

It creates and reads `.docx` files using the standard ZIP/XML document format.

### `backend/services/report_exporter.py`

Converts an audit result dictionary into Markdown. This is a reusable backend
export helper. The current frontend also has its own browser-side JSON and
Markdown export implementation.

## Model Provider Layer

### `backend/services/model_providers/__init__.py`

Marks the model providers directory as a Python package.

### `backend/services/model_providers/base_provider.py`

Defines the interface every model provider must implement:

- `analyze_ui_screenshot`
- `analyze_ui_metadata`

Because the audit agent depends on this interface, providers can be replaced
without rewriting the rest of the application.

It also defines provider request and authentication errors that routes can show
to users without hiding them behind mock audit data.

### `backend/services/model_providers/provider_factory.py`

Reads `MODEL_PROVIDER` from `.env` and creates the correct provider:

- `huggingface` creates `HuggingFaceProvider`.
- `local_transformers` creates `LocalTransformersProvider`.
- `forgie` creates `ForgieProvider`.

This is the only place that decides which provider is active.

### `backend/services/model_providers/local_transformers_provider.py`

Runs a model directly on the user's computer using Hugging Face Transformers.
It currently supports the small
`HuggingFaceTB/SmolVLM2-256M-Video-Instruct` model for real CPU testing.

It loads the model only when first needed, passes screenshot paths or Figma
metadata to the model, and returns the real model response to `UIAuditAgent`.

### `backend/services/model_providers/huggingface_provider.py`

Sends screenshots or metadata to the Hugging Face Inference API. It requires
`HUGGINGFACE_API_KEY`. This provider is a temporary remote-model option.

### `backend/services/model_providers/forgie_provider.py`

Calls the PwC Forgie OpenAI-compatible `/chat/completions` endpoint using the
in-memory SSO token as a Bearer token. Metadata audits use text messages.
Screenshot audits use the standard OpenAI `image_url` data-URL format. It
parses chat completion content and returns clear authentication, proxy, and
unsupported-vision errors.

## Backend Utilities

### `backend/utils/__init__.py`

Marks the utilities directory as a Python package.

### `backend/utils/file_utils.py`

Contains shared upload helpers. It detects whether a file is a screenshot,
Figma JSON, `.fig` placeholder, or unsupported input. It also saves uploaded
files into temporary directories and provides user-friendly file type messages.

## Frontend Configuration

### `frontend/package.json`

Defines frontend dependencies and Vite commands. The main dependencies are
React, React DOM, Vite, and Lucide icons.

### `frontend/index.html`

HTML entry page used by Vite. It provides the root DOM element where React
mounts the application.

### `frontend/vite.config.js`

Configures Vite and the React plugin.

### `frontend/tailwind.config.js`

Defines Tailwind's source paths, application colors, and shared shadow tokens.

### `frontend/postcss.config.js`

Configures PostCSS to process Tailwind CSS and automatically add browser vendor
prefixes.

## Frontend Entry And Layout

### `frontend/src/main.jsx`

Frontend JavaScript entry point. It mounts `App` into the root element and loads
the global stylesheet.

### `frontend/src/App.jsx`

Main frontend controller and layout. It manages:

- workspace home and UI Audit views,
- sidebar navigation,
- selected input type,
- screenshot or Figma input state,
- optional rules document state,
- loading and error states,
- API requests, and
- returned audit results.

Future tools such as Market Research and UI Design are listed here but currently
disabled.

### `frontend/src/styles/index.css`

Global styles and reusable Tailwind component classes. It defines panels,
buttons, navigation items, source tabs, inputs, the sidebar, and workspace cards.

## Frontend API Service

### `frontend/src/services/auditApi.js`

Contains all frontend-to-backend requests. It:

- sends audit sources and rules using multipart form data,
- reads backend errors,
- downloads the Word rules template, and
- connects, checks, and disconnects the backend Forgie session, and
- provides the configured API base URL.

Keeping requests here prevents UI components from duplicating fetch logic.

## Frontend Components

### `frontend/src/components/WorkspaceHome.jsx`

Displays the UI/UX team workspace home page and tool cards. UI Audit is active;
Market Research, UI Design, and Design Assistant are marked as coming soon.

### `frontend/src/components/ForgieConnection.jsx`

Shows Forgie connection status in the sidebar. In Electron it starts PwC SSO
automatically when the frontend loads, sends the returned token to FastAPI
process memory, restores the session after frontend reloads, and disconnects
both Electron and FastAPI sessions. The button can retry a failed automatic
login.

### `frontend/src/components/UploadPanel.jsx`

Controls the first audit step. It lets the user choose one source type:

- screenshot,
- Figma screen link, or
- Figma JSON/FIG export.

It validates selected files and shows basic source details.

### `frontend/src/components/RulesDocumentPanel.jsx`

Controls the optional team rules step. It uploads a Word `.docx` file, removes a
selected rules file, and downloads the approved rules template from the backend.

### `frontend/src/components/ScreenshotPreview.jsx`

Displays a preview of the selected screenshot, Figma export, or Figma link before
the audit runs.

### `frontend/src/components/AuditReport.jsx`

Coordinates the complete report view. It shows model status notices, score,
summary, provider metadata, strengths, weaknesses, issues, recommendations, and
browser-side JSON/Markdown export buttons.

### `frontend/src/components/MockModeNotice.jsx`

Shows an alert when inference failed and the backend returned mock audit data.

### `frontend/src/components/ScoreCard.jsx`

Displays the overall score and score progress bar.

### `frontend/src/components/StrengthsWeaknesses.jsx`

Displays the strengths and weaknesses lists in separate panels.

### `frontend/src/components/IssuesTable.jsx`

Displays prioritized issues in a responsive table with category, severity,
explanation, and recommendation.

### `frontend/src/components/RecommendationsPanel.jsx`

Displays the final recommendations returned by the audit.

## Files And Folders Not Committed

These files are created locally and are intentionally excluded from GitHub:

- `.env`: private environment values and credentials.
- `.venv/`: local Python virtual environment.
- `node_modules/`: installed Node.js packages.
- `node_modules.zip`: generated dependency archive.
- `frontend/dist/`: production frontend build.
- `*.log`: runtime logs.

## Where To Make Common Changes

| Goal | Main file |
| --- | --- |
| Change the audit prompt | `backend/services/ui_audit_agent.py` |
| Add a new report field | `backend/models/audit_schema.py`, then frontend report components |
| Add a new API endpoint | `backend/routes/audit_routes.py` |
| Change the active model | `.env` |
| Add a new model provider | `backend/services/model_providers/` and `provider_factory.py` |
| Change Forgie proxy behavior | `backend/services/model_providers/forgie_provider.py` |
| Change Forgie SSO behavior | `electron/sso.js`, `backend/services/forgie_session.py` |
| Change Figma parsing | `backend/services/figma_parser.py` |
| Change Word rules handling | `backend/services/rules_document.py` |
| Add a new workspace tool | `frontend/src/App.jsx` and a new frontend component |
| Change global visual styles | `frontend/src/styles/index.css` and `frontend/tailwind.config.js` |
| Change audit request behavior | `frontend/src/services/auditApi.js` and `backend/routes/audit_routes.py` |
