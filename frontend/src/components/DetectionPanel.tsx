type DetectionPanelProps = {
  canDetect: boolean;
  isDetecting: boolean;
  padding: number;
  mergeIouThreshold: number;
  mergeDistance: number;
  detectionCount: number | null;
  onPaddingChange: (padding: number) => void;
  onMergeIouThresholdChange: (threshold: number) => void;
  onMergeDistanceChange: (distance: number) => void;
  onDetect: () => void;
};

export function DetectionPanel({
  canDetect,
  isDetecting,
  padding,
  mergeIouThreshold,
  mergeDistance,
  detectionCount,
  onPaddingChange,
  onMergeIouThresholdChange,
  onMergeDistanceChange,
  onDetect
}: DetectionPanelProps) {
  return (
    <div className="detection-panel">
      <label>
        Padding
        <input
          type="number"
          min={0}
          max={128}
          value={padding}
          onChange={(event) => onPaddingChange(Number(event.target.value))}
        />
      </label>
      <label>
        Overlap merge
        <input
          type="number"
          min={0}
          max={1}
          step={0.05}
          value={mergeIouThreshold}
          onChange={(event) => onMergeIouThresholdChange(Number(event.target.value))}
        />
      </label>
      <label>
        Nearby merge px
        <input
          type="number"
          min={0}
          max={128}
          value={mergeDistance}
          onChange={(event) => onMergeDistanceChange(Number(event.target.value))}
        />
      </label>
      <button type="button" onClick={onDetect} disabled={!canDetect || isDetecting}>
        {isDetecting ? "Detecting..." : "Auto Detect"}
      </button>
      {detectionCount !== null ? <span>{detectionCount} candidate box(es) added</span> : null}
    </div>
  );
}
