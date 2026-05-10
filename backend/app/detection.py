from __future__ import annotations

import cv2
import numpy as np
from fastapi import HTTPException

from app.image_store import get_image_path
from app.models import DetectedAssetBox, DetectionRequest, DetectionResponse
from app.project_store import load_project


MAX_DETECTION_SIZE = 1400
MIN_BOX_SIZE = 30
MAX_IMAGE_COVERAGE = 0.95

type BoxTuple = tuple[int, int, int, int]


def _load_image(project_id: str) -> tuple[np.ndarray, float]:
    project = load_project(project_id)
    image_path = get_image_path(project.image_id)
    image = cv2.imread(str(image_path), cv2.IMREAD_COLOR)

    if image is None:
        raise HTTPException(status_code=500, detail="Source image could not be read")

    height, width = image.shape[:2]
    longest_side = max(width, height)

    if longest_side <= MAX_DETECTION_SIZE:
        return image, 1.0

    scale = MAX_DETECTION_SIZE / longest_side
    resized = cv2.resize(image, (round(width * scale), round(height * scale)), interpolation=cv2.INTER_AREA)
    return resized, scale


def _foreground_mask(image: np.ndarray) -> np.ndarray:
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)

    edges = cv2.Canny(blurred, 40, 120)
    _, otsu = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)

    mask = cv2.bitwise_or(edges, otsu)
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel, iterations=1)
    mask = cv2.dilate(mask, kernel, iterations=1)
    return mask


def _is_valid_box(x: int, y: int, width: int, height: int, image_width: int, image_height: int) -> bool:
    if width < MIN_BOX_SIZE or height < MIN_BOX_SIZE:
        return False

    if width * height > image_width * image_height * MAX_IMAGE_COVERAGE:
        return False

    return True


def _clamp_box(box: BoxTuple, image_width: int, image_height: int) -> BoxTuple:
    x, y, width, height = box
    left = max(0, x)
    top = max(0, y)
    right = min(image_width, x + width)
    bottom = min(image_height, y + height)
    return left, top, max(0, right - left), max(0, bottom - top)


def _expand_box(box: BoxTuple, padding: int, image_width: int, image_height: int) -> BoxTuple:
    x, y, width, height = box
    return _clamp_box((x - padding, y - padding, width + padding * 2, height + padding * 2), image_width, image_height)


def _union_box(first: BoxTuple, second: BoxTuple) -> BoxTuple:
    first_x, first_y, first_width, first_height = first
    second_x, second_y, second_width, second_height = second
    left = min(first_x, second_x)
    top = min(first_y, second_y)
    right = max(first_x + first_width, second_x + second_width)
    bottom = max(first_y + first_height, second_y + second_height)
    return left, top, right - left, bottom - top


def _iou(first: BoxTuple, second: BoxTuple) -> float:
    first_x, first_y, first_width, first_height = first
    second_x, second_y, second_width, second_height = second
    intersection_left = max(first_x, second_x)
    intersection_top = max(first_y, second_y)
    intersection_right = min(first_x + first_width, second_x + second_width)
    intersection_bottom = min(first_y + first_height, second_y + second_height)
    intersection_width = max(0, intersection_right - intersection_left)
    intersection_height = max(0, intersection_bottom - intersection_top)
    intersection_area = intersection_width * intersection_height

    if intersection_area == 0:
        return 0

    first_area = first_width * first_height
    second_area = second_width * second_height
    return intersection_area / max(1, first_area + second_area - intersection_area)


def _distance(first: BoxTuple, second: BoxTuple) -> int:
    first_x, first_y, first_width, first_height = first
    second_x, second_y, second_width, second_height = second
    horizontal_gap = max(second_x - (first_x + first_width), first_x - (second_x + second_width), 0)
    vertical_gap = max(second_y - (first_y + first_height), first_y - (second_y + second_height), 0)
    return max(horizontal_gap, vertical_gap)


def _should_merge(first: BoxTuple, second: BoxTuple, options: DetectionRequest) -> bool:
    close_enough = options.merge_distance > 0 and _distance(first, second) <= options.merge_distance
    overlaps_enough = options.merge_iou_threshold < 1 and _iou(first, second) >= options.merge_iou_threshold
    return overlaps_enough or close_enough


def _merge_boxes(boxes: list[BoxTuple], options: DetectionRequest) -> list[BoxTuple]:
    merged = boxes[:]
    changed = True

    while changed:
        changed = False
        next_boxes: list[BoxTuple] = []
        consumed = [False] * len(merged)

        for index, box in enumerate(merged):
            if consumed[index]:
                continue

            current = box
            consumed[index] = True

            for other_index in range(index + 1, len(merged)):
                if consumed[other_index]:
                    continue

                if _should_merge(current, merged[other_index], options):
                    current = _union_box(current, merged[other_index])
                    consumed[other_index] = True
                    changed = True

            next_boxes.append(current)

        merged = next_boxes

    return merged


def _sort_boxes(boxes: list[BoxTuple]) -> list[BoxTuple]:
    if not boxes:
        return []

    median_height = sorted(box[3] for box in boxes)[len(boxes) // 2]
    row_height = max(MIN_BOX_SIZE, median_height)
    return sorted(boxes, key=lambda box: (round(box[1] / row_height), box[0]))


def detect_basic(project_id: str, options: DetectionRequest | None = None) -> DetectionResponse:
    options = options or DetectionRequest()
    project = load_project(project_id)
    image, scale = _load_image(project_id)
    image_height, image_width = image.shape[:2]
    mask = _foreground_mask(image)
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes: list[BoxTuple] = []
    confidence_by_box: dict[BoxTuple, float] = {}

    for contour in contours:
        x, y, width, height = cv2.boundingRect(contour)

        if not _is_valid_box(x, y, width, height, image_width, image_height):
            continue

        original_x = round(x / scale)
        original_y = round(y / scale)
        original_width = round(width / scale)
        original_height = round(height / scale)
        confidence = min(0.95, max(0.35, cv2.contourArea(contour) / max(1, width * height)))
        box = _clamp_box((original_x, original_y, original_width, original_height), project.image_width, project.image_height)

        if _is_valid_box(box[0], box[1], box[2], box[3], project.image_width, project.image_height):
            boxes.append(box)
            confidence_by_box[box] = round(float(confidence), 2)

    boxes = [_expand_box(box, options.padding, project.image_width, project.image_height) for box in boxes]
    boxes = _merge_boxes(boxes, options)
    boxes = [
        box
        for box in boxes
        if _is_valid_box(box[0], box[1], box[2], box[3], project.image_width, project.image_height)
    ]
    boxes = _sort_boxes(boxes)

    candidates: list[DetectedAssetBox] = []
    for index, box in enumerate(boxes, start=1):
        overlapping_confidences = [
            confidence
            for source_box, confidence in confidence_by_box.items()
            if _iou(source_box, box) > 0 or _distance(source_box, box) <= max(1, options.merge_distance)
        ]
        confidence = max(overlapping_confidences, default=0.5)
        x, y, width, height = box

        candidates.append(
            DetectedAssetBox(
                id=f"detected_{index:03d}",
                name=f"asset_{index:03d}",
                type="unknown",
                x=x,
                y=y,
                width=width,
                height=height,
                padding=0,
                background_mode="rembg",
                enabled=True,
                confidence=confidence,
                source="opencv",
            )
        )

    return DetectionResponse(project_id=project.project_id, candidates=candidates)
