from fastapi import APIRouter, File, HTTPException, UploadFile

from backend.services.figma_parser import FigmaParseError, parse_figma_json
from backend.services.ui_audit_agent import UIAuditAgent
from backend.utils.file_utils import (
    detect_input_type,
    save_upload_to_temp,
    supported_file_message,
)

router = APIRouter(prefix="/api", tags=["audit"])


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "UI Audit Agent API"}


@router.post("/audit-ui")
def audit_ui(file: UploadFile = File(...)) -> dict:
    input_type = detect_input_type(file.filename or "", file.content_type)
    agent = UIAuditAgent()

    if input_type == "unsupported":
        raise HTTPException(status_code=400, detail=supported_file_message())

    if input_type == "figma_file_placeholder":
        return {
            "unsupported_fig_file": True,
            "message": (
                "Direct .fig parsing is not implemented in this demo yet. "
                "Please upload a PNG/JPG screenshot or a Figma-exported JSON file."
            ),
        }

    temp_dir = None
    try:
        saved_path, temp_dir = save_upload_to_temp(file)
        if input_type == "screenshot":
            return agent.audit_screenshot(saved_path)

        metadata = parse_figma_json(saved_path)
        return agent.audit_metadata(metadata)
    except FigmaParseError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        if temp_dir is not None:
            temp_dir.cleanup()
