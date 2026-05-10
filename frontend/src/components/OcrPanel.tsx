type OcrPanelProps = {
  canRunOcr: boolean;
  isRunningOcr: boolean;
  showOcr: boolean;
  ocrCount: number;
  onRunOcr: () => void;
  onToggleOcr: (show: boolean) => void;
};

export function OcrPanel({ canRunOcr, isRunningOcr, showOcr, ocrCount, onRunOcr, onToggleOcr }: OcrPanelProps) {
  return (
    <div className="ocr-panel">
      <button type="button" onClick={onRunOcr} disabled={!canRunOcr || isRunningOcr}>
        {isRunningOcr ? "Reading OCR..." : "Detect OCR"}
      </button>
      <label>
        <input type="checkbox" checked={showOcr} onChange={(event) => onToggleOcr(event.target.checked)} />
        Show OCR boxes
      </label>
      <span>{ocrCount} text region(s)</span>
    </div>
  );
}
