from fastapi import Body, FastAPI, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from app.dialogs import pick_output_folder, pick_project_file
from app.detection import detect_basic
from app.export import export_project
from app.image_store import get_image_path, save_upload
from app.models import DetectionRequest, DetectionResponse, ExportRequest, ExportResponse, OcrResponse, PickedFolder, PickedProject, Project, ProjectCreate
from app.ocr import detect_ocr
from app.project_store import create_project, load_project, save_project


app = FastAPI(title="Roblox Asset Extractor API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/images/upload")
async def upload_image(file: UploadFile) -> dict[str, str | int]:
    return await save_upload(file)


@app.get("/images/{image_id}")
def serve_image(image_id: str) -> FileResponse:
    return FileResponse(get_image_path(image_id))


@app.post("/projects")
def create_project_endpoint(project_create: ProjectCreate) -> Project:
    return create_project(project_create)


@app.get("/projects/{project_id}")
def get_project(project_id: str) -> Project:
    return load_project(project_id)


@app.put("/projects/{project_id}")
def update_project(project_id: str, project: Project) -> Project:
    return save_project(project_id, project)


@app.post("/projects/{project_id}/export")
def export_project_endpoint(
    project_id: str,
    export_request: ExportRequest = Body(default_factory=ExportRequest),
) -> ExportResponse:
    return export_project(project_id, export_request.output_dir)


@app.post("/folders/pick-output")
def pick_output_folder_endpoint() -> PickedFolder:
    return pick_output_folder()


@app.post("/projects/pick")
def pick_project_file_endpoint() -> PickedProject:
    return pick_project_file()


@app.post("/projects/{project_id}/detect/basic")
def detect_basic_endpoint(
    project_id: str,
    detection_request: DetectionRequest = Body(default_factory=DetectionRequest),
) -> DetectionResponse:
    return detect_basic(project_id, detection_request)


@app.post("/projects/{project_id}/ocr")
def detect_ocr_endpoint(project_id: str) -> OcrResponse:
    return detect_ocr(project_id)
