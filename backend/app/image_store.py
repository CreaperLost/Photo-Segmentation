from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError


ROOT_DIR = Path(__file__).resolve().parents[1]
UPLOAD_DIR = ROOT_DIR / "uploads"
ALLOWED_CONTENT_TYPES = {"image/png", "image/jpeg", "image/webp", "application/octet-stream"}
ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}


def ensure_upload_dir() -> None:
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def get_image_path(image_id: str) -> Path:
    ensure_upload_dir()

    matches = list(UPLOAD_DIR.glob(f"{image_id}.*"))
    if not matches:
        raise HTTPException(status_code=404, detail="Image not found")

    return matches[0]


async def save_upload(file: UploadFile) -> dict[str, str | int]:
    ensure_upload_dir()

    if file.content_type and file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(status_code=400, detail="Only PNG, JPG, and WebP images are supported")

    original_name = Path(file.filename or "uploaded-image").name
    suffix = Path(original_name).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Unsupported image file extension")

    image_id = uuid4().hex
    destination = UPLOAD_DIR / f"{image_id}{suffix}"
    contents = await file.read()

    if not contents:
        raise HTTPException(status_code=400, detail="Uploaded image is empty")

    destination.write_bytes(contents)

    try:
        with Image.open(destination) as image:
            width, height = image.size
            image.verify()
    except (OSError, UnidentifiedImageError) as exc:
        destination.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid image") from exc

    return {
        "image_id": image_id,
        "filename": original_name,
        "width": width,
        "height": height,
    }
