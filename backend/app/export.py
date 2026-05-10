import json
import re
from io import BytesIO
from pathlib import Path
from typing import Any

from fastapi import HTTPException
from PIL import Image

from app.image_store import get_image_path
from app.models import AssetBox, ExportResponse, ExportedAsset
from app.project_store import load_project


ROOT_DIR = Path(__file__).resolve().parents[1]
EXPORT_DIR = ROOT_DIR / "exports"
REMBG_MODEL = "bria-rmbg"
REMBG_REMOVE_MODES = {"rembg", "white_threshold", "corner_color"}
_rembg_session: Any | None = None


def ensure_export_dir(project_id: str, output_dir: str | None = None) -> Path:
    base_dir = Path(output_dir).expanduser() if output_dir else EXPORT_DIR
    destination = base_dir / project_id
    destination.mkdir(parents=True, exist_ok=True)
    return destination


def safe_filename(name: str, fallback: str) -> str:
    clean_name = re.sub(r"[^a-zA-Z0-9_-]+", "_", name.strip()).strip("_").lower()
    return clean_name or fallback


def crop_bounds(asset: AssetBox, image_width: int, image_height: int) -> tuple[int, int, int, int]:
    left = max(0, asset.x - asset.padding)
    top = max(0, asset.y - asset.padding)
    right = min(image_width, asset.x + asset.width + asset.padding)
    bottom = min(image_height, asset.y + asset.height + asset.padding)

    if right <= left or bottom <= top:
        raise HTTPException(status_code=400, detail=f"Asset '{asset.name}' has invalid crop bounds")

    return left, top, right, bottom


def get_rembg_session():
    global _rembg_session

    if _rembg_session is None:
        from rembg import new_session

        _rembg_session = new_session(REMBG_MODEL)

    return _rembg_session


def remove_background(image: Image.Image) -> Image.Image:
    from rembg import remove

    output = remove(image.convert("RGBA"), session=get_rembg_session())
    if isinstance(output, Image.Image):
        return output.convert("RGBA")

    return Image.open(BytesIO(output)).convert("RGBA")


def apply_background_mode(image: Image.Image, mode: str) -> Image.Image:
    if mode in REMBG_REMOVE_MODES:
        return remove_background(image)

    return image.convert("RGBA")


def export_project(project_id: str, output_dir: str | None = None) -> ExportResponse:
    project = load_project(project_id)
    source_path = get_image_path(project.image_id)
    export_dir = ensure_export_dir(project.project_id, output_dir)
    exported_assets: list[ExportedAsset] = []
    used_names: set[str] = set()

    try:
        with Image.open(source_path) as source_image:
            image = source_image.convert("RGBA")

            for index, asset in enumerate(project.assets, start=1):
                if not asset.enabled:
                    continue

                fallback_name = f"asset_{index:03d}"
                base_name = safe_filename(asset.name, fallback_name)
                file_stem = base_name
                suffix = 2

                while file_stem in used_names:
                    file_stem = f"{base_name}_{suffix}"
                    suffix += 1

                used_names.add(file_stem)

                bounds = crop_bounds(asset, image.width, image.height)
                crop = image.crop(bounds)
                crop = apply_background_mode(crop, asset.background_mode)
                output_file = f"{file_stem}.png"
                crop.save(export_dir / output_file, "PNG")

                exported_assets.append(
                    ExportedAsset(
                        name=file_stem,
                        file=output_file,
                        box=[asset.x, asset.y, asset.width, asset.height],
                        type=asset.type,
                    )
                )
    except OSError as exc:
        raise HTTPException(status_code=500, detail="Source image could not be exported") from exc

    manifest = {
        "project_id": project.project_id,
        "image_id": project.image_id,
        "assets": [asset.model_dump() for asset in exported_assets],
    }
    manifest_path = export_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    return ExportResponse(
        project_id=project.project_id,
        export_dir=str(export_dir),
        manifest_file=str(manifest_path),
        assets=exported_assets,
    )
