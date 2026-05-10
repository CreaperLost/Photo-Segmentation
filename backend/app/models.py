from pydantic import BaseModel, Field


class AssetBox(BaseModel):
    id: str
    name: str
    type: str = "unknown"
    x: int = Field(ge=0)
    y: int = Field(ge=0)
    width: int = Field(gt=0)
    height: int = Field(gt=0)
    padding: int = Field(default=0, ge=0)
    background_mode: str = "rembg"
    enabled: bool = True


class ProjectCreate(BaseModel):
    image_id: str
    image_width: int = Field(gt=0)
    image_height: int = Field(gt=0)


class Project(BaseModel):
    project_id: str
    image_id: str
    image_width: int = Field(gt=0)
    image_height: int = Field(gt=0)
    assets: list[AssetBox] = Field(default_factory=list)


class ExportedAsset(BaseModel):
    name: str
    file: str
    box: list[int]
    type: str


class ExportResponse(BaseModel):
    project_id: str
    export_dir: str
    manifest_file: str
    assets: list[ExportedAsset]


class ExportRequest(BaseModel):
    output_dir: str | None = None


class PickedFolder(BaseModel):
    path: str


class PickedProject(BaseModel):
    path: str
    project: Project


class DetectedAssetBox(AssetBox):
    confidence: float = Field(ge=0, le=1)
    source: str = "opencv"


class DetectionRequest(BaseModel):
    padding: int = Field(default=0, ge=0, le=128)
    merge_iou_threshold: float = Field(default=0.65, ge=0, le=1)
    merge_distance: int = Field(default=0, ge=0, le=128)


class DetectionResponse(BaseModel):
    project_id: str
    candidates: list[DetectedAssetBox]


class OcrTextBox(BaseModel):
    text: str
    x: int = Field(ge=0)
    y: int = Field(ge=0)
    width: int = Field(gt=0)
    height: int = Field(gt=0)
    confidence: float = Field(ge=0, le=1)


class OcrResponse(BaseModel):
    project_id: str
    regions: list[OcrTextBox]
