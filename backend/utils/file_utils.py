import shutil
import tempfile
from pathlib import Path
from typing import Literal, Tuple

from fastapi import UploadFile


InputType = Literal["screenshot", "figma_json", "figma_file_placeholder", "unsupported"]

IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg"}
IMAGE_MIME_TYPES = {"image/png", "image/jpeg", "image/jpg"}
JSON_EXTENSIONS = {".json"}
FIG_EXTENSIONS = {".fig"}


def detect_input_type(filename: str, content_type: str | None = None) -> InputType:
    extension = Path(filename or "").suffix.lower()
    content_type = (content_type or "").lower()

    if extension in IMAGE_EXTENSIONS or content_type in IMAGE_MIME_TYPES:
        return "screenshot"
    if extension in JSON_EXTENSIONS or content_type == "application/json":
        return "figma_json"
    if extension in FIG_EXTENSIONS:
        return "figma_file_placeholder"
    return "unsupported"


def save_upload_to_temp(upload: UploadFile) -> Tuple[str, tempfile.TemporaryDirectory]:
    temp_dir = tempfile.TemporaryDirectory(prefix="ui-audit-agent-")
    safe_name = Path(upload.filename or "upload").name
    destination = Path(temp_dir.name) / safe_name

    with destination.open("wb") as output:
        shutil.copyfileobj(upload.file, output)

    return str(destination), temp_dir


def supported_file_message() -> str:
    return "Please upload a PNG, JPG, JPEG screenshot, a Figma-exported JSON file, or a .fig placeholder."
