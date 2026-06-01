import json
import os
from pathlib import Path
from typing import Any, Dict

from .base_provider import BaseModelProvider


class LocalTransformersProvider(BaseModelProvider):
    """
    Optional temporary local Hugging Face Transformers provider.

    This provider runs the selected model on the user's machine and does not use
    a Hugging Face API key. It is still a temporary provider path; ForgieProvider
    remains the intended future integration point.
    """

    def __init__(self) -> None:
        self.model = os.getenv(
            "LOCAL_TRANSFORMERS_MODEL",
            os.getenv("HUGGINGFACE_MODEL", "Qwen/Qwen2.5-VL-7B-Instruct"),
        ).strip()
        self.task = os.getenv("LOCAL_TRANSFORMERS_TASK", "image-text-to-text").strip()
        self.max_new_tokens = int(os.getenv("LOCAL_TRANSFORMERS_MAX_NEW_TOKENS", "1800"))
        self.device = os.getenv("LOCAL_TRANSFORMERS_DEVICE", "").strip() or None
        self.torch_dtype = os.getenv("LOCAL_TRANSFORMERS_TORCH_DTYPE", "auto").strip()
        self._pipe = None

    def analyze_ui_screenshot(self, image_path: str, prompt: str) -> Dict[str, Any]:
        image_uri = Path(image_path).resolve().as_uri()
        messages = [
            {
                "role": "user",
                "content": [
                    {"type": "image", "url": image_uri},
                    {"type": "text", "text": prompt},
                ],
            }
        ]
        return self._run_pipeline(messages)

    def analyze_ui_metadata(self, metadata: Dict[str, Any], prompt: str) -> Dict[str, Any]:
        messages = [
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": f"{prompt}\n\nFigma metadata summary:\n{json.dumps(metadata, indent=2)}",
                    }
                ],
            }
        ]
        return self._run_pipeline(messages)

    def _run_pipeline(self, messages: list[Dict[str, Any]]) -> Dict[str, Any]:
        pipe = self._get_pipeline()
        try:
            output = pipe(
                text=messages,
                max_new_tokens=self.max_new_tokens,
                return_full_text=False,
            )
        except TypeError:
            output = pipe(text=messages, max_new_tokens=self.max_new_tokens)

        return {
            "raw_response": self._extract_text(output),
            "raw_provider_response": output,
            "provider": "local_transformers",
            "model": self.model,
        }

    def _get_pipeline(self):
        if self._pipe is not None:
            return self._pipe

        try:
            import torch
            from transformers import pipeline
        except ImportError as exc:
            raise RuntimeError(
                "Local Transformers provider requires optional dependencies. "
                "Install them with: pip install -r backend/requirements-local-transformers.txt"
            ) from exc

        allow_large_cpu_model = (
            os.getenv("LOCAL_TRANSFORMERS_ALLOW_LARGE_CPU_MODEL", "").strip().lower()
            in {"1", "true", "yes"}
        )
        is_large_model = any(size in self.model.lower() for size in ("7b", "14b", "32b", "72b"))
        if is_large_model and not torch.cuda.is_available() and not allow_large_cpu_model:
            raise RuntimeError(
                f"{self.model} is too slow to run locally on CPU. "
                "Use a GPU, choose a smaller local vision-language model, or set "
                "LOCAL_TRANSFORMERS_ALLOW_LARGE_CPU_MODEL=1 to force CPU loading."
            )

        kwargs: Dict[str, Any] = {
            "model": self.model,
            "torch_dtype": self.torch_dtype,
        }
        if self.device:
            kwargs["device"] = self.device

        self._pipe = pipeline(self.task, **kwargs)
        return self._pipe

    def _extract_text(self, output: Any) -> str:
        if isinstance(output, str):
            return output

        if isinstance(output, list) and all(isinstance(item, dict) for item in output):
            assistant_messages = [
                item
                for item in output
                if item.get("role") == "assistant"
            ]
            if assistant_messages:
                return self._extract_text(assistant_messages[-1].get("content", ""))

            content_parts = []
            for item in output:
                if "content" in item:
                    content_parts.append(self._extract_text(item["content"]))
            if content_parts:
                return "\n".join(part for part in content_parts if part)

        if isinstance(output, list) and output:
            first = output[0]
            if isinstance(first, dict):
                generated_text = first.get("generated_text") or first.get("text")
                if generated_text is not None:
                    return self._extract_text(generated_text)
                return json.dumps(first)
            return self._extract_text(first)

        if isinstance(output, dict):
            if "generated_text" in output:
                return self._extract_text(output["generated_text"])
            if "content" in output:
                return self._extract_text(output["content"])
            return json.dumps(output)

        return str(output)
