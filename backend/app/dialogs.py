from pathlib import Path
from tkinter import Tk, filedialog

from fastapi import HTTPException

from app.models import PickedFolder, PickedProject, Project


def _hidden_root() -> Tk:
    root = Tk()
    root.withdraw()
    root.attributes("-topmost", True)
    return root


def pick_output_folder() -> PickedFolder:
    root = _hidden_root()
    try:
        selected = filedialog.askdirectory(title="Select export output folder", mustexist=True)
    finally:
        root.destroy()

    if not selected:
        raise HTTPException(status_code=400, detail="No folder selected")

    return PickedFolder(path=selected)


def pick_project_file() -> PickedProject:
    root = _hidden_root()
    try:
        selected = filedialog.askopenfilename(
            title="Select project JSON",
            filetypes=[("Project JSON", "*.json"), ("All files", "*.*")],
        )
    finally:
        root.destroy()

    if not selected:
        raise HTTPException(status_code=400, detail="No project selected")

    path = Path(selected)
    try:
        project = Project.model_validate_json(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise HTTPException(status_code=400, detail="Selected file is not a valid project") from exc

    return PickedProject(path=str(path), project=project)
