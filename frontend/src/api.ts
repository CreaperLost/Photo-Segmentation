import type { AssetBox } from "./types";

export type HealthResponse = {
  status: string;
};

export type UploadedImage = {
  image_id: string;
  filename: string;
  width: number;
  height: number;
};

export type Project = {
  project_id: string;
  image_id: string;
  image_width: number;
  image_height: number;
  assets: AssetBox[];
};

export type ExportedAsset = {
  name: string;
  file: string;
  box: number[];
  type: string;
};

export type ExportResponse = {
  project_id: string;
  export_dir: string;
  manifest_file: string;
  assets: ExportedAsset[];
};

export type PickedFolder = {
  path: string;
};

export type PickedProject = {
  path: string;
  project: Project;
};

export type DetectedAssetBox = AssetBox & {
  confidence: number;
  source: string;
};

export type DetectionResponse = {
  project_id: string;
  candidates: DetectedAssetBox[];
};

export type OcrTextBox = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
};

export type OcrResponse = {
  project_id: string;
  regions: OcrTextBox[];
};

export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch("/health");

  if (!response.ok) {
    throw new Error(`Backend health check failed: ${response.status}`);
  }

  return response.json() as Promise<HealthResponse>;
}

export async function uploadImage(file: File): Promise<UploadedImage> {
  const body = new FormData();
  body.append("file", file);

  const response = await fetch("/images/upload", {
    method: "POST",
    body
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Image upload failed: ${response.status}`);
  }

  return response.json() as Promise<UploadedImage>;
}

export function getImageUrl(imageId: string): string {
  return `/images/${imageId}`;
}

export async function createProject(image: UploadedImage): Promise<Project> {
  const response = await fetch("/projects", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      image_id: image.image_id,
      image_width: image.width,
      image_height: image.height
    })
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Project creation failed: ${response.status}`);
  }

  return response.json() as Promise<Project>;
}

export async function getProject(projectId: string): Promise<Project> {
  const response = await fetch(`/projects/${projectId}`);

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Project load failed: ${response.status}`);
  }

  return response.json() as Promise<Project>;
}

export async function saveProject(project: Project): Promise<Project> {
  const response = await fetch(`/projects/${project.project_id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(project)
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Project save failed: ${response.status}`);
  }

  return response.json() as Promise<Project>;
}

export async function exportProject(projectId: string, outputDir?: string): Promise<ExportResponse> {
  const response = await fetch(`/projects/${projectId}/export`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      output_dir: outputDir || null
    })
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Project export failed: ${response.status}`);
  }

  return response.json() as Promise<ExportResponse>;
}

export async function pickOutputFolder(): Promise<PickedFolder> {
  const response = await fetch("/folders/pick-output", {
    method: "POST"
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Folder picker failed: ${response.status}`);
  }

  return response.json() as Promise<PickedFolder>;
}

export async function pickProjectFile(): Promise<PickedProject> {
  const response = await fetch("/projects/pick", {
    method: "POST"
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Project picker failed: ${response.status}`);
  }

  return response.json() as Promise<PickedProject>;
}

export type DetectionOptions = {
  padding: number;
  merge_iou_threshold: number;
  merge_distance: number;
};

export async function detectBasic(projectId: string, options: DetectionOptions): Promise<DetectionResponse> {
  const response = await fetch(`/projects/${projectId}/detect/basic`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(options)
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Basic detection failed: ${response.status}`);
  }

  return response.json() as Promise<DetectionResponse>;
}

export async function detectOcr(projectId: string): Promise<OcrResponse> {
  const response = await fetch(`/projects/${projectId}/ocr`, {
    method: "POST"
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `OCR failed: ${response.status}`);
  }

  return response.json() as Promise<OcrResponse>;
}
