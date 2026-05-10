import { useEffect, useRef, useState } from "react";
import { Image as KonvaImage, Layer, Rect, Stage, Text, Transformer } from "react-konva";
import type Konva from "konva";
import type { OcrTextBox } from "../api";
import type { AssetBox } from "../types";

type CanvasEditorProps = {
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  assets: AssetBox[];
  selectedAssetId: string | null;
  ocrRegions: OcrTextBox[];
  showOcr: boolean;
  defaultBackgroundMode: string;
  onAssetsChange: (assets: AssetBox[]) => void;
  onSelectAsset: (assetId: string | null) => void;
};

const MIN_BOX_SIZE = 8;
const MIN_SCALE = 0.08;
const MAX_SCALE = 8;

function createAssetBox(x: number, y: number, width: number, height: number, backgroundMode: string): AssetBox {
  const id = `asset_${Date.now().toString(36)}`;

  return {
    id,
    name: id,
    type: "unknown",
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    padding: 0,
    background_mode: backgroundMode,
    enabled: true
  };
}

export function CanvasEditor({
  imageUrl,
  imageWidth,
  imageHeight,
  assets,
  selectedAssetId,
  ocrRegions,
  showOcr,
  defaultBackgroundMode,
  onAssetsChange,
  onSelectAsset
}: CanvasEditorProps) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [draftBox, setDraftBox] = useState<AssetBox | null>(null);
  const isDrawing = useRef(false);
  const startPoint = useRef({ x: 0, y: 0 });
  const stageRef = useRef<Konva.Stage>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const rectRefs = useRef<Record<string, Konva.Rect | null>>({});
  const [viewport, setViewport] = useState({ width: 800, height: 600 });
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const isPanning = useRef(false);
  const lastPanPoint = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const nextImage = new window.Image();
    nextImage.src = imageUrl;
    nextImage.onload = () => setImage(nextImage);
  }, [imageUrl]);

  useEffect(() => {
    const fitScale = Math.min(viewport.width / imageWidth, viewport.height / imageHeight, 1);
    const nextScale = Number.isFinite(fitScale) ? fitScale : 1;
    setView({
      scale: nextScale,
      x: Math.round((viewport.width - imageWidth * nextScale) / 2),
      y: Math.round((viewport.height - imageHeight * nextScale) / 2)
    });
  }, [imageHeight, imageWidth, imageUrl, viewport.height, viewport.width]);

  useEffect(() => {
    const updateViewport = () => {
      const bounds = wrapRef.current?.getBoundingClientRect();
      const width = bounds?.width ?? 800;
      const height = bounds?.height ?? 600;
      setViewport({
        width: Math.max(320, Math.floor(width)),
        height: Math.max(320, Math.floor(height))
      });
    };

    updateViewport();
    const resizeObserver = new ResizeObserver(updateViewport);
    if (wrapRef.current) {
      resizeObserver.observe(wrapRef.current);
    }

    window.addEventListener("resize", updateViewport);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateViewport);
    };
  }, []);

  useEffect(() => {
    const selectedNode = selectedAssetId ? rectRefs.current[selectedAssetId] : null;

    if (selectedNode && transformerRef.current) {
      transformerRef.current.nodes([selectedNode]);
      transformerRef.current.getLayer()?.batchDraw();
    } else {
      transformerRef.current?.nodes([]);
    }
  }, [assets, selectedAssetId]);

  function toImagePoint() {
    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();

    if (!pointer) {
      return null;
    }

    return {
      x: (pointer.x - view.x) / view.scale,
      y: (pointer.y - view.y) / view.scale
    };
  }

  function updateAsset(assetId: string, updates: Partial<AssetBox>) {
    onAssetsChange(assets.map((asset) => (asset.id === assetId ? { ...asset, ...updates } : asset)));
  }

  function handleMouseDown(event: Konva.KonvaEventObject<MouseEvent>) {
    if (event.evt.button === 1) {
      event.evt.preventDefault();
      isPanning.current = true;
      const pointer = stageRef.current?.getPointerPosition();
      if (pointer) {
        lastPanPoint.current = pointer;
      }
      return;
    }

    const clickedEmptyCanvas = event.target === event.target.getStage() || event.target.getClassName() === "Image";

    if (!clickedEmptyCanvas) {
      return;
    }

    const point = toImagePoint();
    if (!point) {
      return;
    }

    onSelectAsset(null);
    isDrawing.current = true;
    startPoint.current = point;
    setDraftBox(createAssetBox(point.x, point.y, 0, 0, defaultBackgroundMode));
  }

  function handleMouseMove() {
    if (isPanning.current) {
      const pointer = stageRef.current?.getPointerPosition();
      if (!pointer) {
        return;
      }

      const dx = pointer.x - lastPanPoint.current.x;
      const dy = pointer.y - lastPanPoint.current.y;
      lastPanPoint.current = pointer;
      setView((current) => ({ ...current, x: current.x + dx, y: current.y + dy }));
      return;
    }

    if (!isDrawing.current) {
      return;
    }

    const point = toImagePoint();
    if (!point) {
      return;
    }

    const x = Math.min(startPoint.current.x, point.x);
    const y = Math.min(startPoint.current.y, point.y);
    const width = Math.abs(point.x - startPoint.current.x);
    const height = Math.abs(point.y - startPoint.current.y);

    setDraftBox(createAssetBox(x, y, width, height, defaultBackgroundMode));
  }

  function handleMouseUp() {
    if (isPanning.current) {
      isPanning.current = false;
      return;
    }

    if (!isDrawing.current || !draftBox) {
      isDrawing.current = false;
      setDraftBox(null);
      return;
    }

    isDrawing.current = false;

    if (draftBox.width >= MIN_BOX_SIZE && draftBox.height >= MIN_BOX_SIZE) {
      onAssetsChange([...assets, draftBox]);
      onSelectAsset(draftBox.id);
    }

    setDraftBox(null);
  }

  function handleWheel(event: Konva.KonvaEventObject<WheelEvent>) {
    event.evt.preventDefault();

    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (!pointer) {
      return;
    }

    const oldScale = view.scale;
    const zoomDirection = event.evt.deltaY > 0 ? -1 : 1;
    const zoomFactor = zoomDirection > 0 ? 1.08 : 1 / 1.08;
    const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, oldScale * zoomFactor));
    const imagePoint = {
      x: (pointer.x - view.x) / oldScale,
      y: (pointer.y - view.y) / oldScale
    };

    setView({
      scale: nextScale,
      x: pointer.x - imagePoint.x * nextScale,
      y: pointer.y - imagePoint.y * nextScale
    });
  }

  return (
    <div className="canvas-wrap" ref={wrapRef}>
      <Stage
        ref={stageRef}
        width={viewport.width}
        height={viewport.height}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
        <Layer x={view.x} y={view.y} scaleX={view.scale} scaleY={view.scale}>
          {image ? <KonvaImage image={image} width={imageWidth} height={imageHeight} /> : null}
          {assets.map((asset) => (
            <Rect
              key={asset.id}
              ref={(node) => {
                rectRefs.current[asset.id] = node;
              }}
              x={asset.x}
              y={asset.y}
              width={asset.width}
              height={asset.height}
              draggable
              stroke={asset.id === selectedAssetId ? "#ffb020" : "#2457c5"}
              strokeWidth={2 / view.scale}
              dash={asset.id === selectedAssetId ? undefined : [8 / view.scale, 5 / view.scale]}
              fill="rgba(36, 87, 197, 0.12)"
              onClick={() => onSelectAsset(asset.id)}
              onTap={() => onSelectAsset(asset.id)}
              onDragEnd={(event) => {
                updateAsset(asset.id, {
                  x: Math.round(event.target.x()),
                  y: Math.round(event.target.y())
                });
              }}
              onTransformEnd={(event) => {
                const node = event.target;
                const scaleX = node.scaleX();
                const scaleY = node.scaleY();

                node.scaleX(1);
                node.scaleY(1);

                updateAsset(asset.id, {
                  x: Math.round(node.x()),
                  y: Math.round(node.y()),
                  width: Math.max(MIN_BOX_SIZE, Math.round(node.width() * scaleX)),
                  height: Math.max(MIN_BOX_SIZE, Math.round(node.height() * scaleY))
                });
              }}
            />
          ))}
          {showOcr
            ? ocrRegions.map((region, index) => (
                <Rect
                  key={`${region.text}-${index}`}
                  x={region.x}
                  y={region.y}
                  width={region.width}
                  height={region.height}
                  listening={false}
                  stroke="#b42318"
                  strokeWidth={2 / view.scale}
                  dash={[6 / view.scale, 4 / view.scale]}
                  fill="rgba(180, 35, 24, 0.10)"
                />
              ))
            : null}
          {showOcr
            ? ocrRegions.map((region, index) => (
                <Text
                  key={`${region.text}-label-${index}`}
                  x={region.x}
                  y={Math.max(0, region.y - 16 / view.scale)}
                  text={region.text}
                  listening={false}
                  fill="#b42318"
                  fontSize={13 / view.scale}
                  fontStyle="bold"
                />
              ))
            : null}
          {draftBox ? (
            <Rect
              x={draftBox.x}
              y={draftBox.y}
              width={draftBox.width}
              height={draftBox.height}
              stroke="#14a06f"
              strokeWidth={2 / view.scale}
              fill="rgba(20, 160, 111, 0.14)"
            />
          ) : null}
          <Transformer
            ref={transformerRef}
            rotateEnabled={false}
            boundBoxFunc={(oldBox, newBox) => {
              if (newBox.width < MIN_BOX_SIZE || newBox.height < MIN_BOX_SIZE) {
                return oldBox;
              }

              return newBox;
            }}
          />
        </Layer>
      </Stage>
    </div>
  );
}
