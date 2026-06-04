from io import BytesIO

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from backend.services.forgie_session import (
    clear_forgie_token,
    get_forgie_status,
    set_forgie_token,
)
from backend.services.figma_client import fetch_figma_screen
from backend.services.figma_parser import FigmaParseError, parse_figma_json, summarize_figma_data
from backend.services.model_providers.base_provider import ProviderRequestError
from backend.services.rules_document import (
    RulesDocumentError,
    build_rules_template,
    parse_rules_document,
)
from backend.services.ui_audit_agent import UIAuditAgent
from backend.utils.file_utils import (
    detect_input_type,
    save_upload_to_temp,
    supported_file_message,
)

router = APIRouter(prefix="/api", tags=["audit"])


class ForgieSessionRequest(BaseModel):
    token: str


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "UI Audit Agent API"}


@router.get("/forgie/session")
def forgie_session_status() -> dict:
    return get_forgie_status()


@router.post("/forgie/session")
def connect_forgie_session(request: ForgieSessionRequest) -> dict:
    try:
        set_forgie_token(request.token)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return get_forgie_status()


@router.delete("/forgie/session")
def disconnect_forgie_session() -> dict:
    clear_forgie_token()
    return get_forgie_status()


@router.post("/audit-ui")
def audit_ui(
    file: UploadFile | None = File(None),
    figma_url: str | None = Form(None),
    rules_file: UploadFile | None = File(None),
) -> dict:
    agent = UIAuditAgent()
    rules_text = ""
    rules_temp_dir = None

    if not file and not figma_url:
        raise HTTPException(
            status_code=400,
            detail="Choose a screenshot, paste a Figma screen link, or upload a Figma export.",
        )

    try:
        if rules_file:
            rules_path, rules_temp_dir = save_upload_to_temp(rules_file)
            rules_text = parse_rules_document(rules_path)

        if figma_url:
            figma_data = fetch_figma_screen(figma_url)
            metadata = summarize_figma_data(
                figma_data,
                source_type="figma_link",
                file_name=figma_data.get("name"),
            )
            return agent.audit_metadata(metadata, rules_text, input_type="figma_link")

        input_type = detect_input_type(file.filename or "", file.content_type)
        if input_type == "unsupported":
            raise HTTPException(status_code=400, detail=supported_file_message())

        if input_type == "figma_file_placeholder":
            return {
                "unsupported_fig_file": True,
                "message": (
                    "Direct .fig parsing is not implemented yet. "
                    "Upload a screenshot, paste a Figma screen link, or export Figma JSON."
                ),
            }

        temp_dir = None
        saved_path, temp_dir = save_upload_to_temp(file)
        try:
            if input_type == "screenshot":
                return agent.audit_screenshot(saved_path, rules_text)

            metadata = parse_figma_json(saved_path)
            return agent.audit_metadata(metadata, rules_text)
        finally:
            temp_dir.cleanup()
    except ProviderRequestError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except (FigmaParseError, RulesDocumentError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        if rules_temp_dir is not None:
            rules_temp_dir.cleanup()


@router.get("/rules-template")
def rules_template() -> StreamingResponse:
    return StreamingResponse(
        BytesIO(build_rules_template()),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": 'attachment; filename="ui-audit-rules-template.docx"'},
    )
