from __future__ import annotations

import base64
import os
import secrets
import time
from typing import Dict, TypedDict

from captcha.image import ImageCaptcha
from flask import Flask, jsonify, request
from flask_cors import CORS

CAPTCHA_LENGTH = int(os.getenv("CAPTCHA_LENGTH", "5"))
CAPTCHA_TTL_SECONDS = int(os.getenv("CAPTCHA_TTL_SECONDS", "300"))


class CaptchaEntry(TypedDict):
    text: str
    expires_at: float


app = Flask(__name__)
CORS(app)
image_captcha = ImageCaptcha()
captcha_store: Dict[str, CaptchaEntry] = {}


def _cleanup_expired() -> None:
    now = time.time()
    expired_ids = [captcha_id for captcha_id, entry in captcha_store.items() if entry["expires_at"] <= now]
    for captcha_id in expired_ids:
        captcha_store.pop(captcha_id, None)


def _generate_text(length: int = CAPTCHA_LENGTH) -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(secrets.choice(alphabet) for _ in range(length))


@app.get("/captcha/new")
def new_captcha():
    _cleanup_expired()
    captcha_text = _generate_text()
    captcha_id = secrets.token_urlsafe(16)

    image_bytes = image_captcha.generate(captcha_text).read()
    image_base64 = base64.b64encode(image_bytes).decode("utf-8")

    captcha_store[captcha_id] = {
        "text": captcha_text,
        "expires_at": time.time() + CAPTCHA_TTL_SECONDS,
    }

    return jsonify(
        {
            "captchaId": captcha_id,
            "imageData": f"data:image/png;base64,{image_base64}",
            "expiresIn": CAPTCHA_TTL_SECONDS,
        }
    )


@app.post("/captcha/verify")
def verify_captcha():
    _cleanup_expired()
    payload = request.get_json(silent=True) or {}
    captcha_id = str(payload.get("captchaId", "")).strip()
    captcha_answer = str(payload.get("captchaAnswer", "")).strip().upper()

    if not captcha_id or not captcha_answer:
        return jsonify({"valid": False, "message": "captchaId and captchaAnswer are required"}), 400

    entry = captcha_store.get(captcha_id)
    if not entry:
        return jsonify({"valid": False, "message": "Captcha has expired or is invalid"}), 400

    is_valid = entry["text"] == captcha_answer
    captcha_store.pop(captcha_id, None)

    if not is_valid:
        return jsonify({"valid": False, "message": "Captcha answer is incorrect"}), 400

    return jsonify({"valid": True})


@app.get("/health")
def health():
    return jsonify({"ok": True})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")))
