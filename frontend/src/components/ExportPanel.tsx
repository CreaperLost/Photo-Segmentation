import type { ExportResponse } from "../api";

type ExportPanelProps = {
  canExport: boolean;
  isExporting: boolean;
  outputDir: string;
  exportResult: ExportResponse | null;
  onChooseOutput: () => void;
  onExport: () => void;
};

export function ExportPanel({
  canExport,
  isExporting,
  outputDir,
  exportResult,
  onChooseOutput,
  onExport
}: ExportPanelProps) {
  return (
    <div className="export-panel">
      <div className="output-picker">
        <button type="button" onClick={onChooseOutput}>
          Output Folder
        </button>
        <span>{outputDir || "Default: backend/exports"}</span>
      </div>
      <button type="button" onClick={onExport} disabled={!canExport || isExporting}>
        {isExporting ? "Exporting..." : "Export PNGs"}
      </button>
      {exportResult ? (
        <div className="export-result">
          <strong>{exportResult.assets.length} asset(s) exported</strong>
          <span>{exportResult.export_dir}</span>
        </div>
      ) : null}
    </div>
  );
}
