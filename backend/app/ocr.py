from __future__ import annotations

from functools import lru_cache

import cv2
from fastapi import HTTPException

from app.image_store import get_image_path
from app.models import OcrResponse, OcrTextBox
from app.project_store import load_project


MAX_OCR_SIZE = 1600


@lru_cache(maxsize=1)
def _reader():
    try:
        import easyocr
    except ImportError as exc:
        raise HTTPException(
            status_code=503,
            detail="EasyOCR is not installed. Run backend pip install -r requirements.txt, then try OCR again.",
        ) from exc

    return easyocr.Reader(["en"], gpu=False, verbose=False)


def _load_image(project_id: str):
    project = load_project(project_id)
    image_path = get_image_path(project.image_id)
    image = cv2.imread(str(image_path), cv2.IMREAD_COLOR)

    if image is None:
        raise HTTPException(status_code=500, detail="Source image could not be read")

    height, width = image.shape[:2]
    longest_side = max(width, height)

    if longest_side <= MAX_OCR_SIZE:
        return project, image, 1.0

    scale = MAX_OCR_SIZE / longest_side
    resized = cv2.resize(image, (round(width * scale), round(height * scale)), interpolation=cv2.INTER_AREA)
    return project, resized, scale


def detect_ocr(project_id: str) -> OcrResponse:
    project, image, scale = _load_image(project_id)

    try:
        results = _reader().readtext(image)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"OCR failed: {exc}") from exc

    regions: list[OcrTextBox] = []
    for box, text, confidence in results:
        if not text.strip():
            continue

        xs = [point[0] for point in box]
        ys = [point[1] for point in box]
        left = round(min(xs) / scale)
        top = round(min(ys) / scale)
        right = round(max(xs) / scale)
        bottom = round(max(ys) / scale)
        width = max(1, right - left)
        height = max(1, bottom - top)

        regions.append(
            OcrTextBox(
                text=text.strip(),
                x=max(0, left),
                y=max(0, top),
                width=min(project.image_width - left, width),
                height=min(project.image_height - top, height),
                confidence=round(float(confidence), 2),
            )
        )

    regions.sort(key=lambda region: (region.y, region.x))
    return OcrResponse(project_id=project.project_id, regions=regions)
