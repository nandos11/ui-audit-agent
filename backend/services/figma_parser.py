import json
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List


class FigmaParseError(ValueError):
    pass


def parse_figma_json(file_path: str) -> Dict[str, Any]:
    path = Path(file_path)
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise FigmaParseError("The uploaded JSON file could not be parsed.") from exc

    return summarize_figma_data(data, source_type="figma_json", file_name=path.name)


def summarize_figma_data(
    data: Dict[str, Any],
    source_type: str = "figma_json",
    file_name: str | None = None,
) -> Dict[str, Any]:
    root = data.get("document", data)
    nodes: List[Dict[str, Any]] = []
    _walk_nodes(root, nodes, depth=0)

    text_layers = [node for node in nodes if node.get("type") == "TEXT"]
    frame_layers = [
        node for node in nodes if node.get("type") in {"FRAME", "COMPONENT", "INSTANCE"}
    ]
    colors = _collect_colors(nodes)
    button_like = [
        node
        for node in nodes
        if any(token in node.get("name", "").lower() for token in ["button", "cta", "submit"])
    ]

    return {
        "source_type": source_type,
        "file_name": file_name or data.get("name"),
        "node_count": len(nodes),
        "frame_names": [node.get("name") for node in frame_layers[:40] if node.get("name")],
        "text_layers": [
            {
                "name": node.get("name"),
                "characters": node.get("characters", "")[:240],
                "style": node.get("style", {}),
                "bounds": node.get("absoluteBoundingBox", {}),
            }
            for node in text_layers[:80]
        ],
        "colors": colors,
        "components_or_buttons": [
            {
                "name": node.get("name"),
                "type": node.get("type"),
                "bounds": node.get("absoluteBoundingBox", {}),
            }
            for node in button_like[:40]
        ],
        "layout_summary": _layout_summary(nodes),
        "layer_hierarchy": _compact_hierarchy(root),
    }


def _walk_nodes(node: Dict[str, Any], nodes: List[Dict[str, Any]], depth: int) -> None:
    if not isinstance(node, dict):
        return

    compact_node = {
        "id": node.get("id"),
        "name": node.get("name"),
        "type": node.get("type"),
        "characters": node.get("characters"),
        "style": node.get("style"),
        "fills": node.get("fills"),
        "strokes": node.get("strokes"),
        "absoluteBoundingBox": node.get("absoluteBoundingBox"),
        "depth": depth,
    }
    nodes.append(compact_node)

    for child in node.get("children", []) or []:
        _walk_nodes(child, nodes, depth + 1)


def _collect_colors(nodes: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    color_counter: Counter[str] = Counter()
    for node in nodes:
        for paint in (node.get("fills") or []) + (node.get("strokes") or []):
            if not isinstance(paint, dict) or paint.get("visible") is False:
                continue
            color = paint.get("color")
            if color:
                key = _rgba_to_hex(color, paint.get("opacity", 1))
                color_counter[key] += 1

    return [
        {"hex": color, "usage_count": count}
        for color, count in color_counter.most_common(20)
    ]


def _rgba_to_hex(color: Dict[str, float], opacity: float) -> str:
    r = round(color.get("r", 0) * 255)
    g = round(color.get("g", 0) * 255)
    b = round(color.get("b", 0) * 255)
    alpha = max(0, min(1, opacity if opacity is not None else color.get("a", 1)))
    if alpha < 1:
        return f"rgba({r}, {g}, {b}, {alpha:.2f})"
    return f"#{r:02X}{g:02X}{b:02X}"


def _layout_summary(nodes: List[Dict[str, Any]]) -> Dict[str, Any]:
    boxes = [node.get("absoluteBoundingBox") for node in nodes if node.get("absoluteBoundingBox")]
    widths = [round(box.get("width", 0)) for box in boxes if box.get("width")]
    heights = [round(box.get("height", 0)) for box in boxes if box.get("height")]
    types = Counter(node.get("type", "UNKNOWN") for node in nodes)

    return {
        "layer_types": dict(types.most_common()),
        "common_widths": Counter(widths).most_common(8),
        "common_heights": Counter(heights).most_common(8),
    }


def _compact_hierarchy(node: Dict[str, Any], depth: int = 0, max_depth: int = 4) -> Dict[str, Any]:
    item = {
        "name": node.get("name"),
        "type": node.get("type"),
    }
    if depth < max_depth:
        children = node.get("children", []) or []
        item["children"] = [
            _compact_hierarchy(child, depth + 1, max_depth) for child in children[:12]
        ]
    return item
