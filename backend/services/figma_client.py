import os
import re
from typing import Any, Dict
from urllib.parse import parse_qs, unquote, urlparse

import requests

from backend.services.figma_parser import FigmaParseError


FIGMA_URL_PATTERN = re.compile(r"^/(?:file|design|proto)/([^/]+)")


def fetch_figma_screen(figma_url: str) -> Dict[str, Any]:
    file_key, node_id = parse_figma_url(figma_url)
    token = os.getenv("FIGMA_ACCESS_TOKEN", "").strip()
    if not token:
        raise FigmaParseError(
            "A Figma link requires FIGMA_ACCESS_TOKEN in the .env file. "
            "Create a Figma personal access token, add it to .env, and restart the app."
        )

    endpoint = f"https://api.figma.com/v1/files/{file_key}/nodes"
    try:
        response = requests.get(
            endpoint,
            headers={"X-Figma-Token": token},
            params={"ids": node_id},
            timeout=30,
        )
    except requests.RequestException as exc:
        raise FigmaParseError("The app could not connect to Figma.") from exc

    if response.status_code == 403:
        raise FigmaParseError("Figma denied access. Check the token and file permissions.")
    if response.status_code == 404:
        raise FigmaParseError("The Figma file or selected screen could not be found.")
    if not response.ok:
        raise FigmaParseError(f"Figma returned an error ({response.status_code}).")

    payload = response.json()
    node = payload.get("nodes", {}).get(node_id)
    if not node:
        raise FigmaParseError("The selected node was not found in the Figma response.")

    return {
        "name": payload.get("name"),
        "document": node.get("document", node),
        "source_type": "figma_link",
        "figma_url": figma_url,
        "node_id": node_id,
    }


def parse_figma_url(figma_url: str) -> tuple[str, str]:
    parsed = urlparse(figma_url.strip())
    if parsed.netloc.lower() not in {"figma.com", "www.figma.com"}:
        raise FigmaParseError("Enter a valid figma.com screen link.")

    match = FIGMA_URL_PATTERN.match(parsed.path)
    if not match:
        raise FigmaParseError("The Figma link does not contain a valid file key.")

    query = parse_qs(parsed.query)
    raw_node_id = query.get("node-id", [""])[0]
    if not raw_node_id:
        raise FigmaParseError(
            "The Figma link must point to a specific screen or frame and include node-id."
        )

    node_id = unquote(raw_node_id).replace("-", ":")
    return match.group(1), node_id
