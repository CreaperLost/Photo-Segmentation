import json
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException

from app.models import Project, ProjectCreate


ROOT_DIR = Path(__file__).resolve().parents[1]
PROJECT_DIR = ROOT_DIR / "projects"


def ensure_project_dir() -> None:
    PROJECT_DIR.mkdir(parents=True, exist_ok=True)


def get_project_path(project_id: str) -> Path:
    ensure_project_dir()
    return PROJECT_DIR / f"{project_id}.json"


def create_project(project_create: ProjectCreate) -> Project:
    ensure_project_dir()

    project = Project(
        project_id=f"project_{uuid4().hex[:12]}",
        image_id=project_create.image_id,
        image_width=project_create.image_width,
        image_height=project_create.image_height,
        assets=[],
    )
    save_project(project.project_id, project)
    return project


def load_project(project_id: str) -> Project:
    path = get_project_path(project_id)

    if not path.exists():
        raise HTTPException(status_code=404, detail="Project not found")

    try:
        return Project.model_validate_json(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise HTTPException(status_code=500, detail="Project file could not be read") from exc


def save_project(project_id: str, project: Project) -> Project:
    if project.project_id != project_id:
        raise HTTPException(status_code=400, detail="Project id mismatch")

    path = get_project_path(project_id)

    try:
        path.write_text(
            json.dumps(project.model_dump(), indent=2),
            encoding="utf-8",
        )
    except OSError as exc:
        raise HTTPException(status_code=500, detail="Project file could not be saved") from exc

    return project
