import { type ChangeEvent, useEffect, useState } from "react";
import {
  createProject,
  detectBasic,
  detectOcr,
  exportProject,
  type ExportResponse,
  getHealth,
  getImageUrl,
  getProject,
  type OcrTextBox,
  pickOutputFolder,
  pickProjectFile,
  type Project,
  saveProject,
  type UploadedImage,
  uploadImage
} from "./api";
import { AssetList } from "./components/AssetList";
import { CanvasEditor } from "./components/CanvasEditor";
import { DetectionPanel } from "./components/DetectionPanel";
import { ExportPanel } from "./components/ExportPanel";
import { OcrPanel } from "./components/OcrPanel";
import { Toolbar } from "./components/Toolbar";
import type { AssetBox } from "./types";
import "./styles.css";

type BackendState = "Checking" | "Connected" | "Disconnected";
type PersistentOptions = {
  defaultBackgroundMode: string;
  detectionPadding: number;
  mergeIouThreshold: number;
  mergeDistance: number;
  outputDir: string;
  showOcr: boolean;
};

const OPTIONS_STORAGE_KEY = "roblox-asset-extractor-options";
const DEFAULT_OPTIONS: PersistentOptions = {
  defaultBackgroundMode: "rembg",
  detectionPadding: 0,
  mergeIouThreshold: 0.65,
  mergeDistance: 0,
  outputDir: "",
  showOcr: true
};

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const numericValue = typeof value === "number" ? value : Number(value);

  if (!Number.isFinite(numericValue)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, numericValue));
}

function loadPersistentOptions(): PersistentOptions {
  try {
    const savedOptions = window.localStorage.getItem(OPTIONS_STORAGE_KEY);
    if (!savedOptions) {
      return DEFAULT_OPTIONS;
    }

    const parsedOptions = JSON.parse(savedOptions) as Partial<PersistentOptions>;
    return {
      defaultBackgroundMode: parsedOptions.defaultBackgroundMode === "none" ? "none" : "rembg",
      detectionPadding: clampNumber(parsedOptions.detectionPadding, DEFAULT_OPTIONS.detectionPadding, 0, 128),
      mergeIouThreshold: clampNumber(parsedOptions.mergeIouThreshold, DEFAULT_OPTIONS.mergeIouThreshold, 0, 1),
      mergeDistance: clampNumber(parsedOptions.mergeDistance, DEFAULT_OPTIONS.mergeDistance, 0, 128),
      outputDir: typeof parsedOptions.outputDir === "string" ? parsedOptions.outputDir : DEFAULT_OPTIONS.outputDir,
      showOcr: typeof parsedOptions.showOcr === "boolean" ? parsedOptions.showOcr : DEFAULT_OPTIONS.showOcr
    };
  } catch {
    return DEFAULT_OPTIONS;
  }
}

function App() {
  const [persistentOptions, setPersistentOptions] = useState(loadPersistentOptions);
  const [backendState, setBackendState] = useState<BackendState>("Checking");
  const [uploadedImage, setUploadedImage] = useState<UploadedImage | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [projectIdInput, setProjectIdInput] = useState("");
  const [outputDir, setOutputDir] = useState(persistentOptions.outputDir);
  const [exportResult, setExportResult] = useState<ExportResponse | null>(null);
  const [detectionCount, setDetectionCount] = useState<number | null>(null);
  const [detectionPadding, setDetectionPadding] = useState(persistentOptions.detectionPadding);
  const [mergeIouThreshold, setMergeIouThreshold] = useState(persistentOptions.mergeIouThreshold);
  const [mergeDistance, setMergeDistance] = useState(persistentOptions.mergeDistance);
  const [ocrRegions, setOcrRegions] = useState<OcrTextBox[]>([]);
  const [showOcr, setShowOcr] = useState(persistentOptions.showOcr);
  const [isRunningOcr, setIsRunningOcr] = useState(false);
  const [defaultBackgroundMode, setDefaultBackgroundMode] = useState(persistentOptions.defaultBackgroundMode);

  useEffect(() => {
    const nextOptions = {
      defaultBackgroundMode,
      detectionPadding,
      mergeIouThreshold,
      mergeDistance,
      outputDir,
      showOcr
    };
    setPersistentOptions(nextOptions);
    window.localStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify(nextOptions));
  }, [defaultBackgroundMode, detectionPadding, mergeIouThreshold, mergeDistance, outputDir, showOcr]);

  useEffect(() => {
    let cancelled = false;

    async function checkBackend() {
      try {
        const health = await getHealth();
        if (!cancelled) {
          setBackendState(health.status === "ok" ? "Connected" : "Disconnected");
        }
      } catch {
        if (!cancelled) {
          setBackendState("Disconnected");
        }
      }
    }

    void checkBackend();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setIsUploading(true);
    setUploadError(null);

    try {
      const metadata = await uploadImage(file);
      const createdProject = await createProject(metadata);
      setUploadedImage(metadata);
      setProject(createdProject);
      setProjectIdInput(createdProject.project_id);
      setSelectedAssetId(null);
      setSaveMessage(null);
      setExportResult(null);
      setDetectionCount(null);
      setOcrRegions([]);
    } catch (error) {
      setUploadedImage(null);
      setProject(null);
      setProjectIdInput("");
      setSelectedAssetId(null);
      setUploadError(error instanceof Error ? error.message : "Image upload failed");
      setExportResult(null);
      setDetectionCount(null);
      setOcrRegions([]);
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  }

  function setAssets(assets: AssetBox[]) {
    setProject((currentProject) => (currentProject ? { ...currentProject, assets } : currentProject));
    setSaveMessage(null);
    setExportResult(null);
    setDetectionCount(null);
  }

  function updateAsset(assetId: string, updates: Partial<AssetBox>) {
    if (!project) {
      return;
    }

    setAssets(project.assets.map((asset) => (asset.id === assetId ? { ...asset, ...updates } : asset)));
  }

  function deleteAsset(assetId: string) {
    if (!project) {
      return;
    }

    setAssets(project.assets.filter((asset) => asset.id !== assetId));
    if (selectedAssetId === assetId) {
      setSelectedAssetId(null);
    }
  }

  function deleteSelectedAsset() {
    if (!selectedAssetId) {
      return;
    }

    deleteAsset(selectedAssetId);
  }

  function clearAllAssets() {
    setAssets([]);
    setSelectedAssetId(null);
  }

  async function handleSaveProject() {
    if (!project) {
      return;
    }

    setIsSaving(true);
    setSaveMessage(null);

    try {
      const savedProject = await saveProject(project);
      setProject(savedProject);
      setSaveMessage("Project saved");
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "Project save failed");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleExportProject() {
    if (!project) {
      return;
    }

    setIsExporting(true);
    setUploadError(null);
    setSaveMessage(null);

    try {
      const savedProject = await saveProject(project);
      setProject(savedProject);
      const result = await exportProject(savedProject.project_id, outputDir);
      setExportResult(result);
      setSaveMessage("Project exported");
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "Project export failed");
    } finally {
      setIsExporting(false);
    }
  }

  async function handleDetectBasic() {
    if (!project) {
      return;
    }

    setIsDetecting(true);
    setUploadError(null);
    setSaveMessage(null);

    try {
      const savedProject = await saveProject(project);
      const detection = await detectBasic(savedProject.project_id, {
        padding: detectionPadding,
        merge_iou_threshold: mergeIouThreshold,
        merge_distance: mergeDistance
      });
      const stamp = Date.now().toString(36);
      const detectedAssets: AssetBox[] = detection.candidates.map((candidate, index) => ({
        id: `detected_${stamp}_${index + 1}`,
        name: candidate.name,
        type: candidate.type,
        x: candidate.x,
        y: candidate.y,
        width: candidate.width,
        height: candidate.height,
        padding: candidate.padding,
        background_mode: defaultBackgroundMode,
        enabled: candidate.enabled
      }));

      setProject({
        ...savedProject,
        assets: [...savedProject.assets, ...detectedAssets]
      });
      setDetectionCount(detectedAssets.length);
      setSelectedAssetId(detectedAssets[0]?.id ?? null);
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "Basic detection failed");
    } finally {
      setIsDetecting(false);
    }
  }

  async function handleDetectOcr() {
    if (!project) {
      return;
    }

    setIsRunningOcr(true);
    setUploadError(null);
    setSaveMessage(null);

    try {
      const savedProject = await saveProject(project);
      const response = await detectOcr(savedProject.project_id);
      setProject(savedProject);
      setOcrRegions(response.regions);
      setShowOcr(true);
      setSaveMessage("OCR complete");
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "OCR failed");
    } finally {
      setIsRunningOcr(false);
    }
  }

  async function handleLoadProject() {
    const projectId = projectIdInput.trim();
    if (!projectId) {
      return;
    }

    setUploadError(null);
    setSaveMessage(null);

    try {
      const loadedProject = await getProject(projectId);
      setProject(loadedProject);
      setUploadedImage({
        image_id: loadedProject.image_id,
        filename: loadedProject.image_id,
        width: loadedProject.image_width,
        height: loadedProject.image_height
      });
      setSelectedAssetId(null);
      setSaveMessage("Project loaded");
      setExportResult(null);
      setDetectionCount(null);
      setOcrRegions([]);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Project load failed");
    }
  }

  async function handlePickProject() {
    setUploadError(null);
    setSaveMessage(null);

    try {
      const picked = await pickProjectFile();
      setProject(picked.project);
      setProjectIdInput(picked.project.project_id);
      setUploadedImage({
        image_id: picked.project.image_id,
        filename: picked.project.image_id,
        width: picked.project.image_width,
        height: picked.project.image_height
      });
      setSelectedAssetId(null);
      setExportResult(null);
      setDetectionCount(null);
      setOcrRegions([]);
      setSaveMessage(`Loaded ${picked.path}`);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Project picker failed");
    }
  }

  async function handlePickOutputFolder() {
    setUploadError(null);

    try {
      const picked = await pickOutputFolder();
      setOutputDir(picked.path);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Folder picker failed");
    }
  }

  function handleApplyBackgroundModeToAll() {
    if (!project) {
      return;
    }

    setAssets(project.assets.map((asset) => ({ ...asset, background_mode: defaultBackgroundMode })));
  }

  return (
    <main className="app-shell">
      <section className="workspace-shell" aria-label="Roblox Asset Extractor">
        <section className="canvas-pane" aria-label="Asset editor">
          {uploadedImage ? (
            <>
              <div className="canvas-topbar">
                <strong>{uploadedImage.filename}</strong>
                <span>{uploadedImage.width} x {uploadedImage.height}</span>
              </div>
            </>
          ) : (
            <div className="canvas-topbar">
              <strong>No image loaded</strong>
              <span>Choose an image or browse for a saved project</span>
            </div>
          )}
          {project && uploadedImage ? (
            <CanvasEditor
              imageUrl={getImageUrl(uploadedImage.image_id)}
              imageWidth={uploadedImage.width}
              imageHeight={uploadedImage.height}
              assets={project.assets}
              selectedAssetId={selectedAssetId}
              ocrRegions={ocrRegions}
              showOcr={showOcr}
              defaultBackgroundMode={defaultBackgroundMode}
              onAssetsChange={setAssets}
              onSelectAsset={setSelectedAssetId}
            />
          ) : (
            <div className="canvas-placeholder">
              <strong>Canvas preview</strong>
              <span>Upload an asset sheet to draw boxes. Use mouse wheel to zoom and middle mouse drag to pan.</span>
            </div>
          )}
        </section>

        <aside className="control-pane">
          <div className="app-title">
            <p className="eyebrow">Local GUI extraction tool</p>
            <h1>Roblox Asset Extractor</h1>
            <p className="status-line">
              Backend: <span data-state={backendState}>{backendState}</span>
            </p>
          </div>

          <section className="panel-section">
            <h2>Source</h2>
            <div className="upload-area">
              <label className="upload-button">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  disabled={backendState !== "Connected" || isUploading}
                />
                {isUploading ? "Uploading..." : "Choose Image"}
              </label>
              <p className="upload-note">PNG, JPG, or WebP asset sheet</p>
            </div>
          </section>

          <section className="panel-section">
            <h2>Project</h2>
            <div className="load-project">
              <input
                aria-label="Project id"
                placeholder="project id"
                value={projectIdInput}
                onChange={(event) => setProjectIdInput(event.target.value)}
              />
              <button type="button" onClick={handleLoadProject} disabled={backendState !== "Connected"}>
                Load
              </button>
              <button type="button" onClick={handlePickProject} disabled={backendState !== "Connected"}>
                Browse
              </button>
            </div>
            {project ? (
              <div className="project-meta">
                <span>Project: {project.project_id}</span>
                <span>Assets: {project.assets.length}</span>
              </div>
            ) : null}
          </section>

          {uploadError ? <p className="error-message">{uploadError}</p> : null}

          <section className="panel-section">
            <h2>Background</h2>
            <label className="background-mode-control">
              Removal mode
              <select value={defaultBackgroundMode} onChange={(event) => setDefaultBackgroundMode(event.target.value)}>
                <option value="none">No removal</option>
                <option value="rembg">Remove background</option>
              </select>
            </label>
            <button
              className="apply-background"
              type="button"
              onClick={handleApplyBackgroundModeToAll}
              disabled={!project || project.assets.length === 0}
            >
              Apply To All Boxes
            </button>
          </section>

          <section className="panel-section">
            <h2>Actions</h2>
            <DetectionPanel
              canDetect={project !== null}
              isDetecting={isDetecting}
              padding={detectionPadding}
              mergeIouThreshold={mergeIouThreshold}
              mergeDistance={mergeDistance}
              detectionCount={detectionCount}
              onPaddingChange={setDetectionPadding}
              onMergeIouThresholdChange={setMergeIouThreshold}
              onMergeDistanceChange={setMergeDistance}
              onDetect={handleDetectBasic}
            />
            <Toolbar
              canDelete={selectedAssetId !== null}
              canSave={project !== null}
              isSaving={isSaving}
              onDelete={deleteSelectedAsset}
              onSave={handleSaveProject}
            />
            <OcrPanel
              canRunOcr={project !== null}
              isRunningOcr={isRunningOcr}
              showOcr={showOcr}
              ocrCount={ocrRegions.length}
              onRunOcr={handleDetectOcr}
              onToggleOcr={setShowOcr}
            />
            {saveMessage ? <p className="save-message">{saveMessage}</p> : null}
            <ExportPanel
              canExport={Boolean(project?.assets.some((asset) => asset.enabled))}
              isExporting={isExporting}
              outputDir={outputDir}
              exportResult={exportResult}
              onChooseOutput={handlePickOutputFolder}
              onExport={handleExportProject}
            />
          </section>

          <section className="panel-section asset-panel">
            <h2>Assets</h2>
            {project ? (
              <AssetList
              assets={project.assets}
              selectedAssetId={selectedAssetId}
              onSelectAsset={setSelectedAssetId}
              onUpdateAsset={updateAsset}
              onDeleteAsset={deleteAsset}
            />
            ) : (
              <p className="empty-state">No project loaded.</p>
            )}
            {project && project.assets.length > 0 ? (
              <button className="clear-assets" type="button" onClick={clearAllAssets}>
                Clear All Boxes
              </button>
            ) : null}
          </section>
        </aside>
      </section>
    </main>
  );
}

export default App;
